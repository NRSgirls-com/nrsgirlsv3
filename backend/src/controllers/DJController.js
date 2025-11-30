/**
 * DJController
 * Handles DJ profiles, demo submissions, and streaming
 */

const { query, withTransaction } = require('../config/database');
const crypto = require('crypto');

class DJController {
  constructor(platform) {
    this.platform = platform;
  }

  /**
   * Submit DJ application with demo
   */
  async submitApplication(userId, data) {
    const {
      artistName,
      bio,
      genres = [],
      sampleMixUrl,
      socialLinks = {},
      equipmentList,
      yearsExperience = 0
    } = data;

    return withTransaction(async (client) => {
      // Generate stream key (inactive until approved)
      const streamKey = crypto.randomBytes(32).toString('hex');

      // Create DJ profile
      const { rows: djs } = await client.query(
        `INSERT INTO djs (
          user_id, artist_name, bio, genres, sample_mix_url,
          social_links, equipment_list, years_experience, stream_key
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
          userId, artistName, bio, genres, sampleMixUrl,
          JSON.stringify(socialLinks), equipmentList, yearsExperience, streamKey
        ]
      );

      const dj = djs[0];

      // Create demo submission record
      await client.query(
        `INSERT INTO dj_demos (dj_id, user_id, title, audio_url, genres, status)
         VALUES ($1, $2, $3, $4, $5, 'pending')`,
        [dj.id, userId, `${artistName} - Demo Mix`, sampleMixUrl, genres]
      );

      return dj;
    });
  }

  /**
   * Create DJ profile (admin can create directly)
   */
  async createDJProfile(userId, data, approvedBy = null) {
    const {
      artistName,
      bio,
      genres = [],
      socialLinks = {},
      equipmentList,
      yearsExperience = 0,
      isApproved = false
    } = data;

    const streamKey = crypto.randomBytes(32).toString('hex');

    const { rows } = await query(
      `INSERT INTO djs (
        user_id, artist_name, bio, genres, social_links, equipment_list,
        years_experience, stream_key, is_approved, approved_by, approval_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        userId, artistName, bio, genres, JSON.stringify(socialLinks),
        equipmentList, yearsExperience, streamKey, isApproved,
        approvedBy, isApproved ? new Date() : null
      ]
    );

    if (isApproved) {
      await query('UPDATE users SET role = $1 WHERE id = $2', ['dj', userId]);
    }

    return rows[0];
  }

  /**
   * Get DJ profile
   */
  async getProfile(djId) {
    const { rows } = await query(
      `SELECT d.*, u.username, u.display_name, u.avatar_url
       FROM djs d
       JOIN users u ON d.user_id = u.id
       WHERE d.id = $1`,
      [djId]
    );

    if (rows.length === 0) {
      throw new Error('DJ not found');
    }

    return rows[0];
  }

  /**
   * Get DJ by user ID
   */
  async getProfileByUserId(userId) {
    const { rows } = await query(
      'SELECT * FROM djs WHERE user_id = $1',
      [userId]
    );
    return rows[0] || null;
  }

  /**
   * Update DJ profile
   */
  async updateProfile(djId, data) {
    const updates = [];
    const values = [];
    let paramCount = 1;

    const allowedFields = [
      'artist_name', 'bio', 'profile_image_url', 'genres',
      'social_links', 'equipment_list', 'years_experience'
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

    values.push(djId);
    const { rows } = await query(
      `UPDATE djs SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    return rows[0];
  }

  /**
   * Approve DJ application
   */
  async approveApplication(djId, adminId, notes = null) {
    return withTransaction(async (client) => {
      const { rows: djs } = await client.query(
        `UPDATE djs SET
          is_approved = TRUE,
          approval_date = CURRENT_TIMESTAMP,
          approved_by = $1
         WHERE id = $2
         RETURNING *`,
        [adminId, djId]
      );

      if (djs.length === 0) {
        throw new Error('DJ not found');
      }

      const dj = djs[0];

      // Update user role
      await client.query('UPDATE users SET role = $1 WHERE id = $2', ['dj', dj.user_id]);

      // Update demo status
      await client.query(
        `UPDATE dj_demos SET status = 'approved', reviewer_id = $1, reviewed_at = CURRENT_TIMESTAMP
         WHERE dj_id = $2 AND status = 'pending'`,
        [adminId, djId]
      );

      return dj;
    });
  }

  /**
   * Reject DJ application
   */
  async rejectApplication(djId, adminId, reason) {
    return withTransaction(async (client) => {
      await client.query(
        `UPDATE djs SET rejection_reason = $1 WHERE id = $2`,
        [reason, djId]
      );

      await client.query(
        `UPDATE dj_demos SET
          status = 'rejected',
          reviewer_id = $1,
          review_notes = $2,
          reviewed_at = CURRENT_TIMESTAMP
         WHERE dj_id = $3 AND status = 'pending'`,
        [adminId, reason, djId]
      );

      return { success: true };
    });
  }

  /**
   * Get pending DJ applications
   */
  async getPendingApplications(options = {}) {
    const { limit = 50, offset = 0 } = options;

    const { rows } = await query(
      `SELECT d.*, u.email, u.username, dd.audio_url as demo_url, dd.created_at as submitted_at
       FROM djs d
       JOIN users u ON d.user_id = u.id
       LEFT JOIN dj_demos dd ON dd.dj_id = d.id
       WHERE d.is_approved = FALSE AND d.rejection_reason IS NULL
       ORDER BY d.created_at ASC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    return rows;
  }

  /**
   * Get active (streaming) DJs
   */
  async getActiveDJs(options = {}) {
    const { limit = 20, offset = 0, genre } = options;

    let whereClause = 'd.is_streaming = TRUE AND d.is_approved = TRUE';
    const values = [];
    let paramCount = 1;

    if (genre) {
      whereClause += ` AND $${paramCount} = ANY(d.genres)`;
      values.push(genre);
      paramCount++;
    }

    values.push(limit, offset);

    const { rows } = await query(
      `SELECT d.*, u.username, u.display_name, r.id as room_id,
              r.current_viewer_count, r.name as room_name
       FROM djs d
       JOIN users u ON d.user_id = u.id
       LEFT JOIN rooms r ON r.dj_id = d.id AND r.is_live = TRUE
       WHERE ${whereClause}
       ORDER BY r.current_viewer_count DESC NULLS LAST
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
      values
    );

    return rows;
  }

  /**
   * Register DJ slot in audio bus
   */
  async registerDJSlot(djId, genre) {
    return this.platform.controllers.audioBus.registerDJSlot(djId, genre);
  }

  /**
   * Start DJ streaming
   */
  async startStreaming(djId, roomData = {}) {
    return withTransaction(async (client) => {
      // Verify DJ is approved
      const { rows: djs } = await client.query(
        'SELECT is_approved FROM djs WHERE id = $1',
        [djId]
      );

      if (djs.length === 0 || !djs[0].is_approved) {
        throw new Error('DJ not approved for streaming');
      }

      // Create room
      const { rows: rooms } = await client.query(
        `INSERT INTO rooms (name, type, dj_id, is_live, stream_started_at)
         VALUES ($1, 'dj_session', $2, TRUE, CURRENT_TIMESTAMP)
         RETURNING *`,
        [roomData.name || 'DJ Session', djId]
      );

      const room = rooms[0];

      // Update DJ status
      await client.query(
        `UPDATE djs SET is_streaming = TRUE, current_room_id = $1 WHERE id = $2`,
        [room.id, djId]
      );

      // Create stream session
      await client.query(
        `INSERT INTO stream_sessions (room_id, dj_id, started_at) VALUES ($1, $2, CURRENT_TIMESTAMP)`,
        [room.id, djId]
      );

      return room;
    });
  }

  /**
   * Stop DJ streaming
   */
  async stopStreaming(djId) {
    return withTransaction(async (client) => {
      const { rows: djs } = await client.query(
        'SELECT current_room_id FROM djs WHERE id = $1',
        [djId]
      );

      if (djs.length === 0) {
        throw new Error('DJ not found');
      }

      const roomId = djs[0].current_room_id;

      if (roomId) {
        await client.query(
          `UPDATE rooms SET is_live = FALSE, stream_ended_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [roomId]
        );

        await client.query(
          `UPDATE stream_sessions
           SET ended_at = CURRENT_TIMESTAMP,
               duration_seconds = EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - started_at))
           WHERE room_id = $1 AND ended_at IS NULL`,
          [roomId]
        );
      }

      await client.query(
        `UPDATE djs SET is_streaming = FALSE, current_room_id = NULL WHERE id = $1`,
        [djId]
      );

      return { success: true };
    });
  }

  /**
   * Verify DJ stream key
   */
  async verifyStreamKey(djId, streamKey) {
    const { rows } = await query(
      'SELECT id FROM djs WHERE id = $1 AND stream_key = $2 AND is_approved = TRUE',
      [djId, streamKey]
    );
    return rows.length > 0;
  }

  /**
   * Get DJ earnings
   */
  async getEarnings(djId, options = {}) {
    const { startDate, endDate } = options;

    let whereClause = 'dj_id = $1 AND status = $2';
    const values = [djId, 'completed'];
    let paramCount = 3;

    if (startDate) {
      whereClause += ` AND created_at >= $${paramCount}`;
      values.push(startDate);
      paramCount++;
    }

    if (endDate) {
      whereClause += ` AND created_at <= $${paramCount}`;
      values.push(endDate);
    }

    const { rows } = await query(
      `SELECT
        DATE_TRUNC('day', created_at) as date,
        COUNT(*) as transaction_count,
        SUM(dj_amount) as earnings
       FROM transactions
       WHERE ${whereClause}
       GROUP BY DATE_TRUNC('day', created_at)
       ORDER BY date DESC`,
      values
    );

    return rows;
  }

  /**
   * Submit new demo
   */
  async submitDemo(djId, data) {
    const { title, description, audioUrl, genres = [], bpm } = data;

    const { rows } = await query(
      `INSERT INTO dj_demos (dj_id, user_id, title, description, audio_url, genres, bpm, status)
       SELECT $1, user_id, $2, $3, $4, $5, $6, 'pending'
       FROM djs WHERE id = $1
       RETURNING *`,
      [djId, title, description, audioUrl, genres, bpm]
    );

    return rows[0];
  }

  /**
   * Get DJ's demos
   */
  async getDemos(djId) {
    const { rows } = await query(
      `SELECT * FROM dj_demos WHERE dj_id = $1 ORDER BY created_at DESC`,
      [djId]
    );
    return rows;
  }

  /**
   * Follow DJ
   */
  async follow(userId, djId) {
    await query(
      `INSERT INTO follows (follower_id, dj_id)
       VALUES ($1, $2)
       ON CONFLICT (follower_id, dj_id) DO NOTHING`,
      [userId, djId]
    );

    await query(
      `UPDATE djs
       SET follower_count = (SELECT COUNT(*) FROM follows WHERE dj_id = $1)
       WHERE id = $1`,
      [djId]
    );

    return { success: true };
  }

  /**
   * Unfollow DJ
   */
  async unfollow(userId, djId) {
    await query(
      'DELETE FROM follows WHERE follower_id = $1 AND dj_id = $2',
      [userId, djId]
    );

    await query(
      `UPDATE djs
       SET follower_count = (SELECT COUNT(*) FROM follows WHERE dj_id = $1)
       WHERE id = $1`,
      [djId]
    );

    return { success: true };
  }

  /**
   * Search DJs
   */
  async search(searchQuery, options = {}) {
    const { limit = 20, offset = 0, genres = [] } = options;

    let whereClause = `
      d.is_approved = TRUE AND
      (d.artist_name ILIKE $1 OR u.username ILIKE $1)
    `;
    const values = [`%${searchQuery}%`];
    let paramCount = 2;

    if (genres.length > 0) {
      whereClause += ` AND d.genres && $${paramCount}`;
      values.push(genres);
      paramCount++;
    }

    values.push(limit, offset);

    const { rows } = await query(
      `SELECT d.*, u.username, u.display_name
       FROM djs d
       JOIN users u ON d.user_id = u.id
       WHERE ${whereClause}
       ORDER BY d.follower_count DESC
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
      values
    );

    return rows;
  }
}

module.exports = DJController;
