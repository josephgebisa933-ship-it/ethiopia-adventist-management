/**
 * members.service.js — Membership management business logic.
 *
 * Key principles enforced here:
 * - Registration ≠ approval (pending_approval status)
 * - Person identity preserved across transfers
 * - Transfer requires explicit approval, never automatic
 * - All status changes written to membership_history (append-only)
 */
const { v4: uuidv4 } = require('uuid');
const db  = require('../../config/db');
const { writeAuditLog } = require('../../middleware/auditLogger');
const { AUDIT_ACTIONS, DEFAULT_PAGE_SIZE } = require('../../config/constants');
const { AppError } = require('../../middleware/errorHandler');

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Generate a unique membership number using the sequences table as an atomic counter. */
const generateMembershipNumber = async () => {
  const [result] = await db.execute(`INSERT INTO membership_sequences () VALUES ()`);
  const seq = String(result.insertId).padStart(6, '0');
  const year = new Date().getFullYear();
  return `MBR-${year}-${seq}`;
};

/** Append a row to membership_history (never update/delete). */
const appendHistory = async ({
  membership_id, person_id, event_type,
  from_status = null, to_status = null,
  from_org_id = null, to_org_id = null,
  note = null, performed_by, event_date,
}) => {
  await db.execute(
    `INSERT INTO membership_history
       (membership_id, person_id, event_type, from_status, to_status,
        from_org_id, to_org_id, note, performed_by, event_date)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [
      membership_id, person_id, event_type,
      from_status, to_status, from_org_id, to_org_id,
      note, performed_by,
      event_date || new Date().toISOString().split('T')[0],
    ]
  );
};

/** Build the org scope WHERE clause for queries. */
const buildOrgWhere = (orgScope) => {
  if (orgScope.isSuperAdmin) return { clause: '', params: [] };
  if (!orgScope.orgIds?.length) return { clause: 'AND 1=0', params: [] };
  const ph = orgScope.orgIds.map(() => '?').join(',');
  return { clause: `AND mr.org_id IN (${ph})`, params: orgScope.orgIds };
};

// ── Service Functions ─────────────────────────────────────────────────────────

/** List members with pagination, search, filters. */
const listMembers = async ({ orgScope, search, org_id, status = 'active', gender, page = 1, limit = DEFAULT_PAGE_SIZE }) => {
  const offset = (page - 1) * limit;
  const { clause: scopeClause, params: scopeParams } = buildOrgWhere(orgScope);

  let where = `mr.id IS NOT NULL ${scopeClause}`;
  const params = [...scopeParams];

  if (status && status !== 'all') { where += ` AND mr.status = ?`; params.push(status); }
  if (org_id)  { where += ` AND mr.org_id = ?`; params.push(org_id); }
  if (gender)  { where += ` AND p.gender = ?`; params.push(gender); }
  if (search) {
    where += ` AND (p.first_name LIKE ? OR p.last_name LIKE ? OR p.middle_name LIKE ?
                    OR mr.membership_number LIKE ? OR p.phone_primary LIKE ?)`;
    const q = `%${search}%`;
    params.push(q, q, q, q, q);
  }

  const [[{ total }]] = await db.execute(
    `SELECT COUNT(*) AS total
     FROM membership_records mr
     JOIN persons p ON p.id = mr.person_id
     WHERE ${where}`,
    params
  );

  const [rows] = await db.execute(
    `SELECT
       mr.id, mr.membership_number, mr.status, mr.membership_type,
       mr.baptism_date, mr.admission_date, mr.created_at, mr.approved_at,
       p.id AS person_id, p.first_name, p.middle_name, p.last_name,
       p.gender, p.date_of_birth, p.phone_primary, p.email,
       p.city, p.region,
       o.name AS church_name, o.id AS org_id
     FROM membership_records mr
     JOIN persons p ON p.id = mr.person_id
     JOIN organizations o ON o.id = mr.org_id
     WHERE ${where}
     ORDER BY p.last_name ASC, p.first_name ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total, page, limit };
};

