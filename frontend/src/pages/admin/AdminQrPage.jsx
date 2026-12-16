import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, RefreshCw, ExternalLink, Copy, CalendarCheck } from 'lucide-react';
import { tableService } from '../../services/tableService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';

export default function AdminQrPage() {
  const [tables, setTables] = useState([]);
  const [reservationQr, setReservationQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const loadQrData = () => {
    Promise.all([tableService.getTables(), tableService.getReservationQr()])
      .then(([tRes, rRes]) => {
        setTables(tRes.tables || []);
        setReservationQr(rRes);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadQrData();
  }, []);

  const handleRegenerate = async (tableId) => {
    try {
      const res = await tableService.regenerateQr(tableId);
      showToast(res.message, 'success');
      loadQrData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not regenerate QR.', 'error');
    }
  };

  const copyUrl = (url, label) => {
    navigator.clipboard?.writeText(url);
    showToast(`Copied URL for ${label}`, 'info');
  };

  if (loading) return <Loader text="Loading QR codes..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Table &amp; Reservation QR Management</h1>
          <p className="page-subtitle">
            Download printable table QR codes and the restaurant-wide table reservation QR
          </p>
        </div>
        <Link to="/scan" className="btn btn-primary btn-sm">
          Open Camera QR Scanner
        </Link>
      </div>

      {/* Dedicated Reservation QR Code */}
      {reservationQr && (
        <div
          className="card"
          style={{
            marginBottom: '1.75rem',
            borderColor: 'var(--border-accent)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '1.5rem',
          }}
        >
          <div style={{ background: '#ffffff', padding: '0.85rem', borderRadius: '12px' }}>
            <img
              src={reservationQr.qrCodeDataUrl}
              alt="DineFlow Reservation QR Code"
              style={{ width: '160px', height: '160px' }}
            />
          </div>
          <div style={{ flex: 1, minWidth: '240px' }}>
            <span className="badge badge-warning" style={{ marginBottom: '0.5rem' }}>
              <CalendarCheck size={13} /> Dedicated Reservation QR
            </span>
            <h2 style={{ fontSize: '1.3rem', marginBottom: '0.35rem' }}>
              Table Reservation Entrance QR
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.75rem' }}>
              Guests scanning this QR at the restaurant entrance are guided straight to date, time,
              and live available table selection.
            </p>
            <div style={{ marginBottom: '0.85rem' }}>
              <code style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {reservationQr.qrIdentifier} · {reservationQr.reservationUrl}
              </code>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <a
                href={reservationQr.qrCodeDataUrl}
                download="DineFlow-Reservation-QR.png"
                className="btn btn-primary btn-sm"
              >
                <Download size={14} /> Download Reservation QR
              </a>
              <Link to="/reserve?source=qr" className="btn btn-outline btn-sm">
                <ExternalLink size={14} /> Test Reservation Flow
              </Link>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => copyUrl(reservationQr.reservationUrl, 'Reservation QR')}
              >
                <Copy size={14} /> Copy Link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table-Specific QR Codes */}
      <h3 style={{ marginBottom: '1rem' }}>Table Ordering QR Codes ({tables.length})</h3>
      <div className="grid-3">
        {tables.map((table) => (
          <div
            key={table._id}
            className="card"
            style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.15rem' }}>Table {table.tableNumber}</h3>
              <span className="badge badge-info">{table.location}</span>
            </div>

            <div
              style={{
                background: '#ffffff',
                padding: '0.85rem',
                borderRadius: '12px',
                margin: '0 auto',
                width: 'fit-content',
              }}
            >
              <img
                src={table.qrCodeDataUrl}
                alt={`QR Code for ${table.tableNumber}`}
                style={{ width: '170px', height: '170px' }}
              />
            </div>

            <code style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {table.qrIdentifier}
            </code>

            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <a
                href={table.qrCodeDataUrl}
                download={`DineFlow-QR-${table.tableNumber}.png`}
                className="btn btn-primary btn-sm"
              >
                <Download size={14} /> PNG
              </a>
              <Link to={`/scan/${table.qrIdentifier}`} className="btn btn-outline btn-sm">
                <ExternalLink size={14} /> Test Scan
              </Link>
              <button
                className="btn btn-outline btn-sm"
                onClick={() =>
                  copyUrl(`${window.location.origin}/scan/${table.qrIdentifier}`, table.tableNumber)
                }
              >
                <Copy size={14} /> Link
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => handleRegenerate(table._id)}>
                <RefreshCw size={14} /> Regenerate
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
