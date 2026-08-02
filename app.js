const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const { configureSecurity } = require('./config/security');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

configureSecurity(app);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.json({
    name: 'seco-ai-platform',
    status: 'running',
    message: 'Starter architecture is ready.'
  });
});

app.get('/health', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'OK' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = { app };
