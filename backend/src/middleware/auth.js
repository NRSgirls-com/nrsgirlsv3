/**
 * Authentication Middleware
 * JWT verification and role-based access control
 */

const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../config/database');

/**
 * Verify JWT token and attach user to request
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'NO_TOKEN'
      });
    }

    const token = authHeader.substring(7);

    try {
      const decoded = jwt.verify(token, config.jwtSecret);

      // Get user from database
      const { rows } = await query(
        'SELECT id, email, role, username, display_name, is_active, is_verified FROM users WHERE id = $1',
        [decoded.userId]
      );

      if (rows.length === 0) {
        return res.status(401).json({
          error: 'User not found',
          code: 'USER_NOT_FOUND'
        });
      }

      const user = rows[0];

      if (!user.is_active) {
        return res.status(403).json({
          error: 'Account is deactivated',
          code: 'ACCOUNT_DEACTIVATED'
        });
      }

      req.user = user;
      next();
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          error: 'Token expired',
          code: 'TOKEN_EXPIRED'
        });
      }
      return res.status(401).json({
        error: 'Invalid token',
        code: 'INVALID_TOKEN'
      });
    }
  } catch (err) {
    console.error('Auth middleware error:', err);
    return res.status(500).json({
      error: 'Authentication error',
      code: 'AUTH_ERROR'
    });
  }
};

/**
 * Optional authentication - attach user if token present
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.substring(7);

    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      const { rows } = await query(
        'SELECT id, email, role, username, display_name, is_active FROM users WHERE id = $1',
        [decoded.userId]
      );

      if (rows.length > 0 && rows[0].is_active) {
        req.user = rows[0];
      }
    } catch (err) {
      // Token invalid, but continue without user
    }

    next();
  } catch (err) {
    next();
  }
};

/**
 * Role-based authorization
 * @param {string[]} allowedRoles - Array of allowed roles
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'NO_AUTH'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Insufficient permissions',
        code: 'FORBIDDEN',
        required: allowedRoles,
        current: req.user.role
      });
    }

    next();
  };
};

/**
 * Check if user is performer
 */
const isPerformer = authorize('performer', 'admin');

/**
 * Check if user is DJ
 */
const isDJ = authorize('dj', 'admin');

/**
 * Check if user is admin
 */
const isAdmin = authorize('admin');

/**
 * Check if user is performer or DJ
 */
const isCreator = authorize('performer', 'dj', 'admin');

/**
 * Verify age verification status
 */
const requireAgeVerification = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'NO_AUTH'
      });
    }

    const { rows } = await query(
      `SELECT * FROM age_verification_records
       WHERE user_id = $1 AND is_valid = TRUE
       AND (expiry_date IS NULL OR expiry_date > CURRENT_DATE)
       ORDER BY verified_at DESC LIMIT 1`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(403).json({
        error: 'Age verification required',
        code: 'AGE_VERIFICATION_REQUIRED'
      });
    }

    req.ageVerification = rows[0];
    next();
  } catch (err) {
    console.error('Age verification check error:', err);
    return res.status(500).json({
      error: 'Verification check failed',
      code: 'VERIFICATION_ERROR'
    });
  }
};

module.exports = {
  authenticate,
  optionalAuth,
  authorize,
  isPerformer,
  isDJ,
  isAdmin,
  isCreator,
  requireAgeVerification
};
