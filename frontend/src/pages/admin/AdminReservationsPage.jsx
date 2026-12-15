import { useEffect, useState } from 'react';
import { reservationService } from '../../services/reservationService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';

export default function AdminReservationsPage() {
  const [reservations, setReservations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const loadReservations = () => {
    setLoading(true);
    reservationService
      .getAllReservations({
        status: statusFilter || undefined,
        date: dateFilter || undefined,
      })
      .then((res) => setReservations(res.reservations || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReservations();
  }, [statusFilter, dateFilter]);

  const handleStatus = async (id, status) => {
    try {
      const res = await reservationService.updateReservationStatus(id, status);
      showToast(res.message, 'success');
      loadReservations();
    } catch (err) {
      showToast(err.response?.data?.message || 'Status update failed.', 'error');
    }
  };

  if (loading) return <Loader text="Loading reservations..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reservation Management</h1>
          <p className="page-subtitle">Seat guests, complete bookings, or cancel reservations</p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <input
            type="date"
            className="form-control"
            style={{ width: 'auto' }}
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
          <select
            className="form-control"
            style={{ width: 'auto' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="seated">Seated</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          {(dateFilter || statusFilter) && (
            <button className="btn btn-outline btn-sm" onClick={() => { setDateFilter(''); setStatusFilter(''); }}>
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Guest</th>
              <th>Table</th>
              <th>Guests</th>
              <th>Date &amp; Time</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {reservations.map((res) => (
              <tr key={res._id}>
                <td><strong>{res.reservationCode}</strong></td>
                <td>
                  <div>{res.customerName}</div>
                  <small style={{ color: 'var(--text-muted)' }}>{res.customerPhone}</small>
                </td>
                <td>{res.table?.tableNumber} ({res.table?.location})</td>
                <td>{res.partySize}</td>
                <td>{res.reservationDate} · {res.timeSlot}</td>
                <td><StatusBadge status={res.status} /></td>
                <td>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {res.status === 'confirmed' && (
                      <>
                        <button className="btn btn-success btn-sm" onClick={() => handleStatus(res._id, 'seated')}>
                          Seat
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleStatus(res._id, 'cancelled')}>
                          Cancel
                        </button>
                      </>
                    )}
                    {res.status === 'seated' && (
                      <button className="btn btn-primary btn-sm" onClick={() => handleStatus(res._id, 'completed')}>
                        Complete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {reservations.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No reservations match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
