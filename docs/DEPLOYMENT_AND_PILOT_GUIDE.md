# EcoSort AI — Deployment & Pilot Implementation Guide

## 1. Local & Production Deployment

### Option A: Docker Compose (Recommended for Staging/Production)
1. Copy `.env.example` to `.env` and set strong values for `POSTGRES_PASSWORD`, `JWT_SECRET_KEY`, and `INITIAL_ADMIN_PASSWORD`.
2. Build and start PostgreSQL, FastAPI backend, and Nginx-served React frontend:
   ```bash
   docker compose up -d --build
   ```
3. Backend runs `alembic upgrade head` automatically on startup.

### Option B: Bare-Metal / VM Deployment
1. **PostgreSQL:** Create `ecosort_ai` database, configure `backend/.env` with `DATABASE_URL=postgresql+psycopg://...`, and run `alembic upgrade head`.
2. **Backend:** Run behind Gunicorn/Uvicorn (`uvicorn app.main:app --host 0.0.0.0 --port 8000`) with a reverse proxy (Nginx/Caddy) terminating HTTPS.
3. **Frontend:** Run `npm run build` in `frontend/` and serve `frontend/dist` via Nginx/CDN.
4. **Backups:** Schedule `pg_dump -Fc ecosort_ai > backup_$(date +%F).dump` and back up the `uploads/` volume.

---

## 2. Pilot Implementation Guide

EcoSort AI can be piloted without physical IoT hardware in:
- **College Campuses** (hostel blocks & academic zones modeled as Wards)
- **Residential Societies** (towers/sectors modeled as Wards)
- **Municipal Wards** (official city wards with GeoJSON boundaries)
- **Commercial Properties** (business park zones)

### Pilot Onboarding Steps
1. **Provision Chief Admin:** Set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` in `.env` before first launch.
2. **Configure Organization:** Sign in as Admin -> `/admin/settings` to set organization name, contact details, default priority, and overdue threshold hours.
3. **Create Wards:** Go to `/admin/wards` and add each zone/ward (optionally paste GeoJSON boundary polygons).
4. **Create Sanitation Staff:** Go to `/admin/staff` and create active staff accounts assigned to their respective wards.
5. **Onboard Citizens/Residents:** Share the public `/signup` link. Citizens register and immediately submit waste reports (`/citizen/report`) or scan waste (`/citizen/ai-scanner`).
6. **Operate & Measure:** Admins dispatch tasks (`/admin/assignments`), staff resolve them in the field (`/staff/dashboard`), admins verify before/after photos, and leadership tracks KPIs & exports reports (`/admin/analytics`, `/admin/reports`).
