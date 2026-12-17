import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, XCircle } from 'lucide-react';
import { reservationService } from '../../services/reservationService';
import { useToast } from '../../hooks/useToast';
import StatusBadge from '../../components/StatusBadge';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function ReservationLookupPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [code, setCode] = useState(searchParams.get('code') || '');
  const [reservation, setReservation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cancelPhone, setCancelPhone] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const performLookup = async (lookupCode) => {
    if (!lookupCode.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await reservationService.lookupByCode(lookupCode.trim());
      setReservation(res.reservation);
    } catch (err) {
      setReservation(null);
      setError(err.response?.data?.message || 'Reservation code not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('code');
    if (initial) performLookup(initial);
  }, [searchParams]);

  const handleCancel = async () => {
    setConfirmOpen(false);
    try {
      const res = await reservationService.cancelReservation(reservation._id, {
        reservationCode: reservation.reservationCode,
        customerPhone: cancelPhone,
      });
      setReservation(res.reservation);
      showToast('Reservation cancelled.', 'info');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not cancel reservation.', 'error');
    }
  };

  return (
    <div className="container page-section" style={{ maxWidth: '640px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reservation Lookup</h1>
          <p className="page-subtitle">Enter your RES-XXXXXX code to view or cancel your booking</p>
        </div>
      </div>

      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          performLookup(code);
        }}
        style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}
      >
        <input
          type="text"
          className="form-control"
          placeholder="e.g. RES-DEMO01"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          style={{ flex: 1, minWidth: '200px' }}
          required
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          <Search size={16} /> {loading ? 'Searching...' : 'Find Booking'}
        </button>
      </form>

      {error && (
        <div className="card" style={{ borderColor: 'rgba(239,68,68,0.4)', color: '#fca5a5' }}>
          {error}
        </div>
      )}

      {reservation && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>RESERVATION CODE</div>
              <h2 style={{ color: 'var(--accent-gold)' }}>{reservation.reservationCode}</h2>
            </div>
            <StatusBadge status={reservation.status} />
          </div>

          <div className="grid-2" style={{ gap: '0.85rem', fontSize: '0.92rem', marginBottom: '1.25rem' }}>
            <div><strong>Guest:</strong> {reservation.customerName}</div>
            <div><strong>Party Size:</strong> {reservation.partySize} Guests</div>
            <div><strong>Table:</strong> {reservation.table?.tableNumber ? `${reservation.table.tableNumber} (${reservation.table.location || 'Main'})` : 'Assigned on arrival'}</div>
            <div><strong>Date &amp; Time:</strong> {reservation.reservationDate} · {reservation.timeSlot}</div>
            <div><strong>Contact:</strong> {reservation.customerPhone || 'Verified'}</div>
          </div>

          {reservation.bookingQrDataUrl && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', padding: '0.85rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-secondary)', marginBottom: '1.1rem' }}>
              <div style={{ background: '#ffffff', padding: '0.45rem', borderRadius: '8px' }}>
                <img
                  src={reservation.bookingQrDataUrl}
                  alt={`Booking QR for ${reservation.reservationCode}`}
                  style={{ width: '96px', height: '96px' }}
                />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Booking Check-In Pass</div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                  Unique to reservation {reservation.reservationCode} (separate from physical table ordering QRs).
                </p>
                <a
                  href={reservation.bookingQrDataUrl}
                  download={`DineFlow-Booking-${reservation.reservationCode}.png`}
                  className="btn btn-outline btn-sm"
                >
                  Download QR
                </a>
              </div>
            </div>
          )}

          {reservation.specialRequests && (
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
              <strong>Special Requests:</strong> {reservation.specialRequests}
            </p>
          )}

          {reservation.status === 'confirmed' && (
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '1rem' }}>
              <label className="form-label">Need to cancel? Enter booking phone number to verify:</label>
              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                <input
                  type="tel"
                  className="form-control"
                  placeholder="Phone used during reservation"
                  value={cancelPhone}
                  onChange={(e) => setCancelPhone(e.target.value)}
                  style={{ flex: 1, minWidth: '180px' }}
                />
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={!cancelPhone.trim()}
                  onClick={() => setConfirmOpen(true)}
                >
                  <XCircle size={16} /> Cancel Reservation
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Cancel Reservation?"
        message={`Are you sure you want to cancel reservation ${reservation?.reservationCode}?`}
        confirmText="Yes, Cancel"
        onConfirm={handleCancel}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
