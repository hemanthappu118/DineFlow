# DineFlow – MongoDB Database Design

DineFlow uses 10 normalized Mongoose collections with references, schema validation, timestamps, and compound indexes.

## Entity Relationship Overview

```text
User 1───* Order *───1 Table
 │           │
 │           ├──1 KOT
 │           └──1 Bill 1───* Payment
 │
 └──* Reservation *───1 Table

Category 1───* MenuItem *───* Inventory (via ingredients[])
```

## Collections Summary

| # | Model | Key Fields & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| 1 | `User` | `name`, `email` (unique, lowercase), `password` (bcrypt hashed, `select: false`), `role` (`customer`/`waiter`/`kitchen`/`admin`), `phone`, `isActive` | `email` (unique), `role` |
| 2 | `Category` | `name` (unique), `description`, `displayOrder`, `isActive` | `name` (unique), `{ displayOrder, name }` |
| 3 | `MenuItem` | `name`, `description`, `price` (>=0), `category` (ref `Category`), `image`, `isAvailable`, `isVeg`, `preparationTime`, `tags[]`, `ingredients[]` | `category`, `isAvailable`, text index (`name`, `description`, `tags`) |
| 4 | `Table` | `tableNumber` (unique), `capacity` (1–24), `location` (`indoor`/`outdoor`/`vip`), `status` (`available`/`occupied`/`reserved`), `qrIdentifier` (unique), `qrCodeDataUrl`, `assignedWaiter`, `currentOrder` | `tableNumber` (unique), `qrIdentifier` (unique), `status` |
| 5 | `Reservation` | `reservationCode` (unique), `customer` (optional ref `User`), `customerName`, `customerPhone`, `table` (ref `Table`), `partySize`, `reservationDate` (`YYYY-MM-DD`), `timeSlot` (`HH:mm`), `durationMinutes`, `status` (`confirmed`/`seated`/`cancelled`/`completed`) | `reservationCode` (unique), `{ table, reservationDate, status }` |
| 6 | `Order` | `orderNumber` (unique), `table` (ref `Table`), `customer` (optional ref `User`), `waiter` (ref `User`), `items[]`, `orderType`, `status` (`pending`/`accepted`/`preparing`/`ready`/`served`/`completed`/`cancelled`), `totalAmount`, `idempotencyKey` | `orderNumber` (unique), `createdAt`, `idempotencyKey` (unique sparse) |
| 7 | `KOT` | `kotNumber` (unique), `order` (ref `Order`), `orderNumber`, `table`, `tableNumber`, `items[]`, `status` (`pending`/`accepted`/`preparing`/`ready`/`served`), `priority`, `preparedBy`, timestamps per stage | `kotNumber` (unique), `{ status, createdAt }` |
| 8 | `Bill` | `billNumber` (unique), `order` (unique ref `Order`), `itemsSnapshot[]`, `subtotal`, `taxRate`, `taxAmount`, `serviceChargeRate`, `serviceChargeAmount`, `discountType`, `discountValue`, `discountAmount`, `finalAmount`, `paymentStatus` (`unpaid`/`paid`) | `billNumber` (unique), `order` (unique), `createdAt` |
| 9 | `Payment` | `paymentNumber` (unique), `bill` (ref `Bill`), `order` (ref `Order`), `amount`, `method` (`cash`/`card`/`upi`), `transactionRef`, `status`, `isSimulated` (default `true`), `recordedBy` | `paymentNumber` (unique), `method`, `createdAt` |
| 10 | `Inventory` | `itemName` (unique), `category`, `quantity` (>=0), `unit`, `minThreshold` (>=0), `costPerUnit`, `supplier`, `lastRestocked`, virtual `isLowStock` | `itemName` (unique) |

## Aggregation Pipelines (`services/analyticsService.js`)
- **Total / Today / Weekly / Monthly Revenue**: `$match` completed payments by date window + `$group` sum.
- **Daily & Monthly Time-Series**: `$dateToString` on `createdAt` grouped for chart visualization.
- **Payment Method Breakdown**: `$group` by `$method` (`cash`, `card`, `upi`).
- **Popular Food Items**: `$match` non-cancelled orders → `$unwind: '$items'` → `$group` by `menuItem` summing `quantitySold` and `revenue` → `$sort` descending.
- **Order Status Breakdown**: `$group` by `$status` counting totals.
