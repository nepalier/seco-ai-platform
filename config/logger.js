/**
 * Production-ready Winston logger singleton for the SECO AI Platform.
 *
 * This module creates a single reusable logger instance for the Express app.
 * In development it logs to the console for fast feedback. In production it
 * writes structured logs to persistent files under the logs directory.
 *
 * @module config/logger
 */

const fs = require('fs');
const path = require('path');
const winston = require('winston');

const logDirectory = path.join(__dirname, '..', 'logs');
const environment = process.env.APP_ENV || process.env.NODE_ENV || 'development';
const isProduction = environment === 'production';
const defaultLevel = process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug');

fs.mkdirSync(logDirectory, { recursive: true });

const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    const metaString = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return stack
      ? `[${timestamp}] ${level}: ${message}${metaString}\n${stack}`
      : `[${timestamp}] ${level}: ${message}${metaString}`;
  })
);

const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

const logger = winston.createLogger({
  level: defaultLevel,
  levels,
  format: fileFormat,
  transports: [
    new winston.transports.File({
      filename: path.join(logDirectory, 'error.log'),
      level: 'error',
      format: fileFormat,
    }),
    new winston.transports.File({
      filename: path.join(logDirectory, 'combined.log'),
      level: 'info',
      format: fileFormat,
    }),
  ],
});

if (!isProduction) {
  logger.add(
    new winston.transports.Console({
      level: defaultLevel,
      format: consoleFormat,
    })
  );
}

module.exports = { logger };
