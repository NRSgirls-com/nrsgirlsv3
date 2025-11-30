/**
 * StatsController
 * Platform statistics and analytics
 */

const { query } = require('../config/database');

class StatsController {
  constructor(platform) {
    this.platform = platform;
  }

  /**
   * Get platform-wide statistics
   */
  async getPlatformStats() {
    const { rows } = await query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE is_active = TRUE) as total_users,
        (SELECT COUNT(*) FROM performers WHERE is_streaming = TRUE) as active_performers,
        (SELECT COUNT(*) FROM djs WHERE is_streaming = TRUE AND is_approved = TRUE) as active_djs,
        (SELECT COUNT(*) FROM rooms WHERE is_live = TRUE) as live_rooms,
        (SELECT COALESCE(SUM(current_viewer_count), 0) FROM rooms WHERE is_live = TRUE) as total_viewers,
        (SELECT COALESCE(SUM(gross_amount), 0) FROM transactions WHERE status = 'completed' AND created_at >= CURRENT_DATE) as today_revenue,
        (SELECT COALESCE(SUM(gross_amount), 0) FROM transactions WHERE status = 'completed' AND created_at >= DATE_TRUNC('week', CURRENT_DATE)) as week_revenue,
        (SELECT COALESCE(SUM(gross_amount), 0) FROM transactions WHERE status = 'completed' AND created_at >= DATE_TRUNC('month', CURRENT_DATE)) as month_revenue,
        (SELECT COUNT(*) FROM transactions WHERE status = 'completed' AND created_at >= CURRENT_DATE) as today_transactions,
        (SELECT COUNT(*) FROM users WHERE created_at >= CURRENT_DATE) as new_users_today
    `);

    return rows[0];
  }

  /**
   * Get revenue breakdown by type
   */
  async getRevenueBreakdown(period = 'month') {
    let dateFilter;
    switch (period) {
      case 'day':
        dateFilter = "created_at >= CURRENT_DATE";
        break;
      case 'week':
        dateFilter = "created_at >= DATE_TRUNC('week', CURRENT_DATE)";
        break;
      case 'month':
        dateFilter = "created_at >= DATE_TRUNC('month', CURRENT_DATE)";
        break;
      case 'year':
        dateFilter = "created_at >= DATE_TRUNC('year', CURRENT_DATE)";
        break;
      default:
        dateFilter = "1=1";
    }

    const { rows } = await query(`
      SELECT
        type,
        COUNT(*) as count,
        COALESCE(SUM(gross_amount), 0) as total_gross,
        COALESCE(SUM(platform_fee), 0) as total_platform_fee,
        COALESCE(SUM(performer_amount), 0) as total_performer_payout,
        COALESCE(SUM(dj_amount), 0) as total_dj_payout
      FROM transactions
      WHERE status = 'completed' AND ${dateFilter}
      GROUP BY type
      ORDER BY total_gross DESC
    `);

    return rows;
  }

  /**
   * Get top performers by earnings
   */
  async getTopPerformers(limit = 10, period = 'month') {
    let dateFilter;
    switch (period) {
      case 'week':
        dateFilter = "t.created_at >= DATE_TRUNC('week', CURRENT_DATE)";
        break;
      case 'month':
        dateFilter = "t.created_at >= DATE_TRUNC('month', CURRENT_DATE)";
        break;
      case 'year':
        dateFilter = "t.created_at >= DATE_TRUNC('year', CURRENT_DATE)";
        break;
      default:
        dateFilter = "1=1";
    }

    const { rows } = await query(`
      SELECT
        p.id,
        p.stage_name,
        p.profile_image_url,
        p.follower_count,
        COALESCE(SUM(t.performer_amount), 0) as period_earnings,
        COUNT(t.id) as transaction_count
      FROM performers p
      LEFT JOIN transactions t ON t.performer_id = p.id AND t.status = 'completed' AND ${dateFilter}
      GROUP BY p.id
      ORDER BY period_earnings DESC
      LIMIT $1
    `, [limit]);

    return rows;
  }

  /**
   * Get top DJs by earnings
   */
  async getTopDJs(limit = 10, period = 'month') {
    let dateFilter;
    switch (period) {
      case 'week':
        dateFilter = "t.created_at >= DATE_TRUNC('week', CURRENT_DATE)";
        break;
      case 'month':
        dateFilter = "t.created_at >= DATE_TRUNC('month', CURRENT_DATE)";
        break;
      default:
        dateFilter = "1=1";
    }

    const { rows } = await query(`
      SELECT
        d.id,
        d.artist_name,
        d.profile_image_url,
        d.follower_count,
        d.rating,
        COALESCE(SUM(t.dj_amount), 0) as period_earnings,
        COUNT(t.id) as transaction_count
      FROM djs d
      LEFT JOIN transactions t ON t.dj_id = d.id AND t.status = 'completed' AND ${dateFilter}
      WHERE d.is_approved = TRUE
      GROUP BY d.id
      ORDER BY period_earnings DESC
      LIMIT $1
    `, [limit]);

    return rows;
  }

  /**
   * Get user growth statistics
   */
  async getUserGrowth(days = 30) {
    const { rows } = await query(`
      SELECT
        DATE(created_at) as date,
        COUNT(*) as new_users,
        COUNT(*) FILTER (WHERE role = 'performer') as new_performers,
        COUNT(*) FILTER (WHERE role = 'dj') as new_djs
      FROM users
      WHERE created_at >= CURRENT_DATE - INTERVAL '${days} days'
      GROUP BY DATE(created_at)
      ORDER BY date
    `);

    return rows;
  }

  /**
   * Get streaming statistics
   */
  async getStreamingStats(period = 'week') {
    let dateFilter;
    switch (period) {
      case 'day':
        dateFilter = "started_at >= CURRENT_DATE";
        break;
      case 'week':
        dateFilter = "started_at >= DATE_TRUNC('week', CURRENT_DATE)";
        break;
      case 'month':
        dateFilter = "started_at >= DATE_TRUNC('month', CURRENT_DATE)";
        break;
      default:
        dateFilter = "1=1";
    }

    const { rows } = await query(`
      SELECT
        COUNT(*) as total_sessions,
        COALESCE(SUM(duration_seconds), 0) as total_duration_seconds,
        COALESCE(AVG(duration_seconds), 0) as avg_duration_seconds,
        COALESCE(MAX(peak_viewers), 0) as max_peak_viewers,
        COALESCE(AVG(peak_viewers), 0) as avg_peak_viewers,
        COALESCE(SUM(total_tips), 0) as total_tips
      FROM stream_sessions
      WHERE ${dateFilter}
    `);

    return rows[0];
  }

  /**
   * Get real-time platform snapshot
   */
  async getRealTimeSnapshot() {
    // Use platform's active tracking
    return {
      activeRooms: this.platform.activeRooms.size,
      activeConnections: this.platform.activeConnections.size,
      activeDJs: this.platform.activeDJs.size,
      audioBusStats: this.platform.controllers.audioBus.getStats(),
      obsInstances: this.platform.controllers.obs.getConnectedInstances().length
    };
  }

  /**
   * Get genre statistics
   */
  async getGenreStats() {
    const { rows } = await query(`
      SELECT
        unnest(genres) as genre,
        COUNT(DISTINCT id) as performer_count,
        COALESCE(SUM(follower_count), 0) as total_followers
      FROM performers
      WHERE genres IS NOT NULL AND array_length(genres, 1) > 0
      GROUP BY unnest(genres)
      ORDER BY performer_count DESC
      LIMIT 20
    `);

    return rows;
  }

  /**
   * Get tip statistics
   */
  async getTipStats(period = 'week') {
    let dateFilter;
    switch (period) {
      case 'day':
        dateFilter = "created_at >= CURRENT_DATE";
        break;
      case 'week':
        dateFilter = "created_at >= DATE_TRUNC('week', CURRENT_DATE)";
        break;
      case 'month':
        dateFilter = "created_at >= DATE_TRUNC('month', CURRENT_DATE)";
        break;
      default:
        dateFilter = "1=1";
    }

    const { rows } = await query(`
      SELECT
        COUNT(*) as total_tips,
        COALESCE(SUM(amount), 0) as total_amount,
        COALESCE(AVG(amount), 0) as avg_amount,
        COALESCE(MIN(amount), 0) as min_amount,
        COALESCE(MAX(amount), 0) as max_amount,
        COUNT(*) FILTER (WHERE is_anonymous = TRUE) as anonymous_tips
      FROM tips
      WHERE ${dateFilter}
    `);

    return rows[0];
  }

  /**
   * Get subscription statistics
   */
  async getSubscriptionStats() {
    const { rows } = await query(`
      SELECT
        tier,
        COUNT(*) FILTER (WHERE status = 'active') as active_count,
        COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled_count,
        COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE - INTERVAL '30 days') as new_last_30_days,
        COALESCE(SUM(price_monthly) FILTER (WHERE status = 'active'), 0) as monthly_revenue
      FROM subscriptions
      GROUP BY tier
    `);

    return rows;
  }

  /**
   * Get retention metrics
   */
  async getRetentionMetrics() {
    const { rows } = await query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE last_login_at >= CURRENT_DATE - INTERVAL '1 day') as dau,
        (SELECT COUNT(*) FROM users WHERE last_login_at >= CURRENT_DATE - INTERVAL '7 days') as wau,
        (SELECT COUNT(*) FROM users WHERE last_login_at >= CURRENT_DATE - INTERVAL '30 days') as mau,
        (SELECT COUNT(*) FROM users WHERE created_at >= CURRENT_DATE - INTERVAL '7 days') as new_users_7d,
        (
          SELECT COUNT(*) FROM users
          WHERE created_at >= CURRENT_DATE - INTERVAL '14 days'
            AND created_at < CURRENT_DATE - INTERVAL '7 days'
            AND last_login_at >= CURRENT_DATE - INTERVAL '7 days'
        ) as week1_retention
    `);

    return rows[0];
  }
}

module.exports = StatsController;
