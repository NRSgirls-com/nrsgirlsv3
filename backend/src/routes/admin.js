/**
 * Admin Routes
 * /api/admin/*
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { authenticate, isAdmin } = require('../middleware/auth');
const { query } = require('../config/database');

const router = express.Router();

// All admin routes require authentication and admin role
router.use(authenticate, isAdmin);

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * GET /api/admin/stats
 * Get platform statistics
 */
router.get('/stats', async (req, res, next) => {
  try {
    const controller = req.app.get('platform').controllers.stats;
    const stats = await controller.getPlatformStats();
    res.json({ stats });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/stats/revenue
 * Get revenue breakdown
 */
router.get('/stats/revenue', async (req, res, next) => {
  try {
    const { period = 'month' } = req.query;
    const controller = req.app.get('platform').controllers.stats;
    const breakdown = await controller.getRevenueBreakdown(period);
    res.json({ breakdown });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/stats/streaming
 * Get streaming statistics
 */
router.get('/stats/streaming', async (req, res, next) => {
  try {
    const { period = 'week' } = req.query;
    const controller = req.app.get('platform').controllers.stats;
    const stats = await controller.getStreamingStats(period);
    res.json({ stats });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/stats/realtime
 * Get real-time platform snapshot
 */
router.get('/stats/realtime', async (req, res, next) => {
  try {
    const controller = req.app.get('platform').controllers.stats;
    const snapshot = await controller.getRealTimeSnapshot();
    res.json({ snapshot });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/stats/top-performers
 * Get top performers
 */
router.get('/stats/top-performers', async (req, res, next) => {
  try {
    const { limit = 10, period = 'month' } = req.query;
    const controller = req.app.get('platform').controllers.stats;
    const performers = await controller.getTopPerformers(parseInt(limit), period);
    res.json({ performers });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/stats/top-djs
 * Get top DJs
 */
router.get('/stats/top-djs', async (req, res, next) => {
  try {
    const { limit = 10, period = 'month' } = req.query;
    const controller = req.app.get('platform').controllers.stats;
    const djs = await controller.getTopDJs(parseInt(limit), period);
    res.json({ djs });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/users
 * List all users
 */
router.get('/users', async (req, res, next) => {
  try {
    const { limit = 50, offset = 0, role, search } = req.query;

    let whereClause = '1=1';
    const values = [];
    let paramCount = 1;

    if (role) {
      whereClause += ` AND role = $${paramCount}`;
      values.push(role);
      paramCount++;
    }

    if (search) {
      whereClause += ` AND (email ILIKE $${paramCount} OR username ILIKE $${paramCount})`;
      values.push(`%${search}%`);
      paramCount++;
    }

    values.push(limit, offset);

    const { rows } = await query(
      `SELECT id, email, username, display_name, role, is_active, is_verified, created_at, last_login_at
       FROM users
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
      values
    );

    const { rows: countRows } = await query(
      `SELECT COUNT(*) as total FROM users WHERE ${whereClause}`,
      values.slice(0, -2)
    );

    res.json({
      users: rows,
      total: parseInt(countRows[0].total),
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/users/:id
 * Get user details
 */
router.get('/users/:id',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const { rows } = await query(
        `SELECT u.*,
                p.id as performer_id, p.stage_name, p.total_earnings as performer_earnings,
                d.id as dj_id, d.artist_name, d.is_approved as dj_approved, d.total_earnings as dj_earnings,
                (SELECT COUNT(*) FROM transactions WHERE sender_id = u.id) as transactions_sent,
                (SELECT COUNT(*) FROM transactions WHERE recipient_id = u.id) as transactions_received
         FROM users u
         LEFT JOIN performers p ON p.user_id = u.id
         LEFT JOIN djs d ON d.user_id = u.id
         WHERE u.id = $1`,
        [req.params.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({ user: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/admin/users/:id
 * Update user (admin actions)
 */
router.put('/users/:id',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const { role, isActive, isVerified } = req.body;
      const updates = [];
      const values = [];
      let paramCount = 1;

      if (role !== undefined) {
        updates.push(`role = $${paramCount}`);
        values.push(role);
        paramCount++;
      }

      if (isActive !== undefined) {
        updates.push(`is_active = $${paramCount}`);
        values.push(isActive);
        paramCount++;
      }

      if (isVerified !== undefined) {
        updates.push(`is_verified = $${paramCount}`);
        values.push(isVerified);
        paramCount++;
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
      }

      values.push(req.params.id);
      const { rows } = await query(
        `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
        values
      );

      res.json({ user: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/transactions
 * List all transactions
 */
router.get('/transactions', async (req, res, next) => {
  try {
    const { limit = 50, offset = 0, type, status, startDate, endDate } = req.query;

    let whereClause = '1=1';
    const values = [];
    let paramCount = 1;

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

    values.push(limit, offset);

    const { rows } = await query(
      `SELECT t.*, u.email as sender_email, u.username as sender_username
       FROM transactions t
       LEFT JOIN users u ON t.sender_id = u.id
       WHERE ${whereClause}
       ORDER BY t.created_at DESC
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
      values
    );

    res.json({ transactions: rows });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/admin/performers/:id/featured
 * Set performer featured status
 */
router.put('/performers/:id/featured',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const { featured } = req.body;
      const { rows } = await query(
        'UPDATE performers SET is_featured = $1 WHERE id = $2 RETURNING *',
        [featured, req.params.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ error: 'Performer not found' });
      }

      res.json({ performer: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/settings
 * Get platform settings
 */
router.get('/settings', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM platform_settings ORDER BY key');
    res.json({ settings: rows });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/admin/settings/:key
 * Update platform setting
 */
router.put('/settings/:key', async (req, res, next) => {
  try {
    const { value } = req.body;
    const { rows } = await query(
      `UPDATE platform_settings SET value = $1, updated_by = $2 WHERE key = $3 RETURNING *`,
      [JSON.stringify(value), req.user.id, req.params.key]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Setting not found' });
    }

    res.json({ setting: rows[0] });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/age-verifications
 * List age verifications pending review
 */
router.get('/age-verifications', async (req, res, next) => {
  try {
    const { status = 'pending', limit = 50, offset = 0 } = req.query;

    const { rows } = await query(
      `SELECT av.*, u.email, u.username
       FROM age_verification_records av
       JOIN users u ON av.user_id = u.id
       WHERE av.verified_by = 'self_declaration'
       ORDER BY av.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({ verifications: rows });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/admin/age-verifications/:id
 * Approve/reject age verification
 */
router.put('/age-verifications/:id',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const { approved, notes } = req.body;

      const { rows } = await query(
        `UPDATE age_verification_records
         SET is_valid = $1, verified_by = $2, notes = $3
         WHERE id = $4 RETURNING *`,
        [approved, req.user.id, notes, req.params.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ error: 'Verification not found' });
      }

      res.json({ verification: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
