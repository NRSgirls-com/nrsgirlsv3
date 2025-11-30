/**
 * DJ Routes
 * /api/djs/*
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { authenticate, optionalAuth, isDJ, isAdmin } = require('../middleware/auth');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * GET /api/djs
 * Get list of approved DJs
 */
router.get('/',
  optionalAuth,
  async (req, res, next) => {
    try {
      const { limit = 20, offset = 0, genre, live } = req.query;
      const controller = req.app.get('platform').controllers.dj;

      let djs;
      if (live === 'true') {
        djs = await controller.getActiveDJs({ limit: parseInt(limit), offset: parseInt(offset), genre });
      } else {
        djs = await controller.search('', { limit: parseInt(limit), offset: parseInt(offset) });
      }

      res.json({ djs });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/djs/search
 * Search DJs
 */
router.get('/search', async (req, res, next) => {
  try {
    const { q, limit = 20, offset = 0, genres } = req.query;
    const controller = req.app.get('platform').controllers.dj;
    const djs = await controller.search(q || '', {
      limit: parseInt(limit),
      offset: parseInt(offset),
      genres: genres ? genres.split(',') : []
    });
    res.json({ djs });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/djs/apply
 * Submit DJ application
 */
router.post('/apply',
  authenticate,
  [
    body('artistName').notEmpty().trim().isLength({ min: 2, max: 100 }),
    body('bio').optional().trim().isLength({ max: 2000 }),
    body('genres').isArray({ min: 1 }),
    body('sampleMixUrl').isURL()
  ],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;

      // Check if user already has a DJ profile
      const existing = await controller.getProfileByUserId(req.user.id);
      if (existing) {
        return res.status(409).json({ error: 'DJ application already submitted' });
      }

      const dj = await controller.submitApplication(req.user.id, req.body);
      res.status(201).json({ dj, message: 'Application submitted for review' });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/djs/:id
 * Get DJ profile
 */
router.get('/:id',
  [param('id').isUUID()],
  validate,
  optionalAuth,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;
      const dj = await controller.getProfile(req.params.id);
      res.json({ dj });
    } catch (err) {
      if (err.message === 'DJ not found') {
        return res.status(404).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * PUT /api/djs/:id
 * Update DJ profile
 */
router.put('/:id',
  authenticate,
  isDJ,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;

      const existing = await controller.getProfile(req.params.id);
      if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const dj = await controller.updateProfile(req.params.id, req.body);
      res.json({ dj });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/djs/:id/earnings
 * Get DJ earnings
 */
router.get('/:id/earnings',
  authenticate,
  isDJ,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;

      const existing = await controller.getProfile(req.params.id);
      if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const { startDate, endDate } = req.query;
      const earnings = await controller.getEarnings(req.params.id, { startDate, endDate });
      res.json({ earnings });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/djs/:id/stream/start
 * Start DJ streaming
 */
router.post('/:id/stream/start',
  authenticate,
  isDJ,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;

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
 * POST /api/djs/:id/stream/stop
 * Stop DJ streaming
 */
router.post('/:id/stream/stop',
  authenticate,
  isDJ,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;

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
 * POST /api/djs/:id/demos
 * Submit new demo
 */
router.post('/:id/demos',
  authenticate,
  isDJ,
  [
    param('id').isUUID(),
    body('title').notEmpty().trim(),
    body('audioUrl').isURL()
  ],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;

      const existing = await controller.getProfile(req.params.id);
      if (existing.user_id !== req.user.id) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const demo = await controller.submitDemo(req.params.id, req.body);
      res.status(201).json({ demo });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/djs/:id/demos
 * Get DJ's demos
 */
router.get('/:id/demos',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;
      const demos = await controller.getDemos(req.params.id);
      res.json({ demos });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/djs/:id/follow
 * Follow DJ
 */
router.post('/:id/follow',
  authenticate,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;
      await controller.follow(req.user.id, req.params.id);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/djs/:id/follow
 * Unfollow DJ
 */
router.delete('/:id/follow',
  authenticate,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;
      await controller.unfollow(req.user.id, req.params.id);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

// Admin routes
/**
 * GET /api/djs/admin/pending
 * Get pending DJ applications (admin only)
 */
router.get('/admin/pending',
  authenticate,
  isAdmin,
  async (req, res, next) => {
    try {
      const { limit = 50, offset = 0 } = req.query;
      const controller = req.app.get('platform').controllers.dj;
      const applications = await controller.getPendingApplications({
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
      res.json({ applications });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/djs/:id/approve
 * Approve DJ application (admin only)
 */
router.post('/:id/approve',
  authenticate,
  isAdmin,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;
      const dj = await controller.approveApplication(req.params.id, req.user.id);
      res.json({ dj, message: 'DJ approved successfully' });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/djs/:id/reject
 * Reject DJ application (admin only)
 */
router.post('/:id/reject',
  authenticate,
  isAdmin,
  [
    param('id').isUUID(),
    body('reason').notEmpty()
  ],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.dj;
      await controller.rejectApplication(req.params.id, req.user.id, req.body.reason);
      res.json({ success: true, message: 'DJ application rejected' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