/** Get a single member with full details + history. */
const getMemberById = async (id, orgScope) => {
  const { clause: scopeClause, params: scopeParams } = buildOrgWhere(orgScope);

  const [[record]] = await db.execute(
    `SELECT
       mr.*, p.first_name, p.middle_name, p.last_name, p.gender,
       p.date_of_birth, p.place_of_birth, p.national_id,
       p.phone_primary, p.phone_secondary, p.email,
       p.address_line, p.city, p.region, p.country, p.photo_url,
       o.name AS church_name, o.id AS church_id,
       u.full_name AS approved_by_name
     FROM membership_records mr
     JOIN persons p ON p.id = mr.person_id
     JOIN organizations o ON o.id = mr.org_id
     LEFT JOIN users u ON u.id = mr.approved_by
     WHERE mr.id = ? ${scopeClause}`,
    [id, ...scopeParams]
  );

  if (!record) throw new AppError('Member not found.', 404);

  const [history] = await db.execute(
    `SELECT mh.*, o1.name AS from_org_name, o2.name AS to_org_name, u.full_name AS performed_by_name
     FROM membership_history mh
     LEFT JOIN organizations o1 ON o1.id = mh.from_org_id
     LEFT JOIN organizations o2 ON o2.id = mh.to_org_id
     LEFT JOIN users u ON u.id = mh.performed_by
     WHERE mh.membership_id = ?
     ORDER BY mh.created_at DESC`,
    [id]
  );

  return { ...record, history };
};

