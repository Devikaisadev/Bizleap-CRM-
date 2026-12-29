# API Integration Plan — Phase 2

This document specifies the backend API contract expected by `src/services/apiClient.ts` and `src/services/leadService.ts` when `VITE_USE_MOCK_API=false`.

## Configuration
Set in `.env` (never commit `.env`):
```env
VITE_USE_MOCK_API=false
VITE_API_BASE_URL=http://localhost:4000
```

All requests send `Content-Type: application/json`. Error responses should return JSON with `{ "message": string }` and an appropriate HTTP status code (`400`, `404`, `409`, `422`, `500`).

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

### 7. Recommended Phase 2 Addition: Dashboard Metrics
- **Method & Path:** `GET /api/dashboard/metrics`
- **Purpose:** Replace the temporary `getAllLeads()` (`pageSize=1000`) call with server-side SQL aggregations from Supabase PostgreSQL (`DashboardMetrics` in `src/types/lead.ts`).
