import api from './axiosInstance.js';

export const login = (email, password) =>
  api.post('/auth/login', { email, password });

export const logout = () =>
  api.post('/auth/logout');

export const refreshToken = () =>
  api.post('/auth/refresh', {});

export const forgotPassword = (email) =>
  api.post('/auth/forgot-password', { email });

export const resetPassword = (token, newPassword, confirmPassword) =>
  api.post('/auth/reset-password', { token, newPassword, confirmPassword });

export const changePassword = (currentPassword, newPassword, confirmPassword) =>
  api.post('/auth/change-password', { currentPassword, newPassword, confirmPassword });

export const getMe = () =>
  api.get('/auth/me');
