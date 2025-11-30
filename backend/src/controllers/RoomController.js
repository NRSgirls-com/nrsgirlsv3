/**
 * RoomController
 * Handles streaming rooms and viewer management
 */

const { query, withTransaction } = require('../config/database');

class RoomController {
  constructor(platform) {
    this.platform = platform;
  }

  /**
   * Create a new room
   */
  async createRoom(data) {
    const {
      name,
      description,
      type = 'solo',
      performerId,
      djId,
      isPrivate = false,
      password,
      maxViewers = 1000,
      tipGoal,
      tipGoalDescription,
      scheduledStartTime,
      tags = []
    } = data;

    const passwordHash = password
      ? require('bcryptjs').hashSync(password, 10)
      : null;

    const { rows } = await query(
      `INSERT INTO rooms (
        name, description, type, performer_id, dj_id, is_private, password_hash,
        max_viewers, tip_goal, tip_goal_description, scheduled_start_time, tags
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        name, description, type, performerId, djId, isPrivate, passwordHash,
        maxViewers, tipGoal, tipGoalDescription, scheduledStartTime, tags
      ]
    );

    return rows[0];
  }

  /**
   * Get room by ID
   */
  async getRoom(roomId) {
    const { rows } = await query(
      `SELECT r.*,
        p.stage_name as performer_name,
        p.profile_image_url as performer_image,
        d.artist_name as dj_name,
        d.profile_image_url as dj_image
       FROM rooms r
       LEFT JOIN performers p ON r.performer_id = p.id
       LEFT JOIN djs d ON r.dj_id = d.id
       WHERE r.id = $1`,
      [roomId]
    );

    if (rows.length === 0) {
      throw new Error('Room not found');
    }

    return rows[0];
  }

  /**
   * Get live rooms
   */
  async getLiveRooms(options = {}) {
    const { limit = 20, offset = 0, type, tags } = options;

    let whereClause = 'r.is_live = TRUE';
    const values = [];
    let paramCount = 1;

    if (type) {
      whereClause += ` AND r.type = $${paramCount}`;
      values.push(type);
      paramCount++;
    }

    if (tags && tags.length > 0) {
      whereClause += ` AND r.tags && $${paramCount}`;
      values.push(tags);
      paramCount++;
    }

    values.push(limit, offset);

    const { rows } = await query(
      `SELECT r.*,
        p.stage_name as performer_name,
        p.profile_image_url as performer_image,
        d.artist_name as dj_name
       FROM rooms r
       LEFT JOIN performers p ON r.performer_id = p.id
       LEFT JOIN djs d ON r.dj_id = d.id
       WHERE ${whereClause}
       ORDER BY r.current_viewer_count DESC
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
      values
    );

    return rows;
  }

  /**
   * Join room
   */
  async joinRoom(roomId, userId, password = null) {
    const room = await this.getRoom(roomId);

    // Check if room is private
    if (room.is_private && room.password_hash) {
      if (!password) {
        throw new Error('Password required');
      }
      const bcrypt = require('bcryptjs');
      if (!bcrypt.compareSync(password, room.password_hash)) {
        throw new Error('Invalid password');
      }
    }

    // Check viewer limit
    if (room.current_viewer_count >= room.max_viewers) {
      throw new Error('Room is full');
    }

    // Increment viewer count
    await query(
      `UPDATE rooms SET current_viewer_count = current_viewer_count + 1 WHERE id = $1`,
      [roomId]
    );

    // Track in platform
    let roomData = this.platform.activeRooms.get(roomId);
    if (!roomData) {
      roomData = { viewers: new Set() };
      this.platform.activeRooms.set(roomId, roomData);
    }
    roomData.viewers.add(userId);

    return {
      room,
      viewerCount: room.current_viewer_count + 1
    };
  }

  /**
   * Leave room
   */
  async leaveRoom(roomId, userId) {
    await query(
      `UPDATE rooms SET current_viewer_count = GREATEST(current_viewer_count - 1, 0) WHERE id = $1`,
      [roomId]
    );

    // Update platform tracking
    const roomData = this.platform.activeRooms.get(roomId);
    if (roomData) {
      roomData.viewers.delete(userId);
      if (roomData.viewers.size === 0) {
        this.platform.activeRooms.delete(roomId);
      }
    }

    return { success: true };
  }

