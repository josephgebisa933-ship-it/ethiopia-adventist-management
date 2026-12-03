/**
 * pastors.service.js — Pastor recruitment & employment business logic.
 *
 * Principles:
 * - One person = one pastor profile (identity preserved across orgs).
 * - Recruitment pipeline: submitted → screening → interview → offer → hired.
 * - Employment creation is explicit and never automatic from an application.
 * - A pastor has at most one active employment at a time.
 * - All significant changes appended to pastor_history (append-only).
 */
const { v4: uuidv4 } = require('uuid');
const db  = require('../../config/db');
const { writeAuditLog } = require('../../middleware/auditLogger');
const { AUDIT_ACTIONS, DEFAULT_PAGE_SIZE } = require('../../config/constants');
const { AppError } = require('../../middleware/errorHandler');

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Scope pastors by org of their ACTIVE employment. */
const buildPastorOrgWhere = (orgScope) => {
  if (orgScope.isSuperAdmin) return { clause: '', params: [] };
  if (!orgScope.orgIds?.length) return { clause: 'AND 1=0', params: [] };
  const ph = orgScope.orgIds.map(() => '?').join(',');
  return { clause: `AND pe.org_id IN (${ph})`, params: orgScope.orgIds };
};

/** Append a row to pastor_history (never update/delete). */
const appendHistory = async ({
  pastor_id, employment_id = null, event_type,
  from_status = null, to_status = null,
  from_org_id = null, to_org_id = null,
  note = null, performed_by, event_date,
}) => {
  await db.execute(
    `INSERT INTO pastor_history
       (pastor_id, employment_id, event_type, from_status, to_status,
        from_org_id, to_org_id, note, performed_by, event_date)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [
      pastor_id, employment_id, event_type,
      from_status, to_status, from_org_id, to_org_id,
      note, performed_by,
      event_date || new Date().toISOString().split('T')[0],
    ]
  );
};

const createPerson = async ({ first_name, middle_name, last_name, gender, date_of_birth,
  phone_primary, email, city, region, performedBy }) => {
  const personId = uuidv4();
  await db.execute(
    `INSERT INTO persons
       (id, first_name, middle_name, last_name, gender, date_of_birth,
        phone_primary, email, city, region, country, created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,'Ethiopia',?)`,
    [
      personId, first_name, middle_name || null, last_name, gender || 'male',
      date_of_birth || null, phone_primary || null, email || null,
      city || null, region || null, performedBy,
    ]
  );
  return personId;
};

const updatePerson = async (personId, updates) => {
  const fields = ['first_name', 'middle_name', 'last_name', 'phone_primary', 'email', 'city', 'region'];
  const setClauses = [];
  const params = [];
  for (const f of fields) {
    if (updates[f] !== undefined) { setClauses.push(`${f} = ?`); params.push(updates[f] || null); }
  }
  if (setClauses.length) {
    params.push(personId);
    await db.execute(`UPDATE persons SET ${setClauses.join(', ')}, updated_at = UTC_TIMESTAMP() WHERE id = ?`, params);
  }
};

// ── Pastor profiles ────────────────────────────────────────────────────────────

const listPastors = async ({ orgScope, search, org_id, status = 'active', ordination, page = 1, limit = DEFAULT_PAGE_SIZE }) => {
  const offset = (page - 1) * limit;
  const { clause: scopeClause, params: scopeParams } = buildPastorOrgWhere(orgScope);

  let where = `pp.id IS NOT NULL ${scopeClause}`;
  const params = [...scopeParams];

  if (status && status !== 'all') { where += ` AND pp.status = ?`; params.push(status); }
  if (ordination) { where += ` AND pp.ordination_status = ?`; params.push(ordination); }
  if (search) {
    where += ` AND (p.first_name LIKE ? OR p.last_name LIKE ? OR p.middle_name LIKE ? OR p.phone_primary LIKE ?)`;
    const q = `%${search}%`;
    params.push(q, q, q, q);
  }

  const [[{ total }]] = await db.execute(
    `SELECT COUNT(DISTINCT pp.id) AS total
     FROM pastor_profiles pp
     JOIN persons p ON p.id = pp.person_id
     LEFT JOIN pastor_employments pe ON pe.pastor_id = pp.id AND pe.status = 'active'
     WHERE ${where}`,
    params
  );

  const [rows] = await db.execute(
    `SELECT DISTINCT
       pp.id, pp.ordination_status, pp.ordination_date, pp.conference_name,
       pp.education_level, pp.seminary, pp.languages, pp.years_ministry,
       pp.marital_status, pp.spouse_name, pp.status, pp.created_at,
       p.id AS person_id, p.first_name, p.middle_name, p.last_name,
       p.gender, p.date_of_birth, p.phone_primary, p.email, p.city, p.region,
       pe.id AS active_employment_id, pe.position AS current_position,
       pe.employment_type, pe.start_date AS employed_since,
       eo.name AS current_org_name, eo.id AS current_org_id
     FROM pastor_profiles pp
     JOIN persons p ON p.id = pp.person_id
     LEFT JOIN pastor_employments pe ON pe.pastor_id = pp.id AND pe.status = 'active'
     LEFT JOIN organizations eo ON eo.id = pe.org_id
     WHERE ${where}
     ORDER BY p.last_name ASC, p.first_name ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total, page, limit };
};