/** Register a new member (creates person + membership_record). */
const registerMember = async ({
  first_name, middle_name, last_name, gender, date_of_birth,
  place_of_birth, national_id, phone_primary, phone_secondary,
  email, address_line, city, region, country,
  org_id, membership_type, baptism_date, baptism_place,
  admission_date, notes, performedBy, ipAddress,
}) => {
  // Check org exists and is a church-type
  const [[org]] = await db.execute(
    `SELECT o.id, ot.code FROM organizations o
     JOIN org_types ot ON ot.id = o.org_type_id
     WHERE o.id = ? AND o.deleted_at IS NULL`,
    [org_id]
  );
  if (!org) throw new AppError('Organization not found.', 404);

  // Basic duplicate detection: same name + DOB + phone in same org
  if (phone_primary) {
    const [[dup]] = await db.execute(
      `SELECT p.id FROM persons p
       JOIN membership_records mr ON mr.person_id = p.id
       WHERE LOWER(p.first_name) = LOWER(?) AND LOWER(p.last_name) = LOWER(?)
         AND p.phone_primary = ? AND mr.org_id = ? AND mr.status != 'transferred_out'`,
      [first_name, last_name, phone_primary, org_id]
    );
    if (dup) throw new AppError(
      'A member with the same name and phone number already exists in this church. Check for duplicates before proceeding.', 409
    );
  }

  const personId = uuidv4();
  await db.execute(
    `INSERT INTO persons
       (id, first_name, middle_name, last_name, gender, date_of_birth,
        place_of_birth, national_id, phone_primary, phone_secondary,
        email, address_line, city, region, country, created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      personId, first_name, middle_name || null, last_name, gender,
      date_of_birth || null, place_of_birth || null, national_id || null,
      phone_primary || null, phone_secondary || null, email || null,
      address_line || null, city || null, region || null,
      country || 'Ethiopia', performedBy,
    ]
  );

  const membershipId = uuidv4();
  const membershipNumber = await generateMembershipNumber();

  await db.execute(
    `INSERT INTO membership_records
       (id, person_id, membership_number, org_id, status, membership_type,
        baptism_date, baptism_place, admission_date, notes, created_by)
     VALUES (?,?,?,?,'pending_approval',?,?,?,?,?,?)`,
    [
      membershipId, personId, membershipNumber, org_id, membership_type,
      baptism_date || null, baptism_place || null, admission_date || null,
      notes || null, performedBy,
    ]
  );

  await appendHistory({
    membership_id: membershipId, person_id: personId,
    event_type: 'registered', to_status: 'pending_approval',
    to_org_id: org_id, performed_by: performedBy,
    note: `Registered via ${membership_type}`,
    event_date: new Date().toISOString().split('T')[0],
  });

  await writeAuditLog({
    action: AUDIT_ACTIONS.CREATE, tableName: 'membership_records',
    recordId: membershipId, newData: { membershipNumber, org_id, membership_type },
    performedBy, ipAddress,
    description: `Registered member ${first_name} ${last_name} (${membershipNumber})`,
  });

  return getMemberById(membershipId, { isSuperAdmin: true });
};

/** Update person details (not membership status). */
const updateMember = async ({ id, updates, performedBy, ipAddress, orgScope }) => {
  const record = await getMemberById(id, orgScope);

  const personFields = ['first_name','middle_name','last_name','gender','date_of_birth',
    'place_of_birth','national_id','phone_primary','phone_secondary','email',
    'address_line','city','region','country'];

  const setClauses = [];
  const params = [];
  for (const f of personFields) {
    if (updates[f] !== undefined) {
      setClauses.push(`${f} = ?`);
      params.push(updates[f] || null);
    }
  }

  if (setClauses.length) {
    params.push(record.person_id);
    await db.execute(
      `UPDATE persons SET ${setClauses.join(', ')}, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
      params
    );
  }

  // Update notes if provided
  if (updates.notes !== undefined) {
    await db.execute(
      `UPDATE membership_records SET notes = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
      [updates.notes || null, id]
    );
  }

  await writeAuditLog({
    action: AUDIT_ACTIONS.UPDATE, tableName: 'membership_records',
    recordId: id, performedBy, ipAddress,
    description: `Updated member record ${id}`,
  });

  return getMemberById(id, { isSuperAdmin: true });
};

/** Approve a pending membership. */
const approveMembership = async ({ id, performedBy, ipAddress, orgScope }) => {
  const record = await getMemberById(id, orgScope);

  if (record.status !== 'pending_approval') {
    throw new AppError(`Cannot approve a member with status "${record.status}".`, 400);
  }

  await db.execute(
    `UPDATE membership_records
     SET status = 'active', approved_by = ?, approved_at = UTC_TIMESTAMP(),
         updated_at = UTC_TIMESTAMP()
     WHERE id = ?`,
    [performedBy, id]
  );

  await appendHistory({
    membership_id: id, person_id: record.person_id,
    event_type: 'approved',
    from_status: 'pending_approval', to_status: 'active',
    performed_by: performedBy,
    event_date: new Date().toISOString().split('T')[0],
  });

  await writeAuditLog({
    action: AUDIT_ACTIONS.APPROVE, tableName: 'membership_records',
    recordId: id, performedBy, ipAddress,
    description: `Approved membership ${record.membership_number}`,
  });

  return getMemberById(id, { isSuperAdmin: true });
};

/** Change membership status (suspend, deceased, removed, etc.). */
const changeMemberStatus = async ({ id, status, note, event_date, performedBy, ipAddress, orgScope }) => {
  const record = await getMemberById(id, orgScope);
  const oldStatus = record.status;

  if (oldStatus === status) throw new AppError(`Member is already in "${status}" status.`, 400);
  if (oldStatus === 'deceased') throw new AppError('Cannot change status of a deceased member.', 400);

  const eventTypeMap = {
    active: 'reinstated', missing: 'status_changed',
    deceased: 'deceased', removed: 'removed', suspended: 'suspended',
  };

  await db.execute(
    `UPDATE membership_records SET status = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
    [status, id]
  );

  await appendHistory({
    membership_id: id, person_id: record.person_id,
    event_type: eventTypeMap[status] || 'status_changed',
    from_status: oldStatus, to_status: status,
    note: note || null, performed_by: performedBy,
    event_date: event_date || new Date().toISOString().split('T')[0],
  });

  await writeAuditLog({
    action: AUDIT_ACTIONS.UPDATE, tableName: 'membership_records',
    recordId: id, performedBy, ipAddress,
    description: `Changed member status from ${oldStatus} to ${status}`,
  });

  return getMemberById(id, { isSuperAdmin: true });
};

