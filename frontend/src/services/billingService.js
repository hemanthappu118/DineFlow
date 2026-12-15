import api from './api';

export const billingService = {
  generateBill: (payload) => api.post('/bills/generate', payload).then((res) => res.data),
  getMyBills: () => api.get('/bills/my').then((res) => res.data),
  getAllBills: (params = {}) => api.get('/bills', { params }).then((res) => res.data),
  getBillById: (id) => api.get(`/bills/${id}`).then((res) => res.data),
  recordPayment: (payload) => api.post('/bills/payments', payload).then((res) => res.data),
  getPayments: () => api.get('/bills/payments/history').then((res) => res.data),
};
