const { body, query } = require('express-validator');

const createOrgValidators = [
  body('name').trim().notEmpty().withMessage('Organization name is required.')
    .isLength({ min: 2, max: 200 }).withMessage('Name must be 2–200 characters.'),
  body('org_type_id').notEmpty().withMessage('Organization type is required.')
    .isInt({ min: 1 }).withMessage('Invalid organization type.').toInt(),
  body('parent_org_id').optional({ checkFalsy: true })
    .isUUID().withMessage('Invalid parent organization ID.'),
  body('code').optional({ checkFalsy: true }).trim().isLength({ max: 50 }),
  body('address_line').optional({ checkFalsy: true }).trim().isLength({ max: 255 }),
  body('city').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('region').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('phone').optional({ checkFalsy: true }).trim()
    .matches(/^[\d\s\+\-\(\)]{7,20}$/).withMessage('Enter a valid phone number.'),
  body('email').optional({ checkFalsy: true }).trim()
    .isEmail().withMessage('Enter a valid email.').normalizeEmail(),
  body('website').optional({ checkFalsy: true }).trim()
    .isURL().withMessage('Enter a valid URL.'),
  body('registration_date').optional({ checkFalsy: true })
    .isISO8601().withMessage('Enter a valid date (YYYY-MM-DD).'),
];

const updateOrgValidators = [
  body('name').optional().trim().isLength({ min: 2, max: 200 })
    .withMessage('Name must be 2–200 characters.'),
  body('code').optional({ checkFalsy: true }).trim().isLength({ max: 50 }),
  body('address_line').optional({ checkFalsy: true }).trim().isLength({ max: 255 }),
  body('city').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('region').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('phone').optional({ checkFalsy: true }).trim()
    .matches(/^[\d\s\+\-\(\)]{7,20}$/).withMessage('Enter a valid phone number.'),
  body('email').optional({ checkFalsy: true }).trim()
    .isEmail().withMessage('Enter a valid email.').normalizeEmail(),
  body('status').optional()
    .isIn(['active', 'inactive', 'archived']).withMessage('Invalid status value.'),
  body('registration_date').optional({ checkFalsy: true })
    .isISO8601().withMessage('Enter a valid date.'),
];

const listOrgValidators = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
  query('search').optional().trim().isLength({ max: 100 }),
  query('org_type_id').optional().isInt({ min: 1 }).toInt(),
  query('parent_org_id').optional(),
  query('status').optional().isIn(['active', 'inactive', 'archived', 'all']),
];

module.exports = { createOrgValidators, updateOrgValidators, listOrgValidators };
