import api from './api';

export const reservationService = {
  checkAvailability: (params = {}) =>
    api.get('/reservations/availability', { params }).then((res) => res.data),
  createReservation: (payload) =>
    api.post('/reservations', payload).then((res) => res.data),
  lookupByCode: (code) =>
    api.get(`/reservations/lookup/${encodeURIComponent(code)}`).then((res) => res.data),
  getMyReservations: () => api.get('/reservations/my').then((res) => res.data),
  getAllReservations: (params = {}) =>
    api.get('/reservations', { params }).then((res) => res.data),
  cancelReservation: (id, payload = {}) =>
    api.patch(`/reservations/${id}/cancel`, payload).then((res) => res.data),
  updateReservationStatus: (id, status) =>
    api.patch(`/reservations/${id}/status`, { status }).then((res) => res.data),
};
