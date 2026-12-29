# BizTask Lead Management CRM (Frontend)

A clean, responsive Lead Management CRM portal built with **React + Vite + TypeScript + Tailwind CSS**, designed with the **BizTask** visual system.

Currently runs with realistic mock data behind an API-ready service layer so you can connect your **Express API**, **Neon PostgreSQL**, and **n8n** workflows later without rewriting the UI.

## Visual System (BizTask)
- **Primary text / sidebar:** Charcoal `#292929`
- **Page background:** Warm off-white `#F8F7F5`
- **Cards & tables:** White `#FFFFFF`
- **Borders:** Light gray `#E4E1DE`
- **Primary accent:** Yellow `#F5D66B`
- **Secondary accents:** Muted blue, lavender, and beige for status & metric cards

## Features
1. **Dashboard** — Lead totals, counts by status (clickable to filter), conversion funnel summary, follow-ups due soon (with overdue alerts & quick pause), and recent demo activity.
2. **Leads Directory** — Search, filters (status, source, owner, date range including custom), sorting, pagination, desktop table & mobile card list, and actions (view, edit, assign owner, pause/resume automation, mark opted out).
3. **Lead Detail View** — Contact & source details, inline status and owner controls, automation & consent status, next follow-up time, pause/resume automation buttons, mark opted out confirmation, and activity timeline with a demo activity composer.
4. **Add / Edit Lead Form** — Validation, accessible error states, and separate email & WhatsApp consent checkboxes.

## Lead Statuses & Rules
`Interested`, `Contacted`, `Responded`, `Onboarding Requested`, `Converted`, `Lost`, `Paused`, `Opted Out`

- A lead **cannot be marked as `Contacted`** until the first outbound message has been sent.
- Marking a lead as **`Opted Out`** immediately disables follow-up automation and revokes email/WhatsApp consent flags.

## API-Ready Service Layer
See [`src/services/leadService.ts`](src/services/leadService.ts) and [`src/services/apiClient.ts`](src/services/apiClient.ts). Prepared for:
- `GET /api/leads`
- `GET /api/leads/:id`
- `POST /api/leads`
- `PATCH /api/leads/:id`
- `POST /api/leads/:id/activities`
- `POST /api/leads/:id/automation/pause`
- `POST /api/leads/:id/automation/resume`

To switch from mock data to your Express API:
1. Copy `.env.example` to `.env`
2. Set `VITE_USE_MOCK_API=false`
3. Set `VITE_API_BASE_URL=http://localhost:4000` (or your API URL)

## Security Note
This frontend does **not** connect directly to Neon/PostgreSQL and contains no database credentials, n8n webhook secrets, or AI provider keys. Keep all secrets exclusively on your backend server.

## Development
```bash
npm install
npm run dev
npm run build
```
