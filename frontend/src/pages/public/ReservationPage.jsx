import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, CheckCircle2, Users } from 'lucide-react';
import { tableService } from '../../services/tableService';
import { reservationService } from '../../services/reservationService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';

export default function ReservationPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tables, setTables] = useState([]);
  const [loadingTables, setLoadingTables] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [error, setError] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    tableId: '',
    customerName: user?.name || '',
    customerPhone: user?.phone || '',
    customerEmail: user?.email || '',
    partySize: 2,
    reservationDate: todayStr,
    timeSlot: '19:30',
    durationMinutes: 90,
    specialRequests: '',
  });

  useEffect(() => {
    tableService
      .getTables()
      .then((res) => {
        const list = res.tables || [];
        setTables(list);
        if (list.length > 0 && !form.tableId) {
          setForm((prev) => ({ ...prev, tableId: list[0]._id }));
        }
      })
      .finally(() => setLoadingTables(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await reservationService.createReservation(form);
      setConfirmed(res.reservation);
      showToast(res.message, 'success');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to complete reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingTables) return <Loader text="Loading available tables..." />;

  if (confirmed) {
    return (
      <div className="container page-section" style={{ maxWidth: '580px' }}>
        <div className="card" style={{ borderColor: 'rgba(16,185,129,0.45)', textAlign: 'center', padding: '2.25rem' }}>
          <CheckCircle2 size={46} color="#10b981" style={{ margin: '0 auto 0.9rem' }} />
          <h1 style={{ fontSize: '1.6rem', marginBottom: '0.4rem' }}>Reservation Confirmed!</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
            Keep your unique reservation code to view or manage your booking anytime.
          </p>

          <div
            style={{
              background: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-md)',
              padding: '1.1rem',
              border: '1px dashed var(--accent-gold)',
              marginBottom: '1.25rem',
            }}
          >
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>CONFIRMATION CODE</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--accent-gold)', letterSpacing: '0.08em' }}>
              {confirmed.reservationCode}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
              Table <strong>{confirmed.table?.tableNumber}</strong> · {confirmed.reservationDate} at {confirmed.timeSlot} · {confirmed.partySize} Guests
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to={`/reservation-lookup?code=${confirmed.reservationCode}`} className="btn btn-primary">
              View Reservation Details
            </Link>
            <button className="btn btn-outline" onClick={() => setConfirmed(null)}>
              Book Another Table
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-section" style={{ maxWidth: '820px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reserve a Restaurant Table</h1>
          <p className="page-subtitle">Instant confirmation with capacity and time-slot conflict checks</p>
        </div>
        <Link to="/reservation-lookup" className="btn btn-outline btn-sm">
          Already booked? Lookup Code
        </Link>
      </div>

      <div className="card">
        {error && (
          <div
            style={{
              padding: '0.8rem 1rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(239,68,68,0.14)',
              border: '1px solid rgba(239,68,68,0.35)',
              color: '#fca5a5',
              marginBottom: '1rem',
              fontSize: '0.9rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Guest Name</label>
              <input
                type="text"
                className="form-control"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="tel"
                className="form-control"
                value={form.customerPhone}
                onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Email (optional)</label>
              <input
                type="email"
                className="form-control"
                value={form.customerEmail}
                onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Select Table</label>
              <select
                className="form-control"
                value={form.tableId}
                onChange={(e) => setForm({ ...form, tableId: e.target.value })}
                required
              >
                {tables.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.tableNumber} ({t.location.toUpperCase()} · Up to {t.capacity} guests)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Party Size</label>
              <div style={{ position: 'relative' }}>
                <Users size={15} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="number"
                  min={1}
                  max={24}
                  className="form-control"
                  style={{ paddingLeft: '2.3rem' }}
                  value={form.partySize}
                  onChange={(e) => setForm({ ...form, partySize: Number(e.target.value) })}
                  required
                />
              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Date</label>
              <input
                type="date"
                min={todayStr}
                className="form-control"
                value={form.reservationDate}
                onChange={(e) => setForm({ ...form, reservationDate: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Time Slot</label>
              <input
                type="time"
                className="form-control"
                value={form.timeSlot}
                onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Duration</label>
              <select
                className="form-control"
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              >
                <option value={60}>60 minutes</option>
                <option value={90}>90 minutes</option>
                <option value={120}>120 minutes</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Special Requests (optional)</label>
            <textarea
              rows={2}
              className="form-control"
              placeholder="Birthday setup, wheelchair access, high chair..."
              value={form.specialRequests}
              onChange={(e) => setForm({ ...form, specialRequests: e.target.value })}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            <CalendarCheck size={18} /> {submitting ? 'Confirming...' : 'Confirm Reservation'}
          </button>
        </form>
      </div>
    </div>
  );
}
