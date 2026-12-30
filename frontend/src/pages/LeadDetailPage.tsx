import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Mail,
  MessageSquare,
  PauseCircle,
  Phone,
  PlayCircle,
  Send,
  ShieldCheck,
  StickyNote,
  UserCheck,
} from 'lucide-react';
import {
  ActivityChannel,
  ActivityType,
  LEAD_OWNERS,
  LEAD_STATUSES,
  Lead,
  LeadStatus,
} from '../types/lead';
import {
  canSetStatusContacted,
  extractLeadMeta,
  formatDateTime,
  formatRelativeTime,
  getInitials,
  isFollowUpOverdue,
} from '../utils/leadHelpers';
import { AutomationBadge, ConsentPills, StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface LeadDetailPageProps {
  lead: Lead;
  onBack: () => void;
  onEdit: (leadId: string) => void;
  onUpdateStatus: (leadId: string, status: LeadStatus) => Promise<void>;
  onUpdateOwner: (leadId: string, owner: string) => Promise<void>;
  onPauseAutomation: (leadId: string) => Promise<void>;
  onResumeAutomation: (leadId: string) => Promise<void>;
  onMarkOptedOut: (leadId: string) => Promise<void>;
  onAddActivity: (
    leadId: string,
    payload: { type: ActivityType; channel: ActivityChannel; summary: string; content?: string }
  ) => Promise<void>;
}

export function LeadDetailPage({
  lead,
  onBack,
  onEdit,
  onUpdateStatus,
  onUpdateOwner,
  onPauseAutomation,
  onResumeAutomation,
  onMarkOptedOut,
  onAddActivity,
}: LeadDetailPageProps) {
  const [activityType, setActivityType] = useState<ActivityType>('note');
  const [channel, setChannel] = useState<ActivityChannel>('Internal');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [optOutOpen, setOptOutOpen] = useState(false);

  const canContact = canSetStatusContacted(lead);
  const overdue = isFollowUpOverdue(lead);
  const meta = extractLeadMeta(lead);

  const handleStatusChange = async (newStatus: LeadStatus) => {
    setStatusError(null);
    if (lead.optedOut && newStatus !== 'Opted Out') {
      setStatusError(
        'Opted-out leads have status and consent locked. Re-opt-in is required before changing status.'
      );
      return;
    }
    if (newStatus === 'Opted Out') {
      setOptOutOpen(true);
      return;
    }
    if (newStatus === 'Contacted' && !canContact) {
      setStatusError(
        'A lead cannot be marked as Contacted until the first outbound message has been sent.'
      );
      return;
    }
    setActionLoading(true);
    try {
      await onUpdateStatus(lead.id, newStatus);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to update status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleActivitySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!summary.trim()) {
      setFormError('Please enter a short summary for this activity.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddActivity(lead.id, {
        type: activityType,
        channel,
        summary: summary.trim(),
        content: content.trim() || undefined,
      });
      setSummary('');
      setContent('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to log activity.');
    } finally {
      setSubmitting(false);
    }
  };

  const getActivityIcon = (type: ActivityType) => {
    switch (type) {
      case 'outbound_message':
        return (
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#BDD3E4] bg-biz-blue text-biz-blue-ink">
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        );
      case 'inbound_reply':
        return (
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#CEC4E8] bg-biz-lavender text-biz-lavender-ink">
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        );
      case 'status_change':
      case 'assignment_change':
      case 'consent_change':
        return (
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D9CCB8] bg-biz-beige text-biz-beige-ink">
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        );
      case 'automation_change':
        return (
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-biz-border bg-biz-bg text-biz-charcoal">
            <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        );
      case 'note':
      default:
        return (
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EDD98A] bg-biz-yellow-soft text-[#6B540A]">
            <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        );
    }
  };

  const sortedActivities = [...lead.activities].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-biz-border bg-white px-3 py-2 text-sm font-medium text-biz-charcoal hover:bg-biz-bg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Leads
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(lead.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-biz-border bg-white px-3.5 py-2 text-sm font-medium text-biz-charcoal hover:bg-biz-bg"
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit Lead
          </button>

          {!lead.optedOut &&
            (lead.followUpActive ? (
              <button
                type="button"
                disabled={actionLoading}
                onClick={async () => {
                  setActionLoading(true);
                  try {
                    await onPauseAutomation(lead.id);
                  } finally {
                    setActionLoading(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9CCB8] bg-biz-beige px-3.5 py-2 text-sm font-semibold text-biz-beige-ink hover:bg-[#e7dccb] disabled:opacity-60"
              >
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                Pause Automation
              </button>
            ) : (
              <button
                type="button"
                disabled={actionLoading}
                onClick={async () => {
                  setActionLoading(true);
                  try {
                    await onResumeAutomation(lead.id);
                  } finally {
                    setActionLoading(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-biz-yellow px-3.5 py-2 text-sm font-semibold text-biz-charcoal hover:bg-biz-yellow-hover disabled:opacity-60"
              >
                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                Resume Automation
              </button>
            ))}

          {!lead.optedOut && (
            <button
              type="button"
              onClick={() => setOptOutOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-biz-charcoal px-3.5 py-2 text-sm font-semibold text-white hover:bg-black"
            >
              <Ban className="h-4 w-4 text-biz-yellow" aria-hidden="true" />
              Mark Opted Out
            </button>
          )}
        </div>
      </div>

      {/* Opted-Out Banner */}
      {lead.optedOut && (
        <div className="flex items-start gap-3 rounded-xl border border-[#292929] bg-[#292929] p-4 text-white">
          <Ban className="mt-0.5 h-5 w-5 shrink-0 text-biz-yellow" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">This lead has opted out</p>
            <p className="mt-0.5 text-xs text-white/80">
              Follow-up automation is blocked and both email and WhatsApp consent flags have been
              revoked. Do not dispatch outbound sequences.
            </p>
          </div>
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Contact, Controls, Automation & Consent */}
        <div className="space-y-6 lg:col-span-5">
          {/* Contact & Source Info Card */}
          <section className="rounded-xl border border-biz-border bg-white p-6 shadow-card">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-biz-yellow text-sm font-bold text-biz-charcoal">
                {getInitials(lead.name)}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-bold text-biz-charcoal">{lead.name}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <StatusBadge status={lead.status} size="md" />
                  <span className="rounded-md border border-biz-border bg-biz-bg px-2 py-0.5 text-xs font-medium text-biz-charcoal">
                    Source: {lead.source}
                  </span>
                </div>
              </div>
            </div>

            <dl className="mt-6 space-y-3 border-t border-biz-border pt-5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-biz-charcoal-muted">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Email
                </dt>
                <dd className="truncate font-medium text-biz-charcoal">
                  <a href={`mailto:${lead.email}`} className="hover:underline">
                    {lead.email}
                  </a>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-biz-charcoal-muted">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  Phone
                </dt>
                <dd className="font-medium text-biz-charcoal">
                  <a href={`tel:${lead.phone}`} className="hover:underline">
                    {lead.phone}
                  </a>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-biz-charcoal-muted">Company</dt>
                <dd className="text-xs font-medium text-biz-charcoal">
                  {meta.company || '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-biz-charcoal-muted">Requested Service</dt>
                <dd className="text-xs font-medium text-biz-charcoal">
                  {meta.service || '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-biz-charcoal-muted">Captured</dt>
                <dd className="text-xs font-medium text-biz-charcoal">
                  {formatDateTime(lead.createdAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-biz-charcoal-muted">Last Inbound</dt>
                <dd className="text-xs font-medium text-biz-charcoal">
                  {lead.lastInboundAt ? formatDateTime(lead.lastInboundAt) : 'None yet'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-biz-charcoal-muted">Last Outbound</dt>
                <dd className="text-xs font-medium text-biz-charcoal">
                  {lead.lastOutboundAt ? formatDateTime(lead.lastOutboundAt) : 'No message sent yet'}
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-lg border border-biz-border bg-biz-bg p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-biz-charcoal-muted">
                Initial Inquiry Message
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-biz-charcoal">
                {lead.message || 'No initial message recorded.'}
              </p>
            </div>
          </section>

          {/* Status & Owner Controls */}
          <section className="rounded-xl border border-biz-border bg-white p-6 shadow-card">
            <h3 className="text-sm font-semibold text-biz-charcoal">Status & Assignment</h3>
            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="detail-status"
                  className="mb-1.5 block text-xs font-medium text-biz-charcoal-muted"
                >
                  Lead Status
                </label>
                <select
                  id="detail-status"
                  value={lead.status}
                  disabled={lead.optedOut || actionLoading}
                  onChange={(e) => handleStatusChange(e.target.value as LeadStatus)}
                  className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none disabled:cursor-not-allowed disabled:bg-biz-bg/60 disabled:opacity-75"
                >
                  {LEAD_STATUSES.map((st) => (
                    <option key={st} value={st} disabled={st === 'Contacted' && !canContact}>
                      {st}
                      {st === 'Contacted' && !canContact ? ' (send first message first)' : ''}
                    </option>
                  ))}
                </select>
                {lead.optedOut && (
                  <p className="mt-1.5 text-xs text-biz-charcoal-muted">
                    Status is locked because this lead has opted out of communications.
                  </p>
                )}
                {!canContact && !lead.optedOut && (
                  <p className="mt-1.5 text-xs text-biz-charcoal-muted">
                    Rule: Lead cannot be marked <strong>Contacted</strong> until the first outbound
                    message is sent.
                  </p>
                )}
                {statusError && (
                  <div
                    role="alert"
                    className="mt-2 flex items-start gap-2 rounded-lg border border-[#E2CECE] bg-[#FDF8F8] p-2.5 text-xs text-[#6E3B3B]"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{statusError}</span>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="detail-owner"
                  className="mb-1.5 block text-xs font-medium text-biz-charcoal-muted"
                >
                  Assigned Owner
                </label>
                <select
                  id="detail-owner"
                  value={lead.assignedTo}
                  onChange={(e) => onUpdateOwner(lead.id, e.target.value)}
                  className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
                >
                  {LEAD_OWNERS.map((owner) => (
                    <option key={owner} value={owner}>
                      {owner}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Automation & Consent State */}
          <section className="rounded-xl border border-biz-border bg-white p-6 shadow-card">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-biz-charcoal" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-biz-charcoal">
                Automation & Consent State
              </h3>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-biz-border bg-biz-bg/60 p-3.5">
                <div>
                  <div className="text-xs font-semibold text-biz-charcoal">Follow-up Automation</div>
                  <div className="mt-0.5 text-xs text-biz-charcoal-muted">
                    Managed by n8n workflow
                  </div>
                </div>
                <AutomationBadge active={lead.followUpActive} optedOut={lead.optedOut} />
              </div>

              <div className="rounded-lg border border-biz-border bg-biz-bg/60 p-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-biz-charcoal">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  Next Follow-up
                </div>
                {lead.optedOut ? (
                  <p className="text-xs text-biz-charcoal-muted">Cancelled (lead opted out).</p>
                ) : !lead.followUpActive ? (
                  <p className="text-xs text-biz-charcoal-muted">
                    On hold while automation is paused.
                  </p>
                ) : lead.nextFollowUpAt ? (
                  <p
                    className={`text-sm font-medium ${
                      overdue ? 'text-[#8B3A3A]' : 'text-biz-charcoal'
                    }`}
                  >
                    {overdue ? 'Overdue · ' : ''}
                    {formatDateTime(lead.nextFollowUpAt)} ({formatRelativeTime(lead.nextFollowUpAt)})
                  </p>
                ) : (
                  <p className="text-xs text-biz-charcoal-muted">No follow-up scheduled.</p>
                )}
              </div>

              <div className="rounded-lg border border-biz-border bg-biz-bg/60 p-3.5">
                <div className="mb-2 text-xs font-semibold text-biz-charcoal">Channel Consent</div>
                <ConsentPills
                  emailConsent={lead.emailConsent}
                  whatsappConsent={lead.whatsappConsent}
                  optedOut={lead.optedOut}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Activity Composer + Timeline */}
        <div className="space-y-6 lg:col-span-7">
          {/* Activity Logger */}
          <section className="rounded-xl border border-biz-border bg-white p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-biz-charcoal">
                  Log Activity
                </h3>
                <p className="mt-0.5 text-xs text-biz-charcoal-muted">
                  Record an internal note, outbound message, or inbound reply.
                </p>
              </div>
            </div>

            <form onSubmit={handleActivitySubmit} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="act-type"
                    className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
                  >
                    Activity Type
                  </label>
                  <select
                    id="act-type"
                    value={activityType}
                    onChange={(e) => {
                      const val = e.target.value as ActivityType;
                      setActivityType(val);
                      if (val === 'note') setChannel('Internal');
                      else if (channel === 'Internal') setChannel('Email');
                    }}
                    className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
                  >
                    <option value="note">Internal Note</option>
                    <option value="outbound_message">Log Outbound Message</option>
                    <option value="inbound_reply">Log Inbound Reply</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="act-channel"
                    className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
                  >
                    Channel
                  </label>
                  <select
                    id="act-channel"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as ActivityChannel)}
                    className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
                  >
                    <option value="Internal">Internal</option>
                    <option value="Email">Email</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Social">Social</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="act-summary"
                  className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
                >
                  Summary
                </label>
                <input
                  id="act-summary"
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="e.g., Called to confirm requirements, or intro email sent"
                  className="w-full rounded-lg border border-biz-border bg-biz-bg/40 px-3 py-2 text-sm text-biz-charcoal placeholder:text-biz-charcoal-muted focus:border-biz-charcoal focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="act-content"
                  className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
                >
                  Details (optional)
                </label>
                <textarea
                  id="act-content"
                  rows={2}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Add context, reply excerpt, or follow-up notes..."
                  className="w-full rounded-lg border border-biz-border bg-biz-bg/40 px-3 py-2 text-sm text-biz-charcoal placeholder:text-biz-charcoal-muted focus:border-biz-charcoal focus:bg-white focus:outline-none"
                />
              </div>

              {formError && <p className="text-xs font-medium text-[#8B3A3A]">{formError}</p>}

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-biz-charcoal-muted">
                  {activityType === 'outbound_message'
                    ? 'Tip: Logging an outbound message unlocks the Contacted status.'
                    : 'Saved to the lead activity timeline.'}
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-biz-yellow px-4 py-2 text-sm font-semibold text-biz-charcoal hover:bg-biz-yellow-hover disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Saving...' : 'Add Activity'}
                </button>
              </div>
            </form>
          </section>

          {/* Activity Timeline */}
          <section className="rounded-xl border border-biz-border bg-white p-6 shadow-card">
            <div className="flex items-center justify-between gap-2 border-b border-biz-border pb-4">
              <div>
                <h3 className="text-base font-semibold text-biz-charcoal">Activity Timeline</h3>
                <p className="mt-0.5 text-xs text-biz-charcoal-muted">
                  Sent messages, replies, notes, consent updates, and status changes.
                </p>
              </div>
            </div>

            {sortedActivities.length === 0 ? (
              <div className="py-10 text-center text-sm text-biz-charcoal-muted">
                No activities recorded yet.
              </div>
            ) : (
              <ol className="mt-6 space-y-6">
                {sortedActivities.map((act, idx) => (
                  <li key={act.id} className="relative flex gap-3.5">
                    {idx !== sortedActivities.length - 1 && (
                      <span
                        className="absolute left-4 top-9 -bottom-6 w-px bg-biz-border"
                        aria-hidden="true"
                      />
                    )}
                    <div className="relative z-10 shrink-0">{getActivityIcon(act.type)}</div>
                    <div className="min-w-0 flex-1 rounded-lg border border-biz-border bg-biz-bg/40 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-biz-charcoal">
                            {act.summary}
                          </span>
                          <span className="rounded border border-biz-border bg-white px-1.5 py-0.5 text-[10px] font-medium text-biz-charcoal-muted">
                            {act.channel}
                          </span>
                        </div>
                        <span className="text-xs text-biz-charcoal-muted">
                          {formatRelativeTime(act.createdAt)}
                        </span>
                      </div>

                      {act.content && (
                        <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-biz-charcoal">
                          {act.content}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-biz-charcoal-muted">
                        <span>By {act.actor}</span>
                        <span>
                          {formatDateTime(act.createdAt)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={optOutOpen}
        title={`Mark ${lead.name} as Opted Out?`}
        description="This immediately stops follow-up automation, revokes email and WhatsApp consent flags, and records an Opted Out status change in the timeline."
        confirmLabel="Mark Opted Out"
        onConfirm={async () => {
          setOptOutOpen(false);
          await onMarkOptedOut(lead.id);
        }}
        onCancel={() => setOptOutOpen(false)}
      />
    </div>
  );
}
