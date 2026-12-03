/**
 * pastorsApi.js — API client for the pastors module (recruitment & employment).
 */
import api from './axiosInstance.js';

export const getPastors      = (params) => api.get('/pastors', { params });
export const getPastor       = (id)     => api.get(`/pastors/${id}`);
export const createPastor    = (data)   => api.post('/pastors', data);
export const updatePastor    = (id, data) => api.patch(`/pastors/${id}`, data);
export const getPastorStats  = ()       => api.get('/pastors/stats');

export const getApplications  = (params) => api.get('/pastors/applications', { params });
export const createApplication = (data)  => api.post('/pastors/applications', data);
export const reviewApplication = (id, data) => api.patch(`/pastors/applications/${id}`, data);

export const getEmployments  = (params) => api.get('/pastors/employments', { params });
export const createEmployment = (data)  => api.post('/pastors/employments', data);
export const endEmployment    = (id, data) => api.patch(`/pastors/employments/${id}`, data);

export const PASTOR_STATUSES = [
  { value: 'active',   label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'retired',  label: 'Retired' },
  { value: 'all',      label: 'All' },
];

export const APPLICATION_STATUSES = [
  'submitted', 'screening', 'interview', 'offer', 'hired', 'rejected', 'withdrawn', 'all',
];

export const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Full-time' },
  { value: 'part_time', label: 'Part-time' },
  { value: 'stipend',   label: 'Stipend' },
  { value: 'volunteer', label: 'Volunteer' },
];
