# DineFlow – REST API & Socket.IO Documentation

Base URL (Development): `http://localhost:5000/api`

All protected routes require `Authorization: Bearer <JWT_TOKEN>`.

---

## 1. System Health
- `GET /api/health` — Returns Express runtime and live MongoDB connection state (`200` connected, `503` disconnected with troubleshooting hint).

---

## 2. Authentication & Profile (`/api/auth`)
- `POST /api/auth/register` — Public Customer registration (`name`, `email`, `password`, `phone`, optional `address`). Returns JWT + user.
- `POST /api/auth/login` — Login for any role (`email`, `password`). Returns JWT + user.
- `GET /api/auth/me` *(Protected)* — Returns authenticated user profile.
- `PUT /api/auth/profile` *(Protected)* — Update `name`, `phone`, and saved `address`.

---

## 3. Menu & Categories (`/api/menu`)
- `GET /api/menu/categories` — List all 14 food categories (`?activeOnly=true`).
- `POST /api/menu/categories` *(Admin)* — Create category.
- `PUT /api/menu/categories/:id` *(Admin)* — Update category.
- `DELETE /api/menu/categories/:id` *(Admin)* — Delete category (blocked if linked items exist).
- `GET /api/menu/items` — List menu items (`?search=&category=&cuisine=&isVeg=&isPopular=&minPrice=&maxPrice=&availableOnly=&sort=`). Supports 8 cuisines (`Indian`, `Italian`, `Chinese`, `Mexican`, `Japanese`, `Thai`, `American`, `Korean`).
- `GET /api/menu/items/:id` — Get single dish details including `ingredientsText`.
- `POST /api/menu/items` *(Admin, multipart/form-data)* — Create dish with `cuisine`, `spiceLevel`, `isPopular`, `ingredientsText`, and optional `imageFile` upload (`JPG/PNG/WEBP`, max 3MB).
- `PUT /api/menu/items/:id` *(Admin, multipart/form-data)* — Update dish and/or replace image.
- `DELETE /api/menu/items/:id` *(Admin)* — Delete dish.

---

## 4. Tables & QR Codes (`/api/tables`)
- `GET /api/tables` — List all tables with status, capacity, location, and active order.
- `GET /api/tables/qr-reservation` — Public Reservation QR endpoint; returns the restaurant's reservation QR code (`DINEFLOW-RESERVE`) and PNG data URL.
- `GET /api/tables/qr/:qrIdentifier` — Public QR validation endpoint; returns verified table context or `404`.
- `POST /api/tables` *(Admin)* — Create table and auto-generate QR identifier & PNG data URL.
- `PUT /api/tables/:id` *(Admin)* — Update table metadata.
- `PATCH /api/tables/:id/status` *(Waiter, Admin)* — Update table status (`available`, `occupied`, `reserved`). Prevents duplicate seating on already-occupied tables.
- `POST /api/tables/:id/regenerate-qr` *(Admin)* — Regenerate QR code for a table.
- `DELETE /api/tables/:id` *(Admin)* — Delete non-occupied table.

---

## 5. Reservations (`/api/reservations`)
- `GET /api/reservations/availability` — Check live table availability for `?date=YYYY-MM-DD&timeSlot=HH:mm&partySize=N&durationMinutes=90`.
- `POST /api/reservations` *(Optional Auth)* — Create table reservation for guest or logged-in customer. Validates `partySize <= table.capacity` and prevents overlapping time slots (`409`).
- `GET /api/reservations/lookup/:code` — Public lookup by `RES-XXXXXX` code.
- `PATCH /api/reservations/:id/cancel` *(Owner / Staff / Guest with matching code + phone)* — Cancel reservation.
- `GET /api/reservations/my` *(Customer, Admin)* — List logged-in customer's reservations.
- `GET /api/reservations` *(Waiter, Admin)* — List all reservations (`?status=&date=`).
- `PATCH /api/reservations/:id/status` *(Waiter, Admin)* — Update status (`confirmed`, `seated`, `completed`, `cancelled`).

---

## 6. Orders & KOT (`/api/orders`)
- `POST /api/orders` *(Optional Auth)* — Guest QR, Customer, or Waiter places an order (`dine-in`, `delivery`, or `takeaway`). Validates delivery address & phone when `orderType === 'delivery'`, validates promo codes (`DINE10`, `WELCOME50`), computes tax (5%), service charge (5% dine-in) or delivery fee (₹30), verifies payment (`cod`, `pay-at-counter`, or verified `upi`/`card` test payment), creates `Order` + `KOT` + `Bill`, marks dine-in table `occupied`, and broadcasts Socket.IO events.
- `GET /api/orders/track/:orderNumber` — Public order, KOT & bill tracking by `ORD-...` number.
- `GET /api/orders/my` *(Customer, Admin)* — List customer's orders.
- `GET /api/orders` *(Waiter, Kitchen, Admin)* — List restaurant orders (`?status=&orderType=`).
- `GET /api/orders/:id` *(Protected)* — Get order, KOT, and bill details.
- `PATCH /api/orders/:id/status` *(Waiter, Kitchen, Admin)* — Update order status.
- `GET /api/orders/kots/all` *(Kitchen, Waiter, Admin)* — List Kitchen Order Tickets.
- `PATCH /api/orders/kots/:kotId/status` *(Kitchen, Waiter, Admin)* — Transition KOT (`pending -> accepted -> preparing -> ready -> served`) and sync `Order.status`.

---

## 7. Billing & Simulated Payments (`/api/bills`)
- `POST /api/bills/generate` *(Waiter, Admin)* — Calculate subtotal, tax %, service charge %, delivery fee, and discount on the backend and save `Bill`.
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
- **Server → Client**: `order:new`, `kot:updated`, `order:statusUpdated`, `order:ready`, `table:updated`, `bill:paid`.
