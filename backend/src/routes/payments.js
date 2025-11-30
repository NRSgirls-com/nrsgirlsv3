/**
 * Payment Routes
 * /api/payments/*
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { authenticate, isCreator } = require('../middleware/auth');
const Stripe = require('stripe');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * POST /api/payments/tip
 * Send a tip
 */
router.post('/tip',
  authenticate,
  [
    body('performerId').isUUID(),
    body('amount').isFloat({ min: 1.00 }),
    body('roomId').optional().isUUID()
  ],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.revenue;
      const result = await controller.processTip({
        senderId: req.user.id,
        ...req.body
      });
      res.json(result);
    } catch (err) {
      if (err.message.includes('Minimum')) {
        return res.status(400).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * POST /api/payments/subscribe
 * Subscribe to a performer
 */
router.post('/subscribe',
  authenticate,
  [
    body('performerId').isUUID(),
    body('tier').isIn(['basic', 'premium', 'vip'])
  ],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.revenue;
      const result = await controller.createSubscription({
        subscriberId: req.user.id,
        ...req.body
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/payments/subscribe/:id
 * Cancel subscription
 */
router.delete('/subscribe/:id',
  authenticate,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.revenue;
      await controller.cancelSubscription(req.params.id, req.user.id);
      res.json({ success: true });
    } catch (err) {
      if (err.message === 'Subscription not found') {
        return res.status(404).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * GET /api/payments/transactions
 * Get user's transactions
 */
router.get('/transactions',
  authenticate,
  async (req, res, next) => {
    try {
      const { type, status, limit = 50, offset = 0 } = req.query;
      const controller = req.app.get('platform').controllers.revenue;
      const transactions = await controller.getUserTransactions(req.user.id, {
        type,
        status,
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
      res.json({ transactions });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/payments/payout
 * Request payout
 */
router.post('/payout',
  authenticate,
  isCreator,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.revenue;
      const payout = await controller.requestPayout(req.user.id);
      res.json({ payout });
    } catch (err) {
      if (err.message.includes('Minimum') || err.message.includes('connect')) {
        return res.status(400).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * GET /api/payments/payouts
 * Get payout history
 */
router.get('/payouts',
  authenticate,
  isCreator,
  async (req, res, next) => {
    try {
      const { limit = 50, offset = 0 } = req.query;
      const controller = req.app.get('platform').controllers.revenue;
      const payouts = await controller.getPayoutHistory(req.user.id, {
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
      res.json({ payouts });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/payments/connect/onboard
 * Create Stripe Connect onboarding link
 */
router.post('/connect/onboard',
  authenticate,
  isCreator,
  async (req, res, next) => {
    try {
      const { returnUrl, refreshUrl } = req.body;
      const controller = req.app.get('platform').controllers.revenue;
      const result = await controller.createConnectOnboardingLink(
        req.user.id,
        returnUrl || `${req.headers.origin}/account`,
        refreshUrl || `${req.headers.origin}/account/connect`
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/payments/split-info
 * Get revenue split information
 */
router.get('/split-info', (req, res) => {
  const controller = req.app.get('platform').controllers.revenue;
  res.json({
    split: controller.revenueSplit,
    description: '70% to performer, 10% to DJ (if active), 20% to platform'
  });
});

/**
 * POST /api/payments/webhook
 * Stripe webhook handler
 */
router.post('/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res, next) => {
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const sig = req.headers['stripe-signature'];
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

      let event;

      if (webhookSecret) {
        try {
          event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
        } catch (err) {
          console.error('Webhook signature verification failed:', err.message);
          return res.status(400).json({ error: `Webhook Error: ${err.message}` });
        }
      } else {
        event = JSON.parse(req.body);
      }

      const controller = req.app.get('platform').controllers.revenue;
      await controller.handleStripeWebhook(event);

      res.json({ received: true });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/payments/create-payment-intent
 * Create a payment intent for client-side payments
 */
router.post('/create-payment-intent',
  authenticate,
  [
    body('amount').isFloat({ min: 1.00 }),
    body('currency').optional().isIn(['usd', 'eur', 'gbp'])
  ],
  validate,
  async (req, res, next) => {
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

      if (!stripe) {
        return res.status(500).json({ error: 'Stripe not configured' });
      }

      const { amount, currency = 'usd', metadata = {} } = req.body;

      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100),
        currency,
        metadata: {
          userId: req.user.id,
          ...metadata
        }
      });

      res.json({
        clientSecret: paymentIntent.client_secret
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
