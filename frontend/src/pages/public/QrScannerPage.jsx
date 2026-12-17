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
import { reservationService } from '../../services/reservationService';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../../hooks/useToast';

const READER_ELEMENT_ID = 'dineflow-qr-reader';
const FILE_READER_ELEMENT_ID = 'dineflow-qr-file-reader';

/**
 * Classifies MediaDevices / Html5Qrcode errors into clear, actionable messages.
 */
function formatCameraError(err) {
  const name = err?.name || '';
  const rawMsg = typeof err === 'string' ? err : err?.message || '';
  const combined = `${name} ${rawMsg}`.toLowerCase();

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    combined.includes('permission denied') ||
    combined.includes('notallowederror')
  ) {
    return 'Camera permission was denied. Please allow camera access in your browser site settings and click Enable Camera, or use the QR Image Upload / Manual Fallback below.';
  }

  if (
    name === 'NotFoundError' ||
    name === 'DevicesNotFoundError' ||
    combined.includes('no camera') ||
    combined.includes('notfounderror') ||
    combined.includes('requested device not found')
  ) {
    return 'No camera device was detected on this device. Please connect a camera or use the QR Image Upload / Manual Fallback below.';
  }

  if (
    name === 'NotReadableError' ||
    name === 'TrackStartError' ||
    combined.includes('could not start video source') ||
    combined.includes('notreadableerror')
  ) {
    return 'Could not start video source — your camera may already be in use by another app or browser tab. Close other camera apps, choose a different camera if available, and click Retry.';
  }

  if (name === 'OverconstrainedError' || combined.includes('overconstrained')) {
    return 'Selected camera does not support the requested video mode. Select another camera or use Image Upload below.';
  }

  if (rawMsg) return rawMsg;

  return 'Camera unavailable. Please allow camera permission or use the QR Image Upload / Manual Fallback below.';
}

/**
 * Stops any lingering MediaStream tracks attached to video elements inside the reader container.
 */
function releaseContainerMediaTracks(elementId) {
  const container = document.getElementById(elementId);
  if (!container) return;
  const videos = container.querySelectorAll('video');
  videos.forEach((video) => {
    video.onabort = null;
    video.onerror = null;
    const stream = video.srcObject;
    if (stream && typeof stream.getTracks === 'function') {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors during cleanup
        }
      });
    }
  });
}

/**
 * Extracts either a table QR identifier or reservation QR intent
 * from a scanned URL or raw QR code payload.
 */
