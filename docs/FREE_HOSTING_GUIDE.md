# EcoSort AI — 100% Free Hosting Guide (No Credit Card Required)

## Stack
1. **Database:** Neon (PostgreSQL — Free tier, no card)
2. **Backend:** Hugging Face Spaces (Docker — 2 vCPU, 16 GB RAM Free, no card, runs full PyTorch ViT AI model)
3. **Frontend:** Vercel (React + Vite — Free tier, no card, global CDN + HTTPS)

---

## Step 1: PostgreSQL on Neon
1. Go to https://neon.tech and sign in with GitHub.
2. Create a new project named `ecosort-ai`.
3. Copy the **Connection String** (e.g., `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`).

---

## Step 2: Backend on Hugging Face Spaces
1. Go to https://huggingface.co/new-space and sign in.
2. Space name: `ecosort-ai-backend` | SDK: **Docker** | Template: **Blank** | Visibility: **Public**.
3. Push or upload the `backend/` folder contents to the Space (its `Dockerfile` listens on port `7860` and runs `alembic upgrade head` on startup).
4. In Space **Settings → Variables and secrets**, add:
   - `DATABASE_URL` = *(your Neon connection string)*
   - `JWT_SECRET_KEY` = *(any 64-char random string)*
   - `ENVIRONMENT` = `production`
   - `DEBUG` = `false`
   - `AI_ENABLE_DL_MODEL` = `true`
   - `INITIAL_ADMIN_EMAIL` = `admin@ecosort.ai`
   - `INITIAL_ADMIN_PASSWORD` = *(your strong admin password)*
   - `FRONTEND_URL` = *(your Vercel URL once deployed, e.g. `https://eco-sort-ai.vercel.app`)*
5. Your backend URL will be `https://<hf-username>-ecosort-ai-backend.hf.space`. Verify `/api/v1/health`.

---

## Step 3: Frontend on Vercel
1. Go to https://vercel.com/new and sign in with GitHub.
2. Import **`Ratneshhh12/eco-sort-ai`**.
3. Set **Root Directory** to `frontend`.
4. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<hf-username>-ecosort-ai-backend.hf.space/api/v1`
5. Click **Deploy**.
6. Copy your live Vercel URL and set it as `FRONTEND_URL` in your Hugging Face Space secrets.
