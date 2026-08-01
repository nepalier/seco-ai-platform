/**
 * Application-level environment configuration.
 * @module config/app
 */

const dotenv = require('dotenv');

dotenv.config();

const appConfig = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  appName: process.env.APP_NAME || 'SECO AI Platform',
  logLevel: process.env.LOG_LEVEL || 'info',
});

module.exports = { appConfig };
