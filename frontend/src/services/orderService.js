import api from './api';

export const orderService = {
  createOrder: (payload) => api.post('/orders', payload).then((res) => res.data),
  getMyOrders: () => api.get('/orders/my').then((res) => res.data),
  trackByOrderNumber: (orderNumber) =>
    api.get(`/orders/track/${encodeURIComponent(orderNumber)}`).then((res) => res.data),
  getAllOrders: (params = {}) => api.get('/orders', { params }).then((res) => res.data),
  getOrderById: (id) => api.get(`/orders/${id}`).then((res) => res.data),
  updateOrderStatus: (id, status) =>
    api.patch(`/orders/${id}/status`, { status }).then((res) => res.data),
  getKots: (params = {}) => api.get('/orders/kots/all', { params }).then((res) => res.data),
  updateKotStatus: (kotId, status) =>
    api.patch(`/orders/kots/${kotId}/status`, { status }).then((res) => res.data),
  requestBillById: (id) =>
    api.post(`/orders/${id}/request-bill`).then((res) => res.data),
  requestBillByOrderNumber: (orderNumber) =>
    api.post(`/orders/track/${encodeURIComponent(orderNumber)}/request-bill`).then((res) => res.data),
};
