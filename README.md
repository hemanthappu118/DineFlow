# DineFlow – Smart Restaurant Management System

A full-stack MERN (MongoDB, Express.js, React.js, Node.js) + Socket.IO smart restaurant management platform featuring QR digital menus, guest & customer ordering, table reservations, real-time Kitchen Order Tickets (KOT), automated billing, and admin analytics.

## Project Structure

```text
DineFlow/
├── backend/    # Express REST API, Mongoose models, Socket.IO, seed scripts
├── frontend/   # React (Vite) role-based UI
└── docs/       # Architecture, API, database, progress, and testing docs
```

## Quick Start (Local Development)

### Prerequisites
- Node.js (v18+)
- MongoDB running locally on `127.0.0.1:27017`

### 1. Backend Setup
```bash
cd DineFlow/backend
cp .env.example .env
npm install
npm run dev
```
Backend runs on `http://localhost:5000`. Health check: `GET http://localhost:5000/api/health`.

### 2. Frontend Setup
```bash
cd DineFlow/frontend
cp .env.example .env
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.