/** Submit a transfer request. Does NOT change status — requires approval. */
const requestTransfer = async ({ membership_id, to_org_id, reason, effective_date, performedBy, ipAddress, orgScope }) => {
  const record = await getMemberById(membership_id, orgScope);

  if (record.status !== 'active') {
    throw new AppError('Only active members can be transferred.', 400);
  }
  if (record.org_id === to_org_id) {
    throw new AppError('The destination church is the same as the current church.', 400);
  }

  // Check no pending transfer already exists
  const [[pending]] = await db.execute(
    `SELECT id FROM membership_transfers
     WHERE membership_id = ? AND status = 'pending'`,
    [membership_id]
  );
  if (pending) throw new AppError('This member already has a pending transfer request.', 409);

  // Verify destination org exists
  const [[toOrg]] = await db.execute(
    `SELECT id, name FROM organizations WHERE id = ? AND deleted_at IS NULL`,
    [to_org_id]
  );
  if (!toOrg) throw new AppError('Destination church not found.', 404);

  const transferId = uuidv4();
  await db.execute(
    `INSERT INTO membership_transfers
       (id, membership_id, person_id, from_org_id, to_org_id, reason,
        requested_by, effective_date, status)
     VALUES (?,?,?,?,?,?,?,?,'pending')`,
    [
      transferId, membership_id, record.person_id,
      record.org_id, to_org_id, reason || null,
      performedBy, effective_date || null,
    ]
  );

  await writeAuditLog({
    action: AUDIT_ACTIONS.TRANSFER, tableName: 'membership_transfers',
    recordId: transferId, performedBy, ipAddress,
    description: `Transfer request submitted for member ${record.membership_number} to ${toOrg.name}`,
  });

  return getTransferById(transferId);
};