const getPastorById = async (id, orgScope) => {
  const { clause: scopeClause, params: scopeParams } = buildPastorOrgWhere(orgScope);

  const [[pastor]] = await db.execute(
    `SELECT
       pp.*, p.first_name, p.middle_name, p.last_name, p.gender,
       p.date_of_birth, p.phone_primary, p.email, p.city, p.region,
       u.full_name AS created_by_name
     FROM pastor_profiles pp
     JOIN persons p ON p.id = pp.person_id
     LEFT JOIN users u ON u.id = pp.created_by
     WHERE pp.id = ? ${orgScope.isSuperAdmin ? '' : `AND EXISTS (
       SELECT 1 FROM pastor_employments pe2
       WHERE pe2.pastor_id = pp.id AND pe2.status = 'active' AND pe2.org_id IN (${orgScope.orgIds.map(() => '?').join(',')})
     )`}`,
    [id, ...scopeParams]
  );

  if (!pastor) throw new AppError('Pastor not found in your organizational scope.', 404);

  const [employments] = await db.execute(
    `SELECT pe.*, o.name AS org_name, u.full_name AS created_by_name
     FROM pastor_employments pe
     JOIN organizations o ON o.id = pe.org_id
     LEFT JOIN users u ON u.id = pe.created_by
     WHERE pe.pastor_id = ?
     ORDER BY pe.start_date DESC`,
    [id]
  );

  const [history] = await db.execute(
    `SELECT ph.*, o1.name AS from_org_name, o2.name AS to_org_name, u.full_name AS performed_by_name
     FROM pastor_history ph
     LEFT JOIN organizations o1 ON o1.id = ph.from_org_id
     LEFT JOIN organizations o2 ON o2.id = ph.to_org_id
     LEFT JOIN users u ON u.id = ph.performed_by
     WHERE ph.pastor_id = ?
     ORDER BY ph.created_at DESC`,
    [id]
  );

  return { ...pastor, employments, history };
};

