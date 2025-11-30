/**
 * Room Routes
 * /api/rooms/*
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { authenticate, optionalAuth, isCreator } = require('../middleware/auth');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

/**
 * GET /api/rooms
 * Get live rooms
 */
router.get('/',
  optionalAuth,
  async (req, res, next) => {
    try {
      const { limit = 20, offset = 0, type, tags } = req.query;
      const controller = req.app.get('platform').controllers.room;
      const rooms = await controller.getLiveRooms({
        limit: parseInt(limit),
        offset: parseInt(offset),
        type,
        tags: tags ? tags.split(',') : undefined
      });
      res.json({ rooms });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/rooms/scheduled
 * Get scheduled rooms
 */
router.get('/scheduled', async (req, res, next) => {
  try {
    const { limit = 20, offset = 0 } = req.query;
    const controller = req.app.get('platform').controllers.room;
    const rooms = await controller.getScheduledRooms({
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
    res.json({ rooms });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/rooms
 * Create a new room
 */
router.post('/',
  authenticate,
  isCreator,
  [
    body('name').notEmpty().trim().isLength({ min: 2, max: 100 }),
    body('type').isIn(['solo', 'group', 'dj_session', 'event'])
  ],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      const room = await controller.createRoom(req.body);
      res.status(201).json({ room });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/rooms/:id
 * Get room details
 */
router.get('/:id',
  [param('id').isUUID()],
  validate,
  optionalAuth,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      const room = await controller.getRoom(req.params.id);
      res.json({ room });
    } catch (err) {
      if (err.message === 'Room not found') {
        return res.status(404).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * PUT /api/rooms/:id
 * Update room
 */
router.put('/:id',
  authenticate,
  isCreator,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      const room = await controller.updateRoom(req.params.id, req.body);
      res.json({ room });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/rooms/:id/join
 * Join a room
 */
router.post('/:id/join',
  [param('id').isUUID()],
  validate,
  optionalAuth,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      const userId = req.user?.id || `anon_${Date.now()}`;
      const result = await controller.joinRoom(req.params.id, userId, req.body.password);
      res.json(result);
    } catch (err) {
      if (err.message.includes('Password') || err.message.includes('full')) {
        return res.status(403).json({ error: err.message });
      }
      next(err);
    }
  }
);

/**
 * POST /api/rooms/:id/leave
 * Leave a room
 */
router.post('/:id/leave',
  [param('id').isUUID()],
  validate,
  optionalAuth,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      const userId = req.user?.id || req.body.anonId;
      await controller.leaveRoom(req.params.id, userId);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/rooms/:id/start
 * Start streaming (go live)
 */
router.post('/:id/start',
  authenticate,
  isCreator,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      const room = await controller.startRoom(req.params.id);
      res.json({ room });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/rooms/:id/stop
 * Stop streaming
 */
router.post('/:id/stop',
  authenticate,
  isCreator,
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      const room = await controller.stopRoom(req.params.id);
      res.json({ room });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/rooms/:id/messages
 * Get room chat messages
 */
router.get('/:id/messages',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const { limit = 50, before } = req.query;
      const controller = req.app.get('platform').controllers.room;
      const messages = await controller.getMessages(req.params.id, {
        limit: parseInt(limit),
        before
      });
      res.json({ messages });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/rooms/:id/messages
 * Send chat message
 */
router.post('/:id/messages',
  authenticate,
  [
    param('id').isUUID(),
    body('message').notEmpty().trim().isLength({ max: 500 })
  ],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      const message = await controller.sendMessage(
        req.params.id,
        req.user.id,
        req.body.message,
        req.body.type || 'text'
      );
      res.status(201).json({ message });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/rooms/:id/messages/:messageId
 * Delete chat message
 */
router.delete('/:id/messages/:messageId',
  authenticate,
  [
    param('id').isUUID(),
    param('messageId').isUUID()
  ],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      await controller.deleteMessage(req.params.messageId, req.user.id);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/rooms/:id/stats
 * Get room statistics
 */
router.get('/:id/stats',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const controller = req.app.get('platform').controllers.room;
      const stats = await controller.getRoomStats(req.params.id);
      res.json({ stats });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
