/**
 * users.validators.js — Validators for user management endpoints.
 */
const { body, query } = require('express-validator');

const createUserValidators = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required.')
    .isEmail().withMessage('Enter a valid email address.')
    .normalizeEmail(),

  body('full_name')
    .trim()
    .notEmpty().withMessage('Full name is required.')
    .isLength({ min: 2, max: 200 }).withMessage('Full name must be 2–200 characters.'),

  body('phone')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[\d\s\+\-\(\)]{7,20}$/).withMessage('Enter a valid phone number.'),

  body('password')
    .notEmpty().withMessage('Initial password is required.')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter.')
    .matches(/[0-9]/).withMessage('Password must contain at least one number.'),
];

const updateUserValidators = [
  body('full_name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 200 }).withMessage('Full name must be 2–200 characters.'),

  body('phone')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^[\d\s\+\-\(\)]{7,20}$/).withMessage('Enter a valid phone number.'),
];

const listUsersValidators = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer.').toInt(),
  query('limit').optional().isInt({ min: 1, max: 200 }).withMessage('Limit must be between 1 and 200.').toInt(),
  query('search').optional().trim().isLength({ max: 100 }),
];

module.exports = { createUserValidators, updateUserValidators, listUsersValidators };
