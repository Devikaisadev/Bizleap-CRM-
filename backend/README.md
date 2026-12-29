# BizLeap CRM — Backend API

Production-ready REST API for **BizLeap CRM** built with **Node.js, Express.js (ES Modules), Supabase PostgreSQL, Prisma ORM, JWT, bcrypt, and Zod**.

## Folder Structure
```text
backend/
  prisma/
    schema.prisma        # Relational PostgreSQL schema
    migrations/          # Prisma database migrations
    seed.js              # Sample development users & leads
  src/
    config/              # Validated env config & Prisma client
    controllers/         # Express route handlers
    middleware/          # JWT auth, RBAC, Zod validation, rate limiting, error handling
    routes/              # Auth, Leads, Dashboard routers
    services/            # Transactional business logic & queries
    utils/               # AppError & frontend-compatible serializers
    validators/          # Zod schemas
    app.js               # Express app factory
    server.js            # HTTP server & graceful shutdown
  tests/
    api.test.js          # Database-backed API integration tests
  .env.example
  package.json
```

## Setup & Installation

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials (never commit `.env`):
```bash
cp .env.example .env
```

Required variables:
- `PORT=4000`
- `CORS_ORIGIN=http://localhost:5173`
- `DATABASE_URL` — Your **Supabase** Transaction Pooler connection string (port `6543`, `?pgbouncer=true`):
  `postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true`
- `DIRECT_URL` — Your **Supabase** Direct Connection string (port `5432`) used by Prisma CLI for migrations:
  `postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres`
- `JWT_SECRET` — Strong random secret (at least 16 characters; 32+ recommended)
- `JWT_EXPIRES_IN=7d`

> **Security:** Keep `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, and any Supabase service-role keys strictly in `backend/.env`. Never expose them to the frontend.

### 3. Supabase PostgreSQL & Prisma Setup
1. In your Supabase project, go to **Project Settings -> Database -> Connection string** (or **Connect**).
2. Copy the **Transaction Pooler** URI into `DATABASE_URL` (append `?pgbouncer=true` if not present) and the **Direct connection** URI into `DIRECT_URL`.
3. Validate the schema, run the initial migration, and generate Prisma Client:
```bash
npx prisma validate
npx prisma migrate dev --name init
npx prisma generate
```
For production deployments:
```bash
npm run prisma:deploy
```

### 4. Seed Development Data (Optional)
Seeds sample users (`admin@bizleap.in` / `Admin@12345`, `maya@bizleap.in` / `Agent@12345`, `daniel@bizleap.in` / `Agent@12345`) and sample leads:
```bash
npm run prisma:seed
```

## Running the Server
- **Development (auto-reload):** `npm run dev`
- **Production:** `npm start`
- **Integration Tests:** `npm test`

## Authentication
All `/api/leads/*` and `/api/dashboard/*` endpoints require a Bearer JWT token (`Authorization: Bearer <token>`).

- `POST /api/auth/login` — Authenticate with email & password, returns `{ token, user }`
- `POST /api/auth/register` — Admin-only (`ADMIN` role) user creation
- `POST /api/auth/logout` — Revokes the current token's `jti` in `revoked_tokens`
- `GET /api/auth/me` — Returns the authenticated user's profile

## API Endpoints
- `GET /api/health` — Health & database connectivity check
- `GET /api/leads` — Paginated, filtered, and sorted leads (`search`, `status`, `source`, `owner`, `dateRange`, `dateFrom`, `dateTo`, `sortBy`, `sortDir`, `page`, `pageSize`)
- `GET /api/leads/:id` — Single lead with activity timeline
- `POST /api/leads` — Create a lead (enforces `Contacted` & `Opted Out` rules)
- `PATCH /api/leads/:id` — Update lead details, status, owner, and independent Email/WhatsApp consent
- `POST /api/leads/:id/activities` — Log `note`, `outbound_message`, or `inbound_reply` (auto-transitions `Interested -> Contacted` on outbound, `Interested|Contacted -> Responded` on inbound)
- `POST /api/leads/:id/automation/pause` — Pause follow-up automation (blocked if opted out)
- `POST /api/leads/:id/automation/resume` — Resume follow-up automation (blocked if opted out)
- `GET /api/dashboard/metrics` — Aggregated counts by status, automation totals, and follow-ups due within 72 hours
