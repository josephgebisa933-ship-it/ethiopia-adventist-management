/**
 * authenticate.js — JWT access token verification middleware.
 * Attaches req.user = { userId, email, roles[] } on success.
 */
const { verifyAccessToken } = require('../utils/tokenService');
const { AppError }          = require('./errorHandler');

const authenticate = (req, res, next) => {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required. Please log in.', 401));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyAccessToken(token);
    req.user = {
      userId: decoded.userId,
      email:  decoded.email,
      roles:  decoded.roles  || [],
      orgIds: decoded.orgIds || [],
    };
    next();
  } catch (err) {
    return next(new AppError('Invalid or expired token. Please log in again.', 401));
  }
};

module.exports = authenticate;
