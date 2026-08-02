/** Database-backed JWT authentication middleware. @module middleware/authenticate */
'use strict';

const jwt = require('jsonwebtoken');
const { getPool } = require('../config/database');

/** Create a centralized-handler-compatible authentication error. */
function authError(statusCode, message, code) {
  const error = new Error(message);
  error.name = statusCode === 401 ? 'UnauthorizedError' : 'ForbiddenError';
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

/** Authenticate an access token and reload current user/role state from MySQL. */
async function authenticate(req, res, next) {
  try {
    const authorization = String(req.headers.authorization || '');
    const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) throw authError(401, 'A Bearer access token is required.', 'TOKEN_REQUIRED');
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
      const error = new Error('JWT_SECRET must contain at least 32 characters.');
      error.code = 'JWT_CONFIGURATION_ERROR';
      throw error;
    }
    let payload;
    try {
      payload = jwt.verify(match[1], secret, {
        algorithms: ['HS256'],
        issuer: process.env.JWT_ISSUER || 'seco-ai-platform',
        audience: process.env.JWT_AUDIENCE || 'seco-api',
      });
    } catch (error) {
      const code = error.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID';
      throw authError(401, code === 'TOKEN_EXPIRED' ? 'Access token has expired.' : 'Access token is invalid.', code);
    }
    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw authError(401, 'Access token subject is invalid.', 'TOKEN_INVALID');
    }
    const [rows] = await getPool().execute(
      `SELECT u.id,u.email,u.status,r.id AS role_id,r.name AS role_name,r.slug AS role_slug
       FROM users u INNER JOIN roles r ON r.id=u.role_id
       WHERE u.id=? LIMIT 1`,
      [userId]
    );
    if (!rows.length || rows[0].status !== 'active') {
      throw authError(401, 'User account is unavailable.', 'ACCOUNT_UNAVAILABLE');
    }
    req.user = Object.freeze({
      id: Number(rows[0].id), email: rows[0].email,
      role: Object.freeze({ id: Number(rows[0].role_id), name: rows[0].role_name, slug: rows[0].role_slug }),
    });
    req.auth = Object.freeze({ tokenId: payload.jti || null, issuedAt: payload.iat, expiresAt: payload.exp });
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { authenticate };

