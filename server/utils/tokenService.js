/**
 * tokenService.js — JWT token creation and verification.
 */
const jwt  = require('jsonwebtoken');
const env  = require('../config/env');

/**
 * Sign a short-lived access token.
 * Payload: { userId, email, roles[] }
 */
const signAccessToken = (payload) => {
  return jwt.sign(payload, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpires,
    issuer:    'amms.et',
    audience:  'amms-client',
  });
};

/**
 * Sign a long-lived refresh token.
 * Payload: { userId, tokenFamily } — minimal data only.
 */
const signRefreshToken = (payload) => {
  return jwt.sign(payload, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshExpires,
    issuer:    'amms.et',
    audience:  'amms-client',
  });
};

/**
 * Verify an access token. Returns decoded payload or throws.
 */
const verifyAccessToken = (token) => {
  return jwt.verify(token, env.jwt.accessSecret, {
    issuer:   'amms.et',
    audience: 'amms-client',
  });
};

/**
 * Verify a refresh token. Returns decoded payload or throws.
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, env.jwt.refreshSecret, {
    issuer:   'amms.et',
    audience: 'amms-client',
  });
};

module.exports = { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken };
