const { body, query } = require('express-validator');

const personFields = [
  body('first_name').trim().notEmpty().withMessage('First name is required.').isLength({ max: 100 }),
  body('middle_name').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('last_name').trim().notEmpty().withMessage('Last name is required.').isLength({ max: 100 }),
  body('gender').notEmpty().withMessage('Gender is required.').isIn(['male', 'female']),
  body('date_of_birth').optional({ checkFalsy: true }).isISO8601().withMessage('Enter a valid date.'),
  body('phone_primary').optional({ checkFalsy: true }).trim()
    .matches(/^[\d\s\+\-\(\)]{7,20}$/).withMessage('Enter a valid phone number.'),
  body('email').optional({ checkFalsy: true }).trim().isEmail().normalizeEmail(),
  body('address_line').optional({ checkFalsy: true }).trim().isLength({ max: 255 }),
  body('city').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('region').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
];

const registerMemberValidators = [
  ...personFields,
  body('org_id').notEmpty().withMessage('Church (organization) is required.').isUUID(),
  body('membership_type')
    .notEmpty().withMessage('Membership type is required.')
    .isIn(['baptism', 'profession_of_faith', 'rebaptism', 'transfer']),
  body('baptism_date').optional({ checkFalsy: true }).isISO8601(),
  body('baptism_place').optional({ checkFalsy: true }).trim().isLength({ max: 200 }),
  body('admission_date').optional({ checkFalsy: true }).isISO8601(),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
];

const updateMemberValidators = [
  ...personFields.map(v => {
    // Make all person fields optional for updates
    const clone = Object.assign(Object.create(Object.getPrototypeOf(v)), v);
    return v.optional ? v : v;
  }),
  body('first_name').optional().trim().isLength({ max: 100 }),
  body('last_name').optional().trim().isLength({ max: 100 }),
  body('gender').optional().isIn(['male', 'female']),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
];

const listMembersValidators = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
  query('search').optional().trim().isLength({ max: 100 }),
  query('org_id').optional().isUUID(),
  query('status').optional().isIn(['pending_approval','active','transferred_out','missing','deceased','removed','suspended','all']),
  query('gender').optional().isIn(['male','female']),
];

const transferValidators = [
  body('membership_id').notEmpty().isUUID(),
  body('to_org_id').notEmpty().withMessage('Destination church is required.').isUUID(),
  body('reason').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
  body('effective_date').optional({ checkFalsy: true }).isISO8601(),
];

const statusChangeValidators = [
  body('status')
    .notEmpty().withMessage('New status is required.')
    .isIn(['active','missing','deceased','removed','suspended']),
  body('note').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  body('event_date').optional({ checkFalsy: true }).isISO8601(),
];

const approveTransferValidators = [
  body('action').notEmpty().isIn(['approved', 'rejected']),
  body('review_note').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  body('effective_date').optional({ checkFalsy: true }).isISO8601(),
];

module.exports = {
  registerMemberValidators, updateMemberValidators, listMembersValidators,
  transferValidators, statusChangeValidators, approveTransferValidators,
};
