/**
 * auth.routes.js — Auth route definitions.
 */
const express = require('express');
const authenticate = require('../../middleware/authenticate');
const validate = require('../../middleware/validate');
const { authLimiter } = require('../../middleware/rateLimiter');

const controller = require('./auth.controller');
const {
  loginValidators,
  forgotPasswordValidators,
  resetPasswordValidators,
  changePasswordValidators,
} = require('./auth.validators');

const router = express.Router();

// Public (rate-limited) endpoints
router.post('/login',           authLimiter, loginValidators, validate, controller.login);
router.post('/refresh',         authLimiter, controller.refresh);
router.post('/forgot-password', authLimiter, forgotPasswordValidators, validate, controller.forgotPassword);
router.post('/reset-password',  authLimiter, resetPasswordValidators, validate, controller.resetPassword);

// Public logout (safe even with invalid/absent token)
router.post('/logout', controller.logout);

// Authenticated endpoints
router.get('/me',              authenticate, controller.me);
router.post('/change-password', authenticate, changePasswordValidators, validate, controller.changePassword);

module.exports = router;