function parseQrPayload(rawText) {
  const value = String(rawText || '').trim();
  if (!value) return { type: 'invalid' };

  if (value.toUpperCase() === 'DINEFLOW-RESERVE' || /\/reserve(\?|$)/i.test(value)) {
    return { type: 'reservation', raw: value };
  }

  // Booking-specific QR (separate from permanent table ordering QR)
  try {
    const parsedBookingUrl = new URL(value);
    if (/\/reservation-lookup/i.test(parsedBookingUrl.pathname)) {
      const code = parsedBookingUrl.searchParams.get('code');
      if (code) return { type: 'booking', reservationCode: code.trim().toUpperCase() };
    }
  } catch {
    // Check raw path / booking code below
  }

  const bookingQueryMatch = value.match(/reservation-lookup\?[^#]*code=([A-Za-z0-9_-]+)/i);
  if (bookingQueryMatch && bookingQueryMatch[1]) {
    return { type: 'booking', reservationCode: bookingQueryMatch[1].toUpperCase() };
  }
  if (/^RES-[A-Z0-9]{4,12}$/i.test(value)) {
    return { type: 'booking', reservationCode: value.toUpperCase() };
  }

  try {
    const parsedUrl = new URL(value);
    const match = parsedUrl.pathname.match(/\/scan\/([^/]+)/i);
    if (match && match[1]) {
      return { type: 'table', qrIdentifier: decodeURIComponent(match[1]) };
    }
  } catch {
    // Not a full URL — inspect path or raw identifier
  }

  const pathMatch = value.match(/\/scan\/([^/?#]+)/i);
  if (pathMatch && pathMatch[1]) {
    return { type: 'table', qrIdentifier: decodeURIComponent(pathMatch[1]) };
  }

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
  const lastDecodedRef = useRef({ text: '', time: 0 });
  const isMountedRef = useRef(true);
  const cameraEpochRef = useRef(0);
  const cameraQueueRef = useRef(Promise.resolve());

  const [cameraState, setCameraState] = useState('idle'); // idle | starting | active | error
  const [cameraError, setCameraError] = useState('');
  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [scanResult, setScanResult] = useState(null); // { type: 'table', table } | { type: 'reservation' }
  const [scanError, setScanError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [validating, setValidating] = useState(false);

  const enqueueCameraOp = useCallback((task) => {
    const next = cameraQueueRef.current.then(task, task);
    cameraQueueRef.current = next.catch(() => {});
    return next;
  }, []);

  const stopCameraInternal = useCallback(async (expectedEpoch = null, updateToIdle = true) => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
      } catch {
        // Ignore stop errors if already stopped
      }
      // Allow any pending HTMLMediaElement.play() microtask to settle before removing <video>
      await new Promise((resolve) => setTimeout(resolve, 150));
      try {
        await instance.clear();
      } catch {
        // Ignore clear errors
      }
    }
    releaseContainerMediaTracks(READER_ELEMENT_ID);
    const readerEl = document.getElementById(READER_ELEMENT_ID);
    if (readerEl) readerEl.innerHTML = '';

    if (
      updateToIdle &&
      isMountedRef.current &&
      (expectedEpoch === null || expectedEpoch === cameraEpochRef.current)
    ) {
      setCameraState((prev) => (prev === 'active' || prev === 'starting' ? 'idle' : prev));
    }
  }, []);

  const stopCamera = useCallback(() => {
    const stopEpoch = ++cameraEpochRef.current;
    return enqueueCameraOp(() => stopCameraInternal(stopEpoch, true));
  }, [enqueueCameraOp, stopCameraInternal]);

  const handleDecodedQr = useCallback(
    async (decodedText, { skipCooldown = false } = {}) => {
      const normalized = String(decodedText || '').trim();
      const now = Date.now();
      if (
        !skipCooldown &&
        lastDecodedRef.current.text === normalized &&
        now - lastDecodedRef.current.time < 2500
      ) {
        return;
      }
      if (isProcessingRef.current) return;

      isProcessingRef.current = true;
      lastDecodedRef.current = { text: normalized, time: now };
      setValidating(true);
      setScanError('');

      const parsed = parseQrPayload(normalized);
      if (parsed.type === 'reservation') {
        await stopCamera();
        if (isMountedRef.current) {
          setScanResult({ type: 'reservation' });
          showToast('Reservation QR verified! Ready to book your table.', 'success');
          setValidating(false);
        }
        isProcessingRef.current = false;
        return;
      }

      if (parsed.type === 'booking') {
        try {
          const res = await reservationService.lookupByCode(parsed.reservationCode);
          await stopCamera();
          if (isMountedRef.current) {
            setScanResult({ type: 'booking', reservation: res.reservation });
            showToast(`Booking ${res.reservation.reservationCode} verified!`, 'success');
          }
        } catch (err) {
          if (isMountedRef.current) {
            setScanError(
              err.response?.data?.message ||
                `Booking code "${parsed.reservationCode}" was not found.`
            );
          }
        } finally {
          if (isMountedRef.current) setValidating(false);
          isProcessingRef.current = false;
        }
        return;
      }

      if (parsed.type === 'table') {
        try {
          const res = await tableService.getTableByQr(parsed.qrIdentifier);
          await stopCamera();
          setTableContext(res.table);
          if (isMountedRef.current) {
            setScanResult({ type: 'table', table: res.table });
            showToast(`Table ${res.table.tableNumber} verified! Dine-in mode active.`, 'success');
          }
        } catch (err) {
          if (isMountedRef.current) {
            setScanError(
              err.response?.data?.message ||
                `Unrecognized table QR code "${parsed.qrIdentifier}". Please scan an official DineFlow table QR.`
            );
          }
        } finally {
          if (isMountedRef.current) setValidating(false);
          isProcessingRef.current = false;
        }
        return;
      }

      if (isMountedRef.current) {
        setScanError(
          'Invalid QR code format. Please position an official DineFlow QR code inside the frame.'
        );
        setValidating(false);
      }
      isProcessingRef.current = false;
    },
    [setTableContext, showToast, stopCamera]
  );

  const startCamera = useCallback(
    (explicitCameraId = null) => {
      const targetCameraId = typeof explicitCameraId === 'string' ? explicitCameraId : null;
      const myEpoch = ++cameraEpochRef.current;

      isProcessingRef.current = false;
      lastDecodedRef.current = { text: '', time: 0 };
      if (isMountedRef.current) {
        setCameraError('');
        setScanError('');
        setScanResult(null);
        setCameraState('starting');
      }

      return enqueueCameraOp(async () => {
        if (!isMountedRef.current || myEpoch !== cameraEpochRef.current) return;

        await stopCameraInternal(myEpoch, false);

        if (!isMountedRef.current || myEpoch !== cameraEpochRef.current) return;

        try {
          if (!window.isSecureContext) {
            throw new Error(
              'Camera access blocked on insecure HTTP origin. Open via http://localhost:5173 or HTTPS, or use Image Upload / Manual Entry below.'
            );
          }
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error(
              'Camera API is unavailable in this browser context. Please use Image Upload / Manual Entry below.'
            );
          }

          let detectedCameras = [];
          try {
            detectedCameras = await Html5Qrcode.getCameras();
          } catch {
            // Some browsers delay enumeration until getUserMedia prompts permission
          }

          if (!isMountedRef.current || myEpoch !== cameraEpochRef.current) return;

          if (detectedCameras.length > 0 && isMountedRef.current) {
            setCameras(detectedCameras);
          }

          const qrConfig = {
            fps: 10,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const size = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.68);
              const clamped = Math.max(150, Math.min(250, size));
              return { width: clamped, height: clamped };
            },
          };

          const rearCamera = detectedCameras.find((cam) =>
            /(back|rear|environment)/i.test(cam.label || '')
          );

          const startWithSource = async (cameraIdOrConfig) => {
            const readerEl = document.getElementById(READER_ELEMENT_ID);
            if (readerEl) readerEl.innerHTML = '';
            const instance = new Html5Qrcode(READER_ELEMENT_ID, { verbose: false });
            scannerRef.current = instance;
            await instance.start(
              cameraIdOrConfig,
              qrConfig,
              (decodedText) => handleDecodedQr(decodedText),
              () => {}
            );
          };

          if (targetCameraId) {
            await startWithSource({ deviceId: { exact: targetCameraId } });
          } else if (rearCamera) {
            try {
              await startWithSource({ deviceId: { exact: rearCamera.id } });
            } catch {
              await stopCameraInternal(myEpoch, false);
              await startWithSource({ facingMode: 'environment' });
            }
          } else {
            try {
              await startWithSource({ facingMode: 'environment' });
            } catch (envErr) {
              await stopCameraInternal(myEpoch, false);
              const refreshed =
                detectedCameras.length > 0
                  ? detectedCameras
                  : await Html5Qrcode.getCameras().catch(() => []);
              if (!refreshed || refreshed.length === 0) {
                throw envErr;
              }
              await startWithSource({ deviceId: { exact: refreshed[0].id } });
            }
          }

          if (!isMountedRef.current || myEpoch !== cameraEpochRef.current) {
            await stopCameraInternal(myEpoch, false);
            return;
          }

          // Refresh device list after permission is granted so camera labels are populated
          try {
            const activeDevices = await Html5Qrcode.getCameras();
            if (isMountedRef.current && activeDevices.length > 0) {
              setCameras(activeDevices);
              if (targetCameraId) {
                setSelectedCameraId(targetCameraId);
              } else if (rearCamera) {
                setSelectedCameraId(rearCamera.id);
              } else {
                setSelectedCameraId((prev) => prev || activeDevices[0].id);
              }
            }
          } catch {
            // Non-fatal if device re-enumeration fails
          }

          if (isMountedRef.current && myEpoch === cameraEpochRef.current) {
            setCameraState('active');
          }
        } catch (err) {
          await stopCameraInternal(myEpoch, false);
          if (isMountedRef.current && myEpoch === cameraEpochRef.current) {
            setCameraError(formatCameraError(err));
            setCameraState('error');
          }
        }
      });
    },
    [enqueueCameraOp, handleDecodedQr, stopCameraInternal]
  );

  useEffect(() => {
    isMountedRef.current = true;
    startCamera();
    return () => {
      isMountedRef.current = false;
      stopCamera();
    };
    // Run on mount/unmount only; camera switches call startCamera(id) explicitly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCameraChange = (e) => {
    const camId = e.target.value;
    setSelectedCameraId(camId);
    startCamera(camId);
  };

  const handleScanImageFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    setValidating(true);

    let fileScanner = null;
    try {
      await stopCamera();
      fileScanner = new Html5Qrcode(FILE_READER_ELEMENT_ID, { verbose: false });
      const decodedText = await fileScanner.scanFile(file, false);
      await handleDecodedQr(decodedText, { skipCooldown: true });
    } catch {
      if (isMountedRef.current) {
        setScanError('Could not detect a valid QR code inside the selected image file.');
        setValidating(false);
      }
      isProcessingRef.current = false;
    } finally {
      if (fileScanner) {
        try {
          await fileScanner.clear();
        } catch {
          // Ignore clear errors
        }
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleDecodedQr(manualCode.trim(), { skipCooldown: true });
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

      {/* Offscreen DOM target dedicated solely to file-upload QR decoding */}
      <div id={FILE_READER_ELEMENT_ID} style={{ display: 'none' }} />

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
            <button className="btn btn-outline" onClick={() => startCamera()}>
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
            <button className="btn btn-outline" onClick={() => startCamera()}>
              <RefreshCw size={15} /> Scan Again
            </button>
          </div>
        </div>
      )}

      {scanResult?.type === 'booking' && (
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
          <span className="badge badge-info" style={{ marginBottom: '0.5rem' }}>
            Booking Check-In Pass (Not a Table Menu QR)
          </span>
          <h2 style={{ fontSize: '1.6rem', marginBottom: '0.4rem' }}>
            Booking {scanResult.reservation.reservationCode} Verified
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
            Guest: <strong>{scanResult.reservation.customerName}</strong> · Table{' '}
            <strong>{scanResult.reservation.table?.tableNumber || 'Assigned'}</strong> ·{' '}
            {scanResult.reservation.reservationDate} · {scanResult.reservation.timeSlot} (
            {scanResult.reservation.partySize} guests)
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary btn-lg"
              onClick={() =>
                navigate(`/reservation-lookup?code=${encodeURIComponent(scanResult.reservation.reservationCode)}`)
              }
            >
              View Booking Details <ArrowRight size={18} />
            </button>
            <button className="btn btn-outline" onClick={() => startCamera()}>
              <RefreshCw size={15} /> Scan Another QR
            </button>
          </div>
        </div>
      )}

      {/* Camera Viewfinder Section */}
      {!scanResult && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1rem',
              flexWrap: 'wrap',
              gap: '0.6rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Camera size={18} color="#f59e0b" />
              <strong>Position the QR code inside the frame</strong>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {cameras.length > 1 && (
                <select
                  aria-label="Select camera"
                  className="form-control"
                  value={selectedCameraId}
                  onChange={handleCameraChange}
                  style={{ width: 'auto', minWidth: '175px', padding: '0.35rem 0.65rem', fontSize: '0.84rem' }}
                >
                  {cameras.map((cam, idx) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}
              {cameraState === 'active' ? (
                <button type="button" className="btn btn-outline btn-sm" onClick={stopCamera}>
                  <CameraOff size={14} /> Pause Camera
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={cameraState === 'starting'}
                  onClick={() => startCamera(selectedCameraId || null)}
                >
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
                <p style={{ fontSize: '0.9rem', maxWidth: '380px', lineHeight: 1.5 }}>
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
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => startCamera(selectedCameraId || null)}
              >
                Retry
              </button>
            </div>
          )}

          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.9rem', lineHeight: 1.5 }}>
            <ShieldCheck
              size={14}
              color="#38bdf8"
              style={{ display: 'inline', verticalAlign: '-2px', marginRight: '0.4rem' }}
            />
            Browser camera scanning requires <strong>HTTPS</strong> or <code>localhost</code>. On mobile over plain HTTP LAN, scan the table QR directly with your phone&apos;s native Camera app, or use Image Upload / Manual Entry below.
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
          <h3 style={{ fontSize: '1.02rem', marginBottom: '0.45rem' }}>Manual QR Code Fallback</h3>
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
              {validating ? 'Verifying...' : 'Verify'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
