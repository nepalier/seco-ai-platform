/**
 * Application bootstrap file for the SECO AI Platform.
 * @module app
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const { appConfig } = require('./config/app');
const { logger } = require('./config/logger');
const { router } = require('./routes');
const { requestLogger } = require('./middleware/requestLogger');
const { rateLimiter } = require('./middleware/rateLimiter');

const app = express();

app.use(helmet());
app.use(cors({ origin: appConfig.corsOrigin }));
app.use(rateLimiter);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: appConfig.nodeEnv === 'production' ? '7d' : 0,
  immutable: appConfig.nodeEnv === 'production',
  etag: true,
}));
app.use(requestLogger);

app.use('/', router);

if (require.main === module) {
  app.listen(appConfig.port, () => {
    logger.info({
      event: 'server_started',
      port: appConfig.port,
      environment: appConfig.nodeEnv,
      message: `Server running on http://localhost:${appConfig.port} in ${appConfig.nodeEnv} mode`,
    });
  });
}

module.exports = { app };
