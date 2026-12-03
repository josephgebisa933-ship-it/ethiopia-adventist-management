/**
 * errorHandler.js — Global Express error handler.
 * Must be registered LAST in app.js.
 */
const logger = require('../utils/logger');
const env    = require('../config/env');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Operational errors (expected, e.g. wrong password) → warn level only
  // Unexpected errors (bugs) → error level for alerting
  if (err.isOperational) {
    logger.warn(`[${err.statusCode}] ${err.message}`);
  } else {
    logger.error(`${err.message}`, err);
  }

  // Multer file size error
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      message: 'Uploaded file exceeds the maximum allowed size.',
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }

  // MySQL duplicate entry
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      message: 'A record with this information already exists.',
    });
  }

  const statusCode = err.statusCode || 500;
  const message    = err.isOperational
    ? err.message
    : env.nodeEnv === 'production'
      ? 'An unexpected error occurred. Please contact support.'
      : err.message;

  return res.status(statusCode).json({ success: false, message });
};

/**
 * AppError — operational errors we throw intentionally.
 */
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode   = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = { errorHandler, AppError };
