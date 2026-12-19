# EcoSort AI

**AI-Powered Municipal Waste Intelligence & Management Platform**  
*"Turning Waste Into a Smarter, Cleaner Future."*

EcoSort AI connects citizens, municipal administrators, and sanitation teams on a unified web platform to streamline waste reporting, AI-assisted waste classification, complaint routing, and municipal operations.

---

## Phase 1 Scope (Implemented)

- **Startup-grade Landing Page**: Responsive navigation, hero with interactive platform preview, illustrative demo metrics, 4-step workflow, core capabilities, role-based solutions, mission, and footer.
- **Authentication & Security**:
  - Citizen registration (public signup)
  - Staff registration (created as `pending_approval`, requires administrator approval before login)
  - Administrator protection (public signup cannot create admin accounts; initial admin is seeded via environment variables)
  - Login, Logout, Current User (`/api/v1/auth/me`), Forgot Password & Reset Password (with honest unconfigured-email handling and safe dev-only reset workflow)
  - Argon2id password hashing & JWT bearer authentication
- **Role-Based Access Control (RBAC)**:
  - Protected frontend routes & backend endpoints for `citizen`, `admin`, and `staff`
  - Automatic role-based dashboard redirection and Unauthorized access page
- **Phase 1 Dashboard Shells**:
  - Shared responsive dashboard layout (sidebar, header, profile dropdown, mobile drawer, logout)
  - Citizen, Admin, and Staff dashboard shells with clearly labeled empty states

---

## Project Structure

```text
eco ai/
├── frontend/                  # React + Vite + TypeScript + Tailwind CSS
│   └── src/
│       ├── components/        # Reusable UI primitives, Logo, Toast/Alert, HeroPreview
│       ├── context/           # AuthContext
│       ├── layouts/           # DashboardLayout
│       ├── pages/             # Landing, Login, Signup, ForgotPassword, Dashboards, Unauthorized
│       ├── routes/            # ProtectedRoute & RoleRedirect
│       ├── services/          # Typed API client & auth/dashboard services
│       ├── types/             # TypeScript interfaces
│       └── utils/             # Role helpers & password strength meter
├── backend/                   # FastAPI + SQLAlchemy + Alembic + PostgreSQL
│   ├── alembic/               # Database migrations
│   ├── app/
│   │   ├── api/routes/        # health, auth, dashboards
│   │   ├── core/              # config, database, security (Argon2 + JWT)
│   │   ├── middleware/        # JWT & RBAC dependencies
│   │   ├── models/            # User, PasswordResetToken
│   │   ├── schemas/           # Pydantic v2 validation schemas
│   │   └── services/          # Auth & admin seeding logic
│   └── tests/                 # Pytest integration tests
├── docs/                      # Architecture & Phase 1 notes
├── .env.example               # Environment template
└── README.md
```

---

## Prerequisites

- **Node.js** 20+ and **npm**
- **Python** 3.11+
- **PostgreSQL** 15+ (recommended for production and full local parity)

---

## Database Setup (PostgreSQL)

1. Ensure PostgreSQL is running and create the database:
   ```sql
   CREATE DATABASE ecosort_ai;
   ```
2. Copy `.env.example` to `backend/.env` and update `DATABASE_URL` and `JWT_SECRET_KEY`:
   ```env
   DATABASE_URL=postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/ecosort_ai
   JWT_SECRET_KEY=replace-with-64-char-random-hex
   ```
3. Run Alembic migrations from `backend/`:
   ```bash
   cd backend
   .venv\Scripts\activate
   alembic upgrade head
   ```

> **Development Fallback:** If `DATABASE_URL` is not configured in `backend/.env`, the backend uses a local SQLite database (`backend/ecosort_dev.db`) for development convenience and logs a startup warning. Always configure PostgreSQL for staging and production.

---

## Running the Application

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt   # add requirements-ml.txt for the ViT model
uvicorn app.main:app --reload --port 8000
```

API docs: `http://localhost:8000/docs`  
Health check: `http://localhost:8000/api/v1/health`

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Frontend app: `http://localhost:5173`

---

## Cloud Demo Deployment

The repository includes a Render Blueprint (`render.yaml`) for the API and PostgreSQL, plus Vercel SPA routing configuration in `frontend/vercel.json`.

1. Import the GitHub repository as a Blueprint in Render and create the free API and database.
2. Set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` in the Render dashboard; do not commit credentials.
3. Import the repository in Vercel with the project root set to `frontend`.
4. Set the Vercel environment variable `VITE_API_BASE_URL` to `https://<render-api-host>/api/v1` and deploy.
5. Set Render's `FRONTEND_URL` to the exact Vercel production origin and redeploy the API.

The free/demo setup has provider limits: Render free web services sleep when idle, free Postgres expires after 30 days, and local uploaded files are ephemeral. Deep-learning image inference is disabled in this demo configuration; classification uses the built-in heuristic fallback.

---

## Running Tests

### Backend Tests
```bash
cd backend
.venv\Scripts\pytest tests -v
```

### Frontend Typecheck & Build
```bash
cd frontend
npm run build
```
