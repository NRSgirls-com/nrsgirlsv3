/**
 * RevenueController
 * Handles tips, payments, subscriptions with 70/10/20 split
 * 70% Performer, 10% DJ (if active), 20% Platform
 */

const Stripe = require('stripe');
const { query, withTransaction } = require('../config/database');
const config = require('../config');

class RevenueController {
  constructor(platform) {
    this.platform = platform;
    this.stripe = config.stripeSecretKey ? new Stripe(config.stripeSecretKey) : null;

    // Revenue split: 70% performer, 10% DJ, 20% platform
    this.revenueSplit = config.revenueSplit;
  }

  /**
   * Process a tip payment
   */
  async processTip(data) {
    const {
      senderId,
      performerId,
      roomId,
      amount,
      message = '',
      isAnonymous = false,
      paymentMethodId
    } = data;

    if (amount < config.tipMinimum) {
      throw new Error(`Minimum tip amount is $${config.tipMinimum}`);
    }

    return withTransaction(async (client) => {
      // Get performer info
      const { rows: performers } = await client.query(
        `SELECT p.*, u.stripe_connect_account_id
         FROM performers p
         JOIN users u ON p.user_id = u.id
         WHERE p.id = $1`,
        [performerId]
      );

      if (performers.length === 0) {
        throw new Error('Performer not found');
      }

      const performer = performers[0];

      // Check if there's an active DJ in the room
      let dj = null;
      let activeDJId = null;

      if (roomId) {
        const activeDJ = await this.platform.controllers.audioBus.getActiveDJ(roomId);
        if (activeDJ) {
          const { rows: djs } = await client.query(
            `SELECT d.*, u.stripe_connect_account_id
             FROM djs d
             JOIN users u ON d.user_id = u.id
             WHERE d.id = $1`,
            [activeDJ.id]
          );
          if (djs.length > 0) {
            dj = djs[0];
            activeDJId = dj.id;
          }
        }
      }

      // Calculate split
      const split = this.calculateSplit(amount, !!dj);

      // Process payment via Stripe
      let paymentIntent = null;
      if (this.stripe && paymentMethodId) {
        paymentIntent = await this.stripe.paymentIntents.create({
          amount: Math.round(amount * 100), // Convert to cents
          currency: 'usd',
          payment_method: paymentMethodId,
          confirm: true,
          automatic_payment_methods: {
            enabled: true,
            allow_redirects: 'never'
          },
          metadata: {
            type: 'tip',
            performerId,
            roomId,
            senderId
          }
        });

        if (paymentIntent.status !== 'succeeded') {
          throw new Error('Payment failed');
        }
      }

      // Create transaction record
      const { rows: transactions } = await client.query(
        `INSERT INTO transactions (
          type, status, sender_id, performer_id, dj_id, room_id,
          gross_amount, platform_fee, performer_amount, dj_amount, net_amount,
          stripe_payment_intent_id, payment_method, description
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *`,
        [
          'tip',
          'completed',
          senderId,
          performerId,
          activeDJId,
          roomId,
          amount,
          split.platformFee,
          split.performerAmount,
          split.djAmount,
          split.performerAmount + split.djAmount,
          paymentIntent?.id || null,
          'card',
          message || 'Tip'
        ]
      );

      const transaction = transactions[0];

      // Create tip record
      const { rows: tips } = await client.query(
        `INSERT INTO tips (
          transaction_id, sender_id, recipient_id, performer_id, dj_id,
          room_id, amount, message, is_anonymous
        )
        SELECT $1, $2, p.user_id, $3, $4, $5, $6, $7, $8
        FROM performers p WHERE p.id = $3
        RETURNING *`,
        [
          transaction.id, senderId, performerId, activeDJId,
          roomId, amount, message, isAnonymous
        ]
      );

      // Update performer earnings
      await client.query(
        `UPDATE performers SET
          total_earnings = total_earnings + $1,
          total_tips_received = total_tips_received + 1
         WHERE id = $2`,
        [split.performerAmount, performerId]
      );

      // Update DJ earnings if applicable
      if (dj) {
        await client.query(
          `UPDATE djs SET
            total_earnings = total_earnings + $1,
            total_tips_received = total_tips_received + 1
           WHERE id = $2`,
          [split.djAmount, activeDJId]
        );
      }

      // Update room tip total
      if (roomId) {
        await client.query(
          `UPDATE rooms SET
            total_tips_received = total_tips_received + $1,
            current_tip_total = current_tip_total + $1
           WHERE id = $2`,
          [amount, roomId]
        );
      }

      // Create Stripe transfers to connected accounts
      if (this.stripe && paymentIntent) {
        await this.createTransfers(transaction, performer, dj, split);
      }

      return {
        transaction,
        tip: tips[0],
        split
      };
    });
  }

