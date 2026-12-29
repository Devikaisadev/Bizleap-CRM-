# Render Deployment Guide — BizLeap CRM

BizLeap CRM is a monorepo with two separate Render services:
1. **`backend/`** → Render **Web Service** (Node.js + Express + Prisma + Supabase PostgreSQL)
2. **`frontend/`** → Render **Static Site** (React + Vite + TypeScript)

> **Why Render previously failed:** Render defaults to the repository root (where no `package.json` exists) and/or `npm run dev`. Each service must set its **Root Directory** to `backend` or `frontend` and use production build/start commands.

---

## 1. Backend Web Service (`backend/`)

- **Service Type:** Web Service (`Node`)
- **Root Directory:** `backend`
- **Build Command:**
  ```bash
  npm ci && npm run build
  ```
  *(Runs `prisma generate` during the build)*
- **Start Command:**
  ```bash
  npx prisma migrate deploy && npm start
  ```
  *(Safely applies pending migrations without resetting data, then starts `node src/server.js` listening on `0.0.0.0:$PORT`)*
- **Health Check Path:** `/api/health`

### Required Backend Environment Variables
Set these in the Render Dashboard (**never** commit secrets):
- `NODE_ENV` = `production`
- `DATABASE_URL` = Supabase Transaction Pooler URI (port `6543`, `?pgbouncer=true`)
- `DIRECT_URL` = Supabase Direct Connection URI (port `5432`)
- `CORS_ORIGIN` = `https://bizleap-crm-1.onrender.com` (or comma-separated with `http://localhost:5173` for local testing)
- `JWT_SECRET` = Strong random secret (at least 16 characters; 32+ recommended)
- `JWT_EXPIRES_IN` = `7d`
- `N8N_WEBHOOK_SECRET` = Strong random secret (16+ characters) for `POST /api/integrations/n8n/leads`

*(Render automatically injects `PORT`; do not hardcode it unless needed.)*

---

## 2. Frontend Static Site (`frontend/`)

- **Service Type:** Static Site
- **Root Directory:** `frontend`
- **Build Command:**
  ```bash
  npm ci && npm run build
  ```
  *(Runs `tsc -b && vite build`)*
- **Publish Directory:** `dist`
- **Rewrite Rule (if using clean paths):** `/*` → `/index.html` (`Rewrite`)

### Required Frontend Environment Variables
- `VITE_API_BASE_URL` = Your deployed Render backend URL (e.g. `https://bizleap-crm-api.onrender.com`)
- `VITE_USE_MOCK_API` = `false`

*(No mock-data flags or backend secrets belong in the frontend environment.)*

---

## 3. Post-Deploy Verification
1. Open `https://<your-backend>.onrender.com/api/health` → expect `200 OK` with `{"status":"ok","database":"connected"}`.
2. Open `https://<your-frontend>.onrender.com/` → verify Dashboard and Leads load real records from Supabase with no CORS errors.
3. Update your n8n HTTP Request node URL to `https://<your-backend>.onrender.com/api/integrations/n8n/leads` with the `x-n8n-secret` header.
