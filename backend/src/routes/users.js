/**
 * User Routes
 * /api/users/*
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { query } = require('../config/database');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * GET /api/users/me
 * Get current user profile
 */
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.email, u.username, u.display_name, u.avatar_url, u.role,
              u.is_verified, u.created_at,
              p.id as performer_id, p.stage_name,
              d.id as dj_id, d.artist_name, d.is_approved as dj_approved
       FROM users u
       LEFT JOIN performers p ON p.user_id = u.id
       LEFT JOIN djs d ON d.user_id = u.id
       WHERE u.id = $1`,
      [req.user.id]
    );

    res.json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/users/me
 * Update current user profile
 */
router.put('/me',
  authenticate,
  [
    body('username').optional().isLength({ min: 3, max: 30 }).matches(/^[a-zA-Z0-9_]+$/),
    body('displayName').optional().isLength({ max: 100 }),
    body('avatarUrl').optional().isURL()
  ],
  validate,
  async (req, res, next) => {
    try {
      const { username, displayName, avatarUrl } = req.body;
      const updates = [];
      const values = [];
      let paramCount = 1;

      if (username !== undefined) {
        // Check if username is taken
        const existing = await query(
          'SELECT id FROM users WHERE username = $1 AND id != $2',
          [username.toLowerCase(), req.user.id]
        );
        if (existing.rows.length > 0) {
          return res.status(409).json({ error: 'Username already taken' });
        }
        updates.push(`username = $${paramCount}`);
        values.push(username.toLowerCase());
        paramCount++;
      }

      if (displayName !== undefined) {
        updates.push(`display_name = $${paramCount}`);
        values.push(displayName);
        paramCount++;
      }

      if (avatarUrl !== undefined) {
        updates.push(`avatar_url = $${paramCount}`);
        values.push(avatarUrl);
        paramCount++;
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
      }

      values.push(req.user.id);
      const { rows } = await query(
        `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING id, email, username, display_name, avatar_url, role`,
        values
      );

      res.json({ user: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/users/:id
 * Get public user profile
 */
router.get('/:id',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const { rows } = await query(
        `SELECT u.id, u.username, u.display_name, u.avatar_url, u.role, u.created_at,
                p.id as performer_id, p.stage_name, p.follower_count as performer_followers,
                d.id as dj_id, d.artist_name, d.follower_count as dj_followers
         FROM users u
         LEFT JOIN performers p ON p.user_id = u.id
         LEFT JOIN djs d ON d.user_id = u.id AND d.is_approved = TRUE
         WHERE u.id = $1 AND u.is_active = TRUE`,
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
 * GET /api/users/me/following
 * Get users/performers the current user follows
 */
router.get('/me/following', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT
        f.id, f.created_at as followed_at,
        p.id as performer_id, p.stage_name, p.profile_image_url as performer_image, p.is_streaming,
        d.id as dj_id, d.artist_name, d.profile_image_url as dj_image, d.is_streaming as dj_streaming
       FROM follows f
       LEFT JOIN performers p ON f.performer_id = p.id
       LEFT JOIN djs d ON f.dj_id = d.id
       WHERE f.follower_id = $1
       ORDER BY f.created_at DESC`,
      [req.user.id]
    );

    res.json({ following: rows });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/users/me/subscriptions
 * Get current user's subscriptions
 */
router.get('/me/subscriptions', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT s.*, p.stage_name, p.profile_image_url
       FROM subscriptions s
       JOIN performers p ON s.performer_id = p.id
       WHERE s.subscriber_id = $1
       ORDER BY s.created_at DESC`,
      [req.user.id]
    );

    res.json({ subscriptions: rows });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/users/me
 * Delete/deactivate account
 */
router.delete('/me', authenticate, async (req, res, next) => {
  try {
    await query(
      'UPDATE users SET is_active = FALSE WHERE id = $1',
      [req.user.id]
    );
    res.json({ success: true, message: 'Account deactivated' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/users/me/age-verification
 * Submit age verification
 */
router.post('/me/age-verification',
  authenticate,
  [
    body('dateOfBirth').isDate(),
    body('verificationMethod').isIn(['government_id', 'credit_card', 'third_party_service']),
    body('documentType').optional()
  ],
  validate,
  async (req, res, next) => {
    try {
      const { dateOfBirth, verificationMethod, documentType } = req.body;

      // Check age (must be 18+)
      const dob = new Date(dateOfBirth);
      const age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000));

      if (age < 18) {
        return res.status(400).json({ error: 'Must be 18 or older' });
      }

      // Create verification record
      const { rows } = await query(
        `INSERT INTO age_verification_records (user_id, verification_method, document_type, date_of_birth, verified_by)
         VALUES ($1, $2, $3, $4, 'self_declaration')
         RETURNING *`,
        [req.user.id, verificationMethod, documentType, dateOfBirth]
      );

      res.status(201).json({ verification: rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/users/me/age-verification
 * Get age verification status
 */
router.get('/me/age-verification', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT * FROM age_verification_records
       WHERE user_id = $1 AND is_valid = TRUE
       ORDER BY verified_at DESC LIMIT 1`,
      [req.user.id]
    );

    res.json({
      verified: rows.length > 0,
      verification: rows[0] || null
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
