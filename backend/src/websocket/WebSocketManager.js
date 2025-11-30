/**
 * WebSocketManager
 * Handles all WebSocket connections and real-time events
 */

const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../config/database');

class WebSocketManager {
  constructor(io, platform) {
    this.io = io;
    this.platform = platform;

    // Socket to user mapping
    this.socketToUser = new Map();
    this.userToSocket = new Map();

    // Room memberships
    this.roomMembers = new Map();

    this.initialize();
  }

  /**
   * Initialize WebSocket server
   */
  initialize() {
    // Authentication middleware
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token;

        if (!token) {
          // Allow anonymous connections for viewers
          socket.user = { id: `anon_${socket.id}`, role: 'anonymous' };
          return next();
        }

        const decoded = jwt.verify(token, config.jwtSecret);
        const { rows } = await query(
          'SELECT id, email, role, username FROM users WHERE id = $1',
          [decoded.userId]
        );

        if (rows.length === 0) {
          return next(new Error('User not found'));
        }

        socket.user = rows[0];
        next();
      } catch (err) {
        if (err.name === 'JsonWebTokenError') {
          socket.user = { id: `anon_${socket.id}`, role: 'anonymous' };
          return next();
        }
        next(new Error('Authentication error'));
      }
    });

    // Connection handler
    this.io.on('connection', (socket) => {
      this.handleConnection(socket);
    });
  }

  /**
   * Handle new connection
   */
  handleConnection(socket) {
    const user = socket.user;
    console.log(`Client connected: ${user.id} (${user.role})`);

    // Store mappings
    this.socketToUser.set(socket.id, user);
    if (user.role !== 'anonymous') {
      this.userToSocket.set(user.id, socket);
    }

    // Track connection
    this.platform.activeConnections.set(socket.id, {
      userId: user.id,
      role: user.role,
      connectedAt: new Date()
    });

    // Setup event handlers
    this.setupEventHandlers(socket);

    // Send welcome message
    socket.emit('connected', {
      userId: user.id,
      role: user.role,
      timestamp: Date.now()
    });
  }

  /**
   * Setup event handlers for a socket
   */
  setupEventHandlers(socket) {
    // Room management
    socket.on('room:join', (data) => this.handleJoinRoom(socket, data));
    socket.on('room:leave', (data) => this.handleLeaveRoom(socket, data));

    // Chat
    socket.on('chat:message', (data) => this.handleChatMessage(socket, data));
    socket.on('chat:typing', (data) => this.handleTyping(socket, data));

    // Tips
    socket.on('tip:send', (data) => this.handleTip(socket, data));

    // WebRTC signaling
    socket.on('webrtc:offer', (data) => this.handleWebRTCOffer(socket, data));
    socket.on('webrtc:answer', (data) => this.handleWebRTCAnswer(socket, data));
    socket.on('webrtc:ice-candidate', (data) => this.handleICECandidate(socket, data));

    // DJ events
    socket.on('dj:request-slot', (data) => this.handleDJSlotRequest(socket, data));
    socket.on('dj:leave-slot', (data) => this.handleDJLeaveSlot(socket, data));

    // Heartbeat
    socket.on('heartbeat', () => this.handleHeartbeat(socket));

    // Disconnect
    socket.on('disconnect', () => this.handleDisconnect(socket));
  }

  /**
   * Handle room join
   */
  async handleJoinRoom(socket, data) {
    const { roomId, password } = data;
    const user = socket.user;

    try {
      // Use RoomController to join
      const result = await this.platform.controllers.room.joinRoom(
        roomId,
        user.id,
        password
      );

      // Join Socket.IO room
      socket.join(`room:${roomId}`);

      // Track room membership
      if (!this.roomMembers.has(roomId)) {
        this.roomMembers.set(roomId, new Set());
      }
      this.roomMembers.get(roomId).add(socket.id);

      // Connect to audio bus for viewers
      if (user.role !== 'anonymous') {
        await this.platform.controllers.audioBus.connectViewer(user.id, roomId);
      }

      // Notify room about new viewer
      socket.to(`room:${roomId}`).emit('viewer:joined', {
        userId: user.id,
        username: user.username || 'Anonymous',
        viewerCount: result.viewerCount
      });

      socket.emit('room:joined', {
        roomId,
        room: result.room,
        viewerCount: result.viewerCount
      });
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  }

  /**
   * Handle room leave
   */
  async handleLeaveRoom(socket, data) {
    const { roomId } = data;
    const user = socket.user;

    try {
      await this.platform.controllers.room.leaveRoom(roomId, user.id);

      // Leave Socket.IO room
      socket.leave(`room:${roomId}`);

      // Update room members
      const members = this.roomMembers.get(roomId);
      if (members) {
        members.delete(socket.id);
        if (members.size === 0) {
          this.roomMembers.delete(roomId);
        }
      }

      // Disconnect from audio bus
      if (user.role !== 'anonymous') {
        await this.platform.controllers.audioBus.disconnectViewer(user.id, roomId);
      }

      // Notify room
      socket.to(`room:${roomId}`).emit('viewer:left', {
        userId: user.id
      });

      socket.emit('room:left', { roomId });
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  }

  /**
   * Handle chat message
   */
  async handleChatMessage(socket, data) {
    const { roomId, message } = data;
    const user = socket.user;

    if (user.role === 'anonymous') {
      return socket.emit('error', { message: 'Authentication required to chat' });
    }

    try {
      const fullMessage = await this.platform.controllers.room.sendMessage(
        roomId,
        user.id,
        message
      );

      // Message is broadcast by RoomController
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  }

  /**
   * Handle typing indicator
   */
  handleTyping(socket, data) {
    const { roomId } = data;
    const user = socket.user;

    socket.to(`room:${roomId}`).emit('chat:typing', {
      userId: user.id,
      username: user.username
    });
  }

  /**
   * Handle tip
   */
  async handleTip(socket, data) {
    const { roomId, performerId, amount, message, isAnonymous } = data;
    const user = socket.user;

    if (user.role === 'anonymous') {
      return socket.emit('error', { message: 'Authentication required to tip' });
    }

    try {
      const result = await this.platform.controllers.revenue.processTip({
        senderId: user.id,
        performerId,
        roomId,
        amount,
        message,
        isAnonymous
      });

      // Notify sender
      socket.emit('tip:success', result);

      // Broadcast tip to room
      this.io.to(`room:${roomId}`).emit('tip:received', {
        amount,
        message,
        from: isAnonymous ? 'Anonymous' : user.username,
        performerId,
        timestamp: Date.now()
      });
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  }

  /**
   * Handle WebRTC offer
   */
  async handleWebRTCOffer(socket, data) {
    const { targetId, offer, connectionId } = data;

    // Forward offer to target
    const targetSocket = this.userToSocket.get(targetId);
    if (targetSocket) {
      targetSocket.emit('webrtc:offer', {
        from: socket.user.id,
        offer,
        connectionId
      });
    }
  }

  /**
   * Handle WebRTC answer
   */
  async handleWebRTCAnswer(socket, data) {
    const { targetId, answer, connectionId } = data;

    const targetSocket = this.userToSocket.get(targetId);
    if (targetSocket) {
      targetSocket.emit('webrtc:answer', {
        from: socket.user.id,
        answer,
        connectionId
      });
    }
  }

  /**
   * Handle ICE candidate
   */
  async handleICECandidate(socket, data) {
    const { targetId, candidate, connectionId } = data;

    const targetSocket = this.userToSocket.get(targetId);
    if (targetSocket) {
      targetSocket.emit('webrtc:ice-candidate', {
        from: socket.user.id,
        candidate,
        connectionId
      });
    }
  }

  /**
   * Handle DJ slot request
   */
  async handleDJSlotRequest(socket, data) {
    const { roomId, genre } = data;
    const user = socket.user;

    if (user.role !== 'dj' && user.role !== 'admin') {
      return socket.emit('error', { message: 'Must be a DJ to request a slot' });
    }

    try {
      // Get DJ profile
      const dj = await this.platform.controllers.dj.getProfileByUserId(user.id);
      if (!dj) {
        return socket.emit('error', { message: 'DJ profile not found' });
      }

      // Register slot
      const result = await this.platform.controllers.audioBus.registerDJSlot(dj.id, genre);

      socket.emit('dj:slot-granted', result);
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  }

  /**
   * Handle DJ leaving slot
   */
  async handleDJLeaveSlot(socket, data) {
    const user = socket.user;

    try {
      const dj = await this.platform.controllers.dj.getProfileByUserId(user.id);
      if (dj) {
        await this.platform.controllers.audioBus.disconnectDJ(dj.id);
      }
      socket.emit('dj:slot-released');
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  }

  /**
   * Handle heartbeat
   */
  handleHeartbeat(socket) {
    socket.emit('heartbeat:ack', { timestamp: Date.now() });
  }

  /**
   * Handle disconnect
   */
  async handleDisconnect(socket) {
    const user = socket.user;
    console.log(`Client disconnected: ${user.id}`);

    // Clean up mappings
    this.socketToUser.delete(socket.id);
    if (user.role !== 'anonymous') {
      this.userToSocket.delete(user.id);
    }

    // Remove from platform tracking
    this.platform.activeConnections.delete(socket.id);

    // Leave all rooms this socket was in
    for (const [roomId, members] of this.roomMembers) {
      if (members.has(socket.id)) {
        members.delete(socket.id);
        try {
          await this.platform.controllers.room.leaveRoom(roomId, user.id);
        } catch (err) {
          // Ignore errors during cleanup
        }
      }
    }
  }

  /**
   * Get socket by participant type and ID
   */
  getSocket(participantType, participantId) {
    return this.userToSocket.get(participantId);
  }

  /**
   * Broadcast to all connected clients
   */
  broadcast(event, data) {
    this.io.emit(event, data);
  }

  /**
   * Send to specific user
   */
  sendToUser(userId, event, data) {
    const socket = this.userToSocket.get(userId);
    if (socket) {
      socket.emit(event, data);
    }
  }

  /**
   * Get connected user count
   */
  getConnectedCount() {
    return this.socketToUser.size;
  }

  /**
   * Get room viewer count
   */
  getRoomViewerCount(roomId) {
    const members = this.roomMembers.get(roomId);
    return members ? members.size : 0;
  }
}

module.exports = WebSocketManager;
