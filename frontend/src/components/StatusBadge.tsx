import { Ban, Mail, MessageCircle, PauseCircle, PlayCircle } from 'lucide-react';
import { STATUS_STYLE_MAP } from '../constants/leadStyles';
import { LeadStatus } from '../types/lead';

interface StatusBadgeProps {
  status: LeadStatus;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const style = STATUS_STYLE_MAP[status];
  const sizing = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${sizing} ${style.bg} ${style.text} ${style.border}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {status}
    </span>
  );
}

interface AutomationBadgeProps {
  active: boolean;
  optedOut: boolean;
}

export function AutomationBadge({ active, optedOut }: AutomationBadgeProps) {
  if (optedOut) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#292929] bg-[#292929]/5 px-2 py-0.5 text-xs font-medium text-biz-charcoal">
        <Ban className="h-3 w-3" aria-hidden="true" />
        Blocked
      </span>
    );
  }
  if (active) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#BED7C7] bg-[#E4EFE8] px-2 py-0.5 text-xs font-medium text-[#25543A]">
        <PlayCircle className="h-3 w-3" aria-hidden="true" />
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CF] bg-[#EFECE8] px-2 py-0.5 text-xs font-medium text-[#5C554C]">
      <PauseCircle className="h-3 w-3" aria-hidden="true" />
      Paused
    </span>
  );
}

interface ConsentPillsProps {
  emailConsent: boolean;
  whatsappConsent: boolean;
  optedOut: boolean;
  compact?: boolean;
}

export function ConsentPills({
  emailConsent,
  whatsappConsent,
  optedOut,
  compact = false,
}: ConsentPillsProps) {
  if (optedOut) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6E3B3B]">
        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
        Opted out (no consent)
      </span>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
          emailConsent
            ? 'border-[#BDD3E4] bg-biz-blue/70 text-biz-blue-ink'
            : 'border-biz-border bg-biz-bg text-biz-charcoal-muted line-through opacity-75'
        }`}
        title={emailConsent ? 'Email consent granted' : 'No email consent'}
      >
        <Mail className="h-3 w-3" aria-hidden="true" />
        {compact ? 'Email' : emailConsent ? 'Email: Yes' : 'Email: No'}
      </span>
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
          whatsappConsent
            ? 'border-[#BED7C7] bg-[#E4EFE8] text-[#25543A]'
            : 'border-biz-border bg-biz-bg text-biz-charcoal-muted line-through opacity-75'
        }`}
        title={whatsappConsent ? 'WhatsApp consent granted' : 'No WhatsApp consent'}
      >
        <MessageCircle className="h-3 w-3" aria-hidden="true" />
        {compact ? 'WA' : whatsappConsent ? 'WhatsApp: Yes' : 'WhatsApp: No'}
      </span>
    </div>
  );
}