  /**
   * Update room
   */
  async updateRoom(roomId, data) {
    const updates = [];
    const values = [];
    let paramCount = 1;

    const allowedFields = [
      'name', 'description', 'is_private', 'max_viewers',
      'tip_goal', 'tip_goal_description', 'chat_enabled', 'tags', 'thumbnail_url'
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

    values.push(roomId);
    const { rows } = await query(
      `UPDATE rooms SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    return rows[0];
  }

  /**
   * Start room (go live)
   */
  async startRoom(roomId) {
    const { rows } = await query(
      `UPDATE rooms SET is_live = TRUE, stream_started_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      [roomId]
    );

    if (rows.length === 0) {
      throw new Error('Room not found');
    }

    const room = rows[0];

    // Create stream session
    await query(
      `INSERT INTO stream_sessions (room_id, performer_id, dj_id, started_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP)`,
      [roomId, room.performer_id, room.dj_id]
    );

    // Broadcast start event
    this.platform.broadcastToRoom(roomId, 'room:started', {
      roomId,
      timestamp: Date.now()
    });

    return room;
  }

  /**
   * Stop room (end stream)
   */
  async stopRoom(roomId) {
    return withTransaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE rooms SET is_live = FALSE, stream_ended_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [roomId]
      );

      if (rows.length === 0) {
        throw new Error('Room not found');
      }

      // Update stream session
      await client.query(
        `UPDATE stream_sessions
         SET ended_at = CURRENT_TIMESTAMP,
             duration_seconds = EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - started_at)),
             total_unique_viewers = $1
         WHERE room_id = $2 AND ended_at IS NULL`,
        [rows[0].total_unique_viewers, roomId]
      );

      // Broadcast end event
      this.platform.broadcastToRoom(roomId, 'room:ended', {
        roomId,
        timestamp: Date.now()
      });

      return rows[0];
    });
  }

  /**
   * Get room chat messages
   */
  async getMessages(roomId, options = {}) {
    const { limit = 50, before } = options;

    let whereClause = 'room_id = $1 AND is_deleted = FALSE';
    const values = [roomId];
    let paramCount = 2;

    if (before) {
      whereClause += ` AND created_at < $${paramCount}`;
      values.push(before);
      paramCount++;
    }

    values.push(limit);

    const { rows } = await query(
      `SELECT cm.*, u.username, u.display_name, u.avatar_url
       FROM chat_messages cm
       JOIN users u ON cm.user_id = u.id
       WHERE ${whereClause}
       ORDER BY cm.created_at DESC
       LIMIT $${paramCount}`,
      values
    );

    return rows.reverse();
  }

  /**
   * Send chat message
   */
  async sendMessage(roomId, userId, message, messageType = 'text') {
    const { rows } = await query(
      `INSERT INTO chat_messages (room_id, user_id, message, message_type)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [roomId, userId, message, messageType]
    );

    // Get user info for broadcast
    const { rows: users } = await query(
      'SELECT username, display_name, avatar_url FROM users WHERE id = $1',
      [userId]
    );

    const fullMessage = {
      ...rows[0],
      ...users[0]
    };

    // Broadcast to room
    this.platform.broadcastToRoom(roomId, 'chat:message', fullMessage);

    return fullMessage;
  }

  /**
   * Delete chat message
   */
  async deleteMessage(messageId, deletedBy) {
    await query(
      `UPDATE chat_messages SET is_deleted = TRUE, deleted_by = $1, deleted_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [deletedBy, messageId]
    );
    return { success: true };
  }

  /**
   * Get room statistics
   */
  async getRoomStats(roomId) {
    const { rows } = await query(
      `SELECT
        r.current_viewer_count,
        r.total_tips_received,
        r.current_tip_total,
        r.tip_goal,
        (SELECT COUNT(*) FROM chat_messages WHERE room_id = $1) as total_messages,
        (SELECT COUNT(*) FROM tips WHERE room_id = $1) as total_tip_count,
        CASE WHEN r.stream_started_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (COALESCE(r.stream_ended_at, CURRENT_TIMESTAMP) - r.stream_started_at))
          ELSE 0 END as stream_duration_seconds
       FROM rooms r WHERE r.id = $1`,
      [roomId]
    );

    return rows[0];
  }

  /**
   * Get scheduled rooms
   */
  async getScheduledRooms(options = {}) {
    const { limit = 20, offset = 0 } = options;

    const { rows } = await query(
      `SELECT r.*,
        p.stage_name as performer_name,
        p.profile_image_url as performer_image
       FROM rooms r
       LEFT JOIN performers p ON r.performer_id = p.id
       WHERE r.scheduled_start_time IS NOT NULL
         AND r.scheduled_start_time > CURRENT_TIMESTAMP
         AND r.is_live = FALSE
       ORDER BY r.scheduled_start_time ASC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    return rows;
  }
}

module.exports = RoomController;
