import { Lead, LeadActivity, LeadStatus } from '../types/lead';

export function getLastActivityTimestamp(lead: Lead): string {
  const candidates: string[] = [lead.createdAt];
  if (lead.lastInboundAt) candidates.push(lead.lastInboundAt);
  if (lead.lastOutboundAt) candidates.push(lead.lastOutboundAt);
  for (const act of lead.activities) {
    candidates.push(act.createdAt);
  }
  return candidates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
}

export function hasOutboundMessageSent(lead: Lead): boolean {
  if (lead.lastOutboundAt) return true;
  return lead.activities.some((a) => a.type === 'outbound_message');
}

export function canSetStatusContacted(lead: Lead): boolean {
  return hasOutboundMessageSent(lead);
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  const now = Date.now();
  const diffMs = date.getTime() - now;
  const absMs = Math.abs(diffMs);

  const minutes = Math.round(absMs / 60000);
  const hours = Math.round(absMs / 3600000);
  const days = Math.round(absMs / 86400000);

  if (minutes < 1) return diffMs >= 0 ? 'In a moment' : 'Just now';
  if (minutes < 60) return diffMs >= 0 ? `In ${minutes}m` : `${minutes}m ago`;
  if (hours < 24) return diffMs >= 0 ? `In ${hours}h` : `${hours}h ago`;
  if (days === 1) return diffMs >= 0 ? 'Tomorrow' : 'Yesterday';
  if (days < 7) return diffMs >= 0 ? `In ${days}d` : `${days}d ago`;

  return formatShortDate(iso);
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function isFollowUpOverdue(lead: Lead): boolean {
  if (!lead.followUpActive || lead.optedOut || !lead.nextFollowUpAt) return false;
  return new Date(lead.nextFollowUpAt).getTime() < Date.now();
}

export function isFollowUpDueSoon(lead: Lead, withinHours = 72): boolean {
  if (!lead.followUpActive || lead.optedOut || !lead.nextFollowUpAt) return false;
  if (lead.status === 'Converted' || lead.status === 'Lost' || lead.status === 'Opted Out') {
    return false;
  }
  const ts = new Date(lead.nextFollowUpAt).getTime();
  return ts <= Date.now() + withinHours * 3600000;
}

export function getStatusOrder(status: LeadStatus): number {
  const order: Record<LeadStatus, number> = {
    Interested: 1,
    Contacted: 2,
    Responded: 3,
    'Onboarding Requested': 4,
    Converted: 5,
    Paused: 6,
    Lost: 7,
    'Opted Out': 8,
  };
  return order[status];
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getRecentActivities(
  leads: Lead[],
  limit = 10
): Array<LeadActivity & { leadName: string; leadStatus: LeadStatus }> {
  const all: Array<LeadActivity & { leadName: string; leadStatus: LeadStatus }> = [];
  for (const lead of leads) {
    for (const act of lead.activities) {
      all.push({
        ...act,
        leadName: lead.name,
        leadStatus: lead.status,
      });
    }
  }
  return all
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function extractLeadMeta(lead: Lead): {
  company: string | null;
  service: string | null;
} {
  let company: string | null = null;
  let service: string | null = null;

  for (const act of lead.activities) {
    const meta = act.metadata as Record<string, unknown> | undefined;
    if (!company && typeof meta?.companyName === 'string' && meta.companyName.trim()) {
      company = meta.companyName.trim();
    }
    if (!service && typeof meta?.service === 'string' && meta.service.trim()) {
      service = meta.service.trim();
    }
  }

  if (!company && lead.message) {
    const m = lead.message.match(/(?:^|·|\n)\s*Company:\s*([^·\n]+)/i);
    if (m?.[1]?.trim()) company = m[1].trim();
  }
  if (!service && lead.message) {
    const m = lead.message.match(/(?:^|·|\n)\s*Service:\s*([^·\n]+)/i);
    if (m?.[1]?.trim()) service = m[1].trim();
  }

  return { company, service };
}
