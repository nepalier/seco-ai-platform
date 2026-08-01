/**
 * Application configuration loaded from environment variables.
 * @module config/config
 */

const dotenv = require('dotenv');

dotenv.config();

const config = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  appName: process.env.APP_NAME || 'SECO AI Platform',
});

module.exports = { config };
