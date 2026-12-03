const express      = require('express');
const authenticate = require('../../middleware/authenticate');
const orgScope     = require('../../middleware/orgScope');
const validate     = require('../../middleware/validate');
const { authorize } = require('../../middleware/authorize');
const ctrl = require('./members.controller');
const {
  registerMemberValidators, updateMemberValidators, listMembersValidators,
  transferValidators, statusChangeValidators, approveTransferValidators,
} = require('./members.validators');

const router = express.Router();
router.use(authenticate, orgScope);

router.get('/stats',          authorize('member:read'),   ctrl.getMemberStats);
router.get('/transfers',      authorize('member:read'),   ctrl.listTransfers);
router.post('/transfers',     transferValidators, validate, authorize('member:transfer'), ctrl.requestTransfer);
router.patch('/transfers/:id', approveTransferValidators, validate, authorize('member:transfer:approve'), ctrl.reviewTransfer);

router.get('/',    listMembersValidators, validate, authorize('member:read'),   ctrl.listMembers);
router.post('/',   registerMemberValidators, validate, authorize('member:create'), ctrl.registerMember);
router.get('/:id', authorize('member:read'),   ctrl.getMember);
router.patch('/:id',         updateMemberValidators, validate, authorize('member:update'), ctrl.updateMember);
router.post('/:id/approve',  authorize('member:approve'), ctrl.approveMembership);
router.patch('/:id/status',  statusChangeValidators, validate, authorize('member:status'), ctrl.changeStatus);

module.exports = router;
