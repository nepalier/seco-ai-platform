const assert = require('assert');
const { describe, it, before, after } = require('node:test');
const express = require('express');
const { notFoundHandler } = require('../middleware/notFoundHandler');
const { errorHandler } = require('../middleware/errorHandler');

const app = express();
app.use(express.json());
app.get('/ok', (req, res) => res.json({ ok: true }));
app.use(notFoundHandler);
app.use(errorHandler);

let server;
let port;

before(async () => {
  server = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance));
  });
  port = server.address().port;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe('Unknown route error envelope', () => {
  it('returns the standardized JSON error payload', async () => {
    const response = await fetch(`http://127.0.0.1:${port}/missing-route`);
    const payload = await response.json();

    assert.strictEqual(response.status, 404);
    assert.strictEqual(payload.success, false);
    assert.strictEqual(payload.message, 'Route not found: /missing-route');
    assert.deepStrictEqual(payload.errors, ['Route not found: /missing-route']);
  });
});
