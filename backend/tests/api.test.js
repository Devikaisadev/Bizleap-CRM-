process.env.REQUIRE_AUTH = 'true';
process.env.N8N_WEBHOOK_SECRET = process.env.N8N_WEBHOOK_SECRET || 'test-n8n-integration-secret-12345';

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { disconnectPrisma, prisma } from '../src/config/prisma.js';
import { errorHandler } from '../src/middleware/errorMiddleware.js';

let server;
let baseUrl;
let adminToken;
let agentToken;
let createdLeadId;
let createdN8nLeadId;
let createdAgentEmail;

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (createdLeadId) {
    await prisma.lead.deleteMany({ where: { id: createdLeadId } });
  }
  if (createdN8nLeadId) {
    await prisma.lead.deleteMany({ where: { id: createdN8nLeadId } });
  }
  if (createdAgentEmail) {
    await prisma.user.deleteMany({ where: { email: createdAgentEmail } });
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectPrisma();
});

describe('BizLeap CRM Backend API Integration Tests', () => {
  it('GET /api/health confirms database connectivity', async () => {
    const res = await api('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'connected');
  });

  it('rejects unauthenticated requests to protected routes', async () => {
    const leadsRes = await api('/api/leads');
    assert.equal(leadsRes.status, 401);

    const metricsRes = await api('/api/dashboard/metrics');
    assert.equal(metricsRes.status, 401);
  });

  it('rejects invalid login credentials', async () => {
    const res = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin@bizleap.in',
        password: 'WrongPassword!',
      }),
    });
    assert.equal(res.status, 401);
  });

  it('logs in seeded admin, returns profile, and never exposes passwordHash', async () => {
    const loginRes = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin@bizleap.in',
        password: 'Admin@12345',
      }),
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.token);
    assert.equal(loginRes.body.user.email, 'admin@bizleap.in');
    assert.equal(loginRes.body.user.passwordHash, undefined);
    adminToken = loginRes.body.token;

    const meRes = await api('/api/auth/me', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.role, 'ADMIN');
  });

  it('allows ADMIN to register a new AGENT and enforces RBAC on non-admin registration', async () => {
    createdAgentEmail = `test-agent-${Date.now()}@bizleap.in`;
    const regRes = await api('/api/auth/register', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Test Agent',
        email: createdAgentEmail,
        password: 'Password123!',
        role: 'AGENT',
      }),
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.user.email, createdAgentEmail);
    assert.equal(regRes.body.user.passwordHash, undefined);

    const loginRes = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: createdAgentEmail,
        password: 'Password123!',
      }),
    });
    assert.equal(loginRes.status, 200);
    agentToken = loginRes.body.token;

    const forbiddenReg = await api('/api/auth/register', {
      method: 'POST',
      headers: { Authorization: `Bearer ${agentToken}` },
      body: JSON.stringify({
        name: 'Unauthorized User',
        email: `unauth-${Date.now()}@bizleap.in`,
        password: 'Password123!',
      }),
    });
    assert.equal(forbiddenReg.status, 403);
  });

  it('rejects creating a lead directly as Contacted', async () => {
    const res = await api('/api/leads', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Invalid Contacted Lead',
        email: 'invalid-contacted@example.com',
        phone: '+1 555 234 5678',
        source: 'Website',
        message: 'Testing rule',
        assignedTo: 'Maya Patel',
        status: 'Contacted',
        emailConsent: true,
        whatsappConsent: false,
      }),
    });
    assert.equal(res.status, 422);
  });

  it('creates a lead with independent consent flags and fetches it by ID', async () => {
    const res = await api('/api/leads', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Integration Test Lead',
        email: 'integration.lead@example.com',
        phone: '+1 555 888 9999',
        source: 'LinkedIn',
        message: 'Looking for CRM integration',
        assignedTo: 'Maya Patel',
        status: 'Interested',
        emailConsent: true,
        whatsappConsent: false,
      }),
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.status, 'Interested');
    assert.equal(res.body.emailConsent, true);
    assert.equal(res.body.whatsappConsent, false);
    assert.equal(res.body.followUpActive, true);
    createdLeadId = res.body.id;

    const getRes = await api(`/api/leads/${createdLeadId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.id, createdLeadId);
    assert.ok(getRes.body.activities.length >= 1);
  });

  it('supports search, filtering, sorting, and pagination', async () => {
    const res = await api(
      '/api/leads?search=Integration%20Test&status=Interested&source=LinkedIn&page=1&pageSize=5',
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.page, 1);
    assert.equal(res.body.pageSize, 5);
    assert.ok(res.body.total >= 1);
    assert.ok(res.body.items.some((l) => l.id === createdLeadId));
  });

  it('blocks Contacted transition before outbound, then auto-transitions on outbound_message', async () => {
    const blocked = await api(`/api/leads/${createdLeadId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Contacted' }),
    });
    assert.equal(blocked.status, 422);

    const actRes = await api(`/api/leads/${createdLeadId}/activities`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        type: 'outbound_message',
        channel: 'Email',
        summary: 'Sent initial intro email',
        content: 'Hello from BizLeap!',
      }),
    });
    assert.equal(actRes.status, 201);
    assert.equal(actRes.body.status, 'Contacted');
    assert.ok(actRes.body.lastOutboundAt);
  });

  it('pauses and resumes follow-up automation', async () => {
    const pauseRes = await api(`/api/leads/${createdLeadId}/automation/pause`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(pauseRes.status, 200);
    assert.equal(pauseRes.body.followUpActive, false);

    const resumeRes = await api(`/api/leads/${createdLeadId}/automation/resume`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(resumeRes.status, 200);
    assert.equal(resumeRes.body.followUpActive, true);
  });

  it('enforces Opted Out rules: disables automation, clears schedule, revokes consent, locks edits', async () => {
    const optOutRes = await api(`/api/leads/${createdLeadId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Opted Out' }),
    });
    assert.equal(optOutRes.status, 200);
    assert.equal(optOutRes.body.status, 'Opted Out');
    assert.equal(optOutRes.body.optedOut, true);
    assert.equal(optOutRes.body.followUpActive, false);
    assert.equal(optOutRes.body.nextFollowUpAt, null);
    assert.equal(optOutRes.body.emailConsent, false);
    assert.equal(optOutRes.body.whatsappConsent, false);

    const lockedResume = await api(`/api/leads/${createdLeadId}/automation/resume`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(lockedResume.status, 422);

    const lockedStatus = await api(`/api/leads/${createdLeadId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Interested' }),
    });
    assert.equal(lockedStatus.status, 422);
  });

  it('returns dashboard metrics from PostgreSQL', async () => {
    const res = await api('/api/dashboard/metrics', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.totalLeads, 'number');
    assert.ok(res.body.totalLeads >= 1);
    assert.ok(res.body.countsByStatus['Opted Out'] >= 1);
  });

  it('invalidates JWT token on logout', async () => {
    const logoutRes = await api('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${agentToken}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await api('/api/auth/me', {
      headers: { Authorization: `Bearer ${agentToken}` },
    });
    assert.equal(afterLogout.status, 401);
  });

  it('rejects n8n ingestion without valid x-n8n-secret, with invalid email, or missing contact info', async () => {
    const missingSecret = await api('/api/integrations/n8n/leads', {
      method: 'POST',
      body: JSON.stringify({
        contactName: 'No Secret Lead',
        email: 'nosecret@example.com',
      }),
    });
    assert.equal(missingSecret.status, 401);

    const wrongSecret = await api('/api/integrations/n8n/leads', {
      method: 'POST',
      headers: { 'x-n8n-secret': 'wrong-secret-value' },
      body: JSON.stringify({
        contactName: 'Wrong Secret Lead',
        email: 'wrongsecret@example.com',
      }),
    });
    assert.equal(wrongSecret.status, 401);

    const invalidEmail = await api('/api/integrations/n8n/leads', {
      method: 'POST',
      headers: { 'x-n8n-secret': process.env.N8N_WEBHOOK_SECRET },
      body: JSON.stringify({
        contactName: 'Bad Email',
        email: 'not-an-email',
      }),
    });
    assert.equal(invalidEmail.status, 400);

    const missingContact = await api('/api/integrations/n8n/leads', {
      method: 'POST',
      headers: { 'x-n8n-secret': process.env.N8N_WEBHOOK_SECRET },
      body: JSON.stringify({
        email: 'missingcontact@example.com',
      }),
    });
    assert.equal(missingContact.status, 400);
  });

  it('returns 503 DATABASE_UNAVAILABLE on database connection failure', () => {
    let statusCode = 0;
    let jsonBody = null;
    const mockRes = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
      },
    };

    const dbErr = new Error('Can not reach database server');
    dbErr.name = 'PrismaClientInitializationError';
    errorHandler(dbErr, {}, mockRes, () => {});
    assert.equal(statusCode, 503);
    assert.equal(jsonBody.code, 'DATABASE_UNAVAILABLE');
  });

  it('ingests a new n8n lead, normalizes email, deduplicates repeats, and exposes it to CRM APIs', async () => {
    const uniqueEmail = `N8N.Lead.${Date.now()}@Example.COM`;
    const ingestRes = await api('/api/integrations/n8n/leads', {
      method: 'POST',
      headers: { 'x-n8n-secret': process.env.N8N_WEBHOOK_SECRET },
      body: JSON.stringify({
        companyName: 'Acme Corp',
        contactName: 'Alex Rivera',
        email: uniqueEmail,
        phone: '+1 555 010 2020',
        service: 'Web Development',
        source: 'Gmail',
        channel: 'Email',
        message: 'Looking for a quote on redesigning our site.',
        emailConsent: false,
        whatsappConsent: false,
        outboundSent: false,
      }),
    });
    assert.equal(ingestRes.status, 201);
    assert.equal(ingestRes.body.deduplicated, false);
    assert.equal(ingestRes.body.status, 'Interested');
    assert.equal(ingestRes.body.lead.email, uniqueEmail.toLowerCase());
    assert.equal(ingestRes.body.lead.emailConsent, false);
    assert.equal(ingestRes.body.lead.whatsappConsent, false);
    createdN8nLeadId = ingestRes.body.leadId;

    // Verify CRM API visibility (Leads Directory, Lead Detail, Dashboard Metrics)
    const listRes = await api(`/api/leads?search=${encodeURIComponent(uniqueEmail.toLowerCase())}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.items.some((l) => l.id === createdN8nLeadId));

    const detailRes = await api(`/api/leads/${createdN8nLeadId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.source, 'Gmail');
    assert.ok(detailRes.body.activities.length >= 1);

    const metricsRes = await api('/api/dashboard/metrics', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(metricsRes.status, 200);
    assert.ok(metricsRes.body.totalLeads >= 1);

    const dupRes = await api('/api/integrations/n8n/leads', {
      method: 'POST',
      headers: { 'x-n8n-secret': process.env.N8N_WEBHOOK_SECRET },
      body: JSON.stringify({
        companyName: 'Acme Corp',
        contactName: 'Alex Rivera',
        email: uniqueEmail.toLowerCase(),
        service: 'Web Development',
        source: 'Gmail',
        channel: 'Email',
        message: 'Follow-up email from same lead.',
      }),
    });
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.body.deduplicated, true);
    assert.equal(dupRes.body.leadId, createdN8nLeadId);

    const delRes = await api(`/api/leads/${createdN8nLeadId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.deleted, true);

    const afterDel = await api(`/api/leads/${createdN8nLeadId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(afterDel.status, 404);
  });
});
