# BizLeap CRM — Lead Management Portal (Frontend)

A responsive Lead Management CRM portal built with **React 18 + Vite 6 + TypeScript + Tailwind CSS**, styled with the BizLeap visual system and prepared for Express + Supabase PostgreSQL + n8n backend integration.

## Visual System
- **Primary text / sidebar:** Charcoal `#292929`
- **Page background:** Warm off-white `#F8F7F5`
- **Cards & tables:** White `#FFFFFF`
- **Borders:** Light gray `#E4E1DE`
- **Primary accent:** Yellow `#F5D66B`
- **Secondary accents:** Muted blue (`#DCE8F2`), lavender (`#E6E1F3`), and beige (`#EFE8DC`) for status and metric cards

## Modules & Features
1. **Dashboard** (`#/dashboard`) — KPI cards, clickable status breakdown, conversion funnel summary, follow-ups due within 72 hours (with overdue indicators and quick pause), and recent activity feed.
2. **Leads Directory** (`#/leads`) — Search, filters (status, source, owner, date range including custom), column sorting (`aria-sort`), pagination, responsive desktop table & mobile card list, and row actions (view, edit, assign owner, pause/resume automation, mark opted out).
3. **Lead Detail View** (`#/leads/:id`) — Contact & source metadata, inline status & owner controls, automation & consent state, next follow-up schedule, pause/resume automation controls, opt-out confirmation, and activity logger + timeline.
4. **Add / Edit Lead Form** (`#/leads/new`, `#/leads/:id/edit`) — Client-side validation, accessible error states, and separate Email & WhatsApp consent controls.

## Lead Statuses & Business Rules
Supported statuses: `Interested`, `Contacted`, `Responded`, `Onboarding Requested`, `Converted`, `Lost`, `Paused`, `Opted Out`.

- A lead **cannot be marked `Contacted`** until an outbound message has been sent (`lastOutboundAt` or `outbound_message` activity exists).
- Marking a lead **`Opted Out`** immediately disables follow-up automation (`followUpActive = false`), clears `nextFollowUpAt`, and revokes both `emailConsent` and `whatsappConsent`.
- Email and WhatsApp consents are managed independently.
- Opted-out leads lock status and consent changes until explicitly re-opted in.

## Project Structure
- `frontend/` — React + Vite + TypeScript + Tailwind CSS web portal
- `backend/` — Express + Supabase PostgreSQL + Prisma API (Phase 2)
- [`FRONTEND_AUDIT.md`](FRONTEND_AUDIT.md) — Phase 1 audit findings, fixes, and remaining limitations
- [`API_INTEGRATION_PLAN.md`](API_INTEGRATION_PLAN.md) — Required backend endpoints and request/response contracts

## Architecture & Backend Connection
- **Service Layer:** [`frontend/src/services/leadService.ts`](frontend/src/services/leadService.ts), [`frontend/src/services/authService.ts`](frontend/src/services/authService.ts), and [`frontend/src/services/apiClient.ts`](frontend/src/services/apiClient.ts) connect directly to the Express + Prisma + Supabase PostgreSQL backend.
- **Authentication:** JWT access-token authentication (`POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `GET /api/auth/me`). Tokens are stored in `sessionStorage` for the active browser session (note: web storage is accessible to same-origin scripts and not immune to XSS).
- **UI Constants:** [`frontend/src/constants/leadStyles.ts`](frontend/src/constants/leadStyles.ts) holds status badge and chart styles.

To configure the frontend API URL:
1. Copy `frontend/.env.example` to `frontend/.env`
2. Set `VITE_API_BASE_URL=http://localhost:4000` (or your deployed API URL)

## Security Note
This frontend does **not** connect directly to Supabase/PostgreSQL and contains no database credentials, Supabase service-role keys, n8n webhook secrets, or AI provider keys. Keep all secrets exclusively on the backend server.

## Development
```bash
cd frontend
npm install
npm run dev
npm run build
npm run preview
```
