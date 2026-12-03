/**
 * responseHelper.js — Standardised JSON response helpers.
 * All API responses follow the same envelope structure.
 */

/**
 * Send a successful response.
 * @param {object} res - Express response
 * @param {*}      data - Payload
 * @param {string} message - Human-readable message
 * @param {number} statusCode - HTTP status (default 200)
 */
const success = (res, data = null, message = 'Success', statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

/**
 * Send an error response.
 * Never expose internal error details in production.
 */
const error = (res, message = 'An error occurred', statusCode = 500, errors = null) => {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(statusCode).json(body);
};

module.exports = { success, error };
