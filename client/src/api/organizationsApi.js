import api from './axiosInstance.js';

export const getOrganizations  = (params) => api.get('/organizations', { params });
export const getOrganization   = (id)     => api.get(`/organizations/${id}`);
export const getOrgTypes       = ()       => api.get('/organizations/types');
export const getOrgDropdown    = ()       => api.get('/organizations/dropdown');
export const createOrganization = (data)  => api.post('/organizations', data);
export const updateOrganization = (id, data) => api.patch(`/organizations/${id}`, data);
export const archiveOrganization = (id)   => api.delete(`/organizations/${id}`);
export const setOrgAdmin        = (id, user_id) => api.patch(`/organizations/${id}/admin`, { user_id });