const createPastor = async (payload) => {
  const {
    first_name, middle_name, last_name, gender, date_of_birth,
    phone_primary, email, city, region,
    ordination_status, ordination_date, conference_name, education_level,
    seminary, languages, years_ministry, marital_status, spouse_name, notes,
    performedBy, ipAddress,
  } = payload;

  const personId = await createPerson({
    first_name, middle_name, last_name, gender, date_of_birth,
    phone_primary, email, city, region, performedBy,
  });

  const pastorId = uuidv4();
  await db.execute(
    `INSERT INTO pastor_profiles
       (id, person_id, ordination_status, ordination_date, conference_name,
        education_level, seminary, languages, years_ministry,
        marital_status, spouse_name, notes, created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      pastorId, personId, ordination_status, ordination_date || null,
      conference_name || null, education_level || 'none', seminary || null,
      languages || null, years_ministry || null,
      marital_status || null, spouse_name || null, notes || null, performedBy,
    ]
  );

  await appendHistory({
    pastor_id: pastorId, event_type: 'registered',
    to_status: 'active', performed_by: performedBy,
    note: `Registered as ${ordination_status}`,
  });

  await writeAuditLog({
    action: AUDIT_ACTIONS.CREATE, tableName: 'pastor_profiles',
    recordId: pastorId, performedBy, ipAddress,
    newData: { first_name, last_name, ordination_status },
    description: `Registered pastor ${first_name} ${last_name}`,
  });

  return getPastorById(pastorId, { isSuperAdmin: true });
};

const updatePastor = async ({ id, updates, performedBy, ipAddress, orgScope }) => {
  const pastor = await getPastorById(id, orgScope);

  const profileFields = ['ordination_status', 'ordination_date', 'conference_name',
    'education_level', 'seminary', 'languages', 'years_ministry',
    'marital_status', 'spouse_name', 'status', 'notes'];

  const setClauses = [];
  const params = [];
  for (const f of profileFields) {
    if (updates[f] !== undefined) { setClauses.push(`${f} = ?`); params.push(updates[f] === '' ? null : updates[f]); }
  }
  if (setClauses.length) {
    params.push(id);
    await db.execute(`UPDATE pastor_profiles SET ${setClauses.join(', ')} WHERE id = ?`, params);
  }

  const personFields = ['first_name', 'middle_name', 'last_name', 'phone_primary', 'email', 'city', 'region'];
  const personUpdates = {};
  for (const f of personFields) if (updates[f] !== undefined) personUpdates[f] = updates[f];
  if (Object.keys(personUpdates).length) await updatePerson(pastor.person_id, personUpdates);

  if (updates.status && updates.status !== pastor.status) {
    await appendHistory({
      pastor_id: id, event_type: 'status_changed',
      from_status: pastor.status, to_status: updates.status,
      performed_by: performedBy,
    });
  }

  await writeAuditLog({
    action: AUDIT_ACTIONS.UPDATE, tableName: 'pastor_profiles',
    recordId: id, performedBy, ipAddress,
    description: `Updated pastor record ${id}`,
  });

  return getPastorById(id, { isSuperAdmin: true });
};

// ── Recruitment applications ───────────────────────────────────────────────────

const listApplications = async ({ orgScope, status, org_id, search, page = 1, limit = DEFAULT_PAGE_SIZE }) => {
  const offset = (page - 1) * limit;

  let where = `pa.id IS NOT NULL`;
  const params = [];

  if (status && status !== 'all') { where += ` AND pa.status = ?`; params.push(status); }
  if (org_id)  { where += ` AND pa.org_id = ?`; params.push(org_id); }
  if (search) {
    where += ` AND (p.first_name LIKE ? OR p.last_name LIKE ? OR pa.position_sought LIKE ?)`;
    const q = `%${search}%`;
    params.push(q, q, q);
  }
  if (!orgScope.isSuperAdmin) {
    if (!orgScope.orgIds?.length) return { rows: [], total: 0, page, limit };
    const ph = orgScope.orgIds.map(() => '?').join(',');
    where += ` AND pa.org_id IN (${ph})`;
    params.push(...orgScope.orgIds);
  }

  const [[{ total }]] = await db.execute(
    `SELECT COUNT(*) AS total
     FROM pastor_applications pa
     JOIN persons p ON p.id = pa.person_id
     WHERE ${where}`,
    params
  );

  const [rows] = await db.execute(
    `SELECT pa.id, pa.status, pa.position_sought, pa.ordination_status,
            pa.education_level, pa.experience_years, pa.motivation,
            pa.review_note, pa.reviewed_at, pa.applied_date, pa.created_at,
            p.id AS person_id, p.first_name, p.middle_name, p.last_name,
            p.gender, p.phone_primary, p.email, p.city, p.region,
            o.name AS org_name, o.id AS org_id,
            u.full_name AS reviewed_by_name
     FROM pastor_applications pa
     JOIN persons p ON p.id = pa.person_id
     JOIN organizations o ON o.id = pa.org_id
     LEFT JOIN users u ON u.id = pa.reviewed_by
     WHERE ${where}
     ORDER BY pa.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total, page, limit };
};

