# Adventist Ministry Management System (AMMS) — Ethiopia

A professional, secure, centralized web application for managing the Seventh-day Adventist Church in Ethiopia across all organizational levels: Union Missions, Fields/Missions, Districts, and Local Churches.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React.js + Vite + JavaScript |
| Styling | Bootstrap 5 + Custom CSS |
| Backend | Node.js + Express.js |
| Database | MySQL (XAMPP for local dev) |
| Auth | JWT (access + refresh tokens) |
| Offline | PWA + Service Worker + IndexedDB |

## Prerequisites

- Node.js 18+
- XAMPP (MySQL running on port 3306)
- npm 9+

## Local Setup

### 1. Create the database

Open phpMyAdmin (http://localhost/phpmyadmin) and create a database named `amms_db`, then run:

```
database/schema.sql
database/seeds/01_roles.sql
database/seeds/02_permissions.sql
database/seeds/03_role_permissions.sql
database/seeds/04_org_types.sql
database/seeds/05_superadmin.sql
database/phase3_members.sql
database/phase4_pastors.sql
database/phase8_finance.sql
```

### 2. Configure environment

```bash
cp .env.example server/.env
# Edit server/.env with your database credentials and generate JWT secrets
```

### 3. Install dependencies

```bash
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### 4. Start development servers

```bash
# Terminal 1 — backend (from /server)
npm run dev

# Terminal 2 — frontend (from /client)
npm run dev
```

Backend runs on http://localhost:4000  
Frontend runs on http://localhost:5173

### Default Super-Admin Login

After running seed files:
- **Email:** superadmin@amms.et
- **Password:** Amms@2024!

**Change this password immediately after first login.**

## Project Structure

```
ethiopiaadventistmanagement/
├── client/        # React + Vite frontend
├── server/        # Node.js + Express backend
├── database/      # SQL schema + seed files
└── docs/          # Architecture and API docs
```

## Development Phases

| Phase | Scope |
|---|---|
| 1 | Scaffold + DB schema + JWT auth ✅ |
| 2 | Org hierarchy + user/role management |
| 3 | Membership management ✅ |
| 4 | Pastor recruitment & employment ✅ |
| 5 | Pastoral transfers & assignments |
| 6–12 | (See architecture document) |
