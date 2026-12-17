import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, RefreshCw, ExternalLink, Copy, CalendarCheck, Printer, X, Globe } from 'lucide-react';
import { tableService } from '../../services/tableService';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';

export default function AdminQrPage() {
  const [tables, setTables] = useState([]);
  const [reservationQr, setReservationQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncingUrls, setSyncingUrls] = useState(false);
  const [customBaseUrl, setCustomBaseUrl] = useState('');
  const [printItem, setPrintItem] = useState(null);
  const { showToast } = useToast();

  const loadQrData = (baseUrl = '') => {
    Promise.all([tableService.getTables(), tableService.getReservationQr(baseUrl)])
      .then(([tRes, rRes]) => {
        setTables(tRes.tables || []);
        setReservationQr(rRes);
        setCustomBaseUrl((prev) => prev || rRes?.qrBaseUrl || window.location.origin);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadQrData();
  }, []);

  const handleSyncAllQrUrls = async () => {
    setSyncingUrls(true);
    try {
      const target = customBaseUrl.trim();
      const [syncRes, resQr] = await Promise.all([
        tableService.syncQrUrls(target),
        tableService.getReservationQr(target),
      ]);
      setTables(syncRes.tables || []);
      setReservationQr(resQr);
      if (syncRes.qrBaseUrl) setCustomBaseUrl(syncRes.qrBaseUrl);
      showToast(syncRes.message || 'All QR URLs synced cleanly.', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to sync QR URLs.', 'error');
    } finally {
      setSyncingUrls(false);
    }
  };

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

      {/* QR URL & LAN Network Configuration */}
      {reservationQr && (
        <div
          className="card"
          style={{
            marginBottom: '1.25rem',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.85rem',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ flex: '1 1 280px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.25rem' }}>
              <Globe size={16} style={{ color: 'var(--accent)' }} />
              <strong>QR Target Host URL</strong>
              {reservationQr.lanUrl && (
                <span className="badge badge-info" style={{ fontSize: '0.72rem' }}>
                  LAN: {reservationQr.lanUrl}
                </span>
              )}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              Use LAN IP for mobile QR scanning on Wi-Fi, or your public domain in production.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', flex: '1 1 320px' }}>
            <input
              type="url"
              className="form-control"
              style={{ flex: 1, minWidth: '210px' }}
              value={customBaseUrl}
              onChange={(e) => setCustomBaseUrl(e.target.value)}
              placeholder="http://192.168.x.x:5173 or https://..."
              aria-label="QR Target Base URL"
            />
            {reservationQr.lanUrl && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setCustomBaseUrl(reservationQr.lanUrl)}
              >
                Use LAN IP
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={syncingUrls}
              onClick={handleSyncAllQrUrls}
            >
              <RefreshCw size={14} /> {syncingUrls ? 'Syncing...' : 'Sync Table QRs'}
            </button>
          </div>
        </div>
      )}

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
              <button
                className="btn btn-outline btn-sm"
                onClick={() =>
                  setPrintItem({
                    title: 'DineFlow Table Reservation',
                    subtitle: 'Scan to reserve a table & view live slot availability',
                    qrCodeDataUrl: reservationQr.qrCodeDataUrl,
                    qrIdentifier: reservationQr.qrIdentifier,
                    url: reservationQr.reservationUrl,
                  })
                }
              >
                <Printer size={14} /> Print QR
              </button>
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
              <button
                className="btn btn-outline btn-sm"
                onClick={() =>
                  setPrintItem({
                    title: `Table ${table.tableNumber}`,
                    subtitle: `${table.location || 'Main Dining'} · ${table.capacity} Seats · Scan to view digital menu & order`,
                    qrCodeDataUrl: table.qrCodeDataUrl,
                    qrIdentifier: table.qrIdentifier,
                    url: `${reservationQr?.qrBaseUrl || window.location.origin}/scan/${table.qrIdentifier}`,
                  })
                }
              >
                <Printer size={14} /> Print
              </button>
              <Link to={`/scan/${table.qrIdentifier}`} className="btn btn-outline btn-sm">
                <ExternalLink size={14} /> Test Scan
              </Link>
              <button
                className="btn btn-outline btn-sm"
                onClick={() =>
                  copyUrl(
                    `${reservationQr?.qrBaseUrl || window.location.origin}/scan/${table.qrIdentifier}`,
                    table.tableNumber
                  )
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

      {/* Printable QR Card Modal */}
      {printItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(6, 10, 22, 0.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            zIndex: 1000,
          }}
          onClick={() => setPrintItem(null)}
        >
          <div
            className="printable-receipt card"
            style={{
              maxWidth: '420px',
              width: '100%',
              background: '#ffffff',
              color: '#111827',
              textAlign: 'center',
              padding: '2rem 1.5rem',
              borderRadius: '16px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <p
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: '#d97706',
                marginBottom: '0.35rem',
              }}
            >
              DineFlow Smart Restaurant
            </p>
            <h2 style={{ color: '#0f172a', marginBottom: '0.35rem' }}>{printItem.title}</h2>
            <p style={{ color: '#475569', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              {printItem.subtitle}
            </p>
            <div
              style={{
                padding: '0.85rem',
                border: '2px solid #e2e8f0',
                borderRadius: '14px',
                display: 'inline-block',
                marginBottom: '1rem',
              }}
            >
              <img
                src={printItem.qrCodeDataUrl}
                alt={`Printable QR for ${printItem.title}`}
                style={{ width: '230px', height: '230px' }}
              />
            </div>
            <div style={{ fontSize: '0.82rem', color: '#475569', wordBreak: 'break-all' }}>
              <strong>Code:</strong> {printItem.qrIdentifier}
            </div>

            <div
              className="no-print"
              style={{
                display: 'flex',
                gap: '0.6rem',
                justifyContent: 'center',
                marginTop: '1.4rem',
              }}
            >
              <button className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={16} /> Print QR Card
              </button>
              <button
                className="btn btn-outline"
                style={{ color: '#111827', borderColor: '#cbd5e1' }}
                onClick={() => setPrintItem(null)}
              >
                <X size={16} /> Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
