const express       = require('express');
const authenticate   = require('../../middleware/authenticate');
const orgScope      = require('../../middleware/orgScope');
const validate      = require('../../middleware/validate');
const { authorize } = require('../../middleware/authorize');
const ctrl = require('./pastors.controller');
const {
  createPastorValidators, updatePastorValidators, listPastorsValidators,
  applicationValidators, reviewApplicationValidators, listApplicationsValidators,
  employmentValidators, endEmploymentValidators, listEmploymentsValidators,
} = require('./pastors.validators');

const router = express.Router();
router.use(authenticate, orgScope);

// Stats
router.get('/stats',        authorize('pastor:read'), ctrl.getPastorStats);

// Applications (recruitment pipeline)
router.get('/applications',  listApplicationsValidators, validate, authorize('pastor:read'),     ctrl.listApplications);
router.post('/applications', applicationValidators,     validate, authorize('pastor:recruit'),  ctrl.createApplication);
router.patch('/applications/:id', reviewApplicationValidators, validate, authorize('pastor:recruit:approve'), ctrl.reviewApplication);

// Employments
router.get('/employments',     listEmploymentsValidators, validate, authorize('pastor:read'),    ctrl.listEmployments);
router.post('/employments',    employmentValidators,       validate, authorize('pastor:employ'),  ctrl.createEmployment);
router.patch('/employments/:id', endEmploymentValidators,  validate, authorize('pastor:employ'),  ctrl.endEmployment);

// Pastor profiles
router.get('/',       listPastorsValidators, validate, authorize('pastor:read'),    ctrl.listPastors);
router.post('/',      createPastorValidators, validate, authorize('pastor:create'), ctrl.createPastor);
router.get('/:id',    authorize('pastor:read'),    ctrl.getPastor);
router.patch('/:id',  updatePastorValidators, validate, authorize('pastor:update'), ctrl.updatePastor);

module.exports = router;