  /**
   * Calculate revenue split
   * 70% Performer, 10% DJ (if active), 20% Platform
   */
  calculateSplit(amount, hasDJ = false) {
    const platformRate = this.revenueSplit.platform; // 0.20 (20%)
    const performerRate = this.revenueSplit.performer; // 0.70 (70%)
    const djRate = this.revenueSplit.dj; // 0.10 (10%)

    const platformFee = amount * platformRate;

    if (hasDJ) {
      // With DJ: 70% performer, 10% DJ, 20% platform
      const performerAmount = amount * performerRate;
      const djAmount = amount * djRate;

      return {
        grossAmount: amount,
        platformFee: Math.round(platformFee * 100) / 100,
        performerAmount: Math.round(performerAmount * 100) / 100,
        djAmount: Math.round(djAmount * 100) / 100,
        performerRate,
        djRate,
        platformRate
      };
    } else {
      // Without DJ: 80% performer, 20% platform
      const performerAmount = amount * (1 - platformRate);

      return {
        grossAmount: amount,
        platformFee: Math.round(platformFee * 100) / 100,
        performerAmount: Math.round(performerAmount * 100) / 100,
        djAmount: 0,
        performerRate: 1 - platformRate,
        djRate: 0,
        platformRate
      };
    }
  }

  /**
   * Create Stripe transfers to connected accounts
   */
  async createTransfers(transaction, performer, dj, split) {
    if (!this.stripe) return;

    const transfers = [];

    // Transfer to performer
    if (performer.stripe_connect_account_id && split.performerAmount > 0) {
      try {
        const transfer = await this.stripe.transfers.create({
          amount: Math.round(split.performerAmount * 100),
          currency: 'usd',
          destination: performer.stripe_connect_account_id,
          transfer_group: transaction.id,
          metadata: {
            transactionId: transaction.id,
            type: 'performer_payout'
          }
        });
        transfers.push({ type: 'performer', transfer });
      } catch (err) {
        console.error('Failed to transfer to performer:', err);
      }
    }

    // Transfer to DJ
    if (dj && dj.stripe_connect_account_id && split.djAmount > 0) {
      try {
        const transfer = await this.stripe.transfers.create({
          amount: Math.round(split.djAmount * 100),
          currency: 'usd',
          destination: dj.stripe_connect_account_id,
          transfer_group: transaction.id,
          metadata: {
            transactionId: transaction.id,
            type: 'dj_payout'
          }
        });
        transfers.push({ type: 'dj', transfer });
      } catch (err) {
        console.error('Failed to transfer to DJ:', err);
      }
    }

    return transfers;
  }

  /**
   * Process payment (generic)
   */
  async processPayment(data) {
    const { type, ...paymentData } = data;

    switch (type) {
      case 'tip':
        return this.processTip(paymentData);
      case 'subscription':
        return this.createSubscription(paymentData);
      default:
        throw new Error('Invalid payment type');
    }
  }

