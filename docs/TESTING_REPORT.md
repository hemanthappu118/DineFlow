# DineFlow – Testing & Verification Report

**Test Date:** 2026-12-17  
**Environment:** Windows · Node.js `v26.14.0` · MongoDB `v9.0.9` (`127.0.0.1:27017/dineflow`) · Vite `6.4.6` · Google Chrome (Playwright)

---

## 1. Automated Backend & Build Verification

| Test Suite | Scope | Result |
| :--- | :--- | :--- |
| `npm run build` (`frontend`) | React 19 + Vite production bundle compilation | **PASSED** (`0` errors, `1780` modules) |
| `node tests/integrationTest.js` | Health, 4-role JWT login, RBAC `401`/`403`, Table QR & Reservation QR, slot availability, 14 categories & 133+ dishes filtering, reservation capacity & overlap checks, QR order + auto-KOT + KOT progression, billing + simulated payment + table release, delivery guards, inventory & MongoDB analytics | **PASSED** (10/10 assertions) |
| `node tests/e2eSocketTest.mjs` | Live Socket.IO rooms (`order:new`, `order:ready`, `order:statusUpdated`), simulated Cash payment closing `T-03`, Multer multipart image upload & cleanup, Vite dev proxy | **PASSED** (6/6 checks) |
| `qr_security_test.mjs` | Unauthenticated/Customer/Waiter/Kitchen RBAC blocks (`401`/`403`), unique QR IDs & PNGs across all tables, Admin create & regenerate QR uniqueness, `404` invalid QR guard | **PASSED** (6/6 checks) |
| `all_tables_qr_verify.mjs` | Unique QR IDs, PNGs, and `GET /api/tables/qr/:id` resolution across all 8 tables (`T-01`–`T-06`, `VIP-01`, `VIP-02`), invalid QR order rejection (`400`), `T-05` order → KOT → Kitchen → Waiter Serve → Card bill → table reset | **PASSED** (3/3 checks) |

---

## 2. Chrome Camera & Full Portal Verification (`http://localhost:5173`)

### QR Scanner Camera Lifecycle (`camera_qr_test.mjs`)
- **Simulated WebRTC Camera Stream (`--use-fake-device-for-media-stream`)**:
  - Verified live `<video>` stream initializes cleanly (`1` live video track, `640×480`, `readyState: 4`) without React 19 StrictMode `Could not start video source` collisions.
  - Verified **Pause Camera** stops all `MediaStreamTrack`s, **Enable Camera** resumes streaming, and navigating away to `/menu` and back to `/scan` cleanly stops & restarts camera streams with `0` uncaught page errors or unhandled `AbortError`s.
  - Verified **Image Upload QR Scan** (`table-t01-qr.png`) stops active camera and decodes `TBL-T01-QR` → `Table T-01 Verified` → redirects to `/menu` with `Table T-01` active.
  - Verified Reservation QR (`DINEFLOW-RESERVE`) and Invalid QR (`INVALID-QR-9999`) UI handling.
  - Verified LAN HTTP `/scan` displays HTTPS/`localhost` camera requirement message and still decodes QR images cleanly.
- **Camera Permission Denial Mode**:
  - Verified denied `getUserMedia` permission renders actionable guidance (`"Camera permission was denied..."`) with retry and Image/Manual fallbacks.

### All 34 Route & Mobile Responsiveness Checks (`full_portals_check.mjs`)
- **Public (6 routes):** `/`, `/menu` (`133` dish images loaded, `0` broken), `/reserve`, `/reservation-lookup`, `/track`, `/register` — **PASSED**.
- **Customer (6 routes):** `/customer`, `/customer/orders`, `/customer/reservations`, `/customer/bills`, `/cart`, `/checkout` — **PASSED**.
- **Kitchen (1 route) & Waiter (4 routes):** `/kitchen`, `/waiter`, `/waiter/tables`, `/waiter/orders`, `/waiter/billing` — **PASSED**.
- **Admin (10 routes):** `/admin`, `/admin/menu` (`133` images), `/admin/categories`, `/admin/tables`, `/admin/qr` (`9` QRs rendered), `/admin/reservations`, `/admin/staff`, `/admin/inventory`, `/admin/orders`, `/admin/reports` — **PASSED**.
- **Mobile `375×812` (7 routes):** `/`, `/menu`, `/scan`, `/reserve`, `/waiter/tables`, `/admin`, `/admin/qr` — **PASSED** (`scrollWidth === 375`, `0` console errors, `0` 404s, `0` 5xx errors).

---

## 3. Not Physically Tested / Remaining Limitations

- **Physical Phone / Webcam Optical Lens & HTTPS Domain**: Verified via Chromium fake media stream, permission-denial context, and `Html5Qrcode.scanFile` QR PNG decoding rather than a physical optical camera lens on an HTTPS phone deployment (`VITE_HTTPS=true` / `FRONTEND_HTTPS=true` config added for HTTPS LAN testing).
- **Simulated Payments**: Cash, Card, and UPI confirmations record simulated transactions (`isSimulated: true`) for academic demonstration.
