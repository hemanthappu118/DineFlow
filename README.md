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

## QR Code Camera Scanning & HTTPS / LAN Configuration
- Camera-based QR scanning (`/scan`) uses `html5-qrcode` with serialized start/stop lifecycle guards (React 19 StrictMode safe), rear-camera preference, multi-camera selector, duplicate-scan cooldown, and error classification for permission denial, busy camera, and unsupported contexts.
- Modern mobile and desktop browsers require **HTTPS** (or `http://localhost`) for `navigator.mediaDevices.getUserMedia`.
  - **Over plain HTTP LAN (`http://<LAN-IP>:5173`):** Phones can scan printed table QRs directly using their native Camera app (which opens `/scan/<qrIdentifier>`), or use **Scan QR Image File** / **Manual QR Code Fallback** on `/scan`.
  - **Optional HTTPS LAN Dev Mode:** Generate local certificates (e.g. with `mkcert`) into `frontend/certs/key.pem` & `cert.pem`, set `VITE_HTTPS=true` in `frontend/.env`, and set `FRONTEND_HTTPS=true` in `backend/.env` so mobile browser cameras work directly over LAN HTTPS.

---

## Running Automated Tests

With MongoDB running and both servers up:
```bash
cd "h:\clg programs\java\DineFlow\backend"
node tests/integrationTest.js
node tests/e2eSocketTest.mjs
```

See [TESTING_REPORT.md](docs/TESTING_REPORT.md) for verified test suites and known limitations.

---

## Known Limitations & External Configuration Notes

- **Simulated Payments**: Online UPI/Card checkout and Waiter payment collection run in **Academic Test Mode** (`isSimulated: true`) with an explicit test verification modal. To accept real payments in production, integrate a payment gateway SDK (e.g., Razorpay or Stripe) and set `PAYMENT_GATEWAY_KEY` / webhook secret in `backend/.env`.
- **Dish Imagery & Fallback**: Seeded dishes use locally cached `/uploads/dishes/*.jpg` assets (with `onError` fallback to `/uploads/seed/fallback.svg`); admin-uploaded dish photos save to `backend/uploads/`.
