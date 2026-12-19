# DineFlow – Smart Restaurant Management System

A complete, production-style MERN stack (**MongoDB, Express.js, React.js, Node.js**) + **Socket.IO** restaurant management platform featuring an international 8-cuisine digital menu, QR table ordering, home delivery with address & payment verification, table reservations, real-time Kitchen Order Tickets (KOT), automated billing, and MongoDB aggregation analytics.

---

## Project Architecture

```text
DineFlow/
├── backend/
│   ├── config/        # env.js, db.js (with ECONNREFUSED diagnostics & retry), upload.js
│   ├── controllers/   # Auth, Menu, Table, Reservation, Order/KOT, Billing, Admin
│   ├── middleware/    # JWT auth, RBAC authorize, express-validator, errorHandler
│   ├── models/        # 10 Mongoose schemas
│   ├── routes/        # Modular REST API routers
│   ├── seed/          # Repeatable seed.js (38 international dishes, 11 categories, 8 tables)
│   ├── services/      # Reservation overlap, Order/KOT, Billing math, Analytics aggregations
│   ├── sockets/       # Authenticated Socket.IO rooms & real-time emitters
│   ├── tests/         # Integration & Socket.IO E2E test scripts
│   ├── uploads/       # Uploaded dish photos & fallback image
│   └── server.js
├── frontend/
│   └── src/
│       ├── assets/    # Dark navy + warm orange/gold responsive CSS
│       ├── components/# FoodCard, PrintableBill, OrderStatusStepper, ConfirmDialog, etc.
│       ├── context/   # AuthContext, CartContext, WishlistContext, SocketContext, ToastContext
│       ├── hooks/     # useAuth, useCart, useWishlist, useSocket, useToast, useDebounce
│       ├── layouts/   # PublicLayout, StaffDashboardLayout
│       ├── pages/     # Public, Customer, Waiter, Kitchen, Admin portals
│       ├── routes/    # Role-protected AppRouter
│       └── services/  # Axios domain API modules
└── docs/
    ├── API_DOCUMENTATION.md
    ├── DATABASE_DESIGN.md
    ├── PROJECT_PROGRESS.md
    └── TESTING_REPORT.md
```

---

## Prerequisites & MongoDB Setup

1. **Node.js** `v18+` (tested on `v26.14.0`)
2. **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or MongoDB Atlas URI in `backend/.env`)
   - If using local portable MongoDB on Windows (`ECONNREFUSED 127.0.0.1:27017` appears if `mongod` is stopped), start MongoDB first in its own terminal:
     ```powershell
     New-Item -ItemType Directory -Force -Path C:\data\db | Out-Null
     mongod --dbpath C:\data\db --bind_ip 127.0.0.1 --port 27017
     ```
   - *(Note: If `mongod` is not in your system PATH, run it using its full path, e.g. `C:\Users\heman\Downloads\mongodb-windows-x86_64-9.0.9\mongodb-win32-x86_64-windows-9.0.9\bin\mongod.exe --dbpath C:\data\db --bind_ip 127.0.0.1 --port 27017`.)*

---

## Environment Configuration

Copy the example environment files before running:

- **Backend** (`DineFlow/backend/.env.example` → `backend/.env`):
  ```env
  PORT=5000
  NODE_ENV=development
  MONGODB_URI=mongodb://127.0.0.1:27017/dineflow
  JWT_SECRET=replace_with_a_strong_jwt_secret_key
  JWT_EXPIRES_IN=7d
  CLIENT_URL=http://localhost:5173
  QR_BASE_URL=auto
  DEFAULT_TAX_RATE=5
  DEFAULT_SERVICE_CHARGE_RATE=5
  ```
- **Frontend** (`DineFlow/frontend/.env.example` → `frontend/.env`):
  ```env
  VITE_API_URL=/api
  VITE_SOCKET_URL=
  ```

