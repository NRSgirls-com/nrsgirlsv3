/**
 * OBSIntegrationController
 * Handles OBS WebSocket integration for streaming
 */

const { query } = require('../config/database');

class OBSIntegrationController {
  constructor(platform) {
    this.platform = platform;

    // Connected OBS instances
    this.obsConnections = new Map();

    // Stream state tracking
    this.activeStreams = new Map();
  }

  /**
   * Initialize OBS integration
   */
  initialize() {
    console.log('OBS Integration Controller initialized');
  }

  /**
   * Handle OBS WebSocket connection
   */
  async handleConnection(socket, performerId) {
    // Verify performer
    const { rows } = await query(
      'SELECT * FROM performers WHERE id = $1',
      [performerId]
    );

    if (rows.length === 0) {
      throw new Error('Performer not found');
    }

    const performer = rows[0];

    // Store connection
    this.obsConnections.set(performerId, {
      socket,
      performerId,
      connectedAt: new Date(),
      streamActive: false
    });

    // Setup event handlers
    this.setupEventHandlers(socket, performerId);

    return {
      success: true,
      performer: {
        id: performer.id,
        stageName: performer.stage_name
      }
    };
  }

  /**
   * Setup OBS WebSocket event handlers
   */
  setupEventHandlers(socket, performerId) {
    // Stream started
    socket.on('StreamStateChanged', async (data) => {
      if (data.outputState === 'OBS_WEBSOCKET_OUTPUT_STARTED') {
        await this.onStreamStarted(performerId, data);
      } else if (data.outputState === 'OBS_WEBSOCKET_OUTPUT_STOPPED') {
        await this.onStreamStopped(performerId);
      }
    });

    // Scene changed
    socket.on('CurrentProgramSceneChanged', async (data) => {
      await this.onSceneChanged(performerId, data.sceneName);
    });

    // Stats update
    socket.on('StreamStats', async (data) => {
      await this.updateStreamStats(performerId, data);
    });

    // Disconnect
    socket.on('disconnect', () => {
      this.obsConnections.delete(performerId);
    });
  }

  /**
   * Handle stream started event
   */
  async onStreamStarted(performerId, data) {
    const connection = this.obsConnections.get(performerId);
    if (connection) {
      connection.streamActive = true;
    }

    // Get performer's room
    const { rows } = await query(
      'SELECT current_room_id FROM performers WHERE id = $1',
      [performerId]
    );

    const roomId = rows[0]?.current_room_id;

    if (roomId) {
      this.activeStreams.set(performerId, {
        roomId,
        startedAt: new Date(),
        settings: data
      });

      // Notify room
      this.platform.broadcastToRoom(roomId, 'stream:started', {
        performerId,
        timestamp: Date.now()
      });
    }

    console.log(`Stream started for performer ${performerId}`);
  }

  /**
   * Handle stream stopped event
   */
  async onStreamStopped(performerId) {
    const connection = this.obsConnections.get(performerId);
    if (connection) {
      connection.streamActive = false;
    }

    const streamInfo = this.activeStreams.get(performerId);
    if (streamInfo) {
      // Calculate duration
      const duration = Math.floor((Date.now() - streamInfo.startedAt.getTime()) / 1000);

      // Update stream session
      await query(
        `UPDATE stream_sessions
         SET ended_at = CURRENT_TIMESTAMP,
             duration_seconds = $1
         WHERE performer_id = $2 AND ended_at IS NULL
         ORDER BY started_at DESC LIMIT 1`,
        [duration, performerId]
      );

      // Notify room
      this.platform.broadcastToRoom(streamInfo.roomId, 'stream:stopped', {
        performerId,
        duration,
        timestamp: Date.now()
      });

      this.activeStreams.delete(performerId);
    }

    console.log(`Stream stopped for performer ${performerId}`);
  }

  /**
   * Handle scene change
   */
  async onSceneChanged(performerId, sceneName) {
    const streamInfo = this.activeStreams.get(performerId);
    if (streamInfo) {
      this.platform.broadcastToRoom(streamInfo.roomId, 'stream:scene-changed', {
        performerId,
        sceneName,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Update stream statistics
   */
  async updateStreamStats(performerId, stats) {
    // Get active session
    const { rows: sessions } = await query(
      `SELECT id FROM stream_sessions
       WHERE performer_id = $1 AND ended_at IS NULL
       ORDER BY started_at DESC LIMIT 1`,
      [performerId]
    );

    if (sessions.length === 0) return;

    const sessionId = sessions[0].id;

    // Insert stats record
    await query(
      `INSERT INTO stream_stats (
        session_id, viewer_count, bitrate, fps, dropped_frames,
        cpu_usage, memory_usage, output_bytes, render_total_frames, render_skipped_frames
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        sessionId,
        stats.numViewers || 0,
        stats.kbitsPerSec || 0,
        stats.fps || 0,
        stats.numDroppedFrames || 0,
        stats.cpuUsage || 0,
        stats.memoryUsage || 0,
        stats.outputBytes || 0,
        stats.renderTotalFrames || 0,
        stats.renderSkippedFrames || 0
      ]
    );

    // Update session peak viewers if needed
    await query(
      `UPDATE stream_sessions
       SET peak_viewers = GREATEST(peak_viewers, $1)
       WHERE id = $2`,
      [stats.numViewers || 0, sessionId]
    );
  }

  /**
   * Get stream status for performer
   */
  getStreamStatus(performerId) {
    const connection = this.obsConnections.get(performerId);
    const stream = this.activeStreams.get(performerId);

    return {
      connected: !!connection,
      streaming: connection?.streamActive || false,
      startedAt: stream?.startedAt || null,
      roomId: stream?.roomId || null
    };
  }

  /**
   * Send command to OBS
   */
  async sendOBSCommand(performerId, command, params = {}) {
    const connection = this.obsConnections.get(performerId);
    if (!connection) {
      throw new Error('OBS not connected');
    }

    return new Promise((resolve, reject) => {
      connection.socket.emit(command, params, (response) => {
        if (response.error) {
          reject(new Error(response.error));
        } else {
          resolve(response);
        }
      });
    });
  }

  /**
   * Get OBS scenes
   */
  async getScenes(performerId) {
    return this.sendOBSCommand(performerId, 'GetSceneList');
  }

  /**
   * Switch OBS scene
   */
  async switchScene(performerId, sceneName) {
    return this.sendOBSCommand(performerId, 'SetCurrentProgramScene', {
      sceneName
    });
  }

  /**
   * Start recording
   */
  async startRecording(performerId) {
    return this.sendOBSCommand(performerId, 'StartRecord');
  }

  /**
   * Stop recording
   */
  async stopRecording(performerId) {
    return this.sendOBSCommand(performerId, 'StopRecord');
  }

  /**
   * Get OBS stats
   */
  async getOBSStats(performerId) {
    return this.sendOBSCommand(performerId, 'GetStats');
  }

  /**
   * Disconnect OBS connection
   */
  disconnectOBS(performerId) {
    const connection = this.obsConnections.get(performerId);
    if (connection) {
      connection.socket.disconnect();
      this.obsConnections.delete(performerId);
    }
    return { success: true };
  }

  /**
   * Get all connected OBS instances
   */
  getConnectedInstances() {
    const instances = [];
    for (const [performerId, connection] of this.obsConnections) {
      instances.push({
        performerId,
        connectedAt: connection.connectedAt,
        streamActive: connection.streamActive
      });
    }
    return instances;
  }
}

module.exports = OBSIntegrationController;
