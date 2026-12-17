import api from './api';

export const tableService = {
  getTables: (params = {}) => api.get('/tables', { params }).then((res) => res.data),
  getTableByQr: (qrIdentifier) =>
    api.get(`/tables/qr/${encodeURIComponent(qrIdentifier)}`).then((res) => res.data),
  getReservationQr: (baseUrl = '') =>
    api
      .get('/tables/qr-reservation', { params: baseUrl ? { baseUrl } : {} })
      .then((res) => res.data),
  syncQrUrls: (baseUrl = '') =>
    api.post('/tables/sync-qr-urls', baseUrl ? { baseUrl } : {}).then((res) => res.data),
  createTable: (payload) => api.post('/tables', payload).then((res) => res.data),
  updateTable: (id, payload) => api.put(`/tables/${id}`, payload).then((res) => res.data),
  updateTableStatus: (id, payload) =>
    api.patch(`/tables/${id}/status`, payload).then((res) => res.data),
  regenerateQr: (id) =>
    api.post(`/tables/${id}/regenerate-qr`).then((res) => res.data),
  deleteTable: (id) => api.delete(`/tables/${id}`).then((res) => res.data),
};
