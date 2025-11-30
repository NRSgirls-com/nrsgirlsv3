/**
 * Authentication Routes
 * /api/auth/*
 */

const express = require('express');
const { body, validationResult } = require('express-validator');
const authService = require('../services/AuthService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Validation middleware
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post('/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('username').optional().isLength({ min: 3, max: 30 }).matches(/^[a-zA-Z0-9_]+$/)
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password, username } = req.body;
      const result = await authService.register({ email, password, username });
      res.status(201).json(result);
    } catch (err) {
      if (err.message.includes('already')) {
        return res.status(409).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * POST /api/auth/login
 * Login user
 */
router.post('/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty()
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const result = await authService.login({ email, password });
      res.json(result);
    } catch (err) {
      if (err.message.includes('Invalid') || err.message.includes('deactivated')) {
        return res.status(401).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * POST /api/auth/refresh
 * Refresh access token
 */
router.post('/refresh',
  [body('refreshToken').notEmpty()],
  validate,
  async (req, res, next) => {
    try {
      const { refreshToken } = req.body;
      const result = await authService.refreshToken(refreshToken);
      res.json(result);
    } catch (err) {
      if (err.message.includes('Invalid') || err.message.includes('expired')) {
        return res.status(401).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * POST /api/auth/logout
 * Logout user
 */
router.post('/logout',
  [body('refreshToken').notEmpty()],
  validate,
  async (req, res, next) => {
    try {
      const { refreshToken } = req.body;
      await authService.logout(refreshToken);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/auth/change-password
 * Change user password
 */
router.post('/change-password',
  authenticate,
  [
    body('currentPassword').notEmpty(),
    body('newPassword').isLength({ min: 8 })
  ],
  validate,
  async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      await authService.changePassword(req.user.id, currentPassword, newPassword);
      res.json({ success: true });
    } catch (err) {
      if (err.message.includes('incorrect')) {
        return res.status(400).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * GET /api/auth/me
 * Get current user info
 */
router.get('/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