> **LAN Mobile & Production URL Support:** Setting `QR_BASE_URL=auto` automatically encodes the host machine's active LAN IPv4 address (for example `http://<LAN-IP>:5173`) into generated Table and Reservation QR codes so phones on the same Wi-Fi network can scan and open them cleanly via Vite's `/api`, `/uploads`, and `/socket.io` proxies. Set `QR_BASE_URL=https://your-domain.com` and `CORS_ORIGINS` for production deployments.

---

## Installation & Running Locally

### 1. Install Dependencies & Seed International Menu
```bash
# Backend
cd "h:\clg programs\java\DineFlow\backend"
npm install
npm run seed

# Frontend
cd "h:\clg programs\java\DineFlow\frontend"
npm install
```

### 2. Start Backend & Frontend (2 Terminals)

**Terminal 1 – Backend (`http://localhost:5000`):**
```bash
cd "h:\clg programs\java\DineFlow\backend"
npm run dev
```

**Terminal 2 – Frontend (`http://localhost:5173`):**
```bash
cd "h:\clg programs\java\DineFlow\frontend"
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Development Demo Accounts

Created safely by `npm run seed` (with bcrypt-hashed passwords; never used in production):

| Role | Seeded Account Email | Password Source | Portal URL |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@dineflow.com` | Set `DEMO_PASSWORD` before `npm run seed` | `/admin` |
| **Waiter** | `waiter@dineflow.com` | Set `DEMO_PASSWORD` before `npm run seed` | `/waiter` |
| **Kitchen Staff** | `kitchen@dineflow.com` | Set `DEMO_PASSWORD` before `npm run seed` | `/kitchen` |
| **Customer** | `customer@dineflow.com` | Set `DEMO_PASSWORD` before `npm run seed` | `/customer` |

*(Inspect or configure `DEMO_PASSWORD` in your local `backend/.env` or shell environment before running `npm run seed`; never commit real credentials or secrets to documentation.)*

---

## International Menu Highlights

- **8 Cuisines**: Indian, Italian, Chinese, Mexican, Japanese, Thai, American, Korean
- **14 Categories**: Starters, Soups, Salads, Main Course, Rice & Biryani, Breads, Pizza, Pasta, Burgers & Sandwiches, Noodles, Seafood, Desserts, Beverages, Snacks & Sides
- **Promo Codes for Checkout**:
  - `DINE10` — 10% off on orders ≥ ₹499
  - `WELCOME50` — ₹50 off on orders ≥ ₹299

## Website Routes

- **Public:** `/` (Home), `/menu` & `/menu/:id` (Digital Menu & Dish Details), `/scan` & `/scan/:qrIdentifier` (QR Scanner & Direct Table Scan), `/reserve` & `/reservation-lookup`, `/track`, `/login`, `/register`
- **Customer:** `/customer`, `/customer/orders`, `/customer/reservations`, `/customer/bills`, `/cart`, `/checkout`
- **Waiter:** `/waiter`, `/waiter/tables`, `/waiter/orders`, `/waiter/billing`
- **Kitchen:** `/kitchen` (KOT Display & Status Progression)
- **Admin:** `/admin`, `/admin/menu`, `/admin/categories`, `/admin/tables`, `/admin/qr`, `/admin/reservations`, `/admin/staff`, `/admin/inventory`, `/admin/orders`, `/admin/reports`

