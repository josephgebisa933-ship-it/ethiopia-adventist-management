import api from './axiosInstance.js';

export const getUsers     = (params) => api.get('/users', { params });
export const getUser      = (id)     => api.get(`/users/${id}`);
export const createUser   = (data)   => api.post('/users', data);
export const updateUser   = (id, data) => api.patch(`/users/${id}`, data);
export const deactivateUser = (id)   => api.delete(`/users/${id}`);
export const assignRole   = (id, data) => api.post(`/users/${id}/assign-role`, data);
