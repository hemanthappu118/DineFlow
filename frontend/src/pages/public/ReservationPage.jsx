import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarCheck,
  CheckCircle2,
  Users,
  Clock,
  QrCode,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { reservationService } from '../../services/reservationService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';

const TIME_SLOTS = ['12:00', '13:30', '15:00', '18:30', '19:30', '20:30', '21:30'];

export default function ReservationPage() {
  const [searchParams] = useSearchParams();
  const isFromQr = searchParams.get('source') === 'qr';
  const { user } = useAuth();
  const { showToast } = useToast();

  const todayStr = new Date().toISOString().slice(0, 10);

  const [reservationDate, setReservationDate] = useState(todayStr);
  const [timeSlot, setTimeSlot] = useState('19:30');
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [partySize, setPartySize] = useState(2);

  const [tables, setTables] = useState([]);
  const [selectedTableId, setSelectedTableId] = useState('');
  const [loadingTables, setLoadingTables] = useState(true);

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [specialRequests, setSpecialRequests] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [error, setError] = useState('');

  const fetchAvailability = useCallback(() => {
    setLoadingTables(true);
    reservationService
      .checkAvailability({
        date: reservationDate,
        timeSlot,
        durationMinutes,
        partySize,
      })
      .then((res) => {
        const list = res.tables || [];
        setTables(list);
        const firstAvailable = list.find((t) => t.isAvailableForSlot);
        if (
          !selectedTableId ||
          !list.some((t) => t._id === selectedTableId && t.isAvailableForSlot)
        ) {
          setSelectedTableId(firstAvailable ? firstAvailable._id : list[0]?._id || '');
        }
      })
      .finally(() => setLoadingTables(false));
  }, [reservationDate, timeSlot, durationMinutes, partySize]);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await reservationService.createReservation({
        tableId: selectedTableId,
        customerName,
        customerPhone,
        customerEmail,
        partySize: Number(partySize),
        reservationDate,
        timeSlot,
        durationMinutes: Number(durationMinutes),
        specialRequests,
      });
      setConfirmed(res.reservation);
      showToast(res.message, 'success');
      fetchAvailability();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to complete reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div className="container page-section" style={{ maxWidth: '620px' }}>
        <div
          className="card"
          style={{
            borderColor: 'rgba(16,185,129,0.45)',
            textAlign: 'center',
            padding: '2.25rem 1.75rem',
          }}
        >
          <CheckCircle2 size={50} color="#10b981" style={{ margin: '0 auto 0.9rem' }} />
          <span className="badge badge-success" style={{ marginBottom: '0.6rem' }}>
            Booking Stored in MongoDB
          </span>
          <h1 style={{ fontSize: '1.65rem', marginBottom: '0.4rem' }}>Reservation Confirmed!</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.35rem' }}>
            Present your confirmation code at reception on arrival.
          </p>

          <div
            style={{
              background: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-md)',
              padding: '1.2rem',
              border: '1px dashed var(--accent-gold)',
              marginBottom: '1.35rem',
            }}
          >
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>RESERVATION ID</div>
            <div
              style={{
                fontSize: '1.85rem',
                fontWeight: 700,
                color: 'var(--accent-gold)',
                letterSpacing: '0.08em',
                margin: '0.2rem 0 0.65rem',
              }}
            >
              {confirmed.reservationCode}
            </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '0.55rem',
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                  textAlign: 'left',
                }}
              >
                <div>Guest: <strong>{confirmed.customerName}</strong></div>
                <div>Phone: <strong>{confirmed.customerPhone}</strong></div>
                <div>Table: <strong>{confirmed.table?.tableNumber} ({confirmed.table?.location || 'Main'})</strong></div>
                <div>Date &amp; Time: <strong>{confirmed.reservationDate} · {confirmed.timeSlot}</strong></div>
                <div>Party Size: <strong>{confirmed.partySize} Guests</strong></div>
                <div>Status: <strong style={{ textTransform: 'capitalize', color: '#10b981' }}>{confirmed.status}</strong></div>
              </div>

              {confirmed.bookingQrDataUrl && (
                <div style={{ marginTop: '1.1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                    UNIQUE BOOKING CHECK-IN QR (Distinct from Table Ordering QR)
                  </div>
                  <div style={{ background: '#ffffff', padding: '0.65rem', borderRadius: '10px', display: 'inline-block' }}>
                    <img
                      src={confirmed.bookingQrDataUrl}
                      alt={`Booking QR for ${confirmed.reservationCode}`}
                      style={{ width: '150px', height: '150px' }}
                    />
                  </div>
                  <div style={{ marginTop: '0.6rem' }}>
                    <a
                      href={confirmed.bookingQrDataUrl}
                      download={`DineFlow-Booking-${confirmed.reservationCode}.png`}
                      className="btn btn-outline btn-sm"
                    >
                      Download Booking QR
                    </a>
                  </div>
                </div>
              )}
            </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link
              to={`/reservation-lookup?code=${confirmed.reservationCode}`}
              className="btn btn-primary"
            >
              View / Manage Booking
            </Link>
            {user && (
              <Link to="/customer/reservations" className="btn btn-outline">
                My Bookings
              </Link>
            )}
            <button className="btn btn-outline" onClick={() => setConfirmed(null)}>
              Book Another Table
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-section" style={{ maxWidth: '1040px' }}>
      {isFromQr && (
        <div
          className="card"
          style={{
            marginBottom: '1.25rem',
            borderColor: 'var(--border-accent)',
            background: 'rgba(245, 158, 11, 0.1)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <QrCode size={22} color="#f59e0b" />
          <div>
            <strong>Reservation QR Verified</strong>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Pick your preferred date, time slot, and available table below.
            </p>
          </div>
        </div>
      )}

      {/* Restaurant Interior Showcase Banner */}
      <div
        className="card"
        style={{
          padding: 0,
          overflow: 'hidden',
          marginBottom: '1.75rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          alignItems: 'center',
        }}
      >
        <div style={{ height: '220px', background: '#0f172a' }}>
          <img
            src="/uploads/seed/restaurant-interior.jpg"
            alt="DineFlow Restaurant Dining Room"
            onError={(e) => {
              e.currentTarget.src = '/uploads/seed/fallback.svg';
            }}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>
        <div style={{ padding: '1.5rem' }}>
          <span className="badge badge-warning" style={{ marginBottom: '0.6rem' }}>
            <Sparkles size={13} /> Indoor · Outdoor Patio · VIP Lounge
          </span>
          <h1 className="page-title" style={{ marginBottom: '0.35rem' }}>
            Reserve Your Table at DineFlow
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '0.85rem' }}>
            Select your date, dining slot, and guest count to view live table availability and get an
            instant reservation code.
          </p>
          <Link to="/reservation-lookup" className="btn btn-outline btn-sm">
            Already booked? Lookup Code
          </Link>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="pos-split">
        {/* Step 1 & 2: Date, Time, Guests & Live Available Table Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card">
            <h3 style={{ marginBottom: '1rem', fontSize: '1.08rem' }}>
              1. Choose Date, Time &amp; Party Size
            </h3>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Reservation Date</label>
                <input
                  type="date"
                  min={todayStr}
                  className="form-control"
                  value={reservationDate}
                  onChange={(e) => setReservationDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Guests</label>
                <div style={{ position: 'relative' }}>
                  <Users
                    size={15}
                    style={{
                      position: 'absolute',
                      left: '0.8rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    type="number"
                    min={1}
                    max={24}
                    className="form-control"
                    style={{ paddingLeft: '2.3rem' }}
                    value={partySize}
                    onChange={(e) => setPartySize(Number(e.target.value))}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Duration</label>
                <select
                  className="form-control"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                >
                  <option value={60}>60 mins</option>
                  <option value={90}>90 mins</option>
                  <option value={120}>120 mins</option>
                </select>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Clock size={14} color="#f59e0b" /> Select Dining Time Slot
              </label>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.6rem' }}>
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    className={`btn btn-sm ${timeSlot === slot ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setTimeSlot(slot)}
                  >
                    {slot}
                  </button>
                ))}
              </div>
              <input
                type="time"
                className="form-control"
                style={{ maxWidth: '180px' }}
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="card">
            <h3 style={{ marginBottom: '0.35rem', fontSize: '1.08rem' }}>
              2. Select an Available Table
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginBottom: '1rem' }}>
              Live availability for <strong>{reservationDate}</strong> at <strong>{timeSlot}</strong> ({partySize} guests)
            </p>

            {loadingTables ? (
              <Loader text="Checking table availability..." />
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                {tables.map((t) => {
                  const selected = selectedTableId === t._id;
                  const canSelect = t.isAvailableForSlot;

                  return (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => setSelectedTableId(t._id)}
                      style={{
                        textAlign: 'left',
                        padding: '0.9rem',
                        borderRadius: 'var(--radius-md)',
                        background: selected
                          ? 'rgba(245, 158, 11, 0.14)'
                          : 'var(--bg-secondary)',
                        border: `2px solid ${
                          selected
                            ? 'var(--accent-gold)'
                            : canSelect
                            ? 'rgba(16, 185, 129, 0.35)'
                            : 'rgba(239, 68, 68, 0.35)'
                        }`,
                        color: 'var(--text-primary)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.35rem',
                        opacity: canSelect ? 1 : 0.72,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                        <strong style={{ fontSize: '1.05rem' }}>{t.tableNumber}</strong>
                        <span
                          className={`badge ${
                            canSelect ? 'badge-success' : t.isReservedForSlot ? 'badge-danger' : 'badge-warning'
                          }`}
                          style={{ fontSize: '0.68rem' }}
                        >
                          {canSelect
                            ? 'Available'
                            : t.isReservedForSlot
                            ? 'Reserved'
                            : `Max ${t.capacity}`}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <Users size={13} /> Up to {t.capacity} seats
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem', textTransform: 'uppercase' }}>
                        <MapPin size={12} /> {t.location}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Step 3: Guest Details & Confirm */}
        <div className="card" style={{ position: 'sticky', top: '86px' }}>
          <h3 style={{ marginBottom: '1rem', fontSize: '1.08rem' }}>3. Guest Details</h3>

          {error && (
            <div
              style={{
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(239,68,68,0.14)',
                border: '1px solid rgba(239,68,68,0.35)',
                color: '#fca5a5',
                marginBottom: '1rem',
                fontSize: '0.86rem',
              }}
            >
              {error}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Guest Name *</label>
            <input
              type="text"
              className="form-control"
              placeholder="Full name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Phone Number *</label>
            <input
              type="tel"
              className="form-control"
              placeholder="10-digit phone"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Email (optional)</label>
            <input
              type="email"
              className="form-control"
              placeholder="you@example.com"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Special Requests (optional)</label>
            <textarea
              rows={2}
              className="form-control"
              placeholder="Birthday table, window seat, high chair..."
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ width: '100%' }}
            disabled={submitting || !selectedTableId}
          >
            <CalendarCheck size={18} />
            {submitting ? 'Confirming...' : 'Confirm Table Reservation'}
          </button>
        </div>
      </form>
    </div>
  );
}
