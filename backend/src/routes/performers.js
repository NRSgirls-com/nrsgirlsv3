/**
 * Performer Routes
 * /api/performers/*
 */

const express = require('express');
const { body, query: checkQuery, param, validationResult } = require('express-validator');
const { authenticate, optionalAuth, isPerformer, requireAgeVerification } = require('../middleware/auth');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * GET /api/performers
 * Get list of performers (with optional filters)
 */
router.get('/',
  optionalAuth,
  async (req, res, next) => {
    try {
      const { limit = 20, offset = 0, genre, sortBy, live } = req.query;
      const controller = req.app.get('platform').controllers.performer;

      let performers;
      if (live === 'true') {
        performers = await controller.getActivePerformers({ limit, offset, genre, sortBy });
      } else {
        performers = await controller.search('', { limit: parseInt(limit), offset: parseInt(offset) });
      }

      res.json({ performers });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/performers/featured
 * Get featured performers
 */
router.get('/featured', async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;
    const controller = req.app.get('platform').controllers.performer;
    const performers = await controller.getFeaturedPerformers(parseInt(limit));
    res.json({ performers });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/performers/search
 * Search performers
 */
router.get('/search',
  [checkQuery('q').notEmpty()],
  validate,
  async (req, res, next) => {
    try {
      const { q, limit = 20, offset = 0, genres } = req.query;
      const controller = req.app.get('platform').controllers.performer;
      const performers = await controller.search(q, {
        limit: parseInt(limit),
        offset: parseInt(offset),
        genres: genres ? genres.split(',') : []
      });
      res.json({ performers });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/performers
 * Create performer profile
 */
router.post('/',
  authenticate,
  requireAgeVerification,
  [
    body('stageName').notEmpty().trim().isLength({ min: 2, max: 100 }),
    body('bio').optional().trim().isLength({ max: 2000 }),
    body('genres').optional().isArray()
  ],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.performer;
      const performer = await controller.createProfile(req.user.id, req.body);
      res.status(201).json({ performer });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/performers/:id
 * Get performer profile
 */
router.get('/:id',
  [param('id').isUUID()],
  validate,
  optionalAuth,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.performer;
      const performer = await controller.getProfile(req.params.id);
      res.json({ performer });
    } catch (err) {
      if (err.message === 'Performer not found') {
        return res.status(404).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * PUT /api/performers/:id
 * Update performer profile
 */
router.put('/:id',
  authenticate,
  isPerformer,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.performer;

      // Verify ownership
      const existing = await controller.getProfile(req.params.id);
      if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const performer = await controller.updateProfile(req.params.id, req.body);
      res.json({ performer });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/performers/:id/stats
 * Get performer statistics
 */
router.get('/:id/stats',
  [param('id').isUUID()],
  validate,
  authenticate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.performer;

      // Verify ownership or admin
      const existing = await controller.getProfile(req.params.id);
      if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const stats = await controller.getStats(req.params.id);
      res.json({ stats });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/performers/:id/earnings
 * Get performer earnings
 */
router.get('/:id/earnings',
  authenticate,
  isPerformer,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.performer;

      const existing = await controller.getProfile(req.params.id);
      if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const { startDate, endDate, groupBy } = req.query;
      const earnings = await controller.getEarnings(req.params.id, { startDate, endDate, groupBy });
      res.json({ earnings });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/performers/:id/stream/start
 * Start streaming
 */
router.post('/:id/stream/start',
  authenticate,
  isPerformer,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.performer;

      const existing = await controller.getProfile(req.params.id);
      if (existing.user_id !== req.user.id) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const room = await controller.startStreaming(req.params.id, req.body);
      res.json({ room });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/performers/:id/stream/stop
 * Stop streaming
 */
router.post('/:id/stream/stop',
  authenticate,
  isPerformer,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.performer;

      const existing = await controller.getProfile(req.params.id);
      if (existing.user_id !== req.user.id) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      await controller.stopStreaming(req.params.id);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/performers/:id/follow
 * Follow performer
 */
router.post('/:id/follow',
  authenticate,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.performer;
      await controller.follow(req.user.id, req.params.id);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/performers/:id/follow
 * Unfollow performer
 */
router.delete('/:id/follow',
  authenticate,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.performer;
      await controller.unfollow(req.user.id, req.params.id);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/performers/:id/followers
 * Get performer's followers
 */
router.get('/:id/followers',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const { limit = 50, offset = 0 } = req.query;
      const controller = req.app.get('platform').controllers.performer;
      const followers = await controller.getFollowers(req.params.id, {
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
      res.json({ followers });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
