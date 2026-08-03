/**
 * Application bootstrap file for the SECO AI Platform.
 * @module app
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const cookieParser = require('cookie-parser');
const expressLayouts = require('express-ejs-layouts');
const { appConfig } = require('./config/app');
const { logger } = require('./config/logger');
const { router } = require('./routes');
const { requestLogger } = require('./middleware/requestLogger');
const { rateLimiter } = require('./middleware/rateLimiter');

const app = express();

app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('layout', 'layouts/main');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
      styleSrc: ["'self'", 'https://cdn.jsdelivr.net'],
      imgSrc: ["'self'", 'data:'],
    },
  },
}));
app.use(cors({ origin: appConfig.corsOrigin }));
app.use(rateLimiter);
app.use(cookieParser());
app.use(expressLayouts);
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