/** Approve or reject a transfer request. */
const reviewTransfer = async ({ transfer_id, action, review_note, effective_date, performedBy, ipAddress, orgScope }) => {
  const [[transfer]] = await db.execute(
    `SELECT mt.*, mr.org_id AS current_org_id, mr.person_id,
            mr.membership_number, mr.status AS member_status
     FROM membership_transfers mt
     JOIN membership_records mr ON mr.id = mt.membership_id
     WHERE mt.id = ? AND mt.status = 'pending'`,
    [transfer_id]
  );
  if (!transfer) throw new AppError('Transfer request not found or already processed.', 404);

  // Cannot approve own request
  if (transfer.requested_by === performedBy) {
    throw new AppError('You cannot approve a transfer request you submitted.', 403);
  }

  await db.execute(
    `UPDATE membership_transfers
     SET status = ?, reviewed_by = ?, reviewed_at = UTC_TIMESTAMP(),
         review_note = ?, effective_date = COALESCE(?, effective_date),
         updated_at = UTC_TIMESTAMP()
     WHERE id = ?`,
    [action, performedBy, review_note || null, effective_date || null, transfer_id]
  );

  if (action === 'approved') {
    // Execute the transfer: move member to new org, update status
    await db.execute(
      `UPDATE membership_records
       SET org_id = ?, status = 'transferred_out', updated_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [transfer.to_org_id, transfer.membership_id]
    );

    // Create new membership record at destination org
    const newMembershipId = uuidv4();
    const newMembershipNumber = await generateMembershipNumber();
    await db.execute(
      `INSERT INTO membership_records
         (id, person_id, membership_number, org_id, status, membership_type,
          admission_date, created_by)
       VALUES (?,?,?,?,'active','transfer',?,?)`,
      [
        newMembershipId, transfer.person_id, newMembershipNumber,
        transfer.to_org_id,
        effective_date || new Date().toISOString().split('T')[0],
        performedBy,
      ]
    );

    // History: transferred_out at old org
    await appendHistory({
      membership_id: transfer.membership_id, person_id: transfer.person_id,
      event_type: 'transferred_out',
      from_status: 'active', to_status: 'transferred_out',
      from_org_id: transfer.from_org_id, to_org_id: transfer.to_org_id,
      note: review_note || null, performed_by: performedBy,
      event_date: effective_date || new Date().toISOString().split('T')[0],
    });

    // History: transferred_in at new org
    await appendHistory({
      membership_id: newMembershipId, person_id: transfer.person_id,
      event_type: 'transferred_in',
      from_org_id: transfer.from_org_id, to_org_id: transfer.to_org_id,
      to_status: 'active', note: review_note || null,
      performed_by: performedBy,
      event_date: effective_date || new Date().toISOString().split('T')[0],
    });
  }

  await writeAuditLog({
    action: action === 'approved' ? AUDIT_ACTIONS.APPROVE : AUDIT_ACTIONS.REJECT,
    tableName: 'membership_transfers', recordId: transfer_id,
    performedBy, ipAddress,
    description: `Transfer ${action} for member ${transfer.membership_number}`,
  });

  return getTransferById(transfer_id);
};

/** List transfer requests. */
const listTransfers = async ({ orgScope, status, page = 1, limit = DEFAULT_PAGE_SIZE }) => {
  const offset = (page - 1) * limit;
  const { clause: scopeClause, params: scopeParams } = buildOrgWhere({ ...orgScope, useTable: 'mt' });

  let where = `1=1`;
  const params = [...scopeParams];

  if (status && status !== 'all') { where += ` AND mt.status = ?`; params.push(status); }

  // For scoped users restrict to their orgs (from or to)
  if (!orgScope.isSuperAdmin && orgScope.orgIds?.length) {
    const ph = orgScope.orgIds.map(() => '?').join(',');
    where += ` AND (mt.from_org_id IN (${ph}) OR mt.to_org_id IN (${ph}))`;
    params.push(...orgScope.orgIds, ...orgScope.orgIds);
  }

  const [[{ total }]] = await db.execute(
    `SELECT COUNT(*) AS total FROM membership_transfers mt WHERE ${where}`, params
  );

  const [rows] = await db.execute(
    `SELECT mt.id, mt.status, mt.requested_at, mt.reviewed_at, mt.effective_date,
            mt.reason, mt.review_note,
            p.first_name, p.last_name, mr.membership_number,
            fo.name AS from_church, to_o.name AS to_church,
            ru.full_name AS requested_by_name, rv.full_name AS reviewed_by_name
     FROM membership_transfers mt
     JOIN membership_records mr ON mr.id = mt.membership_id
     JOIN persons p ON p.id = mt.person_id
     JOIN organizations fo ON fo.id = mt.from_org_id
     JOIN organizations to_o ON to_o.id = mt.to_org_id
     LEFT JOIN users ru ON ru.id = mt.requested_by
     LEFT JOIN users rv ON rv.id = mt.reviewed_by
     WHERE ${where}
     ORDER BY mt.requested_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total, page, limit };
};

/** Get a single transfer by ID. */
const getTransferById = async (id) => {
  const [[transfer]] = await db.execute(
    `SELECT mt.*, p.first_name, p.last_name, mr.membership_number,
            fo.name AS from_church, to_o.name AS to_church,
            ru.full_name AS requested_by_name, rv.full_name AS reviewed_by_name
     FROM membership_transfers mt
     JOIN membership_records mr ON mr.id = mt.membership_id
     JOIN persons p ON p.id = mt.person_id
     JOIN organizations fo ON fo.id = mt.from_org_id
     JOIN organizations to_o ON to_o.id = mt.to_org_id
     LEFT JOIN users ru ON ru.id = mt.requested_by
     LEFT JOIN users rv ON rv.id = mt.reviewed_by
     WHERE mt.id = ?`,
    [id]
  );
  if (!transfer) throw new AppError('Transfer not found.', 404);
  return transfer;
};

/** Get membership stats for the dashboard. */
const getMemberStats = async (orgScope) => {
  const { clause: scopeClause, params: scopeParams } = buildOrgWhere(orgScope);

  const [[stats]] = await db.execute(
    `SELECT
       COUNT(*) AS total,
       SUM(mr.status = 'active') AS active,
       SUM(mr.status = 'pending_approval') AS pending,
       SUM(mr.status = 'transferred_out') AS transferred,
       SUM(mr.status = 'deceased') AS deceased,
       SUM(p.gender = 'male' AND mr.status = 'active') AS male,
       SUM(p.gender = 'female' AND mr.status = 'active') AS female
     FROM membership_records mr
     JOIN persons p ON p.id = mr.person_id
     WHERE mr.id IS NOT NULL ${scopeClause}`,
    scopeParams
  );

  return stats;
};

module.exports = {
  listMembers, getMemberById, registerMember, updateMember,
  approveMembership, changeMemberStatus,
  requestTransfer, reviewTransfer, listTransfers, getTransferById,
  getMemberStats,
};
