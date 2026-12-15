import api from './api';

export const adminService = {
  getUsers: (params = {}) => api.get('/admin/users', { params }).then((res) => res.data),
  createUser: (payload) => api.post('/admin/users', payload).then((res) => res.data),
  updateUser: (id, payload) =>
    api.put(`/admin/users/${id}`, payload).then((res) => res.data),
  deleteUser: (id) => api.delete(`/admin/users/${id}`).then((res) => res.data),

  getInventory: (params = {}) =>
    api.get('/admin/inventory', { params }).then((res) => res.data),
  createInventoryItem: (payload) =>
    api.post('/admin/inventory', payload).then((res) => res.data),
  updateInventoryItem: (id, payload) =>
    api.put(`/admin/inventory/${id}`, payload).then((res) => res.data),
  deleteInventoryItem: (id) =>
    api.delete(`/admin/inventory/${id}`).then((res) => res.data),

  getAnalytics: (params = {}) =>
    api.get('/admin/analytics', { params }).then((res) => res.data),
};
