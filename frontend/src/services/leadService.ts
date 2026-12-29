import { INITIAL_MOCK_LEADS } from '../data/mockLeads';
import {
  CreateActivityInput,
  CreateLeadInput,
  LEAD_STATUSES,
  Lead,
  LeadActivity,
  LeadListFilters,
  LeadStatus,
  PaginatedLeadsResponse,
  UpdateLeadInput,
} from '../types/lead';
import {
  canSetStatusContacted,
  generateId,
  getLastActivityTimestamp,
  getStatusOrder,
} from '../utils/leadHelpers';
import { API_CONFIG, apiRequest } from './apiClient';

const STORAGE_KEY = 'bizleap_crm_mock_leads_v1';
const LEGACY_STORAGE_KEY = 'biztask_crm_mock_leads_v1';

const simulateDelay = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

function loadMockLeads(): Lead[] {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Lead[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall back to initial seed
  }
  return structuredClone(INITIAL_MOCK_LEADS);
}

function saveMockLeads(leads: Lead[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

function buildQueryString(filters?: LeadListFilters): string {
  if (!filters) return '';
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.status && filters.status !== 'All') params.set('status', filters.status);
  if (filters.source && filters.source !== 'All') params.set('source', filters.source);
  if (filters.owner && filters.owner !== 'All') params.set('owner', filters.owner);
  if (filters.dateRange && filters.dateRange !== 'all') params.set('dateRange', filters.dateRange);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.sortBy) params.set('sortBy', filters.sortBy);
  if (filters.sortDir) params.set('sortDir', filters.sortDir);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.pageSize) params.set('pageSize', String(filters.pageSize));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function applyFiltersAndSort(leads: Lead[], filters?: LeadListFilters): PaginatedLeadsResponse {
  let result = [...leads];

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    result = result.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.source.toLowerCase().includes(q) ||
        l.message.toLowerCase().includes(q)
    );
  }

  if (filters?.status && filters.status !== 'All') {
    result = result.filter((l) => l.status === filters.status);
  }

  if (filters?.source && filters.source !== 'All') {
    result = result.filter((l) => l.source === filters.source);
  }

  if (filters?.owner && filters.owner !== 'All') {
    result = result.filter((l) => l.assignedTo === filters.owner);
  }

  if (filters?.dateRange && filters.dateRange !== 'all') {
    const now = Date.now();
    if (filters.dateRange === 'today') {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      result = result.filter((l) => new Date(l.createdAt).getTime() >= startOfToday.getTime());
    } else if (filters.dateRange === '7d') {
      result = result.filter((l) => new Date(l.createdAt).getTime() >= now - 7 * 86400000);
    } else if (filters.dateRange === '30d') {
      result = result.filter((l) => new Date(l.createdAt).getTime() >= now - 30 * 86400000);
    } else if (filters.dateRange === 'custom') {
      if (filters.dateFrom) {
        const fromTs = new Date(filters.dateFrom).getTime();
        result = result.filter((l) => new Date(l.createdAt).getTime() >= fromTs);
      }
      if (filters.dateTo) {
        const toDate = new Date(filters.dateTo);
        toDate.setHours(23, 59, 59, 999);
        result = result.filter((l) => new Date(l.createdAt).getTime() <= toDate.getTime());
      }
    }
  }

  const sortBy = filters?.sortBy || 'lastActivity';
  const sortDir = filters?.sortDir || 'desc';
  const multiplier = sortDir === 'asc' ? 1 : -1;

  result.sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return a.name.localeCompare(b.name) * multiplier;
      case 'status':
        return (getStatusOrder(a.status) - getStatusOrder(b.status)) * multiplier;
      case 'createdAt':
        return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * multiplier;
      case 'nextFollowUpAt': {
        const aTime = a.nextFollowUpAt ? new Date(a.nextFollowUpAt).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.nextFollowUpAt ? new Date(b.nextFollowUpAt).getTime() : Number.MAX_SAFE_INTEGER;
        if (!a.nextFollowUpAt && !b.nextFollowUpAt) return 0;
        if (!a.nextFollowUpAt) return 1;
        if (!b.nextFollowUpAt) return -1;
        return (aTime - bTime) * multiplier;
      }
      case 'lastActivity':
      default:
        return (
          (new Date(getLastActivityTimestamp(a)).getTime() -
            new Date(getLastActivityTimestamp(b)).getTime()) *
          multiplier
        );
    }
  });

  const pageSize = Math.max(1, filters?.pageSize || 10);
  const total = result.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, filters?.page || 1), totalPages);
  const start = (page - 1) * pageSize;

  return {
    items: result.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

/**
 * Frontend Lead Service Layer
 *
 * Prepared for these future Express API endpoints:
 * - GET    /api/leads
 * - GET    /api/leads/:id
 * - POST   /api/leads
 * - PATCH  /api/leads/:id
 * - POST   /api/leads/:id/activities
 * - POST   /api/leads/:id/automation/pause
 * - POST   /api/leads/:id/automation/resume
 */
export const leadService = {
  isMockMode(): boolean {
    return API_CONFIG.useMockApi;
  },

  // GET /api/leads
  async getLeads(filters?: LeadListFilters): Promise<PaginatedLeadsResponse> {
    if (!API_CONFIG.useMockApi) {
      return apiRequest<PaginatedLeadsResponse>(`/api/leads${buildQueryString(filters)}`);
    }
    await simulateDelay(90);
    const leads = loadMockLeads();
    return applyFiltersAndSort(leads, filters);
  },

  // Convenience helper to get all leads for dashboard aggregations
  async getAllLeads(): Promise<Lead[]> {
    if (!API_CONFIG.useMockApi) {
      const res = await apiRequest<PaginatedLeadsResponse>('/api/leads?page=1&pageSize=1000');
      return res.items;
    }
    await simulateDelay(60);
    return loadMockLeads();
  },

  // GET /api/leads/:id
  async getLeadById(id: string): Promise<Lead> {
    if (!API_CONFIG.useMockApi) {
      return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}`);
    }
    await simulateDelay(60);
    const leads = loadMockLeads();
    const found = leads.find((l) => l.id === id);
    if (!found) {
      throw new Error('Lead not found');
    }
    return found;
  },

  // POST /api/leads
  async createLead(input: CreateLeadInput): Promise<Lead> {
    if (!API_CONFIG.useMockApi) {
      return apiRequest<Lead>('/api/leads', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    }
    await simulateDelay(140);

    // Enforce business rule: a lead cannot be Contacted until the first message is sent
    const safeStatus: LeadStatus =
      input.status === 'Contacted' ? 'Interested' : input.status;

    const nowIso = new Date().toISOString();
    const leadId = generateId('lead');
    const isOptedOut = safeStatus === 'Opted Out';
    const isClosed = safeStatus === 'Converted' || safeStatus === 'Lost' || isOptedOut;

    const initialActivity: LeadActivity = {
      id: generateId('act'),
      leadId,
      type: 'note',
      channel: 'Internal',
      summary: 'Lead added in CRM',
      content: `Captured from ${input.source}. Email consent: ${
        input.emailConsent ? 'Yes' : 'No'
      }, WhatsApp consent: ${input.whatsappConsent ? 'Yes' : 'No'}.`,
      actor: 'You',
      createdAt: nowIso,
      isDemo: false,
    };

    const newLead: Lead = {
      id: leadId,
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      source: input.source,
      message: input.message.trim(),
      status: safeStatus,
      assignedTo: input.assignedTo || 'Unassigned',
      emailConsent: isOptedOut ? false : Boolean(input.emailConsent),
      whatsappConsent: isOptedOut ? false : Boolean(input.whatsappConsent),
      optedOut: isOptedOut,
      followUpActive: !isClosed && safeStatus !== 'Paused',
      lastInboundAt: nowIso,
      lastOutboundAt: null,
      nextFollowUpAt:
        !isClosed && safeStatus !== 'Paused'
          ? input.nextFollowUpAt || new Date(Date.now() + 24 * 3600000).toISOString()
          : null,
      createdAt: nowIso,
      activities: [initialActivity],
    };

    const leads = loadMockLeads();
    saveMockLeads([newLead, ...leads]);
    return newLead;
  },

  // PATCH /api/leads/:id
  async updateLead(id: string, input: UpdateLeadInput): Promise<Lead> {
    if (!API_CONFIG.useMockApi) {
      return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
    }
    await simulateDelay(120);

    const leads = loadMockLeads();
    const index = leads.findIndex((l) => l.id === id);
    if (index === -1) {
      throw new Error('Lead not found');
    }

    const existing = leads[index];
    const nowIso = new Date().toISOString();
    const newActivities: LeadActivity[] = [];

    // Enforce business rule: cannot mark Contacted before first outbound message
    if (input.status === 'Contacted' && !canSetStatusContacted(existing)) {
      throw new Error(
        'A lead cannot be marked as Contacted until the first outbound message has been sent.'
      );
    }

    // Enforce business rule: opted-out leads cannot be moved to another status or re-consented unless explicitly re-opted in
    if (
      existing.optedOut &&
      input.optedOut !== false &&
      ((input.status !== undefined && input.status !== 'Opted Out') ||
        input.emailConsent === true ||
        input.whatsappConsent === true)
    ) {
      throw new Error(
        'Opted-out leads have automation and channel consent locked. Re-opt-in is required before changing status or consent.'
      );
    }

    const nextOptedOut =
      input.optedOut !== undefined
        ? input.optedOut
        : input.status === 'Opted Out'
          ? true
          : existing.optedOut;

    const nextStatus: LeadStatus =
      nextOptedOut && input.status !== 'Opted Out'
        ? 'Opted Out'
        : input.status && LEAD_STATUSES.includes(input.status)
          ? input.status
          : existing.status;

    if (nextStatus !== existing.status) {
      newActivities.push({
        id: generateId('act'),
        leadId: id,
        type: 'status_change',
        channel: 'System',
        summary: `Status changed from ${existing.status} to ${nextStatus}`,
        content:
          nextStatus === 'Opted Out'
            ? 'Follow-up automation stopped and consent revoked.'
            : undefined,
        actor: 'You',
        createdAt: nowIso,
        isDemo: false,
        metadata: { fromStatus: existing.status, toStatus: nextStatus },
      });
    }

    if (input.assignedTo !== undefined && input.assignedTo !== existing.assignedTo) {
      newActivities.push({
        id: generateId('act'),
        leadId: id,
        type: 'assignment_change',
        channel: 'System',
        summary: `Owner changed from ${existing.assignedTo} to ${input.assignedTo}`,
        actor: 'You',
        createdAt: nowIso,
        isDemo: false,
        metadata: { fromOwner: existing.assignedTo, toOwner: input.assignedTo },
      });
    }

    const nextEmailConsent = nextOptedOut
      ? false
      : input.emailConsent !== undefined
        ? input.emailConsent
        : existing.emailConsent;

    const nextWhatsappConsent = nextOptedOut
      ? false
      : input.whatsappConsent !== undefined
        ? input.whatsappConsent
        : existing.whatsappConsent;

    if (
      !nextOptedOut &&
      (nextEmailConsent !== existing.emailConsent ||
        nextWhatsappConsent !== existing.whatsappConsent)
    ) {
      newActivities.push({
        id: generateId('act'),
        leadId: id,
        type: 'consent_change',
        channel: 'System',
        summary: 'Communication consent preferences updated',
        content: `Email consent: ${nextEmailConsent ? 'Granted' : 'No'} · WhatsApp consent: ${
          nextWhatsappConsent ? 'Granted' : 'No'
        }`,
        actor: 'You',
        createdAt: nowIso,
        isDemo: false,
      });
    }

    const isTerminal =
      nextOptedOut || nextStatus === 'Converted' || nextStatus === 'Lost';
    const nextFollowUpActive = isTerminal
      ? false
      : input.followUpActive !== undefined
        ? input.followUpActive
        : nextStatus === 'Paused'
          ? false
          : existing.followUpActive;

    const updated: Lead = {
      ...existing,
      ...input,
      status: nextStatus,
      optedOut: nextOptedOut,
      emailConsent: nextEmailConsent,
      whatsappConsent: nextWhatsappConsent,
      followUpActive: nextFollowUpActive,
      nextFollowUpAt: nextOptedOut
        ? null
        : input.nextFollowUpAt !== undefined
          ? input.nextFollowUpAt
          : existing.nextFollowUpAt,
      activities: [...newActivities, ...existing.activities],
    };

    leads[index] = updated;
    saveMockLeads(leads);
    return updated;
  },

  // POST /api/leads/:id/activities
  async addLeadActivity(id: string, input: CreateActivityInput): Promise<Lead> {
    if (!API_CONFIG.useMockApi) {
      return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}/activities`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
    }
    await simulateDelay(110);

    const leads = loadMockLeads();
    const index = leads.findIndex((l) => l.id === id);
    if (index === -1) {
      throw new Error('Lead not found');
    }

    const existing = leads[index];
    const nowIso = new Date().toISOString();

    const activity: LeadActivity = {
      id: generateId('act'),
      leadId: id,
      type: input.type,
      channel: input.channel,
      summary: input.summary.trim(),
      content: input.content?.trim() || undefined,
      actor: input.actor || 'You',
      createdAt: nowIso,
      isDemo: false,
    };

    let lastOutboundAt = existing.lastOutboundAt;
    let lastInboundAt = existing.lastInboundAt;
    let nextStatus = existing.status;
    const extraActivities: LeadActivity[] = [];

    if (input.type === 'outbound_message') {
      lastOutboundAt = nowIso;
      if (existing.status === 'Interested') {
        nextStatus = 'Contacted';
        extraActivities.push({
          id: generateId('act'),
          leadId: id,
          type: 'status_change',
          channel: 'System',
          summary: 'Status automatically updated to Contacted',
          actor: 'System',
          createdAt: nowIso,
          isDemo: false,
          metadata: { fromStatus: 'Interested', toStatus: 'Contacted' },
        });
      }
    } else if (input.type === 'inbound_reply') {
      lastInboundAt = nowIso;
      if (existing.status === 'Interested' || existing.status === 'Contacted') {
        nextStatus = 'Responded';
        extraActivities.push({
          id: generateId('act'),
          leadId: id,
          type: 'status_change',
          channel: 'System',
          summary: `Status automatically updated from ${existing.status} to Responded`,
          actor: 'System',
          createdAt: nowIso,
          isDemo: false,
          metadata: { fromStatus: existing.status, toStatus: 'Responded' },
        });
      }
    }

    const updated: Lead = {
      ...existing,
      status: nextStatus,
      lastOutboundAt,
      lastInboundAt,
      activities: [...extraActivities, activity, ...existing.activities],
    };

    leads[index] = updated;
    saveMockLeads(leads);
    return updated;
  },

  // POST /api/leads/:id/automation/pause
  async pauseAutomation(id: string): Promise<Lead> {
    if (!API_CONFIG.useMockApi) {
      return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}/automation/pause`, {
        method: 'POST',
      });
    }
    await simulateDelay(100);

    const leads = loadMockLeads();
    const index = leads.findIndex((l) => l.id === id);
    if (index === -1) {
      throw new Error('Lead not found');
    }

    const existing = leads[index];
    if (existing.optedOut) {
      throw new Error('Automation is permanently disabled for opted-out leads.');
    }

    const nowIso = new Date().toISOString();
    const act: LeadActivity = {
      id: generateId('act'),
      leadId: id,
      type: 'automation_change',
      channel: 'System',
      summary: 'Follow-up automation paused',
      content: 'Follow-up automation paused. Scheduled follow-ups will be skipped for this lead.',
      actor: 'You',
      createdAt: nowIso,
      isDemo: false,
      metadata: { automationState: 'paused' },
    };

    const updated: Lead = {
      ...existing,
      followUpActive: false,
      activities: [act, ...existing.activities],
    };

    leads[index] = updated;
    saveMockLeads(leads);
    return updated;
  },

  // POST /api/leads/:id/automation/resume
  async resumeAutomation(id: string): Promise<Lead> {
    if (!API_CONFIG.useMockApi) {
      return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}/automation/resume`, {
        method: 'POST',
      });
    }
    await simulateDelay(100);

    const leads = loadMockLeads();
    const index = leads.findIndex((l) => l.id === id);
    if (index === -1) {
      throw new Error('Lead not found');
    }

    const existing = leads[index];
    if (existing.optedOut) {
      throw new Error('Cannot resume automation for a lead who has opted out.');
    }

    const nowIso = new Date().toISOString();
    const act: LeadActivity = {
      id: generateId('act'),
      leadId: id,
      type: 'automation_change',
      channel: 'System',
      summary: 'Follow-up automation resumed',
      content: 'Follow-up automation resumed. Next follow-up is active.',
      actor: 'You',
      createdAt: nowIso,
      isDemo: false,
      metadata: { automationState: 'active' },
    };

    const updated: Lead = {
      ...existing,
      followUpActive: true,
      status: existing.status === 'Paused' ? (existing.lastOutboundAt ? 'Contacted' : 'Interested') : existing.status,
      nextFollowUpAt: existing.nextFollowUpAt || new Date(Date.now() + 24 * 3600000).toISOString(),
      activities: [act, ...existing.activities],
    };

    leads[index] = updated;
    saveMockLeads(leads);
    return updated;
  },

  resetDemoData(): Lead[] {
    const fresh = structuredClone(INITIAL_MOCK_LEADS);
    saveMockLeads(fresh);
    return fresh;
  },
};
