import { prisma } from '../config/prisma.js';
import {
  FRONTEND_TO_PRISMA_CHANNEL,
  serializeLead,
} from '../utils/leadMapper.js';

const LEAD_INCLUDE = {
  consent: true,
  automation: true,
  assignedTo: {
    select: { id: true, name: true, email: true },
  },
  activities: {
    orderBy: { createdAt: 'desc' },
  },
};

const TX_OPTIONS = {
  maxWait: 10000,
  timeout: 15000,
};

function composeLeadMessage(input) {
  const parts = [];
  if (input.companyName) parts.push(`Company: ${input.companyName}`);
  if (input.service) parts.push(`Service: ${input.service}`);
  if (input.message) parts.push(input.message);
  return parts.join(' · ') || 'Inbound lead captured via n8n workflow.';
}

export const integrationService = {
  async ingestN8nLead(input) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const displayName =
      input.contactName?.trim() ||
      input.name?.trim() ||
      input.companyName?.trim() ||
      normalizedEmail.split('@')[0];

    const prismaChannel = FRONTEND_TO_PRISMA_CHANNEL[input.channel || 'Email'] || 'EMAIL';
    const hasOutbound = Boolean(input.outboundSent || input.outreachSentAt);
    const outreachDate = input.outreachSentAt ? new Date(input.outreachSentAt) : new Date();
    const composedMessage = composeLeadMessage(input);

    return prisma.$transaction(async (tx) => {
      const existing = await tx.lead.findFirst({
        where: {
          email: { equals: normalizedEmail, mode: 'insensitive' },
          deletedAt: null,
        },
        include: LEAD_INCLUDE,
      });

      if (existing) {
        const activitiesToCreate = [
          {
            type: 'NOTE',
            channel: prismaChannel,
            summary: `Duplicate n8n lead event ignored (${input.source})`,
            content: composedMessage,
            actor: 'n8n Automation',
            metadata: {
              deduplicated: true,
              source: input.source,
              channel: input.channel,
              ...(input.companyName ? { companyName: input.companyName } : {}),
              ...(input.service ? { service: input.service } : {}),
            },
          },
        ];

        const updateData = {};
        if (hasOutbound && existing.status === 'INTERESTED' && !existing.consent?.optedOut) {
          updateData.status = 'CONTACTED';
          updateData.lastOutboundAt = outreachDate;
          activitiesToCreate.push({
            type: 'OUTBOUND_MESSAGE',
            channel: prismaChannel,
            summary: input.outreachSummary || 'Initial outreach sent via n8n',
            content: null,
            actor: 'n8n Automation',
          });
          await tx.leadStatusHistory.create({
            data: {
              leadId: existing.id,
              fromStatus: existing.status,
              toStatus: 'CONTACTED',
              changedByName: 'n8n Automation',
              reason: 'Outbound message recorded via n8n',
            },
          });
        }

        const updated = await tx.lead.update({
          where: { id: existing.id },
          data: {
            ...updateData,
            activities: {
              create: activitiesToCreate,
            },
          },
          include: LEAD_INCLUDE,
        });

        const serialized = serializeLead(updated);
        return {
          deduplicated: true,
          leadId: serialized.id,
          status: serialized.status,
          lead: serialized,
        };
      }

      const initialStatus = hasOutbound ? 'CONTACTED' : 'INTERESTED';
      const activities = [
        {
          type: 'NOTE',
          channel: prismaChannel,
          summary: `Lead captured via n8n (${input.source})`,
          content: composedMessage,
          actor: 'n8n Automation',
          metadata: {
            source: input.source,
            channel: input.channel,
            ...(input.companyName ? { companyName: input.companyName } : {}),
            ...(input.service ? { service: input.service } : {}),
          },
        },
      ];

      if (hasOutbound) {
        activities.push({
          type: 'OUTBOUND_MESSAGE',
          channel: prismaChannel,
          summary: input.outreachSummary || 'Initial outreach sent via n8n',
          content: null,
          actor: 'n8n Automation',
          createdAt: outreachDate,
        });
      }

      const created = await tx.lead.create({
        data: {
          name: displayName,
          email: normalizedEmail,
          phone: input.phone || 'Not provided',
          source: input.source || 'Gmail',
          message: composedMessage,
          status: initialStatus,
          assignedToName: input.assignedTo || 'Unassigned',
          lastOutboundAt: hasOutbound ? outreachDate : null,
          consent: {
            create: {
              emailConsent: Boolean(input.emailConsent),
              whatsappConsent: Boolean(input.whatsappConsent),
              optedOut: false,
            },
          },
          automation: {
            create: {
              followUpActive: true,
              nextFollowUpAt: new Date(Date.now() + 24 * 3600000),
            },
          },
          activities: {
            create: activities,
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: initialStatus,
              changedByName: 'n8n Automation',
              reason: 'Ingested via n8n integration endpoint',
            },
          },
        },
        include: LEAD_INCLUDE,
      });

      const serialized = serializeLead(created);
      return {
        deduplicated: false,
        leadId: serialized.id,
        status: serialized.status,
        lead: serialized,
      };
    }, TX_OPTIONS);
  },
};
