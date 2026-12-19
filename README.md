# TaskFlow Manufacturing — Enterprise Daily Task Management System

Full-stack, cloud-ready Daily Task Management Web Application built for a ~50-employee manufacturing organization (scalable to 500+ users).

## Tech Stack
- **Frontend:** React 18, Vite, React Router, Recharts, Lucide Icons, Light/Dark Enterprise Theme
- **Backend:** Node.js 20, Express.js, JWT Auth, bcryptjs, Multer, node-cron, ExcelJS, PDFKit
- **Database:** PostgreSQL 16 (with normalized schema, indexes, and audit logs)
- **Notifications:** In-App (PostgreSQL), Email (SMTP / SendGrid / SES via Nodemailer), WhatsApp Business Cloud API

## Quick Start (Local Development)
1. **PostgreSQL Setup:**
   ```bash
   createdb taskflow_mfg
   psql -d taskflow_mfg -f database/migrations/001_initial_schema.sql
   ```
2. **Backend Setup:**
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with your DATABASE_URL, JWT_SECRET, SMTP, and WhatsApp credentials
   npm install
   npm run seed   # Seeds 50 employees (1 Admin, 5 Supervisors, 44 Employees) + 13 tasks
   npm run dev
   ```
3. **Frontend Setup:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173`.

## Sample Accounts (Password: `Password@123`)
- **Admin:** `admin@mfgcorp.com`
- **Production Supervisor:** `supervisor.prod@mfgcorp.com`
- **NPD Supervisor:** `supervisor.npd@mfgcorp.com`
- **QA Supervisor:** `supervisor.qa@mfgcorp.com`
- **Employee:** `employee@mfgcorp.com` (and `emp8@mfgcorp.com` through `emp50@mfgcorp.com`)

## External API Credentials Required for Production
1. **Email Provider (SMTP):** Gmail App Password, SendGrid, AWS SES, or Microsoft 365 SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`).
2. **WhatsApp Business Cloud API (Meta):** Requires a Meta Business Account, WhatsApp Business Phone Number ID (`WHATSAPP_PHONE_NUMBER_ID`), and Permanent System User Access Token (`WHATSAPP_ACCESS_TOKEN`).
