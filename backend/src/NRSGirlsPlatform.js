/**
 * NRSGirlsPlatform - Main Server Class
 * Express + Socket.io + PostgreSQL + WebRTC
 */

const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const config = require('./config');
const { pool } = require('./config/database');

// Controllers
const PerformerController = require('./controllers/PerformerController');
const DJController = require('./controllers/DJController');
const RevenueController = require('./controllers/RevenueController');
const AudioBusController = require('./controllers/AudioBusController');
const OBSIntegrationController = require('./controllers/OBSIntegrationController');
const StatsController = require('./controllers/StatsController');
const RoomController = require('./controllers/RoomController');

// Routes
const authRoutes = require('./routes/auth');
const performerRoutes = require('./routes/performers');
const djRoutes = require('./routes/djs');
const roomRoutes = require('./routes/rooms');
const paymentRoutes = require('./routes/payments');
const userRoutes = require('./routes/users');
const adminRoutes = require('./routes/admin');

// WebSocket
const WebSocketManager = require('./websocket/WebSocketManager');

class NRSGirlsPlatform {
  constructor() {
    this.app = express();
    this.server = createServer(this.app);
    this.io = new Server(this.server, {
      cors: {
        origin: config.corsOrigins,
        methods: ['GET', 'POST'],
        credentials: true
      }
    });

    // Initialize controllers
    this.controllers = {
      performer: new PerformerController(this),
      dj: new DJController(this),
      revenue: new RevenueController(this),
      audioBus: new AudioBusController(this),
      obs: new OBSIntegrationController(this),
      stats: new StatsController(this),
      room: new RoomController(this)
    };

    // Active connections tracking
    this.activeConnections = new Map();
    this.activeRooms = new Map();
    this.activeDJs = new Map();

    // Initialize
    this.setupMiddleware();
    this.setupRoutes();
    this.setupWebSocketHandlers();
    this.initializeAudioBus();
  }

  /**
   * Setup Express middleware
   */
  setupMiddleware() {
    // Security headers
    this.app.use(helmet({
      contentSecurityPolicy: false // Disable for development
    }));

    // CORS
    this.app.use(cors({
      origin: config.corsOrigins,
      credentials: true
    }));

    // Rate limiting
    this.app.use(rateLimit({
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.max,
      message: { error: 'Too many requests, please try again later' }
    }));

    // Logging
    this.app.use(morgan('combined'));

    // Body parsing (except for Stripe webhook)
    this.app.use((req, res, next) => {
      if (req.originalUrl === '/api/payments/webhook') {
        next();
      } else {
        express.json({ limit: '10mb' })(req, res, next);
      }
    });
    this.app.use(express.urlencoded({ extended: true }));

    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      });
    });
  }

  /**
   * Setup API routes
   */
  setupRoutes() {
    this.app.use('/api/auth', authRoutes);
    this.app.use('/api/performers', performerRoutes);
    this.app.use('/api/djs', djRoutes);
    this.app.use('/api/rooms', roomRoutes);
    this.app.use('/api/payments', paymentRoutes);
    this.app.use('/api/users', userRoutes);
    this.app.use('/api/admin', adminRoutes);

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({ error: 'Not found' });
    });

    // Error handler
    this.app.use((err, req, res, next) => {
      console.error('Error:', err);
      res.status(err.status || 500).json({
        error: err.message || 'Internal server error',
        ...(config.nodeEnv === 'development' && { stack: err.stack })
      });
    });
  }

  /**
   * Setup WebSocket handlers
   */
  setupWebSocketHandlers() {
    this.wsManager = new WebSocketManager(this.io, this);
  }

  /**
   * Initialize the unified audio bus system
   */
  initializeAudioBus() {
    this.controllers.audioBus.initialize();
    console.log('Audio bus system initialized');
  }

  /**
   * Get room viewers count
   */
  getRoomViewers(roomId) {
    const room = this.activeRooms.get(roomId);
    return room ? room.viewers.size : 0;
  }

  /**
   * Verify DJ stream key
   */
  async verifyDJStreamKey(djId, streamKey) {
    return this.controllers.dj.verifyStreamKey(djId, streamKey);
  }

  /**
   * Broadcast to room
   */
  broadcastToRoom(roomId, event, data) {
    this.io.to(`room:${roomId}`).emit(event, data);
  }

  /**
   * Start the server
   */
  async start() {
    try {
      // Test database connection
      await pool.query('SELECT 1');
      console.log('Database connected');

      // Start HTTP server
      this.server.listen(config.port, () => {
        console.log(`
╔═══════════════════════════════════════════════════╗
║                                                   ║
║   NRSgirls Platform Server                        ║
║   Running on port ${config.port}                          ║
║   Environment: ${config.nodeEnv}                     ║
║                                                   ║
╚═══════════════════════════════════════════════════╝
        `);
      });
    } catch (err) {
      console.error('Failed to start server:', err);
      throw err;
    }
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    console.log('Shutting down...');

    // Close WebSocket connections
    this.io.close();

    // Close HTTP server
    this.server.close();

    // Close database pool
    await pool.end();

    console.log('Shutdown complete');
  }
}

module.exports = NRSGirlsPlatform;
