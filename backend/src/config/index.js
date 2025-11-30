/**
 * Application Configuration
 * Centralized config management
 */

require('dotenv').config();

const config = {
  // Server
  port: parseInt(process.env.PORT) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database
  databaseUrl: process.env.DATABASE_URL,

  // Redis
  redisUrl: process.env.REDIS_URL,

  // JWT
  jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',

  // Stripe
  stripeSecretKey: process.env.STRIPE_SECRET_KEY,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,

  // Revenue Split (70% performer, 10% DJ, 20% platform)
  revenueSplit: {
    performer: parseFloat(process.env.PERFORMER_SPLIT) || 0.70,
    dj: parseFloat(process.env.DJ_SPLIT) || 0.10,
    platform: parseFloat(process.env.PLATFORM_SPLIT) || 0.20
  },

  // WebRTC / TURN
  turnServer: {
    url: process.env.TURN_SERVER_URL,
    username: process.env.TURN_USERNAME,
    credential: process.env.TURN_CREDENTIAL
  },

  // OBS Integration
  obs: {
    websocketPassword: process.env.OBS_WEBSOCKET_PASSWORD
  },

  // S3 / Storage
  s3: {
    endpoint: process.env.S3_ENDPOINT,
    accessKey: process.env.S3_ACCESS_KEY,
    secretKey: process.env.S3_SECRET_KEY,
    bucket: process.env.S3_BUCKET || 'nrsgirls-media'
  },

  // Rate Limiting
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX) || 100
  },

  // CORS
  corsOrigins: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',')
    : ['http://localhost:3000'],

  // Minimum amounts
  tipMinimum: parseFloat(process.env.TIP_MINIMUM) || 1.00,
  payoutMinimum: parseFloat(process.env.PAYOUT_MINIMUM) || 50.00
};

// Validate required config in production
if (config.nodeEnv === 'production') {
  const required = [
    'DATABASE_URL',
    'JWT_SECRET',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET'
  ];

  for (const key of required) {
    if (!process.env[key]) {
      console.error(`Missing required environment variable: ${key}`);
      process.exit(1);
    }
  }
}

module.exports = config;
