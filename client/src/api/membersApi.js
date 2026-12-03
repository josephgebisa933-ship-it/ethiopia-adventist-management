/**
 * membersApi.js — API client for the membership module.
 */
import api from './axiosInstance.js';

export const getMembers      = (params) => api.get('/members', { params });
export const getMember       = (id)     => api.get(`/members/${id}`);
export const registerMember  = (data)   => api.post('/members', data);
export const updateMember    = (id, data) => api.patch(`/members/${id}`, data);
export const approveMember    = (id)     => api.post(`/members/${id}/approve`);
export const changeMemberStatus = (id, data) => api.patch(`/members/${id}/status`, data);
export const getMemberStats  = ()       => api.get('/members/stats');

export const getTransfers    = (params) => api.get('/members/transfers', { params });
export const requestTransfer = (data)   => api.post('/members/transfers', data);
export const reviewTransfer  = (id, data) => api.patch(`/members/transfers/${id}`, data);

export const MEMBER_STATUSES = [
  { value: 'active',           label: 'Active' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'transferred_out',  label: 'Transferred Out' },
  { value: 'missing',          label: 'Missing' },
  { value: 'suspended',        label: 'Suspended' },
  { value: 'deceased',         label: 'Deceased' },
  { value: 'removed',          label: 'Removed' },
  { value: 'all',              label: 'All Statuses' },
];
