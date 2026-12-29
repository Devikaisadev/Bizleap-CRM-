import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  MessageSquare,
  PauseCircle,
  Send,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { STATUS_STYLE_MAP } from '../constants/leadStyles';
import { DashboardMetrics, LEAD_STATUSES, Lead, LeadStatus } from '../types/lead';
import {
  formatDateTime,
  formatRelativeTime,
  getRecentActivities,
  isFollowUpDueSoon,
  isFollowUpOverdue,
} from '../utils/leadHelpers';
import { StatusBadge } from '../components/StatusBadge';

interface DashboardPageProps {
  leads: Lead[];
  metrics: DashboardMetrics | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onViewLead: (leadId: string) => void;
  onFilterByStatus: (status: LeadStatus) => void;
  onNavigateToLeads: () => void;
  onPauseAutomation: (leadId: string) => void;
}

export function DashboardPage({
  leads,
  metrics,
  loading = false,
  error = null,
  onRetry,
  onViewLead,
  onFilterByStatus,
  onNavigateToLeads,
  onPauseAutomation,
}: DashboardPageProps) {
  const countsByStatus = LEAD_STATUSES.reduce(
    (acc, status) => {
      acc[status] = metrics?.countsByStatus?.[status] ?? 0;
      return acc;
    },
    {} as Record<LeadStatus, number>
  );

  const totalLeads = metrics?.totalLeads ?? 0;
  const activeAutomationCount = metrics?.activeAutomationCount ?? 0;
  const pausedCount = metrics?.pausedCount ?? 0;
  const optedOutCount = metrics?.optedOutCount ?? 0;
  const convertedCount = countsByStatus.Converted;
  const conversionRate = totalLeads > 0 ? Math.round((convertedCount / totalLeads) * 100) : 0;

  const followUpsDueSoon = leads
    .filter((l) => isFollowUpDueSoon(l, 72))
    .sort((a, b) => {
      const aTime = a.nextFollowUpAt ? new Date(a.nextFollowUpAt).getTime() : Infinity;
      const bTime = b.nextFollowUpAt ? new Date(b.nextFollowUpAt).getTime() : Infinity;
      return aTime - bTime;
    });

  const overdueCount = followUpsDueSoon.filter((l) => isFollowUpOverdue(l)).length;
  const recentActivities = getRecentActivities(leads, 8);

  // Conversion funnel stages
  const contactedOrBeyond = leads.filter((l) => l.lastOutboundAt !== null).length;
  const respondedOrBeyond = leads.filter(
    (l) =>
      l.status === 'Responded' ||
      l.status === 'Onboarding Requested' ||
      l.status === 'Converted'
  ).length;
  const onboardingOrBeyond = leads.filter(
    (l) => l.status === 'Onboarding Requested' || l.status === 'Converted'
  ).length;

  const funnelStages = [
    { label: 'Total Captured', count: totalLeads, color: '#292929' },
    { label: 'First Message Sent', count: contactedOrBeyond, color: '#7AA3C4' },
    { label: 'Responded', count: respondedOrBeyond, color: '#9C8BC9' },
    { label: 'Onboarding Requested', count: onboardingOrBeyond, color: '#C4B196' },
    { label: 'Converted', count: convertedCount, color: '#5B9A76' },
  ];

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'outbound_message':
        return <Send className="h-3.5 w-3.5 text-biz-blue-ink" aria-hidden="true" />;
      case 'inbound_reply':
        return <MessageSquare className="h-3.5 w-3.5 text-biz-lavender-ink" aria-hidden="true" />;
      case 'status_change':
        return <UserCheck className="h-3.5 w-3.5 text-biz-beige-ink" aria-hidden="true" />;
      case 'automation_change':
        return <PauseCircle className="h-3.5 w-3.5 text-biz-charcoal-muted" aria-hidden="true" />;
      default:
        return <CheckCircle2 className="h-3.5 w-3.5 text-biz-charcoal" aria-hidden="true" />;
    }
  };

  if (loading && !metrics) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-biz-border bg-white p-5 shadow-card"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl border border-biz-border bg-white p-6 shadow-card" />
      </div>
    );
  }

  if (error && !metrics) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[#E2CECE] bg-[#FDF8F8] p-8 text-center shadow-card"
      >
        <p className="text-sm font-semibold text-[#6E3B3B]">Unable to load dashboard data</p>
        <p className="mt-1 text-xs text-[#6E3B3B]/80">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-lg bg-biz-yellow px-4 py-2 text-xs font-semibold text-biz-charcoal hover:bg-biz-yellow-hover"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-biz-border bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-biz-charcoal-muted">
              Total Leads
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-biz-yellow-soft text-biz-charcoal">
              <Users className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-biz-charcoal">
              {totalLeads}
            </span>
            <span className="text-xs font-medium text-biz-charcoal-muted">
              {countsByStatus.Interested} awaiting first outreach
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#BDD3E4] bg-biz-blue/50 p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-biz-blue-ink">
              Active Automation
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/80 text-biz-blue-ink">
              <Send className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-biz-blue-ink">
              {activeAutomationCount}
            </span>
            <span className="text-xs font-medium text-biz-blue-ink/80">
              {pausedCount} paused · {optedOutCount} opted out
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#D9CCB8] bg-biz-beige/65 p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-biz-beige-ink">
              Follow-ups Due Soon
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/80 text-biz-beige-ink">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-biz-beige-ink">
              {metrics?.followUpsDueSoonCount ?? followUpsDueSoon.length}
            </span>
            <span className="text-xs font-medium text-biz-beige-ink/85">
              {overdueCount > 0 ? `${overdueCount} overdue` : 'Next 72 hours'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#CEC4E8] bg-biz-lavender/60 p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-biz-lavender-ink">
              Conversion Rate
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/80 text-biz-lavender-ink">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-biz-lavender-ink">
              {conversionRate}%
            </span>
            <span className="text-xs font-medium text-biz-lavender-ink/80">
              {convertedCount} converted of {totalLeads}
            </span>
          </div>
        </div>
      </section>

      {/* Status Breakdown + Conversion Summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Counts by Status */}
        <section
          aria-label="Leads by status"
          className="rounded-xl border border-biz-border bg-white p-6 shadow-card lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-biz-charcoal">Leads by Status</h2>
              <p className="mt-0.5 text-xs text-biz-charcoal-muted">
                Click any status to filter the Leads table.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToLeads}
              className="inline-flex items-center gap-1 text-xs font-semibold text-biz-charcoal hover:underline"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {LEAD_STATUSES.map((status) => {
              const count = countsByStatus[status];
              const pct = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;
              const style = STATUS_STYLE_MAP[status];
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => onFilterByStatus(status)}
                  className="group block w-full rounded-lg p-1.5 text-left transition-colors hover:bg-biz-bg"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 font-medium text-biz-charcoal">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: style.barColor }}
                        aria-hidden="true"
                      />
                      {status}
                    </span>
                    <span className="text-xs font-semibold text-biz-charcoal-muted group-hover:text-biz-charcoal">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-biz-bg">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${count > 0 ? Math.max(pct, 4) : 0}%`,
                        backgroundColor: style.barColor,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Conversion Summary */}
        <section
          aria-label="Conversion summary"
          className="rounded-xl border border-biz-border bg-white p-6 shadow-card lg:col-span-5"
        >
          <div>
            <h2 className="text-base font-semibold text-biz-charcoal">Conversion Summary</h2>
            <p className="mt-0.5 text-xs text-biz-charcoal-muted">
              Progression from capture to closed customer.
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {funnelStages.map((stage) => {
              const pct = totalLeads > 0 ? Math.round((stage.count / totalLeads) * 100) : 0;
              return (
                <div key={stage.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-biz-charcoal">{stage.label}</span>
                    <span className="font-semibold text-biz-charcoal-muted">
                      {stage.count} · {pct}%
                    </span>
                  </div>
                  <div className="h-7 w-full overflow-hidden rounded-lg bg-biz-bg">
                    <div
                      className="flex h-full items-center rounded-lg px-2.5 text-[11px] font-semibold text-white transition-all duration-300"
                      style={{
                        width: `${stage.count > 0 ? Math.max(pct, 14) : 0}%`,
                        backgroundColor: stage.color,
                      }}
                    >
                      {pct >= 18 ? `${pct}%` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 rounded-lg border border-biz-border bg-biz-bg p-3.5 text-xs text-biz-charcoal-muted">
            <strong className="font-semibold text-biz-charcoal">Stage rule:</strong> Leads remain{' '}
            <span className="font-medium text-biz-charcoal">Interested</span> until the first
            outbound message is recorded.
          </div>
        </section>
      </div>

      {/* Follow-ups Due Soon + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Follow-ups Due Soon */}
        <section
          aria-label="Follow-ups due soon"
          className="rounded-xl border border-biz-border bg-white shadow-card lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-biz-border px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-biz-charcoal">Follow-ups Due Soon</h2>
              <p className="mt-0.5 text-xs text-biz-charcoal-muted">
                Active sequences due within 72 hours or overdue.
              </p>
            </div>
            <span className="rounded-full bg-biz-beige px-2.5 py-0.5 text-xs font-semibold text-biz-beige-ink">
              {followUpsDueSoon.length}
            </span>
          </div>

          {followUpsDueSoon.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-biz-charcoal-muted">
              No follow-ups due in the next 72 hours.
            </div>
          ) : (
            <ul className="divide-y divide-biz-border">
              {followUpsDueSoon.slice(0, 6).map((lead) => {
                const overdue = isFollowUpOverdue(lead);
                return (
                  <li
                    key={lead.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 transition-colors hover:bg-biz-bg/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onViewLead(lead.id)}
                          className="truncate text-sm font-semibold text-biz-charcoal hover:underline"
                        >
                          {lead.name}
                        </button>
                        <StatusBadge status={lead.status} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-biz-charcoal-muted">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            overdue ? 'text-[#8B3A3A]' : 'text-biz-charcoal-muted'
                          }`}
                        >
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {overdue ? 'Overdue · ' : ''}
                          {formatRelativeTime(lead.nextFollowUpAt)} (
                          {formatDateTime(lead.nextFollowUpAt)})
                        </span>
                        <span>Owner: {lead.assignedTo}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onPauseAutomation(lead.id)}
                        className="rounded-lg border border-biz-border bg-white px-2.5 py-1.5 text-xs font-medium text-biz-charcoal hover:bg-biz-bg"
                        title="Pause follow-up automation"
                      >
                        Pause
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewLead(lead.id)}
                        className="rounded-lg bg-biz-yellow px-2.5 py-1.5 text-xs font-semibold text-biz-charcoal hover:bg-biz-yellow-hover"
                      >
                        Open
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recent Activity */}
        <section
          aria-label="Recent activity"
          className="rounded-xl border border-biz-border bg-white shadow-card lg:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-biz-border px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-biz-charcoal">Recent Activity</h2>
              <p className="mt-0.5 text-xs text-biz-charcoal-muted">
                Latest events across all leads.
              </p>
            </div>
          </div>

          {recentActivities.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-biz-charcoal-muted">
              No recent activity yet.
            </div>
          ) : (
            <ul className="divide-y divide-biz-border">
              {recentActivities.map((act) => (
                <li
                  key={act.id}
                  className="flex items-start gap-3 px-6 py-3.5 transition-colors hover:bg-biz-bg/60"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-biz-border bg-biz-bg">
                    {getActivityIcon(act.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onViewLead(act.leadId)}
                        className="truncate text-sm font-semibold text-biz-charcoal hover:underline"
                      >
                        {act.leadName}
                      </button>
                      <span className="shrink-0 text-xs text-biz-charcoal-muted">
                        {formatRelativeTime(act.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-biz-charcoal-muted">{act.summary}</p>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-biz-charcoal-muted/80">
                      <span>{act.channel}</span>
                      <span>·</span>
                      <span>{act.actor}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