const createApplication = async (payload) => {
  const {
    first_name, middle_name, last_name, gender, date_of_birth,
    phone_primary, email, city, region,
    org_id, position_sought, ordination_status, education_level,
    experience_years, motivation,
    performedBy, ipAddress,
  } = payload;

  const [[org]] = await db.execute(
    `SELECT id, name FROM organizations WHERE id = ? AND deleted_at IS NULL`,
    [org_id]
  );
  if (!org) throw new AppError('Recruiting organization not found.', 404);

  const personId = await createPerson({
    first_name, middle_name, last_name, gender, date_of_birth,
    phone_primary, email, city, region, performedBy,
  });

  const appId = uuidv4();
  await db.execute(
    `INSERT INTO pastor_applications
       (id, person_id, org_id, position_sought, ordination_status, education_level,
        experience_years, motivation, status, applied_date, created_by)
     VALUES (?,?,?,?,?,?,?,?,'submitted',CURDATE(),?)`,
    [
      appId, personId, org_id, position_sought,
      ordination_status || 'none', education_level || 'none',
      experience_years || null, motivation || null, performedBy,
    ]
  );

  await writeAuditLog({
    action: AUDIT_ACTIONS.CREATE, tableName: 'pastor_applications',
    recordId: appId, performedBy, ipAddress,
    description: `Pastor application submitted for ${position_sought} at ${org.name}`,
  });

  return getApplicationById(appId);
};

const getApplicationById = async (id) => {
  const [[app]] = await db.execute(
    `SELECT pa.*, p.first_name, p.middle_name, p.last_name, p.phone_primary, p.email,
            o.name AS org_name, u.full_name AS reviewed_by_name
     FROM pastor_applications pa
     JOIN persons p ON p.id = pa.person_id
     JOIN organizations o ON o.id = pa.org_id
     LEFT JOIN users u ON u.id = pa.reviewed_by
     WHERE pa.id = ?`,
    [id]
  );
  if (!app) throw new AppError('Application not found.', 404);
  return app;
};

const reviewApplication = async ({ id, status, review_note, performedBy, ipAddress, orgScope }) => {
  const app = await getApplicationById(id);

  if (!orgScope.isSuperAdmin && !orgScope.orgIds?.includes(app.org_id)) {
    throw new AppError('This application belongs to another organization.', 403);
  }
  if (['hired', 'rejected', 'withdrawn'].includes(app.status)) {
    throw new AppError(`This application is already ${app.status} and can no longer be reviewed.`, 400);
  }
  if (status === app.status) {
    throw new AppError(`The application is already in "${status}" status.`, 400);
  }

  await db.execute(
    `UPDATE pastor_applications
     SET status = ?, review_note = ?, reviewed_by = ?, reviewed_at = UTC_TIMESTAMP()
     WHERE id = ?`,
    [status, review_note || app.review_note, performedBy, id]
  );

  await writeAuditLog({
    action: status === 'rejected' ? AUDIT_ACTIONS.REJECT : AUDIT_ACTIONS.UPDATE,
    tableName: 'pastor_applications', recordId: id, performedBy, ipAddress,
    description: `Pastor application ${id} moved to ${status}`,
  });

  return getApplicationById(id);
};

// ── Employments ───────────────────────────────────────────────────────────────

