/**
 * auth.controller.js — Request handlers for auth endpoints.
 */
const env = require('../../config/env');
const { REFRESH_TOKEN_COOKIE } = require('../../config/constants');
const authService = require('./auth.service');
const { success, error } = require('../../utils/responseHelper');

const isProd = env.nodeEnv === 'production';

/** Cookie options for the refresh token cookie */
const refreshCookieOptions = {
  httpOnly: true,
  secure:   isProd,
  sameSite: 'strict',
  path:     '/api/v1/auth',
  maxAge:   7 * 24 * 60 * 60 * 1000,
};

// POST /api/v1/auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login({
      email,
      password,
      ipAddress:  req.ip,
      userAgent:  req.headers['user-agent'],
    });

    res.cookie(REFRESH_TOKEN_COOKIE, result.refreshToken, refreshCookieOptions);

    return success(res, {
      accessToken: result.accessToken,
      user:        result.user,
    }, 'Login successful.', 200);
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/auth/refresh
const refresh = async (req, res, next) => {
  try {
    // Token from cookie or body (mobile/offline-friendly)
    const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] || req.body?.refreshToken;

    if (!refreshToken) {
      return error(res, 'Refresh token is missing.', 401);
    }

    const result = await authService.refreshAccessToken({
      refreshToken,
      ipAddress: req.ip,
    });

    res.cookie(REFRESH_TOKEN_COOKIE, result.refreshToken, refreshCookieOptions);

    return success(res, {
      accessToken:  result.accessToken,
      refreshToken: result.refreshToken,
    }, 'Token refreshed.', 200);
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/auth/logout
const logout = async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
    const userId = req.user?.userId || null;

    await authService.logout({ refreshToken, userId, ipAddress: req.ip });

    res.clearCookie(REFRESH_TOKEN_COOKIE, { path: '/api/v1/auth' });

    return success(res, null, 'Logged out successfully.', 200);
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/auth/forgot-password
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const rawToken = await authService.requestPasswordReset({
      email,
      ipAddress: req.ip,
    });

    // Always the same response, regardless of whether the email exists
    let data = null;
    if (rawToken && !isProd) {
      // Expose the token ONLY in non-production, for manual testing
      data = { resetToken: rawToken };
    }

    return success(res, data,
      'If the email is registered, a password reset link has been generated.', 200);
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/auth/reset-password
const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    await authService.resetPassword({
      token,
      newPassword,
      ipAddress: req.ip,
    });
    return success(res, null, 'Password has been reset. You can now log in.', 200);
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/auth/change-password
const changePassword = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword({
      userId,
      currentPassword,
      newPassword,
      ipAddress: req.ip,
    });

    res.clearCookie(REFRESH_TOKEN_COOKIE, { path: '/api/v1/auth' });

    return success(res, null, 'Password changed. Please log in again.', 200);
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/auth/me
const me = async (req, res, next) => {
  try {
    const profile = await authService.getMe(req.user.userId);
    return success(res, profile, 'Profile loaded.', 200);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  me,
};
