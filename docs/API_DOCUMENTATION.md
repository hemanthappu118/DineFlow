# DineFlow – REST API & Socket.IO Documentation

Base URL (Development): `http://localhost:5000/api`

All protected routes require `Authorization: Bearer <JWT_TOKEN>`.

---

## 1. System Health
- `GET /api/health` — Returns Express runtime and live MongoDB connection state (`200` connected, `503` disconnected).

---

## 2. Authentication (`/api/auth`)
- `POST /api/auth/register` — Public Customer registration (`name`, `email`, `password`, `phone`). Returns JWT + user.
- `POST /api/auth/login` — Login for any role (`email`, `password`). Returns JWT + user.
- `GET /api/auth/me` *(Protected)* — Returns authenticated user profile.

---

## 3. Menu & Categories (`/api/menu`)
- `GET /api/menu/categories` — List categories (`?activeOnly=true`).
- `POST /api/menu/categories` *(Admin)* — Create category.
- `PUT /api/menu/categories/:id` *(Admin)* — Update category.
- `DELETE /api/menu/categories/:id` *(Admin)* — Delete category (blocked if linked items exist).
- `GET /api/menu/items` — List menu items (`?search=&category=&isVeg=&availableOnly=&sort=`).
- `GET /api/menu/items/:id` — Get single dish details.
- `POST /api/menu/items` *(Admin, multipart/form-data)* — Create dish with optional `imageFile` upload (`JPG/PNG/WEBP`, max 3MB).
- `PUT /api/menu/items/:id` *(Admin, multipart/form-data)* — Update dish and/or replace image.
- `DELETE /api/menu/items/:id` *(Admin)* — Delete dish.

---

## 4. Tables & QR Codes (`/api/tables`)
- `GET /api/tables` — List all tables with status, capacity, location, and active order.
- `GET /api/tables/qr/:qrIdentifier` — Public QR validation endpoint; returns verified table context or `404`.
- `POST /api/tables` *(Admin)* — Create table and auto-generate QR identifier & PNG data URL.
- `PUT /api/tables/:id` *(Admin)* — Update table metadata.
- `PATCH /api/tables/:id/status` *(Waiter, Admin)* — Update table status (`available`, `occupied`, `reserved`). Prevents duplicate seating on already-occupied tables.
- `POST /api/tables/:id/regenerate-qr` *(Admin)* — Regenerate QR code for a table.
- `DELETE /api/tables/:id` *(Admin)* — Delete non-occupied table.

---

## 5. Reservations (`/api/reservations`)
- `POST /api/reservations` *(Optional Auth)* — Create table reservation for guest or logged-in customer. Validates `partySize <= table.capacity` and prevents overlapping time slots (`409`).
- `GET /api/reservations/lookup/:code` — Public lookup by `RES-XXXXXX` code.
- `PATCH /api/reservations/:id/cancel` *(Owner / Staff / Guest with matching code + phone)* — Cancel reservation.
- `GET /api/reservations/my` *(Customer, Admin)* — List logged-in customer's reservations.
- `GET /api/reservations` *(Waiter, Admin)* — List all reservations (`?status=&date=`).
- `PATCH /api/reservations/:id/status` *(Waiter, Admin)* — Update status (`confirmed`, `seated`, `completed`, `cancelled`).

---

## 6. Orders & KOT (`/api/orders`)
- `POST /api/orders` *(Optional Auth)* — Guest QR, Customer, or Waiter places an order. Validates item availability & server prices, deducts linked inventory, creates `Order` + `KOT`, marks table `occupied`, and broadcasts Socket.IO events. Supports `idempotencyKey`.
- `GET /api/orders/track/:orderNumber` — Public order & KOT status tracking by `ORD-...` number.
- `GET /api/orders/my` *(Customer, Admin)* — List customer's orders.
- `GET /api/orders` *(Waiter, Kitchen, Admin)* — List restaurant orders (`?status=&orderType=`).
- `GET /api/orders/:id` *(Protected)* — Get order, KOT, and bill details.
- `PATCH /api/orders/:id/status` *(Waiter, Kitchen, Admin)* — Update order status.
- `GET /api/orders/kots/all` *(Kitchen, Waiter, Admin)* — List Kitchen Order Tickets.
- `PATCH /api/orders/kots/:kotId/status` *(Kitchen, Waiter, Admin)* — Transition KOT (`pending -> accepted -> preparing -> ready -> served`) and sync `Order.status`.

---

## 7. Billing & Simulated Payments (`/api/bills`)
- `POST /api/bills/generate` *(Waiter, Admin)* — Calculate subtotal, tax %, service charge %, and discount on the backend and save `Bill`.
- `GET /api/bills/my` *(Customer, Admin)* — Customer bill history.
- `GET /api/bills` *(Waiter, Admin)* — List all bills.
- `GET /api/bills/:id` *(Protected)* — Fetch single bill + payment receipt.
- `POST /api/bills/payments` *(Waiter, Admin)* — Record simulated `cash`, `card`, or `upi` payment (`isSimulated: true`), complete order, and free table when session closes.
- `GET /api/bills/payments/history` *(Waiter, Admin)* — Payment transaction ledger.

---

## 8. Admin Staff, Inventory & Analytics (`/api/admin`)
- `GET /api/admin/users` *(Admin)* — List staff and customers (`?role=`).
- `POST /api/admin/users` *(Admin)* — Create staff/user account.
- `PUT /api/admin/users/:id` *(Admin)* — Update role or active status.
- `DELETE /api/admin/users/:id` *(Admin)* — Remove user.
- `GET /api/admin/inventory` *(Admin)* — List inventory items (`?lowStockOnly=true`).
- `POST /api/admin/inventory` *(Admin)* — Create ingredient stock item (rejects negative quantities).
- `PUT /api/admin/inventory/:id` *(Admin)* — Update stock/thresholds.
- `DELETE /api/admin/inventory/:id` *(Admin)* — Delete stock item.
- `GET /api/admin/analytics` *(Admin)* — MongoDB aggregation report (`?startDate=&endDate=`).

---

## 9. Socket.IO Real-Time Events
- **Rooms**: `role:kitchen`, `role:waiter`, `role:admin`, `user:<id>`, `order:<orderId>`, `table:<tableId>`.
- **Client → Server**: `join:order`, `join:table`.
- **Server → Client**:
  - `order:new` → New order & KOT created (`role:kitchen`, `role:waiter`, `role:admin`).
  - `kot:updated` → Kitchen updated KOT status.
  - `order:statusUpdated` → Synced order progress.
  - `order:ready` → Alert sent to Waiter & Order tracker when food is ready.
  - `table:updated` → Table availability/occupancy changed.
  - `bill:paid` → Bill paid and session closed.
