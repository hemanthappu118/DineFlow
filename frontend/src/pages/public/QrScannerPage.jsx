import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertCircle,
  QrCode,
  RefreshCw,
  Upload,
  ArrowRight,
  CalendarCheck,
  ShieldCheck,
} from 'lucide-react';
import { tableService } from '../../services/tableService';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../../hooks/useToast';

const READER_ELEMENT_ID = 'dineflow-qr-reader';

/**
 * Extracts either a table QR identifier or reservation QR intent
 * from a scanned URL or raw QR code payload.
 */
function parseQrPayload(rawText) {
  const value = String(rawText || '').trim();
  if (!value) return { type: 'invalid' };

  // Check for reservation QR code URL or token
  if (
    value.toUpperCase() === 'DINEFLOW-RESERVE' ||
    /\/reserve(\?|$)/i.test(value)
  ) {
    return { type: 'reservation', raw: value };
  }

  // Check for /scan/<qrIdentifier> URL
  try {
    const parsedUrl = new URL(value);
    const match = parsedUrl.pathname.match(/\/scan\/([^/]+)/i);
    if (match && match[1]) {
      return { type: 'table', qrIdentifier: decodeURIComponent(match[1]) };
    }
  } catch {
    // Not a full URL — treat as path or raw identifier
  }

  const pathMatch = value.match(/\/scan\/([^/?#]+)/i);
  if (pathMatch && pathMatch[1]) {
    return { type: 'table', qrIdentifier: decodeURIComponent(pathMatch[1]) };
  }

  // Direct table identifier (e.g. TBL-T01-QR)
  if (/^[A-Za-z0-9_-]{4,64}$/.test(value)) {
    return { type: 'table', qrIdentifier: value };
  }

  return { type: 'invalid', raw: value };
}

export default function QrScannerPage() {
  const navigate = useNavigate();
  const { setTableContext } = useCart();
  const { showToast } = useToast();

  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const isProcessingRef = useRef(false);

  const [cameraState, setCameraState] = useState('idle'); // idle | starting | active | error
  const [cameraError, setCameraError] = useState('');
  const [scanResult, setScanResult] = useState(null); // { type: 'table', table } | { type: 'reservation' }
  const [scanError, setScanError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [validating, setValidating] = useState(false);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        await instance.clear();
      } catch {
        // Ignore cleanup errors on unmount
      }
      scannerRef.current = null;
    }
    setCameraState((prev) => (prev === 'active' ? 'idle' : prev));
  }, []);

  const handleDecodedQr = useCallback(
    async (decodedText) => {
      if (isProcessingRef.current) return;
      isProcessingRef.current = true;
      setValidating(true);
      setScanError('');

      const parsed = parseQrPayload(decodedText);
      if (parsed.type === 'reservation') {
        await stopCamera();
        setScanResult({ type: 'reservation' });
        showToast('Reservation QR verified! Ready to book your table.', 'success');
        setValidating(false);
        isProcessingRef.current = false;
        return;
      }

      if (parsed.type === 'table') {
        try {
          const res = await tableService.getTableByQr(parsed.qrIdentifier);
          await stopCamera();
          setTableContext(res.table);
          setScanResult({ type: 'table', table: res.table });
          showToast(`Table ${res.table.tableNumber} verified! Dine-in mode active.`, 'success');
        } catch (err) {
          setScanError(
            err.response?.data?.message ||
              `Unrecognized table QR code "${parsed.qrIdentifier}". Please scan an official DineFlow table QR.`
          );
        } finally {
          setValidating(false);
          isProcessingRef.current = false;
        }
        return;
      }

      setScanError('Invalid QR code format. Please position an official DineFlow QR code inside the frame.');
      setValidating(false);
      isProcessingRef.current = false;
    },
    [setTableContext, showToast, stopCamera]
  );

  const startCamera = useCallback(async () => {
    isProcessingRef.current = false;
    setCameraError('');
    setScanError('');
    setScanResult(null);
    setCameraState('starting');

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Camera API is unavailable in this browser context. Note: mobile browsers require HTTPS or localhost for camera access.'
        );
      }

      await stopCamera();
      const html5QrCode = new Html5Qrcode(READER_ELEMENT_ID, { verbose: false });
      scannerRef.current = html5QrCode;

      const qrConfig = {
        fps: 10,
        qrbox: { width: 230, height: 230 },
        aspectRatio: 1.0,
      };

      try {
        await html5QrCode.start(
          { facingMode: 'environment' },
          qrConfig,
          (decodedText) => handleDecodedQr(decodedText),
          () => {}
        );
      } catch {
        // Fallback to first available camera (laptop webcam / front camera)
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras || cameras.length === 0) {
          throw new Error('No camera device detected on this device.');
        }
        await html5QrCode.start(
          cameras[0].id,
          qrConfig,
          (decodedText) => handleDecodedQr(decodedText),
          () => {}
        );
      }

      setCameraState('active');
    } catch (err) {
      const msg =
        err?.message ||
        'Camera permission denied or unavailable. Please allow camera access or use the QR Image / Manual fallback below.';
      setCameraError(msg);
      setCameraState('error');
    }
  }, [handleDecodedQr, stopCamera]);

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

  const handleScanImageFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    setValidating(true);

    try {
      await stopCamera();
      const fileScanner = new Html5Qrcode(READER_ELEMENT_ID, { verbose: false });
      const decodedText = await fileScanner.scanFile(file, false);
      await fileScanner.clear();
      await handleDecodedQr(decodedText);
    } catch {
      setScanError('Could not detect a valid QR code inside the selected image file.');
      isProcessingRef.current = false;
      setValidating(false);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleDecodedQr(manualCode.trim());
  };

  return (
    <div className="container page-section" style={{ maxWidth: '820px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <QrCode size={26} color="#f59e0b" /> Smart QR Code Scanner
          </h1>
          <p className="page-subtitle">
            Scan your table QR code to unlock instant dine-in ordering, or scan a reservation QR code
          </p>
        </div>
      </div>

      {/* Verified Scan Success Card */}
      {scanResult?.type === 'table' && (
        <div
          className="card"
          style={{
            borderColor: 'rgba(16, 185, 129, 0.5)',
            background: 'rgba(16, 185, 129, 0.08)',
            marginBottom: '1.5rem',
            textAlign: 'center',
            padding: '2rem 1.5rem',
          }}
        >
          <CheckCircle2 size={48} color="#10b981" style={{ margin: '0 auto 0.75rem' }} />
          <span className="badge badge-success" style={{ marginBottom: '0.5rem' }}>
            QR Scan Successful · Dine-In Mode Activated
          </span>
          <h2 style={{ fontSize: '1.65rem', marginBottom: '0.4rem' }}>
            Table {scanResult.table.tableNumber} Verified
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
            Zone: <strong>{scanResult.table.location?.toUpperCase()}</strong> · Seating Capacity:{' '}
            <strong>{scanResult.table.capacity} Guests</strong> · Code:{' '}
            <code>{scanResult.table.qrIdentifier}</code>
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-lg" onClick={() => navigate('/menu')}>
              Continue to Digital Menu <ArrowRight size={18} />
            </button>
            <button className="btn btn-outline" onClick={startCamera}>
              <RefreshCw size={15} /> Scan Another QR
            </button>
          </div>
        </div>
      )}

      {scanResult?.type === 'reservation' && (
        <div
          className="card"
          style={{
            borderColor: 'rgba(16, 185, 129, 0.5)',
            background: 'rgba(16, 185, 129, 0.08)',
            marginBottom: '1.5rem',
            textAlign: 'center',
            padding: '2rem 1.5rem',
          }}
        >
          <CalendarCheck size={48} color="#10b981" style={{ margin: '0 auto 0.75rem' }} />
          <h2 style={{ fontSize: '1.6rem', marginBottom: '0.4rem' }}>
            Reservation QR Verified!
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
            Choose your preferred date, time slot, and table to confirm your reservation.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => navigate('/reserve?source=qr')}
            >
              Open Table Reservation <ArrowRight size={18} />
            </button>
            <button className="btn btn-outline" onClick={startCamera}>
              <RefreshCw size={15} /> Scan Again
            </button>
          </div>
        </div>
      )}

      {/* Camera Viewfinder Section */}
      {!scanResult && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.6rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Camera size={18} color="#f59e0b" />
              <strong>Position the QR code inside the frame</strong>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {cameraState === 'active' ? (
                <button type="button" className="btn btn-outline btn-sm" onClick={stopCamera}>
                  <CameraOff size={14} /> Pause Camera
                </button>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" onClick={startCamera}>
                  <RefreshCw size={14} /> {cameraState === 'starting' ? 'Starting...' : 'Enable Camera'}
                </button>
              )}
            </div>
          </div>

          <div className="qr-viewport-wrap">
            <div id={READER_ELEMENT_ID} style={{ width: '100%' }} />
            {cameraState === 'active' && (
              <div className="qr-frame-overlay">
                <span className="qr-corner qr-corner-tl" />
                <span className="qr-corner qr-corner-tr" />
                <span className="qr-corner qr-corner-bl" />
                <span className="qr-corner qr-corner-br" />
                <div className="qr-scan-line" />
              </div>
            )}
            {cameraState !== 'active' && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1.5rem',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  gap: '0.65rem',
                }}
              >
                <CameraOff size={36} color="#94a3b8" />
                <p style={{ fontSize: '0.9rem', maxWidth: '320px' }}>
                  {cameraState === 'starting'
                    ? 'Requesting camera permission...'
                    : cameraError || 'Camera preview is paused.'}
                </p>
              </div>
            )}
          </div>

          {scanError && (
            <div
              style={{
                marginTop: '1rem',
                padding: '0.8rem 1rem',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#fca5a5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem' }}>
                <AlertCircle size={17} /> {scanError}
              </span>
              <button type="button" className="btn btn-outline btn-sm" onClick={startCamera}>
                Retry
              </button>
            </div>
          )}

          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.9rem', lineHeight: 1.5 }}>
            <ShieldCheck size={14} color="#38bdf8" style={{ display: 'inline', verticalAlign: '-2px', marginRight: '0.4rem' }} />
            Camera access requires HTTPS or <code>localhost</code>. If your device has no camera, scan a QR image file or enter a QR code below.
          </p>
        </div>
      )}

      {/* Fallbacks: Scan Downloaded QR Image OR Manual QR Identifier */}
      <div className="grid-2">
        <div className="card">
          <h3 style={{ fontSize: '1.02rem', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Upload size={16} color="#f59e0b" /> Scan QR from Image File
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginBottom: '0.9rem' }}>
            Upload a downloaded table or reservation QR PNG to decode it directly.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="form-control"
            onChange={handleScanImageFile}
          />
        </div>

        <form onSubmit={handleManualSubmit} className="card">
          <h3 style={{ fontSize: '1.02rem', marginBottom: '0.45rem' }}>
            Manual QR Code Fallback
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginBottom: '0.9rem' }}>
            Enter a table QR code (e.g. <code>TBL-T01-QR</code>) or <code>DINEFLOW-RESERVE</code>.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. TBL-T01-QR"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={validating}>
              Verify
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
