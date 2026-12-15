import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, XCircle } from 'lucide-react';
import { reservationService } from '../../services/reservationService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function MyReservationsPage() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const { showToast } = useToast();

  const loadReservations = () => {
    reservationService
      .getMyReservations()
      .then((res) => setReservations(res.reservations || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReservations();
  }, []);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    try {
      await reservationService.cancelReservation(cancelTarget._id);
      showToast(`Reservation ${cancelTarget.reservationCode} cancelled.`, 'info');
      setCancelTarget(null);
      loadReservations();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to cancel reservation.', 'error');
    }
  };

  if (loading) return <Loader text="Loading your reservations..." />;

  if (reservations.length === 0) {
    return (
      <EmptyState
        icon={CalendarCheck}
        title="No reservations yet"
        description="Reserve a table in advance for a seamless dining experience."
        action={<Link to="/reserve" className="btn btn-primary">Reserve a Table</Link>}
      />
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Reservations</h1>
          <p className="page-subtitle">Manage your upcoming and past table bookings</p>
        </div>
        <Link to="/reserve" className="btn btn-primary btn-sm">New Reservation</Link>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Table</th>
              <th>Guests</th>
              <th>Date &amp; Time</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {reservations.map((res) => (
              <tr key={res._id}>
                <td><strong>{res.reservationCode}</strong></td>
                <td>{res.table?.tableNumber} ({res.table?.location})</td>
                <td>{res.partySize}</td>
                <td>{res.reservationDate} · {res.timeSlot}</td>
                <td><StatusBadge status={res.status} /></td>
                <td>
                  {res.status === 'confirmed' ? (
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => setCancelTarget(res)}
                    >
                      <XCircle size={14} /> Cancel
                    </button>
                  ) : (
                    <span style={{ color: 'var(--text-muted)' }}>—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Reservation?"
        message={`Cancel table reservation ${cancelTarget?.reservationCode}?`}
        confirmText="Cancel Booking"
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
