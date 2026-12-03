/**
 * AssignRoleForm — assign a role to a user within an organization.
 */
import React, { useState, useEffect } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as usersApi from '../../api/usersApi.js';
import * as rolesApi from '../../api/rolesApi.js';
import * as orgsApi  from '../../api/organizationsApi.js';

export default function AssignRoleForm({ userId, onSaved, onCancel }) {
  const [orgId,   setOrgId]   = useState('');
  const [roleId,  setRoleId]  = useState('');
  const [orgs,    setOrgs]    = useState([]);
  const [roles,   setRoles]   = useState([]);
  const [saving,  setSaving]  = useState(false);
  const [apiErr,  setApiErr]  = useState('');
  const [errors,  setErrors]  = useState({});

  useEffect(() => {
    orgsApi.getOrgDropdown().then(r => setOrgs(r.data.data || [])).catch(() => {});
    rolesApi.getRoles().then(r => setRoles(r.data.data || [])).catch(() => {});
  }, []);

  const validate = () => {
    const errs = {};
    if (!orgId)  errs.orgId  = 'Select an organization.';
    if (!roleId) errs.roleId = 'Select a role.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true); setApiErr('');
    try {
      await usersApi.assignRole(userId, { orgId, roleId });
      onSaved();
    } catch (err) {
      setApiErr(err?.response?.data?.message || 'Assignment failed.');
    } finally { setSaving(false); }
  };

  const orgOpts  = orgs.map(o  => ({ value: o.id,  label: `${o.name} (${o.org_type_name})` }));
  const roleOpts = roles.map(r => ({ value: r.id,  label: r.name }));

  return (
    <form onSubmit={handleSubmit} noValidate>
      {apiErr && <div className="mb-3"><AlertMessage type="error" message={apiErr} onDismiss={() => setApiErr('')} /></div>}
      <p style={{ fontSize:'.85rem',color:'var(--color-muted)',marginBottom:'1rem' }}>
        Assign a role to this user within a specific organization. A user may hold different roles in different organizations.
      </p>
      <FormField label="Organization" name="orgId" type="select"
        value={orgId} onChange={e => { setOrgId(e.target.value); setErrors(p=>({...p,orgId:''})); }}
        options={orgOpts} error={errors.orgId} required />
      <FormField label="Role" name="roleId" type="select"
        value={roleId} onChange={e => { setRoleId(e.target.value); setErrors(p=>({...p,roleId:''})); }}
        options={roleOpts} error={errors.roleId} required />
      <div className="d-flex gap-2 justify-content-end mt-4">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary-amms" disabled={saving}>
          {saving ? 'Assigning…' : 'Assign Role'}
        </button>
      </div>
    </form>
  );
}
