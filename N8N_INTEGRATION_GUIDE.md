# n8n Integration Guide — BizLeap CRM

## Architecture
`Gmail / n8n -> Express API (POST /api/integrations/n8n/leads) -> Prisma -> Supabase PostgreSQL -> React CRM`

> **Why we use the Express API instead of direct SQL:** Direct PostgreSQL inserts from n8n failed on `127.0.0.1:5432`, assumed obsolete columns (`company_name`, `outreach_sent_at`, `next_followup_at`), and bypassed deduplication, consent rules, and activity logging. Routing through Express uses the normalized Prisma schema (`leads`, `lead_consents`, `follow_up_automations`, `lead_activities`, `lead_status_history`).

---

## 1. Environment Variables

### Backend (`backend/.env` or Render Web Service)
```env
N8N_WEBHOOK_SECRET=<strong-random-secret-at-least-16-chars>
```
*(Never expose `N8N_WEBHOOK_SECRET` in `frontend/` or commit `.env` files.)*

### n8n Instance Environment Variables
- `BIZLEAP_API_BASE_URL`
  - **Local (with tunnel):** `https://<your-tunnel>.ngrok-free.app` (or `http://localhost:4000` if n8n runs on the same machine)
  - **Production (Render):** `https://bizleap-crm-backend.onrender.com`
- `BIZLEAP_N8N_SECRET`: Must match `N8N_WEBHOOK_SECRET` on the backend.

---

## 2. Importable n8n Workflow Template
A ready-to-import workflow JSON is provided at:
- [`backend/n8n/bizleap-gmail-lead-ingestion.workflow.json`](backend/n8n/bizleap-gmail-lead-ingestion.workflow.json)

### Workflow Nodes
1. **Gmail Trigger:** Polls unread inbound lead emails.
2. **Extract & Normalize Lead (Code):** Extracts sender email (lowercased), `contactName`, `companyName`, `message`, and sets `emailConsent: false`, `whatsappConsent: false`, `outboundSent: false` (never assumes marketing consent).
3. **Validate Lead Payload (IF):** Checks valid email format and non-empty `contactName || companyName`.
4. **POST to BizLeap CRM API (HTTP Request):**
   - **Method:** `POST`
   - **URL:** `={{ ($env.BIZLEAP_API_BASE_URL || 'http://localhost:4000').replace(/\/$/, '') + '/api/integrations/n8n/leads' }}`
   - **Headers:**
     - `Content-Type`: `application/json`
     - `x-n8n-secret`: `={{ $env.BIZLEAP_N8N_SECRET }}`
   - **Error Handling:** `onError: continueErrorOutput` routes failures to **Error Handler**.
5. **Duplicate or Created? (IF):** Branches on `$json.deduplicated === true`.
6. **Duplicate Logged / Lead Created Confirmation / Error Handler:** Logs structured outcome with `leadId` and `status`.

---

## 3. Example Request Payload
```json
{
  "companyName": "Acme Corp",
  "contactName": "Alex Rivera",
  "email": "alex@acmecorp.com",
  "phone": "+1 555 010 2020",
  "service": "Web Development",
  "source": "Gmail",
  "channel": "Email",
  "message": "Website Redesign — Looking for a quote on redesigning our site.",
  "emailConsent": false,
  "whatsappConsent": false,
  "outboundSent": false
}
```

---

## 4. Expected API Responses
- **`201 Created` (New Lead):**
  ```json
  {
    "deduplicated": false,
    "leadId": "uuid",
    "status": "Interested",
    "lead": { "...": "..." }
  }
  ```
- **`200 OK` (Duplicate Email):**
  Matches existing non-deleted lead by normalized lowercase email, appends a timeline `NOTE` activity, and returns:
  ```json
  {
    "deduplicated": true,
    "leadId": "existing-uuid",
    "status": "Interested",
    "lead": { "...": "..." }
  }
  ```
- **`400 Bad Request`:** Validation failed (invalid email or missing `contactName`/`name`/`companyName`).
- **`401 Unauthorized`:** Missing or invalid `x-n8n-secret` header.
- **`503 Service Unavailable`:** `N8N_WEBHOOK_SECRET` missing (`INTEGRATION_NOT_CONFIGURED`) or database unreachable (`DATABASE_UNAVAILABLE`).

---

## 5. Local Testing Instructions
1. Ensure `N8N_WEBHOOK_SECRET` is set in `backend/.env` (16+ chars).
2. Start backend & frontend: `npm run dev` (from repo root).
3. Send a test request (PowerShell):
   ```powershell
   Invoke-RestMethod -Method Post `
     -Uri "http://localhost:4000/api/integrations/n8n/leads" `
     -Headers @{ "x-n8n-secret" = "<your-secret>"; "Content-Type" = "application/json" } `
     -Body '{"contactName":"Test Lead","email":"test.lead@example.com","source":"Gmail","message":"Testing local ingestion","emailConsent":false,"whatsappConsent":false}'
   ```
4. Open `http://localhost:5173`, click **Refresh**, and verify the lead appears in **Leads** and **Dashboard** counts.

---

## 6. Production Configuration (Render)
1. Set `N8N_WEBHOOK_SECRET` in Render Dashboard for `bizleap-crm-api`.
2. In your n8n instance, set `BIZLEAP_API_BASE_URL=https://bizleap-crm-backend.onrender.com` (or your actual Render backend URL) and `BIZLEAP_N8N_SECRET` to match.
3. Import `backend/n8n/bizleap-gmail-lead-ingestion.workflow.json`, connect your Gmail OAuth credential on node 1, and activate the workflow.

---

## 7. Troubleshooting
- **`401 INVALID_INTEGRATION_SECRET`:** Verify `x-n8n-secret` header matches `N8N_WEBHOOK_SECRET` exactly (no trailing whitespace).
- **`503 INTEGRATION_NOT_CONFIGURED`:** `N8N_WEBHOOK_SECRET` is empty or missing in `backend/.env` / Render env vars.
- **`503 DATABASE_UNAVAILABLE`:** Backend cannot reach Supabase PostgreSQL; check `DATABASE_URL` and Supabase status.
- **`400 VALIDATION_ERROR`:** Ensure `email` is valid and at least one of `contactName`, `name`, or `companyName` is non-empty.
- **Lead stays `Interested` instead of `Contacted`:** Expected when `outboundSent` is `false`; `Contacted` requires an actual outbound message (`outboundSent: true` or `outreachSentAt`).
