/**
 * PerformerController
 * Handles performer profiles, streaming, and management
 */

const { query, withTransaction } = require('../config/database');
const crypto = require('crypto');

class PerformerController {
  constructor(platform) {
    this.platform = platform;
  }

  /**
   * Create performer profile
   */
  async createProfile(userId, data) {
    const {
      stageName,
      bio,
      genres = [],
      isAnonymous = false,
      anonymitySettings = {},
      privacyLevel = 'public',
      tipMinimum = 1.00
    } = data;

    // Generate unique stream key
    const streamKey = crypto.randomBytes(32).toString('hex');

    const { rows } = await query(
      `INSERT INTO performers (
        user_id, stage_name, bio, genres, is_anonymous,
        anonymity_settings, privacy_level, tip_minimum, stream_key
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        userId, stageName, bio, genres, isAnonymous,
        JSON.stringify(anonymitySettings), privacyLevel, tipMinimum, streamKey
      ]
    );

    // Update user role
    await query('UPDATE users SET role = $1 WHERE id = $2', ['performer', userId]);

    return rows[0];
  }

  /**
   * Get performer profile
   */
  async getProfile(performerId) {
    const { rows } = await query(
      `SELECT p.*, u.username, u.display_name, u.avatar_url,
              COUNT(DISTINCT f.id) as follower_count
       FROM performers p
       JOIN users u ON p.user_id = u.id
       LEFT JOIN follows f ON f.performer_id = p.id
       WHERE p.id = $1
       GROUP BY p.id, u.id`,
      [performerId]
    );

    if (rows.length === 0) {
      throw new Error('Performer not found');
    }

    return rows[0];
  }

  /**
   * Get performer by user ID
   */
  async getProfileByUserId(userId) {
    const { rows } = await query(
      'SELECT * FROM performers WHERE user_id = $1',
      [userId]
    );
    return rows[0] || null;
  }

  /**
   * Update performer profile
   */
  async updateProfile(performerId, data) {
    const updates = [];
    const values = [];
    let paramCount = 1;

    const allowedFields = [
      'stage_name', 'bio', 'profile_image_url', 'banner_image_url',
      'social_links', 'genres', 'is_anonymous', 'anonymity_settings',
      'privacy_level', 'tip_minimum', 'payout_schedule', 'minimum_payout'
    ];

    for (const [key, value] of Object.entries(data)) {
      const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      if (allowedFields.includes(snakeKey)) {
        updates.push(`${snakeKey} = $${paramCount}`);
        values.push(typeof value === 'object' ? JSON.stringify(value) : value);
        paramCount++;
      }
    }

    if (updates.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(performerId);
    const { rows } = await query(
      `UPDATE performers SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    return rows[0];
  }

  /**
   * Get all active (streaming) performers
   */
  async getActivePerformers(options = {}) {
    const { limit = 20, offset = 0, genre, sortBy = 'viewer_count' } = options;

    let whereClause = 'p.is_streaming = TRUE AND u.is_active = TRUE';
    const values = [];
    let paramCount = 1;

    if (genre) {
      whereClause += ` AND $${paramCount} = ANY(p.genres)`;
      values.push(genre);
      paramCount++;
    }

    const orderBy = sortBy === 'viewer_count'
      ? 'r.current_viewer_count DESC'
      : 'p.created_at DESC';

    values.push(limit, offset);

    const { rows } = await query(
      `SELECT p.*, u.username, u.display_name, r.id as room_id,
              r.current_viewer_count, r.name as room_name
       FROM performers p
       JOIN users u ON p.user_id = u.id
       LEFT JOIN rooms r ON r.performer_id = p.id AND r.is_live = TRUE
       WHERE ${whereClause}
       ORDER BY ${orderBy}
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
      values
    );

    return rows;
  }

  /**
   * Get featured performers
   */
  async getFeaturedPerformers(limit = 10) {
    const { rows } = await query(
      `SELECT p.*, u.username, u.display_name
       FROM performers p
       JOIN users u ON p.user_id = u.id
       WHERE p.is_featured = TRUE AND u.is_active = TRUE
       ORDER BY p.follower_count DESC
       LIMIT $1`,
      [limit]
    );
    return rows;
  }

  /**
   * Start streaming
   */
  async startStreaming(performerId, roomData) {
    return withTransaction(async (client) => {
      // Create or get room
      const { rows: rooms } = await client.query(
        `INSERT INTO rooms (name, type, performer_id, is_live, stream_started_at)
         VALUES ($1, $2, $3, TRUE, CURRENT_TIMESTAMP)
         RETURNING *`,
        [roomData.name || 'Live Stream', roomData.type || 'solo', performerId]
      );

      const room = rooms[0];

      // Update performer streaming status
      await client.query(
        `UPDATE performers SET is_streaming = TRUE, current_room_id = $1 WHERE id = $2`,
        [room.id, performerId]
      );

      // Create stream session
      await client.query(
        `INSERT INTO stream_sessions (room_id, performer_id, started_at) VALUES ($1, $2, CURRENT_TIMESTAMP)`,
        [room.id, performerId]
      );

      // Connect to audio bus
      await this.platform.controllers.audioBus.connectPerformer(performerId, room.type);

      return room;
    });
  }

  /**
   * Stop streaming
   */
  async stopStreaming(performerId) {
    return withTransaction(async (client) => {
      // Get current room
      const { rows: performers } = await client.query(
        'SELECT current_room_id FROM performers WHERE id = $1',
        [performerId]
      );

      if (performers.length === 0) {
        throw new Error('Performer not found');
      }

      const roomId = performers[0].current_room_id;

      if (roomId) {
        // Update room
        await client.query(
          `UPDATE rooms SET is_live = FALSE, stream_ended_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [roomId]
        );

        // Update stream session
        await client.query(
          `UPDATE stream_sessions
           SET ended_at = CURRENT_TIMESTAMP,
               duration_seconds = EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - started_at))
           WHERE room_id = $1 AND ended_at IS NULL`,
          [roomId]
        );
      }

      // Update performer
      await client.query(
        `UPDATE performers SET is_streaming = FALSE, current_room_id = NULL WHERE id = $1`,
        [performerId]
      );

      // Disconnect from audio bus
      await this.platform.controllers.audioBus.disconnectPerformer(performerId);

      // Notify via OBS controller
      this.platform.controllers.obs.onStreamStopped(performerId);

      return { success: true };
    });
  }

  /**
   * Get performer earnings
   */
  async getEarnings(performerId, options = {}) {
    const { startDate, endDate, groupBy = 'day' } = options;

    let whereClause = 'performer_id = $1 AND status = $2';
    const values = [performerId, 'completed'];
    let paramCount = 3;

    if (startDate) {
      whereClause += ` AND created_at >= $${paramCount}`;
      values.push(startDate);
      paramCount++;
    }

    if (endDate) {
      whereClause += ` AND created_at <= $${paramCount}`;
      values.push(endDate);
      paramCount++;
    }

    const groupByClause = groupBy === 'day'
      ? "DATE_TRUNC('day', created_at)"
      : groupBy === 'week'
        ? "DATE_TRUNC('week', created_at)"
        : "DATE_TRUNC('month', created_at)";

    const { rows } = await query(
      `SELECT ${groupByClause} as period,
              COUNT(*) as transaction_count,
              SUM(performer_amount) as total_earnings,
              SUM(gross_amount) as gross_amount
       FROM transactions
       WHERE ${whereClause}
       GROUP BY ${groupByClause}
       ORDER BY period DESC`,
      values
    );

    return rows;
  }

  /**
   * Get performer stats
   */
  async getStats(performerId) {
    const { rows } = await query(
      `SELECT
        (SELECT COUNT(*) FROM follows WHERE performer_id = $1) as follower_count,
        (SELECT COUNT(*) FROM subscriptions WHERE performer_id = $1 AND status = 'active') as subscriber_count,
        (SELECT COALESCE(SUM(performer_amount), 0) FROM transactions WHERE performer_id = $1 AND status = 'completed') as total_earnings,
        (SELECT COUNT(*) FROM tips WHERE performer_id = $1) as total_tips,
        (SELECT COUNT(*) FROM stream_sessions WHERE performer_id = $1) as total_streams,
        (SELECT COALESCE(SUM(duration_seconds), 0) FROM stream_sessions WHERE performer_id = $1) as total_stream_seconds
      `,
      [performerId]
    );

    return rows[0];
  }

  /**
   * Search performers
   */
  async search(searchQuery, options = {}) {
    const { limit = 20, offset = 0, genres = [] } = options;

    let whereClause = `
      u.is_active = TRUE AND
      (p.stage_name ILIKE $1 OR u.username ILIKE $1)
    `;
    const values = [`%${searchQuery}%`];
    let paramCount = 2;

    if (genres.length > 0) {
      whereClause += ` AND p.genres && $${paramCount}`;
      values.push(genres);
      paramCount++;
    }

    values.push(limit, offset);

    const { rows } = await query(
      `SELECT p.*, u.username, u.display_name, u.avatar_url
       FROM performers p
       JOIN users u ON p.user_id = u.id
       WHERE ${whereClause}
       ORDER BY p.follower_count DESC
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
      values
    );

    return rows;
  }

  /**
   * Follow performer
   */
  async follow(userId, performerId) {
    await query(
      `INSERT INTO follows (follower_id, performer_id)
       VALUES ($1, $2)
       ON CONFLICT (follower_id, performer_id) DO NOTHING`,
      [userId, performerId]
    );

    // Update follower count
    await query(
      `UPDATE performers
       SET follower_count = (SELECT COUNT(*) FROM follows WHERE performer_id = $1)
       WHERE id = $1`,
      [performerId]
    );

    return { success: true };
  }

  /**
   * Unfollow performer
   */
  async unfollow(userId, performerId) {
    await query(
      'DELETE FROM follows WHERE follower_id = $1 AND performer_id = $2',
      [userId, performerId]
    );

    // Update follower count
    await query(
      `UPDATE performers
       SET follower_count = (SELECT COUNT(*) FROM follows WHERE performer_id = $1)
       WHERE id = $1`,
      [performerId]
    );

    return { success: true };
  }

  /**
   * Get performer's followers
   */
  async getFollowers(performerId, options = {}) {
    const { limit = 50, offset = 0 } = options;

    const { rows } = await query(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, f.created_at as followed_at
       FROM follows f
       JOIN users u ON f.follower_id = u.id
       WHERE f.performer_id = $1
       ORDER BY f.created_at DESC
       LIMIT $2 OFFSET $3`,
      [performerId, limit, offset]
    );

    return rows;
  }
}

module.exports = PerformerController;
