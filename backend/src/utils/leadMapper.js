export const FRONTEND_TO_PRISMA_STATUS = {
  Interested: 'INTERESTED',
  Contacted: 'CONTACTED',
  Responded: 'RESPONDED',
  'Onboarding Requested': 'ONBOARDING_REQUESTED',
  Converted: 'CONVERTED',
  Lost: 'LOST',
  Paused: 'PAUSED',
  'Opted Out': 'OPTED_OUT',
};

export const PRISMA_TO_FRONTEND_STATUS = Object.fromEntries(
  Object.entries(FRONTEND_TO_PRISMA_STATUS).map(([k, v]) => [v, k])
);

export const FRONTEND_TO_PRISMA_ACTIVITY_TYPE = {
  outbound_message: 'OUTBOUND_MESSAGE',
  inbound_reply: 'INBOUND_REPLY',
  note: 'NOTE',
  status_change: 'STATUS_CHANGE',
  automation_change: 'AUTOMATION_CHANGE',
  assignment_change: 'ASSIGNMENT_CHANGE',
  consent_change: 'CONSENT_CHANGE',
};

export const PRISMA_TO_FRONTEND_ACTIVITY_TYPE = Object.fromEntries(
  Object.entries(FRONTEND_TO_PRISMA_ACTIVITY_TYPE).map(([k, v]) => [v, k])
);

export const FRONTEND_TO_PRISMA_CHANNEL = {
  Email: 'EMAIL',
  WhatsApp: 'WHATSAPP',
  System: 'SYSTEM',
  Internal: 'INTERNAL',
  Social: 'SOCIAL',
};

export const PRISMA_TO_FRONTEND_CHANNEL = Object.fromEntries(
  Object.entries(FRONTEND_TO_PRISMA_CHANNEL).map(([k, v]) => [v, k])
);

export function serializeActivity(act) {
  return {
    id: act.id,
    leadId: act.leadId,
    type: PRISMA_TO_FRONTEND_ACTIVITY_TYPE[act.type] || 'note',
    channel: PRISMA_TO_FRONTEND_CHANNEL[act.channel] || 'Internal',
    summary: act.summary,
    content: act.content ?? undefined,
    actor: act.actor,
    createdAt: act.createdAt.toISOString(),
    ...(act.metadata ? { metadata: act.metadata } : {}),
  };
}

export function serializeLead(lead) {
  const consent = lead.consent ?? {
    emailConsent: false,
    whatsappConsent: false,
    optedOut: false,
  };
  const automation = lead.automation ?? {
    followUpActive: false,
    nextFollowUpAt: null,
  };

  return {
    id: lead.id,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    source: lead.source,
    message: lead.message ?? '',
    status: PRISMA_TO_FRONTEND_STATUS[lead.status] || 'Interested',
    assignedTo: lead.assignedToName || lead.assignedTo?.name || 'Unassigned',
    emailConsent: Boolean(consent.emailConsent),
    whatsappConsent: Boolean(consent.whatsappConsent),
    optedOut: Boolean(consent.optedOut),
    followUpActive: Boolean(automation.followUpActive),
    lastInboundAt: lead.lastInboundAt ? lead.lastInboundAt.toISOString() : null,
    lastOutboundAt: lead.lastOutboundAt ? lead.lastOutboundAt.toISOString() : null,
    nextFollowUpAt: automation.nextFollowUpAt ? automation.nextFollowUpAt.toISOString() : null,
    createdAt: lead.createdAt.toISOString(),
    activities: Array.isArray(lead.activities)
      ? lead.activities.map(serializeActivity)
      : [],
  };
}