## QR Code Architecture, Camera Scanning & HTTPS LAN Setup
- **Three Distinct QR Flows:**
  1. **Permanent Table Ordering QRs (`TBL-...`)** → `/scan/:qrIdentifier` → validates table on backend and activates dine-in ordering for that table.
  2. **Entrance Reservation QR (`DINEFLOW-RESERVE`)** → `/reserve?source=qr` → guides walk-in/entrance guests directly to slot availability and booking.
  3. **Booking Check-In QRs (`RES-...`)** → `/reservation-lookup?code=RES-...` → uniquely identifies a reservation (phone/email masked for unauthenticated callers; never exposes other customers' orders).
- **Camera Scanner (`/scan`):** Uses `html5-qrcode` with serialized start/stop lifecycle guards, rear-camera priority, multi-camera selector, permission-denial/busy-camera error banners, duplicate-scan cooldown, QR PNG file upload fallback, and manual entry.
- **HTTPS Mobile LAN Testing:**
  - Generate TLS certificates using `mkcert` for `localhost 127.0.0.1 ::1 <YOUR-LAN-IP>` into `frontend/certs/cert.pem` and `key.pem` (gitignored).
  - Run HTTPS alongside HTTP:
    ```powershell
    cd "h:\clg programs\java\DineFlow\frontend"
    $env:VITE_HTTPS="true"; $env:VITE_PORT="5174"; npx vite --host
    ```
  - **Dynamic LAN IP Note:** Router DHCP can change your PC's Wi-Fi IPv4 address (e.g. from `192.168.1.6` to a new IP) after reconnecting. If your LAN IP changes, check `ipconfig` (or `/admin/qr`), re-run `mkcert` including the new IPv4 address, update `frontend/certs/`, and click **"Sync Table QRs"** on `/admin/qr`.

---

## Billing, Split Invoices & Payment Integration

- **Server-Computed Billing:** Item subtotals, discounts (`percentage`, `fixed`, promo codes), GST, service charges, delivery fees, and **Split Billing** (`splitCount` 1–24 ways, `perPersonAmount`) are calculated and validated on the backend, with duplicate payment prevention and Customer **"Request Bill"** alerts via Socket.IO.
- **Test Mode vs Real Gateway Integration:** Payment recording currently runs in clearly labelled **Academic Test Mode** (`isSimulated: true`). Never store raw card numbers. To enable real transactions (e.g., Razorpay):
  1. Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (plus `RAZORPAY_WEBHOOK_SECRET`) to `backend/.env` and `VITE_RAZORPAY_KEY_ID` to `frontend/.env`.
  2. Create a server-side order via the Razorpay Orders API (`razorpay.orders.create`) and verify the HMAC-SHA256 `razorpay_signature` on the backend before calling `recordPaymentForBill`.

---

## Security & Privacy Highlights

- `bcryptjs` password hashing, signed JWT auth with RBAC (`customer`, `waiter`, `kitchen`, `admin`), NoSQL operator sanitization (`sanitizeMongoInput`), security HTTP headers (`securityHeaders`), per-IP sliding-window API & auth rate limiting (`429`), stack trace suppression in JSON responses, and PII masking (phone/address redaction) on public lookup/tracking endpoints.

---

## Running Automated Tests

With MongoDB running and both servers up:
```bash
cd "h:\clg programs\java\DineFlow\backend"
node tests/integrationTest.js
node tests/e2eSocketTest.mjs
node tests/securityAndWorkflowTest.mjs
```

See [TESTING_REPORT.md](docs/TESTING_REPORT.md) for executed tests, browser checks, and manual verification status.

---

## Production Deployment Checklist

1. Set `NODE_ENV=production`, a strong random `JWT_SECRET`, production `MONGODB_URI` (MongoDB Atlas), `CLIENT_URL`, `QR_BASE_URL=https://yourdomain.com`, and `CORS_ORIGINS` in `backend/.env`.
2. Set `VITE_API_URL` and `VITE_SOCKET_URL` to your production HTTPS API domain, then build the frontend (`npm run build` in `frontend/`).
3. Serve frontend & backend behind HTTPS (required for browser `getUserMedia` camera scanning on mobile devices).



---


## 🎥 Project Demonstration Video

Watch the complete DineFlow Smart Restaurant Management System demonstration:

[▶ Watch DineFlow Demo Video](https://drive.google.com/file/d/1LkrHHRRA_qpFpA_RQgY-zN_8tPqaAoze/view?usp=drive_link)

The demonstration covers:
- Customer Module
- Kitchen Staff Module
- Waiter Module
- Administrator Module
- System Architecture and Technology Stack
- Testing and Security
