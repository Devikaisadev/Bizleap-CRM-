import { FormEvent, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  Send,
  UserCheck,
  Workflow,
} from 'lucide-react';
import { DashboardMetrics, LEAD_STATUSES, Lead } from '../types/lead';
import {
  formatDateTime,
  formatRelativeTime,
  getRecentActivities,
  isFollowUpOverdue,
} from '../utils/leadHelpers';
import { IntegrationConnections } from '../utils/workspaceSettings';
import { CommsChannelFilter } from '../components/Layout';
import { GmailBrandIcon, MetaAdsBrandIcon, WhatsAppBrandIcon } from '../components/BrandIcons';
import { AutomationBadge, ConsentPills, StatusBadge } from '../components/StatusBadge';

export function ActivityTimelineView({
  leads,
  initialChannel = 'all',
  onChannelChange,
  onViewLead,
}: {
  leads: Lead[];
  initialChannel?: CommsChannelFilter;
  onChannelChange?: (channel: CommsChannelFilter) => void;
  onViewLead: (leadId: string) => void;
}) {
  const [filterType, setFilterType] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<CommsChannelFilter>(initialChannel);

  useEffect(() => {
    setChannelFilter(initialChannel);
  }, [initialChannel]);

  const handleChannelSelect = (next: CommsChannelFilter) => {
    setChannelFilter(next);
    onChannelChange?.(next);
  };

  const activities = getRecentActivities(leads, 100).filter((a) => {
    const typeOk = filterType === 'all' || a.type === filterType;
    const channelOk = channelFilter === 'all' || a.channel === channelFilter;
    return typeOk && channelOk;
  });

  const getIcon = (type: string) => {
    switch (type) {
      case 'outbound_message':
        return <Send className="h-3.5 w-3.5 text-[#16524B]" aria-hidden="true" />;
      case 'inbound_reply':
        return <MessageSquare className="h-3.5 w-3.5 text-[#122022]" aria-hidden="true" />;
      case 'status_change':
        return <UserCheck className="h-3.5 w-3.5 text-[#742C34]" aria-hidden="true" />;
      case 'automation_change':
        return <PauseCircle className="h-3.5 w-3.5 text-biz-charcoal-muted" aria-hidden="true" />;
      default:
        return <CheckCircle2 className="h-3.5 w-3.5 text-[#213B0C]" aria-hidden="true" />;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-biz-border bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#122022]">
            <Activity className="h-4 w-4 text-[#16524B]" aria-hidden="true" />
            <span>
              {channelFilter === 'all'
                ? 'All Lead Activities'
                : `${channelFilter} Communications`}{' '}
              ({activities.length})
            </span>
          </div>

          <div className="ml-2 flex items-center gap-1 rounded-full border border-biz-border bg-biz-bg p-0.5">
            {(['all', 'Email', 'WhatsApp'] as CommsChannelFilter[]).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => handleChannelSelect(ch)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  channelFilter === ch
                    ? 'bg-[#122022] text-white'
                    : 'text-[#5F6B6D] hover:text-[#122022]'
                }`}
              >
                {ch === 'all' ? 'All' : ch}
              </button>
            ))}
          </div>
        </div>

        <select
          aria-label="Filter activities by type"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="rounded-xl border border-biz-border bg-white px-3 py-1.5 text-xs font-medium text-[#122022] focus:border-[#122022] focus:outline-none"
        >
          <option value="all">All event types</option>
          <option value="note">Notes</option>
          <option value="outbound_message">Outbound Messages</option>
          <option value="inbound_reply">Inbound Replies</option>
          <option value="status_change">Status Changes</option>
          <option value="automation_change">Automation Changes</option>
          <option value="consent_change">Consent Updates</option>
        </select>
      </div>

      <div className="rounded-2xl border border-biz-border bg-white shadow-card">
        {activities.length === 0 ? (
          <div className="p-10 text-center text-sm text-biz-charcoal-muted">
            No recorded activities match this filter.
          </div>
        ) : (
          <ul className="divide-y divide-biz-border">
            {activities.map((act) => (
              <li
                key={act.id}
                className="flex items-start gap-3.5 px-6 py-4 transition-colors hover:bg-biz-bg/60"
              >
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-biz-border bg-biz-bg">
                  {getIcon(act.type)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onViewLead(act.leadId)}
                        className="text-sm font-semibold text-[#122022] hover:underline"
                      >
                        {act.leadName}
                      </button>
                      <StatusBadge status={act.leadStatus} />
                    </div>
                    <span className="text-xs text-biz-charcoal-muted">
                      {formatRelativeTime(act.createdAt)} · {formatDateTime(act.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#122022]">{act.summary}</p>
                  {act.content && (
                    <p className="mt-1 text-xs text-biz-charcoal-muted">{act.content}</p>
                  )}
                  <p className="mt-1 text-[11px] text-biz-charcoal-muted">
                    {act.channel} · By {act.actor}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function AutomationView({
  leads,
  onViewLead,
  onPauseAutomation,
  onResumeAutomation,
}: {
  leads: Lead[];
  onViewLead: (leadId: string) => void;
  onPauseAutomation: (leadId: string) => Promise<void>;
  onResumeAutomation: (leadId: string) => Promise<void>;
}) {
  const activeCount = leads.filter((l) => l.followUpActive && !l.optedOut).length;
  const pausedCount = leads.filter((l) => !l.followUpActive && !l.optedOut).length;
  const optedOutCount = leads.filter((l) => l.optedOut).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-biz-border bg-white p-5 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wider text-biz-charcoal-muted">
            Active Sequences
          </span>
          <div className="mt-3 text-3xl font-bold text-[#122022]">{activeCount}</div>
        </div>
        <div className="rounded-2xl border border-biz-border bg-white p-5 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wider text-biz-charcoal-muted">
            Paused
          </span>
          <div className="mt-3 text-3xl font-bold text-[#122022]">{pausedCount}</div>
        </div>
        <div className="rounded-2xl border border-[#F1B4B9] bg-[#FDF0F1] p-5 shadow-card">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#742C34]">
            Opted Out (Locked)
          </span>
          <div className="mt-3 text-3xl font-bold text-[#742C34]">{optedOutCount}</div>
        </div>
      </div>

      <div className="rounded-2xl border border-biz-border bg-white shadow-card">
        <div className="flex items-center gap-2 border-b border-biz-border px-6 py-4">
          <Workflow className="h-4 w-4 text-[#122022]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#122022]">Follow-up Automation Queue</h2>
        </div>

        {leads.length === 0 ? (
          <div className="p-10 text-center text-sm text-biz-charcoal-muted">
            No leads in automation queue yet.
          </div>
        ) : (
          <ul className="divide-y divide-biz-border">
            {leads.map((lead) => {
              const overdue = isFollowUpOverdue(lead);
              return (
                <li
                  key={lead.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-biz-bg/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onViewLead(lead.id)}
                        className="text-sm font-semibold text-[#122022] hover:underline"
                      >
                        {lead.name}
                      </button>
                      <StatusBadge status={lead.status} />
                      <AutomationBadge active={lead.followUpActive} optedOut={lead.optedOut} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-biz-charcoal-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {lead.optedOut
                          ? 'Disabled (Opted Out)'
                          : !lead.followUpActive
                            ? 'Paused'
                            : lead.nextFollowUpAt
                              ? `${overdue ? 'Overdue · ' : 'Next: '}${formatDateTime(lead.nextFollowUpAt)}`
                              : 'No schedule set'}
                      </span>
                      <ConsentPills
                        emailConsent={lead.emailConsent}
                        whatsappConsent={lead.whatsappConsent}
                        optedOut={lead.optedOut}
                        compact
                      />
                    </div>
                  </div>

                  {!lead.optedOut && (
                    <div>
                      {lead.followUpActive ? (
                        <button
                          type="button"
                          onClick={() => onPauseAutomation(lead.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-biz-border bg-white px-3 py-1.5 text-xs font-semibold text-[#122022] hover:bg-biz-bg"
                        >
                          <PauseCircle className="h-3.5 w-3.5" />
                          Pause
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onResumeAutomation(lead.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#DAF4AA] px-3 py-1.5 text-xs font-semibold text-[#122022] hover:bg-[#CBEB8E]"
                        >
                          <PlayCircle className="h-3.5 w-3.5" />
                          Resume
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ReportsView({
  leads,
  metrics,
}: {
  leads: Lead[];
  metrics: DashboardMetrics | null;
}) {
  const total = metrics?.totalLeads ?? leads.length;
  const emailConsented = leads.filter((l) => l.emailConsent && !l.optedOut).length;
  const whatsappConsented = leads.filter((l) => l.whatsappConsent && !l.optedOut).length;
  const optedOut = metrics?.optedOutCount ?? leads.filter((l) => l.optedOut).length;

  const sourceCounts = Array.from(
    leads.reduce((map, lead) => {
      const key = lead.source.trim()
        ? lead.source.trim().charAt(0).toUpperCase() + lead.source.trim().slice(1)
        : 'Direct';
      map.set(key, (map.get(key) || 0) + 1);
      return map;
    }, new Map<string, number>())
  ).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#122022] p-5 text-white shadow-card">
          <div className="text-xs font-semibold uppercase tracking-wider text-white/70">
            Total Pipeline
          </div>
          <div className="mt-3 text-3xl font-bold">{total}</div>
        </div>
        <div className="rounded-2xl border border-biz-border bg-white p-5 shadow-card">
          <div className="text-xs font-semibold uppercase tracking-wider text-biz-charcoal-muted">
            Email Opt-ins
          </div>
          <div className="mt-3 text-3xl font-bold text-[#122022]">{emailConsented}</div>
        </div>
        <div className="rounded-2xl border border-biz-border bg-white p-5 shadow-card">
          <div className="text-xs font-semibold uppercase tracking-wider text-biz-charcoal-muted">
            WhatsApp Opt-ins
          </div>
          <div className="mt-3 text-3xl font-bold text-[#122022]">{whatsappConsented}</div>
        </div>
        <div className="rounded-2xl border border-biz-border bg-white p-5 shadow-card">
          <div className="text-xs font-semibold uppercase tracking-wider text-biz-charcoal-muted">
            Opted Out
          </div>
          <div className="mt-3 text-3xl font-bold text-[#742C34]">{optedOut}</div>
        </div>
      </div>

      <div className="rounded-2xl border border-biz-border bg-white p-6 shadow-card">
        <h2 className="text-base font-semibold text-[#122022]">Pipeline Stage Distribution</h2>
        <p className="mt-0.5 text-xs text-biz-charcoal-muted">
          Live breakdown across all 8 CRM statuses from Supabase.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LEAD_STATUSES.map((status) => {
            const count =
              metrics?.countsByStatus?.[status] ?? leads.filter((l) => l.status === status).length;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div
                key={status}
                className="rounded-xl border border-biz-border bg-biz-bg/50 p-4"
              >
                <StatusBadge status={status} />
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-[#122022]">{count}</span>
                  <span className="text-xs font-medium text-biz-charcoal-muted">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-biz-border bg-white p-6 shadow-card">
        <h2 className="text-base font-semibold text-[#122022]">Leads by Source</h2>
        <p className="mt-0.5 text-xs text-biz-charcoal-muted">
          Actual source distribution stored in Supabase PostgreSQL.
        </p>
        {sourceCounts.length === 0 ? (
          <p className="mt-4 text-xs text-biz-charcoal-muted">No source records yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {sourceCounts.map(([src, count]) => {
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={src} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium text-[#122022]">
                    <span>{src}</span>
                    <span>
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#EEF2F4]">
                    <div
                      style={{ width: `${Math.max(4, pct)}%` }}
                      className="h-full rounded-full bg-[#96D8D0]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function SettingsView({
  integrations,
  onSaveIntegrations,
}: {
  integrations: IntegrationConnections;
  onSaveIntegrations: (next: IntegrationConnections) => void;
}) {
  const [draft, setDraft] = useState<IntegrationConnections>(integrations);
  const [activeKey, setActiveKey] = useState<keyof IntegrationConnections | null>(null);

  useEffect(() => {
    setDraft(integrations);
  }, [integrations]);

  const handleSaveChannel = (e: FormEvent, key: keyof IntegrationConnections, connectState?: boolean) => {
    e.preventDefault();
    const updated: IntegrationConnections = {
      ...draft,
      [key]: {
        ...draft[key],
        connected: connectState !== undefined ? connectState : draft[key].connected,
      },
    };
    setDraft(updated);
    onSaveIntegrations(updated);
    setActiveKey(null);
  };

  const handleToggleConnect = (key: keyof IntegrationConnections) => {
    const current = draft[key];
    if (current.connected) {
      const updated: IntegrationConnections = {
        ...draft,
        [key]: { ...current, connected: false },
      };
      setDraft(updated);
      onSaveIntegrations(updated);
      setActiveKey(null);
    } else {
      setActiveKey(key);
    }
  };

  const cards: Array<{
    key: keyof IntegrationConnections;
    title: string;
    description: string;
    fieldLabel: string;
    placeholder: string;
    badgeBg: string;
    iconWrapClass: string;
    icon: JSX.Element;
  }> = [
    {
      key: 'gmail',
      title: 'Gmail',
      description: 'Connect Gmail inbox via n8n webhook to ingest inbound email leads.',
      fieldLabel: 'Gmail Address / Inbox',
      placeholder: 'leads@bizleap.in',
      badgeBg: 'bg-[#DAF4AA]',
      iconWrapClass: 'border border-[#E5E9EE] bg-white',
      icon: <GmailBrandIcon className="h-5 w-5" />,
    },
    {
      key: 'whatsapp',
      title: 'WhatsApp',
      description: 'Connect WhatsApp Business number for direct outreach & consent tracking.',
      fieldLabel: 'WhatsApp Business Number / ID',
      placeholder: '+91 98765 43210',
      badgeBg: 'bg-[#96D8D0]',
      iconWrapClass: 'bg-[#25D366]',
      icon: <WhatsAppBrandIcon className="h-5 w-5" />,
    },
    {
      key: 'metaAds',
      title: 'Meta Ads',
      description: 'Connect Meta Ad Account to sync Facebook & Instagram lead forms.',
      fieldLabel: 'Meta Ad Account ID',
      placeholder: 'act_1234567890',
      badgeBg: 'bg-[#F1B4B9]',
      iconWrapClass: 'bg-[#0081FB]',
      icon: <MetaAdsBrandIcon className="h-5 w-5" />,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-3xl border border-biz-border bg-white p-6 shadow-card">
        <h2 className="text-base font-semibold text-[#122022]">Connected Integrations</h2>
        <p className="mt-0.5 text-xs text-biz-charcoal-muted">
          Connect and configure Gmail, WhatsApp, and Meta Ads channels for BizLeap.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {cards.map((item) => {
            const state = draft[item.key];
            const isEditing = activeKey === item.key;

            return (
              <div
                key={item.key}
                className="flex flex-col justify-between rounded-2xl border border-biz-border bg-biz-bg/45 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-full shadow-sm ${item.iconWrapClass}`}
                    >
                      {item.icon}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-[#122022] ${
                        state.connected ? item.badgeBg : 'bg-[#E6ECEC]'
                      }`}
                    >
                      {state.connected ? 'Connected' : 'Not Connected'}
                    </span>
                  </div>

                  <div className="mt-4 text-sm font-bold text-[#122022]">{item.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-biz-charcoal-muted">
                    {item.description}
                  </p>

                  {state.account && !isEditing && (
                    <div className="mt-3 rounded-xl border border-biz-border bg-white px-3 py-2 text-[11px] font-medium text-[#122022]">
                      {state.account}
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <form
                    onSubmit={(e) => handleSaveChannel(e, item.key, true)}
                    className="mt-4 space-y-2.5 border-t border-biz-border pt-3"
                  >
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#122022]">
                        {item.fieldLabel}
                      </label>
                      <input
                        type="text"
                        required
                        value={state.account}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [item.key]: { ...prev[item.key], account: e.target.value },
                          }))
                        }
                        placeholder={item.placeholder}
                        className="w-full rounded-xl border border-biz-border bg-white px-3 py-1.5 text-xs text-[#122022] focus:border-[#122022] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveKey(null)}
                        className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-[#5F6B6D] hover:bg-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="rounded-lg bg-[#122022] px-3 py-1.5 text-[11px] font-semibold text-[#DAF4AA] hover:bg-[#1B2F32]"
                      >
                        Save &amp; Connect
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-4 flex items-center gap-2 border-t border-biz-border pt-3">
                    {state.connected ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveKey(item.key)}
                          className="flex-1 rounded-xl border border-biz-border bg-white px-3 py-1.5 text-xs font-semibold text-[#122022] hover:bg-biz-bg"
                        >
                          Configure
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleConnect(item.key)}
                          className="rounded-xl bg-[#FDF0F1] px-3 py-1.5 text-xs font-semibold text-[#742C34] hover:bg-[#F1B4B9]/50"
                        >
                          Disconnect
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleConnect(item.key)}
                        className="w-full rounded-xl bg-[#122022] px-3 py-2 text-xs font-semibold text-[#DAF4AA] hover:bg-[#1B2F32]"
                      >
                        Connect {item.title}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
