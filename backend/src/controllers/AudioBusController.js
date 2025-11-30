/**
 * AudioBusController
 * Unified audio bus system for WebRTC streaming
 * Handles DJ-performer audio routing
 */

const { query } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class AudioBusController {
  constructor(platform) {
    this.platform = platform;

    // Audio channels for each room
    this.audioChannels = new Map();

    // Active DJ assignments per room
    this.roomDJs = new Map();

    // Performer connections
    this.performerConnections = new Map();

    // DJ connections
    this.djConnections = new Map();

    // WebRTC peer connections
    this.peerConnections = new Map();

    // ICE servers configuration
    this.iceServers = this.getICEServers();
  }

  /**
   * Get ICE servers configuration
   */
  getICEServers() {
    const servers = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ];

    // Add TURN server if configured
    if (process.env.TURN_SERVER_URL) {
      servers.push({
        urls: process.env.TURN_SERVER_URL,
        username: process.env.TURN_USERNAME,
        credential: process.env.TURN_CREDENTIAL
      });
    }

    return servers;
  }

  /**
   * Initialize the audio bus system
   */
  initialize() {
    console.log('Audio Bus Controller initialized');

    // Clean up stale connections periodically
    setInterval(() => this.cleanupStaleConnections(), 30000);
  }

  /**
   * Create an audio channel for a room
   */
  createAudioChannel(roomId) {
    if (this.audioChannels.has(roomId)) {
      return this.audioChannels.get(roomId);
    }

    const channel = {
      id: roomId,
      createdAt: new Date(),
      performers: new Set(),
      dj: null,
      viewers: new Set(),
      isActive: true
    };

    this.audioChannels.set(roomId, channel);
    return channel;
  }

  /**
   * Connect a performer to the audio bus
   */
  async connectPerformer(performerId, roomType = 'solo') {
    const connectionId = uuidv4();

    // Get performer's room
    const { rows } = await query(
      'SELECT current_room_id FROM performers WHERE id = $1',
      [performerId]
    );

    if (rows.length === 0 || !rows[0].current_room_id) {
      throw new Error('Performer not in a room');
    }

    const roomId = rows[0].current_room_id;

    // Create or get audio channel
    const channel = this.createAudioChannel(roomId);
    channel.performers.add(performerId);

    // Store connection info
    const connection = {
      id: connectionId,
      performerId,
      roomId,
      type: 'performer',
      status: 'connecting',
      connectedAt: new Date()
    };

    this.performerConnections.set(performerId, connection);

    // Record in database
    await query(
      `INSERT INTO audio_bus_connections (
        room_id, participant_type, participant_id, connection_id, status
      ) VALUES ($1, $2, $3, $4, $5)`,
      [roomId, 'performer', performerId, connectionId, 'connecting']
    );

    // Return WebRTC configuration
    return {
      connectionId,
      roomId,
      iceServers: this.iceServers,
      config: {
        sdpSemantics: 'unified-plan',
        bundlePolicy: 'max-bundle',
        rtcpMuxPolicy: 'require'
      }
    };
  }

  /**
   * Disconnect a performer from the audio bus
   */
  async disconnectPerformer(performerId) {
    const connection = this.performerConnections.get(performerId);

    if (connection) {
      const channel = this.audioChannels.get(connection.roomId);
      if (channel) {
        channel.performers.delete(performerId);

        // If no performers, close the channel
        if (channel.performers.size === 0) {
          this.audioChannels.delete(connection.roomId);
        }
      }

      // Update database
      await query(
        `UPDATE audio_bus_connections
         SET status = 'disconnected', disconnected_at = CURRENT_TIMESTAMP
         WHERE connection_id = $1`,
        [connection.id]
      );

      this.performerConnections.delete(performerId);
    }

    return { success: true };
  }

  /**
   * Register a DJ slot in a room
   */
  async registerDJSlot(djId, genre) {
    const connectionId = uuidv4();

    // Get DJ's room
    const { rows } = await query(
      'SELECT current_room_id FROM djs WHERE id = $1',
      [djId]
    );

    if (rows.length === 0 || !rows[0].current_room_id) {
      throw new Error('DJ not in a room');
    }

    const roomId = rows[0].current_room_id;

    // Create or get audio channel
    const channel = this.createAudioChannel(roomId);

    // Only one DJ per room
    if (channel.dj && channel.dj !== djId) {
      throw new Error('Room already has an active DJ');
    }

    channel.dj = djId;
    this.roomDJs.set(roomId, djId);

    // Store connection info
    const connection = {
      id: connectionId,
      djId,
      roomId,
      type: 'dj',
      genre,
      status: 'connecting',
      connectedAt: new Date()
    };

    this.djConnections.set(djId, connection);

    // Record in database
    await query(
      `INSERT INTO audio_bus_connections (
        room_id, participant_type, participant_id, connection_id, status
      ) VALUES ($1, $2, $3, $4, $5)`,
      [roomId, 'dj', djId, connectionId, 'connecting']
    );

    // Notify room about DJ joining
    this.platform.broadcastToRoom(roomId, 'dj:joined', {
      djId,
      genre
    });

    return {
      connectionId,
      roomId,
      iceServers: this.iceServers
    };
  }

  /**
   * Disconnect DJ from audio bus
   */
  async disconnectDJ(djId) {
    const connection = this.djConnections.get(djId);

    if (connection) {
      const channel = this.audioChannels.get(connection.roomId);
      if (channel && channel.dj === djId) {
        channel.dj = null;
        this.roomDJs.delete(connection.roomId);
      }

      // Update database
      await query(
        `UPDATE audio_bus_connections
         SET status = 'disconnected', disconnected_at = CURRENT_TIMESTAMP
         WHERE connection_id = $1`,
        [connection.id]
      );

      // Notify room about DJ leaving
      this.platform.broadcastToRoom(connection.roomId, 'dj:left', { djId });

      this.djConnections.delete(djId);
    }

    return { success: true };
  }

  /**
   * Get active DJ for a room
   */
  async getActiveDJ(roomId) {
    const channel = this.audioChannels.get(roomId);
    if (!channel || !channel.dj) {
      return null;
    }

    const { rows } = await query(
      'SELECT * FROM djs WHERE id = $1',
      [channel.dj]
    );

    return rows[0] || null;
  }

  /**
   * Route stream from DJ to room
   */
  async reRouteStream(djId) {
    const connection = this.djConnections.get(djId);
    if (!connection) {
      throw new Error('DJ not connected');
    }

    // Signal stream rerouting to all viewers in room
    this.platform.broadcastToRoom(connection.roomId, 'stream:reroute', {
      djId,
      timestamp: Date.now()
    });

    return { success: true, roomId: connection.roomId };
  }

  /**
   * Handle WebRTC signaling - offer
   */
  async handleOffer(connectionId, offer, participantType, participantId) {
    // Store offer and notify peer
    const targetSocket = await this.getParticipantSocket(participantType, participantId);

    if (targetSocket) {
      targetSocket.emit('webrtc:offer', {
        connectionId,
        offer
      });
    }

    return { received: true };
  }

  /**
   * Handle WebRTC signaling - answer
   */
  async handleAnswer(connectionId, answer, participantType, participantId) {
    // Forward answer to peer
    const targetSocket = await this.getParticipantSocket(participantType, participantId);

    if (targetSocket) {
      targetSocket.emit('webrtc:answer', {
        connectionId,
        answer
      });
    }

    return { received: true };
  }

  /**
   * Handle WebRTC signaling - ICE candidate
   */
  async handleICECandidate(connectionId, candidate, participantType, participantId) {
    // Forward ICE candidate to peer
    const targetSocket = await this.getParticipantSocket(participantType, participantId);

    if (targetSocket) {
      targetSocket.emit('webrtc:ice-candidate', {
        connectionId,
        candidate
      });
    }

    return { received: true };
  }

  /**
   * Get participant's socket connection
   */
  async getParticipantSocket(participantType, participantId) {
    // This would integrate with WebSocketManager
    // For now, return null as placeholder
    return this.platform.wsManager?.getSocket(participantType, participantId);
  }

  /**
   * Connect viewer to room audio
   */
  async connectViewer(viewerId, roomId) {
    const channel = this.audioChannels.get(roomId);
    if (!channel) {
      throw new Error('Room audio channel not found');
    }

    channel.viewers.add(viewerId);

    // Record connection
    const connectionId = uuidv4();
    await query(
      `INSERT INTO audio_bus_connections (
        room_id, participant_type, participant_id, connection_id, status
      ) VALUES ($1, $2, $3, $4, $5)`,
      [roomId, 'viewer', viewerId, connectionId, 'connected']
    );

    return {
      connectionId,
      iceServers: this.iceServers,
      hasActiveDJ: !!channel.dj
    };
  }

  /**
   * Disconnect viewer from room audio
   */
  async disconnectViewer(viewerId, roomId) {
    const channel = this.audioChannels.get(roomId);
    if (channel) {
      channel.viewers.delete(viewerId);
    }

    await query(
      `UPDATE audio_bus_connections
       SET status = 'disconnected', disconnected_at = CURRENT_TIMESTAMP
       WHERE room_id = $1 AND participant_id = $2 AND participant_type = 'viewer'`,
      [roomId, viewerId]
    );

    return { success: true };
  }

  /**
   * Get room audio status
   */
  getChannelStatus(roomId) {
    const channel = this.audioChannels.get(roomId);
    if (!channel) {
      return null;
    }

    return {
      id: channel.id,
      isActive: channel.isActive,
      performerCount: channel.performers.size,
      hasActiveDJ: !!channel.dj,
      djId: channel.dj,
      viewerCount: channel.viewers.size
    };
  }

  /**
   * Clean up stale connections
   */
  async cleanupStaleConnections() {
    const staleThreshold = new Date(Date.now() - 5 * 60 * 1000); // 5 minutes

    // Update stale connections in database
    await query(
      `UPDATE audio_bus_connections
       SET status = 'disconnected', disconnected_at = CURRENT_TIMESTAMP
       WHERE status = 'connecting' AND last_heartbeat < $1`,
      [staleThreshold]
    );
  }

  /**
   * Update connection heartbeat
   */
  async updateHeartbeat(connectionId) {
    await query(
      `UPDATE audio_bus_connections
       SET last_heartbeat = CURRENT_TIMESTAMP
       WHERE connection_id = $1`,
      [connectionId]
    );
  }

  /**
   * Get audio bus stats
   */
  getStats() {
    return {
      totalChannels: this.audioChannels.size,
      activePerformers: this.performerConnections.size,
      activeDJs: this.djConnections.size,
      totalConnections: this.peerConnections.size
    };
  }
}

module.exports = AudioBusController;
