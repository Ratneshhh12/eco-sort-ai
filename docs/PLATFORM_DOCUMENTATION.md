# EcoSort AI — Complete Platform Documentation

## 1. Project Overview
EcoSort AI is a web-only, AI-assisted municipal waste intelligence and operations platform connecting **Citizens**, **Sanitation Staff**, and **Municipal Administrators** across waste reporting, classification, task dispatch, resolution verification, mapping, and analytics.

## 2. Architecture
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, Leaflet/OpenStreetMap, Lucide Icons, React Hook Form + Zod.
- **Backend:** Python 3.13, FastAPI, SQLAlchemy 2.x, Alembic, Argon2id (`argon2-cffi`), PyJWT, Pillow.
- **Database:** PostgreSQL (primary production database) with SQLite development fallback when `DATABASE_URL` is unset.

## 3. Core Features by Phase
- **Phase 1 (Foundation & RBAC):** Public SaaS landing page, Argon2id + JWT authentication, role-based dashboards (`/citizen/dashboard`, `/admin/dashboard`, `/staff/dashboard`), protected routes, and admin approval for staff.
- **Phase 2 (Citizen Core):** Database-backed Citizen Dashboard, 5-step Waste Complaint Reporting wizard (`/citizen/report`), AI Waste Scanner (`/citizen/ai-scanner`) with confidence tiers & category feedback, and Complaint Tracking (`/citizen/complaints`, `/citizen/complaints/:id`).
- **Phase 3 (Municipal Operations):** Admin Command Dashboard, Complaint Management + Controlled Status Transition State Machine, Staff Management & Workload Tracking, Assignment System + History, Mobile-First Staff Field Portal, Resolution Verification (before/after photos), Ward Management, Interactive Leaflet Map, and Event-Driven Notifications.
- **Phase 4 (Startup Readiness):** Advanced Analytics (`/admin/analytics`) with 10 KPIs, 8 charts, filters & rule-based insights; Report Generation & CSV/Print-PDF Export (`/admin/reports`); Notification Center (`/notifications`); Role-Based Profile & Settings (`/citizen/settings`, `/staff/settings`, `/admin/settings`); Rate Limiting, Security Headers, SMTP Email Hook, and Docker deployment configs.

## 4. Database Schema Overview
- `users`, `password_reset_tokens`
- `complaints`, `complaint_history`
- `ai_classifications`
- `wards`, `staff_profiles`
- `assignments`, `assignment_history`
- `complaint_resolutions`
- `notifications`, `notification_preferences`, `system_settings`

## 5. Security Controls
- Argon2id password hashing (never plain-text).
- Signed JWT access tokens with expiration.
- Strict server-side RBAC (`require_roles`) and ownership verification (citizens see only their complaints; staff see only their assigned tasks).
- Public signup blocks `admin` registration (`403`) and marks `staff` as `pending_approval`.
- Image uploads validated by extension, MIME type, 10 MB limit, and Pillow decode/verify with UUID filenames and path-traversal protection.
- Sliding-window rate limiting on login/registration and security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

## 6. Known Limitations & AI Model Status
- **AI Model:** Currently runs in **Development Heuristic Mode** (`dev-heuristic-v1`, deterministic Pillow visual statistics) because no trained ONNX/PyTorch weights are installed. See [AI_MODEL_GUIDE.md](file:///c:/Users/ratne/Desktop/eco%20ai/docs/AI_MODEL_GUIDE.md) to deploy a trained model.
- **Email Delivery:** Requires external SMTP credentials (`SMTP_CONFIGURED=true`). In-app notifications work independently.
- **Rate Limiter:** In-memory per-process; for multi-worker production clusters, use Redis-backed rate limiting.
- **Roadmap:** Automated route optimization, multi-tenant municipal organizations, and trained ONNX waste vision model deployment.
