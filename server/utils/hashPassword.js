/**
 * hashPassword.js — bcrypt wrappers.
 */
const bcrypt = require('bcryptjs');
const env    = require('../config/env');

const hash = async (plainText) => {
  return bcrypt.hash(plainText, env.bcryptSaltRounds);
};

const compare = async (plainText, hashed) => {
  return bcrypt.compare(plainText, hashed);
};

module.exports = { hash, compare };