const listEmployments = async ({ orgScope, org_id, pastor_id, status = 'active', page = 1, limit = DEFAULT_PAGE_SIZE }) => {
  const offset = (page - 1) * limit;

  let where = `pe.id IS NOT NULL`;
  const params = [];

  if (status && status !== 'all') { where += ` AND pe.status = ?`; params.push(status); }
  if (org_id)   { where += ` AND pe.org_id = ?`; params.push(org_id); }
  if (pastor_id){ where += ` AND pe.pastor_id = ?`; params.push(pastor_id); }
  if (!orgScope.isSuperAdmin) {
    if (!orgScope.orgIds?.length) return { rows: [], total: 0, page, limit };
    const ph = orgScope.orgIds.map(() => '?').join(',');
    where += ` AND pe.org_id IN (${ph})`;
    params.push(...orgScope.orgIds);
  }

  const [[{ total }]] = await db.execute(
    `SELECT COUNT(*) AS total FROM pastor_employments pe WHERE ${where}`, params
  );

  const [rows] = await db.execute(
    `SELECT pe.*, o.name AS org_name,
            pp.id AS pastor_id, p.first_name, p.middle_name, p.last_name,
            pp.ordination_status,
            u.full_name AS created_by_name
     FROM pastor_employments pe
     JOIN organizations o ON o.id = pe.org_id
     JOIN pastor_profiles pp ON pp.id = pe.pastor_id
     JOIN persons p ON p.id = pp.person_id
     LEFT JOIN users u ON u.id = pe.created_by
     WHERE ${where}
     ORDER BY pe.start_date DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total, page, limit };
};

const createEmployment = async (payload) => {
  const {
    pastor_id, org_id, position, employment_type, start_date, notes,
    performedBy, ipAddress, orgScope,
  } = payload;

  // Scope: the employing org must be in the caller's scope
  if (!orgScope.isSuperAdmin && !orgScope.orgIds?.includes(org_id)) {
    throw new AppError('You can only employ pastors within your organizational scope.', 403);
  }

  const [[pastor]] = await db.execute(
    `SELECT pp.id, pp.status, p.first_name, p.last_name, pp.person_id
     FROM pastor_profiles pp JOIN persons p ON p.id = pp.person_id
     WHERE pp.id = ?`,
    [pastor_id]
  );
  if (!pastor) throw new AppError('Pastor not found.', 404);
  if (pastor.status === 'retired') throw new AppError('A retired pastor cannot be employed.', 400);

  const [[org]] = await db.execute(
    `SELECT id, name FROM organizations WHERE id = ? AND deleted_at IS NULL`, [org_id]
  );
  if (!org) throw new AppError('Employing organization not found.', 404);

  // One active employment at a time
  const [[active]] = await db.execute(
    `SELECT pe.id, o.name AS org_name FROM pastor_employments pe
     JOIN organizations o ON o.id = pe.org_id
     WHERE pe.pastor_id = ? AND pe.status = 'active'`,
    [pastor_id]
  );
  if (active) {
    throw new AppError(
      `This pastor already has an active employment at ${active.org_name}. End it first.`,
      409
    );
  }

  const empId = uuidv4();
  await db.execute(
    `INSERT INTO pastor_employments
       (id, pastor_id, org_id, position, employment_type, start_date, status, end_reason, created_by)
     VALUES (?,?,?,?,?,?,'active',?,?)`,
    [
      empId, pastor_id, org_id, position,
      employment_type || 'full_time', start_date, notes || null, performedBy,
    ]
  );

  // Reactivate pastor profile if inactive
  await db.execute(
    `UPDATE pastor_profiles SET status = 'active' WHERE id = ? AND status = 'inactive'`,
    [pastor_id]
  );

  await appendHistory({
    pastor_id, employment_id: empId, event_type: 'employed',
    to_status: 'active', to_org_id: org_id,
    note: `${position} (${employment_type || 'full_time'})`,
    performed_by: performedBy, event_date: start_date,
  });

  await writeAuditLog({
    action: AUDIT_ACTIONS.CREATE, tableName: 'pastor_employments',
    recordId: empId, performedBy, ipAddress,
    description: `Employed ${pastor.first_name} ${pastor.last_name} as ${position} at ${org.name}`,
  });

  return getEmploymentById(empId);
};

const getEmploymentById = async (id) => {
  const [[emp]] = await db.execute(
    `SELECT pe.*, o.name AS org_name,
            pp.id AS pastor_id, p.first_name, p.last_name, pp.ordination_status
     FROM pastor_employments pe
     JOIN organizations o ON o.id = pe.org_id
     JOIN pastor_profiles pp ON pp.id = pe.pastor_id
     JOIN persons p ON p.id = pp.person_id
     WHERE pe.id = ?`,
    [id]
  );
  if (!emp) throw new AppError('Employment not found.', 404);
  return emp;
};

const endEmployment = async ({ id, end_date, end_reason, status, performedBy, ipAddress, orgScope }) => {
  const emp = await getEmploymentById(id);

  if (!orgScope.isSuperAdmin && !orgScope.orgIds?.includes(emp.org_id)) {
    throw new AppError('This employment belongs to another organization.', 403);
  }
  if (emp.status !== 'active') {
    throw new AppError(`This employment is already ${emp.status}.`, 400);
  }

  const finalStatus = status || 'ended';
  const finalDate = end_date || new Date().toISOString().split('T')[0];

  await db.execute(
    `UPDATE pastor_employments
     SET status = ?, end_date = ?, end_reason = ?, updated_at = UTC_TIMESTAMP()
     WHERE id = ?`,
    [finalStatus, finalDate, end_reason || null, id]
  );

  await appendHistory({
    pastor_id: emp.pastor_id, employment_id: id,
    event_type: finalStatus === 'terminated' ? 'terminated' : 'ended',
    from_status: 'active', to_status: finalStatus,
    from_org_id: emp.org_id,
    note: end_reason || null,
    performed_by: performedBy, event_date: finalDate,
  });

  await writeAuditLog({
    action: AUDIT_ACTIONS.UPDATE, tableName: 'pastor_employments',
    recordId: id, performedBy, ipAddress,
    description: `Employment ${id} ${finalStatus} effective ${finalDate}`,
  });

  return getEmploymentById(id);
};

// ── Stats ─────────────────────────────────────────────────────────────────────

const getPastorStats = async (orgScope) => {
  let orgClause = '';
  const params = [];
  if (!orgScope.isSuperAdmin) {
    if (!orgScope.orgIds?.length) {
      return { total: 0, active: 0, retired: 0, ordained: 0, licensed: 0, employed: 0, pending_apps: 0 };
    }
    const ph = orgScope.orgIds.map(() => '?').join(',');
    orgClause = `AND pe.org_id IN (${ph})`;
    params.push(...orgScope.orgIds);
  }

  const [[stats]] = await db.execute(
    `SELECT
       (SELECT COUNT(DISTINCT pp.id) FROM pastor_profiles pp
          LEFT JOIN pastor_employments pe ON pe.pastor_id = pp.id AND pe.status = 'active'
          WHERE 1=1 ${orgClause})                                    AS total,
       (SELECT COUNT(DISTINCT pp.id) FROM pastor_profiles pp
          LEFT JOIN pastor_employments pe ON pe.pastor_id = pp.id AND pe.status = 'active'
          WHERE pp.status = 'active' ${orgClause})                  AS active,
       (SELECT COUNT(DISTINCT pp.id) FROM pastor_profiles pp
          LEFT JOIN pastor_employments pe ON pe.pastor_id = pp.id AND pe.status = 'active'
          WHERE pp.status = 'retired' ${orgClause})                  AS retired,
       (SELECT COUNT(DISTINCT pp.id) FROM pastor_profiles pp
          LEFT JOIN pastor_employments pe ON pe.pastor_id = pp.id AND pe.status = 'active'
          WHERE pp.ordination_status = 'ordained' ${orgClause})     AS ordained,
       (SELECT COUNT(DISTINCT pp.id) FROM pastor_profiles pp
          LEFT JOIN pastor_employments pe ON pe.pastor_id = pp.id AND pe.status = 'active'
          WHERE pp.ordination_status = 'licensed' ${orgClause})     AS licensed,
       (SELECT COUNT(DISTINCT pe.pastor_id) FROM pastor_employments pe
          WHERE pe.status = 'active' ${orgClause})                   AS employed`,
    params
  );

  const [[appStats]] = await db.execute(
    `SELECT COUNT(*) AS pending_apps
     FROM pastor_applications
     WHERE status IN ('submitted','screening','interview','offer')
       ${orgScope.isSuperAdmin ? '' : `AND org_id IN (${orgScope.orgIds?.length ? orgScope.orgIds.map(() => '?').join(',') : 'NULL'})`}`,
    orgScope.isSuperAdmin ? [] : (orgScope.orgIds || [])
  );

  return { ...stats, pending_apps: appStats.pending_apps };
};

module.exports = {
  listPastors, getPastorById, createPastor, updatePastor,
  listApplications, createApplication, getApplicationById, reviewApplication,
  listEmployments, createEmployment, getEmploymentById, endEmployment,
  getPastorStats,
};
