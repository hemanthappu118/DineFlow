# DineFlow – Smart Restaurant Management System

A complete, production-style MERN stack (**MongoDB, Express.js, React.js, Node.js**) + **Socket.IO** restaurant management platform featuring QR digital menus, guest & customer ordering, table reservations, real-time Kitchen Order Tickets (KOT), automated billing, and MongoDB aggregation analytics.

---

## Project Architecture

```text
DineFlow/
├── backend/
│   ├── config/        # env.js, db.js, upload.js (Multer image upload)
│   ├── controllers/   # Auth, Menu, Table, Reservation, Order/KOT, Billing, Admin
│   ├── middleware/    # JWT auth, RBAC authorize, express-validator, errorHandler
│   ├── models/        # 10 Mongoose schemas
│   ├── routes/        # Modular REST API routers
│   ├── seed/          # Repeatable seed.js + SVG food asset generator
│   ├── services/      # Reservation overlap, Order/KOT, Billing math, Analytics aggregations
│   ├── sockets/       # Authenticated Socket.IO rooms & real-time emitters
│   ├── tests/         # Integration & Socket.IO E2E test scripts
│   ├── uploads/       # Uploaded dish photos & seeded food graphics
│   └── server.js
├── frontend/
│   └── src/
│       ├── assets/    # Dark navy + warm orange/gold responsive CSS
│       ├── components/# Reusable UI (FoodCard, PrintableBill, OrderStatusStepper, ConfirmDialog, etc.)
│       ├── context/   # AuthContext, CartContext, SocketContext, ToastContext
│       ├── hooks/     # useAuth, useCart, useSocket, useToast, useDebounce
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
2. **MongoDB** running locally on `mongodb://127.0.0.1:27017`
   - If MongoDB is not running as a Windows service, start it manually:
     ```powershell
     mongod --dbpath C:\data\db --bind_ip 127.0.0.1 --port 27017
     ```

---

## Environment Configuration

Copy the example environment files before running (already created for local development):

- **Backend** (`DineFlow/backend/.env.example` → `backend/.env`):
  ```env
  PORT=5000
  NODE_ENV=development
  MONGODB_URI=mongodb://127.0.0.1:27017/dineflow
  JWT_SECRET=replace_with_a_strong_jwt_secret_key
  JWT_EXPIRES_IN=7d
  CLIENT_URL=http://localhost:5173
  DEFAULT_TAX_RATE=5
  DEFAULT_SERVICE_CHARGE_RATE=5
  ```
- **Frontend** (`DineFlow/frontend/.env.example` → `frontend/.env`):
  ```env
  VITE_API_URL=http://localhost:5000/api
  VITE_SOCKET_URL=http://localhost:5000
  ```

---

## Installation & Running Locally

### 1. Install Dependencies & Seed Database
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

| Role | Email | Default Dev Password | Portal URL |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@dineflow.com` | `Demo@1234` | `/admin` |
| **Waiter** | `waiter@dineflow.com` | `Demo@1234` | `/waiter` |
| **Kitchen Staff** | `kitchen@dineflow.com` | `Demo@1234` | `/kitchen` |
| **Customer** | `customer@dineflow.com` | `Demo@1234` | `/customer` |

*(You can override the seeded password by setting `DEMO_PASSWORD` before running `npm run seed`.)*

---

## End-to-End Demonstration Workflow

1. **Admin (`/admin`)**: Log in as `admin@dineflow.com`, add menu items (with photo upload), manage tables, and view/download QR codes under **QR Codes**.
2. **Guest QR Scan (`/scan/TBL-T01-QR`)**: Open any table's scan link (or click **Test Scan** in Admin QR Codes). The table is verified against MongoDB and linked to the guest cart without forcing registration.
3. **Order & Auto-KOT (`/checkout`)**: Place a dine-in order. MongoDB saves the `Order` and automatically creates a `KOT`, marking the table `occupied`.
4. **Kitchen Live Display (`/kitchen`)**: Logged in as `kitchen@dineflow.com`, the new KOT appears in real time via Socket.IO. Advance it: `Pending → Accepted → Preparing → Ready`.
5. **Waiter Alert & Billing (`/waiter`)**: Logged in as `waiter@dineflow.com`, a real-time **Ready** notification appears. Mark the order `Served`, open **Billing & Pay**, configure tax/service/discount, record a simulated **Cash / Card / UPI** payment, print the receipt, and free the table.
6. **Sales Reports (`/admin/reports`)**: View live MongoDB aggregation revenue totals, popular dishes, and payment breakdowns.

---

## Running Automated Tests

With MongoDB running and both servers up (or using the test runner):
```bash
cd "h:\clg programs\java\DineFlow\backend"
node tests/integrationTest.js
node tests/e2eSocketTest.mjs
```

---

## Known Limitations & Production Deployment Notes

- **Simulated Payments**: Cash, Card, and UPI payments run in clearly labelled **Academic Test Mode** (`isSimulated: true`). To process real online payments in production, integrate a payment gateway SDK (e.g., Razorpay or Stripe) using merchant API keys stored in `.env`.
- **Local File Storage**: Dish images are stored locally in `backend/uploads/`. For cloud deployments (Render/Railway/EC2), attach persistent volume storage or swap Multer storage to S3/Cloudinary.
- **Production Build**:
  - Set `NODE_ENV=production`, a strong `JWT_SECRET`, a managed MongoDB Atlas URI in `MONGODB_URI`, and the deployed frontend origin in `CLIENT_URL`.
  - Build the frontend via `npm run build` in `frontend/` and serve `frontend/dist/` via CDN/Nginx or Express static hosting.
