/**
 * Authentication Service
 * Handles user registration, login, token management
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query, withTransaction } = require('../config/database');
const config = require('../config');

class AuthService {
  /**
   * Register a new user
   */
  async register({ email, password, username, role = 'viewer' }) {
    // Check if email exists
    const existing = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      throw new Error('Email already registered');
    }

    // Check if username exists
    if (username) {
      const existingUsername = await query('SELECT id FROM users WHERE username = $1', [username.toLowerCase()]);
      if (existingUsername.rows.length > 0) {
        throw new Error('Username already taken');
      }
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user
    const { rows } = await query(
      `INSERT INTO users (email, password_hash, username, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, username, role, created_at`,
      [email.toLowerCase(), passwordHash, username?.toLowerCase(), role]
    );

    const user = rows[0];

    // Generate tokens
    const tokens = await this.generateTokens(user);

    return {
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role
      },
      ...tokens
    };
  }

  /**
   * Login user
   */
  async login({ email, password }) {
    // Find user
    const { rows } = await query(
      'SELECT id, email, password_hash, username, role, is_active FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (rows.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = rows[0];

    if (!user.is_active) {
      throw new Error('Account is deactivated');
    }

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      throw new Error('Invalid email or password');
    }

    // Update last login
    await query('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1', [user.id]);

    // Generate tokens
    const tokens = await this.generateTokens(user);

    return {
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role
      },
      ...tokens
    };
  }

  /**
   * Generate access and refresh tokens
   */
  async generateTokens(user) {
    const accessToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role
      },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn }
    );

    // Generate refresh token
    const refreshToken = crypto.randomBytes(64).toString('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    // Calculate expiry
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    // Store refresh token
    await query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [user.id, refreshTokenHash, expiresAt]
    );

    return {
      accessToken,
      refreshToken,
      expiresIn: config.jwtExpiresIn
    };
  }

  /**
   * Refresh access token
   */
  async refreshToken(refreshToken) {
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    const { rows } = await query(
      `SELECT rt.*, u.id as user_id, u.email, u.username, u.role, u.is_active
       FROM refresh_tokens rt
       JOIN users u ON rt.user_id = u.id
       WHERE rt.token_hash = $1 AND rt.is_revoked = FALSE AND rt.expires_at > CURRENT_TIMESTAMP`,
      [tokenHash]
    );

    if (rows.length === 0) {
      throw new Error('Invalid or expired refresh token');
    }

    const record = rows[0];

    if (!record.is_active) {
      throw new Error('Account is deactivated');
    }

    // Revoke old refresh token
    await query('UPDATE refresh_tokens SET is_revoked = TRUE, revoked_at = CURRENT_TIMESTAMP WHERE id = $1', [record.id]);

    // Generate new tokens
    const tokens = await this.generateTokens({
      id: record.user_id,
      email: record.email,
      role: record.role
    });

    return {
      user: {
        id: record.user_id,
        email: record.email,
        username: record.username,
        role: record.role
      },
      ...tokens
    };
  }

  /**
   * Logout - revoke refresh token
   */
  async logout(refreshToken) {
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await query(
      'UPDATE refresh_tokens SET is_revoked = TRUE, revoked_at = CURRENT_TIMESTAMP WHERE token_hash = $1',
      [tokenHash]
    );
  }

  /**
   * Revoke all user tokens
   */
  async revokeAllTokens(userId) {
    await query(
      'UPDATE refresh_tokens SET is_revoked = TRUE, revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND is_revoked = FALSE',
      [userId]
    );
  }

  /**
   * Change password
   */
  async changePassword(userId, currentPassword, newPassword) {
    const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [userId]);

    if (rows.length === 0) {
      throw new Error('User not found');
    }

    const validPassword = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!validPassword) {
      throw new Error('Current password is incorrect');
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newPasswordHash, userId]);

    // Revoke all existing refresh tokens
    await this.revokeAllTokens(userId);

    return { success: true };
  }

  /**
   * Update user role (for upgrading to performer/DJ)
   */
  async updateRole(userId, newRole) {
    await query('UPDATE users SET role = $1 WHERE id = $2', [newRole, userId]);
    return { success: true };
  }

  /**
   * Verify email (placeholder for email verification)
   */
  async verifyEmail(userId) {
    await query(
      'UPDATE users SET is_verified = TRUE, email_verified_at = CURRENT_TIMESTAMP WHERE id = $1',
      [userId]
    );
    return { success: true };
  }
}

module.exports = new AuthService();
