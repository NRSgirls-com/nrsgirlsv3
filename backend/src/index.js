/**
 * NRSgirls Platform - Main Entry Point
 * Live streaming platform with unified audio bus
 */

require('dotenv').config();
const NRSGirlsPlatform = require('./NRSGirlsPlatform');

const platform = new NRSGirlsPlatform();

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await platform.shutdown();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  await platform.shutdown();
  process.exit(0);
});

// Start the platform
platform.start().catch(err => {
  console.error('Failed to start platform:', err);
  process.exit(1);
});
