/**
 * financeApi.js — API client for the finance module.
 */
import api from './axiosInstance.js';

export const getFinanceStats = (params) => api.get('/finance/stats', { params });
export const getTransactions  = (params) => api.get('/finance', { params });
export const createTransaction = (data)  => api.post('/finance', data);
export const updateTransaction = (id, data) => api.patch(`/finance/${id}`, data);
export const reviewTransaction  = (id, data) => api.patch(`/finance/${id}/review`, data);

export const getCategories  = ()       => api.get('/finance/categories');
export const createCategory = (data)   => api.post('/finance/categories', data);

export const getBudgets    = (params) => api.get('/finance/budgets', { params });
export const upsertBudget  = (data)   => api.post('/finance/budgets', data);

export const PAYMENT_METHODS = [
  { value: 'cash',    label: 'Cash' },
  { value: 'bank',    label: 'Bank Transfer' },
  { value: 'mobile',  label: 'Mobile Money' },
  { value: 'cheque',  label: 'Cheque' },
  { value: 'other',   label: 'Other' },
];

export const TX_STATUSES = [
  { value: 'pending',  label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all',      label: 'All' },
];
