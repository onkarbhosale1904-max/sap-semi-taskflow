# Cloud Deployment & Production Configuration Guide

## Option 1: Docker Compose (AWS EC2 / DigitalOcean / Azure VM)
1. Provision an Ubuntu 22.04+ VM (2 vCPU, 4 GB RAM recommended for 50–200 users).
2. Install Docker & Docker Compose.
3. Create a `.env` file alongside `docker-compose.yml` with strong `POSTGRES_PASSWORD`, `JWT_SECRET`, SMTP, and WhatsApp credentials.
4. Run:
   ```bash
   docker compose up -d --build
   docker compose exec backend npm run seed
   ```
5. Place **Nginx + Let's Encrypt (Certbot)** or **Cloudflare** in front of port `8080` for HTTPS/SSL termination.

## Option 2: Managed Cloud PaaS (Render / Railway / AWS RDS + App Runner)
- **Database:** Provision managed PostgreSQL (AWS RDS, Supabase, or Neon) and run `database/migrations/001_initial_schema.sql`. Set `PGSSL=true` in backend env.
- **Backend:** Deploy `/backend` as a Node.js Web Service (`npm start`), configure all `.env` variables, and mount persistent storage (or AWS S3) for `/uploads`.
- **Frontend:** Deploy `/frontend` to Vercel, Netlify, or Cloudflare Pages with `VITE_API_BASE_URL=https://api.yourdomain.com/api`.

## Automated Database Backup Strategy
Schedule `scripts/backup_db.sh` via cron on your server at 02:00 AM daily:
```bash
0 2 * * * DATABASE_URL="postgresql://..." BACKUP_DIR="/var/backups/taskflow" /opt/taskflow/scripts/backup_db.sh
```
For AWS RDS, enable Automated Snapshots (30-day retention) + Point-in-Time Recovery (PITR).
