import api from './api';

export const menuService = {
  getCategories: (params = {}) =>
    api.get('/menu/categories', { params }).then((res) => res.data),
  createCategory: (payload) =>
    api.post('/menu/categories', payload).then((res) => res.data),
  updateCategory: (id, payload) =>
    api.put(`/menu/categories/${id}`, payload).then((res) => res.data),
  deleteCategory: (id) =>
    api.delete(`/menu/categories/${id}`).then((res) => res.data),

  getItems: (params = {}) => api.get('/menu/items', { params }).then((res) => res.data),
  getItemById: (id) => api.get(`/menu/items/${id}`).then((res) => res.data),
  createItem: (formData) =>
    api
      .post('/menu/items', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((res) => res.data),
  updateItem: (id, formData) =>
    api
      .put(`/menu/items/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((res) => res.data),
  deleteItem: (id) => api.delete(`/menu/items/${id}`).then((res) => res.data),
};
