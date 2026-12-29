export const LEAD_STATUSES = [
  'Interested',
  'Contacted',
  'Responded',
  'Onboarding Requested',
  'Converted',
  'Lost',
  'Paused',
  'Opted Out',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = [
  'Website',
  'Instagram',
  'LinkedIn',
  'Facebook',
  'WhatsApp',
  'Google Ads',
  'Referral',
] as const;

export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LEAD_OWNERS = [
  'BizLeap Admin',
  'Unassigned',
] as const;

export type LeadOwner = (typeof LEAD_OWNERS)[number];

export type ActivityType =
  | 'outbound_message'
  | 'inbound_reply'
  | 'note'
  | 'status_change'
  | 'automation_change'
  | 'assignment_change'
  | 'consent_change';

export type ActivityChannel = 'Email' | 'WhatsApp' | 'System' | 'Internal' | 'Social';

export interface LeadActivity {
  id: string;
  leadId: string;
  type: ActivityType;
  channel: ActivityChannel;
  summary: string;
  content?: string;
  actor: string;
  createdAt: string; // ISO string
  isDemo?: boolean;
  metadata?: {
    fromStatus?: LeadStatus;
    toStatus?: LeadStatus;
    fromOwner?: string;
    toOwner?: string;
    automationState?: 'active' | 'paused';
  };
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  source: LeadSource | string;
  message: string;
  status: LeadStatus;
  assignedTo: string;
  emailConsent: boolean;
  whatsappConsent: boolean;
  optedOut: boolean;
  followUpActive: boolean;
  lastInboundAt: string | null;
  lastOutboundAt: string | null;
  nextFollowUpAt: string | null;
  createdAt: string;
  activities: LeadActivity[];
}

export interface LeadListFilters {
  search?: string;
  status?: LeadStatus | 'All';
  source?: string | 'All';
  owner?: string | 'All';
  dateRange?: 'all' | 'today' | '7d' | '30d' | 'custom';
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'createdAt' | 'lastActivity' | 'nextFollowUpAt' | 'name' | 'status';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface PaginatedLeadsResponse {
  items: Lead[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CreateLeadInput {
  name: string;
  email: string;
  phone: string;
  source: string;
  message: string;
  assignedTo: string;
  status: LeadStatus;
  emailConsent: boolean;
  whatsappConsent: boolean;
  nextFollowUpAt?: string | null;
}

export interface UpdateLeadInput {
  name?: string;
  email?: string;
  phone?: string;
  source?: string;
  message?: string;
  assignedTo?: string;
  status?: LeadStatus;
  emailConsent?: boolean;
  whatsappConsent?: boolean;
  optedOut?: boolean;
  followUpActive?: boolean;
  nextFollowUpAt?: string | null;
}

export interface CreateActivityInput {
  type: ActivityType;
  channel: ActivityChannel;
  summary: string;
  content?: string;
  actor?: string;
}

export interface DashboardMetrics {
  totalLeads: number;
  countsByStatus: Record<LeadStatus, number>;
  activeAutomationCount: number;
  pausedCount: number;
  optedOutCount: number;
  followUpsDueSoonCount: number;
}

export type UserRole = 'ADMIN' | 'MANAGER' | 'AGENT';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}
