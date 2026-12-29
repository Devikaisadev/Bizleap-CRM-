# n8n Integration Guide — BizLeap CRM

## Why Replace the Direct PostgreSQL Node?
Previously, the n8n workflow used a **PostgreSQL Execute Query** node which:
- Attempted to connect to `127.0.0.1:5432` (connection refused when running in n8n Cloud or a separate host).
- Assumed legacy columns (`company_name`, `outreach_sent_at`) not present in the normalized Prisma schema.
- Bypassed CRM business rules (email normalization, deduplication, consent independence, `Contacted` guard, and activity logging).

All n8n workflows should instead send leads to the Express backend API:
`n8n -> Express Backend API -> Prisma -> Supabase PostgreSQL -> React CRM`

---

## Backend Configuration
In `backend/.env` (never commit `.env` or expose in `frontend/`):
```env
N8N_WEBHOOK_SECRET=<your-strong-random-secret-at-least-16-chars>
```

---

## n8n HTTP Request Node Configuration

Replace the **PostgreSQL Execute Query** node after **Gmail Trigger** + **Normalize Email** with an **HTTP Request** node:

- **Method:** `POST`
- **URL:** `https://<your-backend-domain>/api/integrations/n8n/leads`
  *(For local dev with a tunnel such as ngrok/Cloudflare Tunnel: `https://<tunnel-url>/api/integrations/n8n/leads`)*
- **Authentication:** None (use custom header below)
- **Headers:**
  - `Content-Type`: `application/json`
  - `x-n8n-secret`: `={{$env.BIZLEAP_N8N_SECRET}}` (or stored in n8n Credentials -> Header Auth)
- **JSON Body:**
```json
{
  "companyName": "{{ $json.company_name }}",
  "contactName": "{{ $json.contact_name }}",
  "email": "{{ $json.email }}",
  "phone": "{{ $json.phone || 'Not provided' }}",
  "service": "{{ $json.service }}",
  "source": "Gmail",
  "channel": "Email",
  "message": "{{ $json.message || $json.snippet }}",
  "emailConsent": true,
  "whatsappConsent": false,
  "outboundSent": false
}
```

### Optional Outbound Tracking
If your workflow **actually sends** an initial outreach email before calling this endpoint, set:
```json
{
  "outboundSent": true,
  "outreachSentAt": "{{ $now.toISO() }}",
  "outreachSummary": "Initial Gmail outreach sent via n8n"
}
```
Otherwise leave `"outboundSent": false` so the lead enters as `Interested`.

---

## Expected Responses & Error Handling
- **`201 Created` (New Lead):**
```json
{
  "deduplicated": false,
  "leadId": "uuid",
  "status": "Interested",
  "lead": { "...": "..." }
}
```
- **`200 OK` (Duplicate Email — Safe Deduplication):**
  Matches existing non-deleted lead by normalized lowercase email, records a timeline note on that lead instead of creating a duplicate, and returns:
```json
{
  "deduplicated": true,
  "leadId": "existing-uuid",
  "status": "Interested",
  "lead": { "...": "..." }
}
```
- **`400 Bad Request`:** Payload validation failed (e.g. invalid email or missing name/company).
- **`401 Unauthorized`:** Missing or invalid `x-n8n-secret` header.
- **`503 Service Unavailable`:** `N8N_WEBHOOK_SECRET` is not set in `backend/.env`.