  /**
   * Create subscription
   */
  async createSubscription(data) {
    const { subscriberId, performerId, tier = 'basic', priceId } = data;

    if (!this.stripe) {
      throw new Error('Stripe not configured');
    }

    // Get or create Stripe customer
    const { rows: users } = await query(
      'SELECT stripe_customer_id FROM users WHERE id = $1',
      [subscriberId]
    );

    let customerId = users[0]?.stripe_customer_id;

    if (!customerId) {
      const { rows: userInfo } = await query(
        'SELECT email FROM users WHERE id = $1',
        [subscriberId]
      );

      const customer = await this.stripe.customers.create({
        email: userInfo[0].email,
        metadata: { userId: subscriberId }
      });

      customerId = customer.id;
      await query(
        'UPDATE users SET stripe_customer_id = $1 WHERE id = $2',
        [customerId, subscriberId]
      );
    }

    // Get tier pricing
    const tierPrices = {
      basic: { amount: 9.99, priceId: process.env.STRIPE_PRICE_BASIC },
      premium: { amount: 19.99, priceId: process.env.STRIPE_PRICE_PREMIUM },
      vip: { amount: 49.99, priceId: process.env.STRIPE_PRICE_VIP }
    };

    const selectedPrice = priceId || tierPrices[tier]?.priceId;

    if (!selectedPrice) {
      throw new Error('Invalid subscription tier');
    }

    // Create Stripe subscription
    const subscription = await this.stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: selectedPrice }],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
      metadata: {
        subscriberId,
        performerId,
        tier
      }
    });

    // Record in database
    await query(
      `INSERT INTO subscriptions (
        subscriber_id, performer_id, tier, status, price_monthly,
        stripe_subscription_id, stripe_price_id,
        current_period_start, current_period_end
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        subscriberId,
        performerId,
        tier,
        'active',
        tierPrices[tier]?.amount || 9.99,
        subscription.id,
        selectedPrice,
        new Date(subscription.current_period_start * 1000),
        new Date(subscription.current_period_end * 1000)
      ]
    );

    // Update performer subscriber count
    await query(
      `UPDATE performers
       SET subscriber_count = (SELECT COUNT(*) FROM subscriptions WHERE performer_id = $1 AND status = 'active')
       WHERE id = $1`,
      [performerId]
    );

    return {
      subscriptionId: subscription.id,
      clientSecret: subscription.latest_invoice?.payment_intent?.client_secret,
      status: subscription.status
    };
  }

  /**
   * Activate subscription (called by webhook)
   */
  async activateSubscription(stripeSubscriptionId) {
    await query(
      `UPDATE subscriptions SET status = 'active' WHERE stripe_subscription_id = $1`,
      [stripeSubscriptionId]
    );
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(subscriptionId, userId) {
    const { rows } = await query(
      'SELECT * FROM subscriptions WHERE id = $1 AND subscriber_id = $2',
      [subscriptionId, userId]
    );

    if (rows.length === 0) {
      throw new Error('Subscription not found');
    }

    const subscription = rows[0];

    if (this.stripe && subscription.stripe_subscription_id) {
      await this.stripe.subscriptions.update(subscription.stripe_subscription_id, {
        cancel_at_period_end: true
      });
    }

    await query(
      `UPDATE subscriptions SET cancel_at_period_end = TRUE, cancelled_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [subscriptionId]
    );

    return { success: true };
  }

  /**
   * Record transaction (utility method)
   */
  async recordTransaction(data) {
    const {
      type,
      status = 'pending',
      senderId,
      recipientId,
      performerId,
      djId,
      roomId,
      grossAmount,
      platformFee,
      performerAmount,
      djAmount,
      netAmount,
      stripePaymentIntentId,
      paymentMethod,
      description,
      metadata = {}
    } = data;

    const { rows } = await query(
      `INSERT INTO transactions (
        type, status, sender_id, recipient_id, performer_id, dj_id, room_id,
        gross_amount, platform_fee, performer_amount, dj_amount, net_amount,
        stripe_payment_intent_id, payment_method, description, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *`,
      [
        type, status, senderId, recipientId, performerId, djId, roomId,
        grossAmount, platformFee, performerAmount, djAmount, netAmount,
        stripePaymentIntentId, paymentMethod, description, JSON.stringify(metadata)
      ]
    );

    return rows[0];
  }

  /**
   * Get user's transactions
   */
  async getUserTransactions(userId, options = {}) {
    const { type, status, limit = 50, offset = 0 } = options;

    let whereClause = '(sender_id = $1 OR recipient_id = $1)';
    const values = [userId];
    let paramCount = 2;

    if (type) {
      whereClause += ` AND type = $${paramCount}`;
      values.push(type);
      paramCount++;
    }

    if (status) {
      whereClause += ` AND status = $${paramCount}`;
      values.push(status);
      paramCount++;
    }

    values.push(limit, offset);

    const { rows } = await query(
      `SELECT * FROM transactions
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
      values
    );

    return rows;
  }

  /**
   * Create payout request
   */
  async requestPayout(userId) {
    // Get user's pending earnings
    const { rows: userInfo } = await query(
      `SELECT
        u.stripe_connect_account_id,
        COALESCE(p.total_earnings, 0) as performer_earnings,
        COALESCE(d.total_earnings, 0) as dj_earnings
       FROM users u
       LEFT JOIN performers p ON p.user_id = u.id
       LEFT JOIN djs d ON d.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    );

    if (userInfo.length === 0) {
      throw new Error('User not found');
    }

    const user = userInfo[0];
    const totalEarnings = parseFloat(user.performer_earnings) + parseFloat(user.dj_earnings);

    // Check payout history
    const { rows: previousPayouts } = await query(
      `SELECT COALESCE(SUM(amount), 0) as total_paid
       FROM payouts WHERE user_id = $1 AND status = 'completed'`,
      [userId]
    );

    const availableBalance = totalEarnings - parseFloat(previousPayouts[0].total_paid);

    if (availableBalance < config.payoutMinimum) {
      throw new Error(`Minimum payout amount is $${config.payoutMinimum}. Your balance is $${availableBalance.toFixed(2)}`);
    }

    if (!user.stripe_connect_account_id) {
      throw new Error('Please connect your Stripe account first');
    }

    // Create payout record
    const { rows: payouts } = await query(
      `INSERT INTO payouts (user_id, amount, status, payout_method)
       VALUES ($1, $2, 'pending', 'stripe_connect')
       RETURNING *`,
      [userId, availableBalance]
    );

    // Process via Stripe (in production, this would be scheduled)
    if (this.stripe) {
      try {
        const payout = await this.stripe.transfers.create({
          amount: Math.round(availableBalance * 100),
          currency: 'usd',
          destination: user.stripe_connect_account_id,
          metadata: {
            payoutId: payouts[0].id,
            userId
          }
        });

        await query(
          `UPDATE payouts SET status = 'completed', stripe_transfer_id = $1, processed_at = CURRENT_TIMESTAMP WHERE id = $2`,
          [payout.id, payouts[0].id]
        );

        return { ...payouts[0], status: 'completed', stripeTransferId: payout.id };
      } catch (err) {
        await query(
          `UPDATE payouts SET status = 'failed', failure_reason = $1 WHERE id = $2`,
          [err.message, payouts[0].id]
        );
        throw new Error('Payout failed: ' + err.message);
      }
    }

    return payouts[0];
  }

  /**
   * Get payout history
   */
  async getPayoutHistory(userId, options = {}) {
    const { limit = 50, offset = 0 } = options;

    const { rows } = await query(
      `SELECT * FROM payouts WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    return rows;
  }

  /**
   * Handle Stripe webhook
   */
  async handleStripeWebhook(event) {
    switch (event.type) {
      case 'payment_intent.succeeded':
        console.log('Payment succeeded:', event.data.object.id);
        break;

      case 'payment_intent.payment_failed':
        console.log('Payment failed:', event.data.object.id);
        break;

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdate(event.data.object);
        break;

      case 'customer.subscription.deleted':
        await this.handleSubscriptionCancelled(event.data.object);
        break;

      case 'invoice.payment_succeeded':
        console.log('Invoice paid:', event.data.object.id);
        break;

      case 'invoice.payment_failed':
        console.log('Invoice payment failed:', event.data.object.id);
        break;

      default:
        console.log('Unhandled webhook event:', event.type);
    }
  }

  /**
   * Handle subscription update from webhook
   */
  async handleSubscriptionUpdate(subscription) {
    await query(
      `UPDATE subscriptions SET
        status = $1,
        current_period_start = $2,
        current_period_end = $3
       WHERE stripe_subscription_id = $4`,
      [
        subscription.status,
        new Date(subscription.current_period_start * 1000),
        new Date(subscription.current_period_end * 1000),
        subscription.id
      ]
    );
  }

  /**
   * Handle subscription cancelled from webhook
   */
  async handleSubscriptionCancelled(subscription) {
    await query(
      `UPDATE subscriptions SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP WHERE stripe_subscription_id = $1`,
      [subscription.id]
    );
  }

  /**
   * Create Stripe Connect onboarding link
   */
  async createConnectOnboardingLink(userId, returnUrl, refreshUrl) {
    if (!this.stripe) {
      throw new Error('Stripe not configured');
    }

    // Check if user already has a connected account
    const { rows } = await query(
      'SELECT stripe_connect_account_id FROM users WHERE id = $1',
      [userId]
    );

    let accountId = rows[0]?.stripe_connect_account_id;

    if (!accountId) {
      // Create new connected account
      const account = await this.stripe.accounts.create({
        type: 'express',
        country: 'US',
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true }
        },
        metadata: { userId }
      });

      accountId = account.id;

      await query(
        'UPDATE users SET stripe_connect_account_id = $1 WHERE id = $2',
        [accountId, userId]
      );
    }

    // Create onboarding link
    const accountLink = await this.stripe.accountLinks.create({
      account: accountId,
      refresh_url: refreshUrl,
      return_url: returnUrl,
      type: 'account_onboarding'
    });

    return { url: accountLink.url };
  }
}

module.exports = RevenueController;
