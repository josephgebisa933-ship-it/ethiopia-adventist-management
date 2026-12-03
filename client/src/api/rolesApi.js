import api from './axiosInstance.js';

export const getRoles          = ()   => api.get('/roles');
export const getRolePermissions = (id) => api.get(`/roles/${id}/permissions`);
export const getAllPermissions  = ()   => api.get('/roles/permissions/all');
