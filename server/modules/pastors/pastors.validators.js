const { body, query, param } = require('express-validator');

const ORDAIN = ['none', 'licensed', 'ordained'];
const EDU    = ['none', 'certificate', 'diploma', 'bachelors', 'masters', 'doctorate'];

const personFields = [
  body('first_name').trim().notEmpty().withMessage('First name is required.').isLength({ max: 100 }),
  body('middle_name').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('last_name').trim().notEmpty().withMessage('Last name is required.').isLength({ max: 100 }),
  body('gender').optional().isIn(['male', 'female']),
  body('date_of_birth').optional({ checkFalsy: true }).isISO8601(),
  body('phone_primary').optional({ checkFalsy: true }).trim()
    .matches(/^[\d\s\+\-\(\)]{7,20}$/).withMessage('Enter a valid phone number.'),
  body('email').optional({ checkFalsy: true }).trim().isEmail().normalizeEmail(),
  body('city').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('region').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
];

const createPastorValidators = [
  ...personFields,
  body('ordination_status').notEmpty().withMessage('Ordination status is required.').isIn(ORDAIN),
  body('ordination_date').optional({ checkFalsy: true }).isISO8601(),
  body('conference_name').optional({ checkFalsy: true }).trim().isLength({ max: 200 }),
  body('education_level').optional({ checkFalsy: true }).isIn(EDU),
  body('seminary').optional({ checkFalsy: true }).trim().isLength({ max: 200 }),
  body('languages').optional({ checkFalsy: true }).trim().isLength({ max: 255 }),
  body('years_ministry').optional({ checkFalsy: true }).isInt({ min: 0, max: 80 }).toInt(),
  body('marital_status').optional({ checkFalsy: true }).isIn(['single', 'married', 'divorced', 'widowed']),
  body('spouse_name').optional({ checkFalsy: true }).trim().isLength({ max: 200 }),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
];

const updatePastorValidators = [
  body('ordination_status').optional().isIn(ORDAIN),
  body('ordination_date').optional({ checkFalsy: true }).isISO8601(),
  body('conference_name').optional({ checkFalsy: true }).trim().isLength({ max: 200 }),
  body('education_level').optional({ checkFalsy: true }).isIn(EDU),
  body('seminary').optional({ checkFalsy: true }).trim().isLength({ max: 200 }),
  body('languages').optional({ checkFalsy: true }).trim().isLength({ max: 255 }),
  body('years_ministry').optional({ checkFalsy: true }).isInt({ min: 0, max: 80 }).toInt(),
  body('marital_status').optional({ checkFalsy: true }).isIn(['single', 'married', 'divorced', 'widowed']),
  body('spouse_name').optional({ checkFalsy: true }).trim().isLength({ max: 200 }),
  body('status').optional().isIn(['active', 'inactive', 'retired']),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
  // person updates
  body('first_name').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('last_name').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('phone_primary').optional({ checkFalsy: true }).trim().matches(/^[\d\s\+\-\(\)]{7,20}$/),
  body('email').optional({ checkFalsy: true }).trim().isEmail().normalizeEmail(),
  body('city').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('region').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
];

const listPastorsValidators = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
  query('search').optional().trim().isLength({ max: 100 }),
  query('org_id').optional().isUUID(),
  query('status').optional().isIn(['active', 'inactive', 'retired', 'all']),
  query('ordination').optional().isIn(ORDAIN),
];

const applicationValidators = [
  ...personFields,
  body('org_id').notEmpty().withMessage('Recruiting organization is required.').isUUID(),
  body('position_sought').trim().notEmpty().withMessage('Position sought is required.').isLength({ max: 150 }),
  body('ordination_status').optional({ checkFalsy: true }).isIn(ORDAIN),
  body('education_level').optional({ checkFalsy: true }).isIn(EDU),
  body('experience_years').optional({ checkFalsy: true }).isInt({ min: 0, max: 80 }).toInt(),
  body('motivation').optional({ checkFalsy: true }).trim().isLength({ max: 2000 }),
];

const reviewApplicationValidators = [
  body('status').notEmpty().withMessage('New status is required.')
    .isIn(['submitted', 'screening', 'interview', 'offer', 'hired', 'rejected', 'withdrawn']),
  body('review_note').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

const listApplicationsValidators = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
  query('status').optional().isIn(['submitted', 'screening', 'interview', 'offer', 'hired',
    'rejected', 'withdrawn', 'all']),
  query('org_id').optional().isUUID(),
  query('search').optional().trim().isLength({ max: 100 }),
];

const employmentValidators = [
  body('pastor_id').notEmpty().withMessage('Pastor is required.').isUUID(),
  body('org_id').notEmpty().withMessage('Employing organization is required.').isUUID(),
  body('position').trim().notEmpty().withMessage('Position is required.').isLength({ max: 150 }),
  body('employment_type').optional({ checkFalsy: true })
    .isIn(['full_time', 'part_time', 'stipend', 'volunteer']),
  body('start_date').notEmpty().withMessage('Start date is required.').isISO8601(),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

const endEmploymentValidators = [
  body('end_date').optional({ checkFalsy: true }).isISO8601(),
  body('end_reason').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  body('status').optional().isIn(['ended', 'terminated']),
];

const listEmploymentsValidators = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
  query('org_id').optional().isUUID(),
  query('pastor_id').optional().isUUID(),
  query('status').optional().isIn(['active', 'ended', 'terminated', 'all']),
];

module.exports = {
  createPastorValidators, updatePastorValidators, listPastorsValidators,
  applicationValidators, reviewApplicationValidators, listApplicationsValidators,
  employmentValidators, endEmploymentValidators, listEmploymentsValidators,
};
