const express      = require('express');
const authenticate = require('../../middleware/authenticate');
const orgScope     = require('../../middleware/orgScope');
const validate     = require('../../middleware/validate');
const { authorize } = require('../../middleware/authorize');
const ctrl         = require('./organizations.controller');
const { createOrgValidators, updateOrgValidators, listOrgValidators } = require('./organizations.validators');

const router = express.Router();
router.use(authenticate, orgScope);

router.get('/types',    ctrl.getOrgTypes);
router.get('/dropdown', ctrl.getDropdown);
router.get('/',    listOrgValidators, validate, authorize('org:read'),    ctrl.listOrganizations);
router.post('/',   createOrgValidators, validate, authorize('org:create'), ctrl.createOrganization);
router.get('/:id', authorize('org:read'),                                  ctrl.getOrganization);
router.patch('/:id',  updateOrgValidators, validate, authorize('org:update'), ctrl.updateOrganization);
router.delete('/:id', authorize('org:deactivate'),                            ctrl.archiveOrganization);
router.patch('/:id/admin', authorize('org:update'), ctrl.setAdministrator);

module.exports = router;
