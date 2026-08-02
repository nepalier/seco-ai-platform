const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');

dotenv.config();

const { router: knowledgeRouter } = require('./routes/knowledge');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim())
    : false,
  credentials: false,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.json({
    name: 'seco-ai-platform',
    status: 'running',
    message: 'Starter architecture is ready.'
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'OK' });
});

app.use('/api/knowledge', knowledgeRouter);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    error: { code: 'ROUTE_NOT_FOUND' },
  });
});

app.use((error, req, res, next) => {
  const statusCode = Number(error.statusCode) || 500;
  const isServerError = statusCode >= 500;
  if (isServerError) console.error(error);
  res.status(statusCode).json({
    success: false,
    message: isServerError ? 'An unexpected server error occurred.' : error.message,
    error: { code: error.code || 'INTERNAL_ERROR', ...(error.details ? { details: error.details } : {}) },
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = { app };
