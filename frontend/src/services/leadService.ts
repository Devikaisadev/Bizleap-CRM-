import {
  CreateActivityInput,
  CreateLeadInput,
  DashboardMetrics,
  Lead,
  LeadListFilters,
  PaginatedLeadsResponse,
  UpdateLeadInput,
} from '../types/lead';
import { apiRequest } from './apiClient';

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

/**
 * Production Lead Service Layer
 *
 * Connected to Express + Prisma + Supabase PostgreSQL endpoints:
 * - GET    /api/dashboard/metrics
 * - GET    /api/leads
 * - GET    /api/leads/:id
 * - POST   /api/leads
 * - PATCH  /api/leads/:id
 * - POST   /api/leads/:id/activities
 * - POST   /api/leads/:id/automation/pause
 * - POST   /api/leads/:id/automation/resume
 */
export const leadService = {
  async getDashboardMetrics(): Promise<DashboardMetrics> {
    return apiRequest<DashboardMetrics>('/api/dashboard/metrics');
  },

  async getLeads(filters?: LeadListFilters): Promise<PaginatedLeadsResponse> {
    return apiRequest<PaginatedLeadsResponse>(`/api/leads${buildQueryString(filters)}`);
  },

  async getAllLeads(): Promise<Lead[]> {
    const res = await apiRequest<PaginatedLeadsResponse>('/api/leads?page=1&pageSize=1000');
    return res.items;
  },

  async getLeadById(id: string): Promise<Lead> {
    return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}`);
  },

  async createLead(input: CreateLeadInput): Promise<Lead> {
    return apiRequest<Lead>('/api/leads', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateLead(id: string, input: UpdateLeadInput): Promise<Lead> {
    return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async addLeadActivity(id: string, input: CreateActivityInput): Promise<Lead> {
    return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}/activities`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async pauseAutomation(id: string): Promise<Lead> {
    return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}/automation/pause`, {
      method: 'POST',
    });
  },

  async resumeAutomation(id: string): Promise<Lead> {
    return apiRequest<Lead>(`/api/leads/${encodeURIComponent(id)}/automation/resume`, {
      method: 'POST',
    });
  },

  async deleteLead(id: string): Promise<{ deleted: boolean; id: string }> {
    return apiRequest<{ deleted: boolean; id: string }>(`/api/leads/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
