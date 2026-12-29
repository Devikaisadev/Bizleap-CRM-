# API Integration — Connected (Phase 3)

This document describes the live Express + Prisma + Supabase PostgreSQL API contract consumed by `frontend/src/services/apiClient.ts`, `frontend/src/services/authService.ts`, and `frontend/src/services/leadService.ts`.

## Configuration
Set in `frontend/.env` (never commit `.env`):
```env
VITE_API_BASE_URL=http://localhost:4000
```

All authenticated requests send `Content-Type: application/json` and `Authorization: Bearer <token>`. Error responses return JSON with `{ "message": string, "code"?: string }` and an appropriate HTTP status code (`400`, `401`, `403`, `404`, `409`, `422`, `500`).

## Authentication Endpoints
- `POST /api/auth/login` — `{ email, password }` -> `{ token, user }`
- `POST /api/auth/register` — Admin-only (`ADMIN` role): `{ name, email, password, role }` -> `{ user }`
- `POST /api/auth/logout` — Revokes the current JWT `jti` in `revoked_tokens`
- `GET /api/auth/me` — Returns `{ user }` for the active session

---

## Required Endpoints

### 1. List Leads (Paginated, Filtered, Sorted)
- **Method & Path:** `GET /api/leads`
- **Query Parameters:**
  - `search` (string, optional) — matches name, email, phone, source, or message
  - `status` (`LeadStatus`, optional)
  - `source` (string, optional)
  - `owner` (string, optional)
  - `dateRange` (`today | 7d | 30d | custom`, optional)
  - `dateFrom` (ISO date `YYYY-MM-DD`, optional)
  - `dateTo` (ISO date `YYYY-MM-DD`, optional)
  - `sortBy` (`createdAt | lastActivity | nextFollowUpAt | name | status`, optional)
  - `sortDir` (`asc | desc`, optional)
  - `page` (number, default `1`)
  - `pageSize` (number, default `8`)
- **Response (`200 OK`):**
```json
{
  "items": [ /* Lead[] */ ],
  "total": 42,
  "page": 1,
  "pageSize": 8,
  "totalPages": 6
}
```

### 2. Get Single Lead
- **Method & Path:** `GET /api/leads/:id`
- **Response (`200 OK`):** `Lead` object including `activities: LeadActivity[]`.
- **Errors:** `404 Not Found` if lead does not exist.

### 3. Create Lead
- **Method & Path:** `POST /api/leads`
- **Request Body (`CreateLeadInput`):**
```json
{
  "name": "string",
  "email": "string",
  "phone": "string",
  "source": "string",
  "message": "string",
  "assignedTo": "string",
  "status": "Interested",
  "emailConsent": true,
  "whatsappConsent": false,
  "nextFollowUpAt": "2026-12-30T10:00:00.000Z"
}
```
- **Server Rules:**
  - Do not allow `status = "Contacted"` on creation (force `"Interested"` or return `422`).
  - If `status === "Opted Out"`, set `optedOut = true`, `followUpActive = false`, `emailConsent = false`, `whatsappConsent = false`, `nextFollowUpAt = null`.
- **Response (`201 Created`):** Created `Lead` object.

### 4. Update Lead
- **Method & Path:** `PATCH /api/leads/:id`
- **Request Body (`UpdateLeadInput`):** Partial of `name`, `email`, `phone`, `source`, `message`, `assignedTo`, `status`, `emailConsent`, `whatsappConsent`, `optedOut`, `followUpActive`, `nextFollowUpAt`.
- **Server Rules:**
  - Reject `status = "Contacted"` (`422`) unless `lastOutboundAt` is non-null or an `outbound_message` activity exists.
  - Reject updates to `status` or consent on an already `optedOut` lead unless `optedOut: false` is explicitly provided.
  - Record `status_change`, `assignment_change`, and `consent_change` entries in `activities`.
- **Response (`200 OK`):** Updated `Lead` object.

### 5. Add Lead Activity
- **Method & Path:** `POST /api/leads/:id/activities`
- **Request Body (`CreateActivityInput`):**
```json
{
  "type": "note | outbound_message | inbound_reply",
  "channel": "Internal | Email | WhatsApp | Social",
  "summary": "string",
  "content": "string (optional)"
}
```
- **Server Rules:**
  - On `outbound_message`: update `lastOutboundAt` and auto-transition `Interested -> Contacted`.
  - On `inbound_reply`: update `lastInboundAt` and auto-transition `Interested | Contacted -> Responded`.
- **Response (`201 Created`):** Updated `Lead` object (with new activities prepended).

### 6. Pause / Resume Follow-up Automation
- **Method & Path:**
  - `POST /api/leads/:id/automation/pause`
  - `POST /api/leads/:id/automation/resume`
- **Server Rules:**
  - Reject both (`422`) if `optedOut === true`.
  - Trigger/sync state with n8n webhook on the backend only (never expose n8n secrets to the frontend).
- **Response (`200 OK`):** Updated `Lead` object.

### 7. Dashboard Metrics (Implemented)
- **Method & Path:** `GET /api/dashboard/metrics`
- **Response (`200 OK`):** `DashboardMetrics` (`totalLeads`, `countsByStatus`, `activeAutomationCount`, `pausedCount`, `optedOutCount`, `followUpsDueSoonCount`) computed from Supabase PostgreSQL.
