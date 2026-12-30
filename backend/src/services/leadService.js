import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';
import {
  FRONTEND_TO_PRISMA_ACTIVITY_TYPE,
  FRONTEND_TO_PRISMA_CHANNEL,
  FRONTEND_TO_PRISMA_STATUS,
  PRISMA_TO_FRONTEND_STATUS,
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

const STATUS_SORT_ORDER = {
  INTERESTED: 1,
  CONTACTED: 2,
  RESPONDED: 3,
  ONBOARDING_REQUESTED: 4,
  CONVERTED: 5,
  PAUSED: 6,
  LOST: 7,
  OPTED_OUT: 8,
};

const TX_OPTIONS = {
  maxWait: 15000,
  timeout: 30000,
};

function getLastActivityMs(lead) {
  let maxMs = lead.createdAt.getTime();
  if (lead.lastInboundAt) maxMs = Math.max(maxMs, lead.lastInboundAt.getTime());
  if (lead.lastOutboundAt) maxMs = Math.max(maxMs, lead.lastOutboundAt.getTime());
  if (Array.isArray(lead.activities) && lead.activities.length > 0) {
    maxMs = Math.max(maxMs, lead.activities[0].createdAt.getTime());
  }
  return maxMs;
}

function hasOutboundMessage(lead) {
  if (lead.lastOutboundAt) return true;
  return (
    Array.isArray(lead.activities) &&
    lead.activities.some((a) => a.type === 'OUTBOUND_MESSAGE')
  );
}

async function resolveOwnerUser(client, assignedToName) {
  if (!assignedToName || assignedToName === 'Unassigned') {
    return null;
  }
  return client.user.findFirst({
    where: {
      name: assignedToName,
      isActive: true,
      deletedAt: null,
    },
    select: { id: true, name: true },
  });
}

export const leadService = {
  async listLeads(query) {
    const where = {
      deletedAt: null,
    };

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { source: { contains: q, mode: 'insensitive' } },
        { message: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (query.status && query.status !== 'All') {
      where.status = FRONTEND_TO_PRISMA_STATUS[query.status];
    }

    if (query.source && query.source !== 'All') {
      where.source = query.source;
    }

    if (query.owner && query.owner !== 'All') {
      where.assignedToName = query.owner;
    }

    if (query.dateRange && query.dateRange !== 'all') {
      const now = Date.now();
      if (query.dateRange === 'today') {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        where.createdAt = { gte: start };
      } else if (query.dateRange === '7d') {
        where.createdAt = { gte: new Date(now - 7 * 86400000) };
      } else if (query.dateRange === '30d') {
        where.createdAt = { gte: new Date(now - 30 * 86400000) };
      } else if (query.dateRange === 'custom') {
        const createdAt = {};
        if (query.dateFrom) createdAt.gte = new Date(query.dateFrom);
        if (query.dateTo) {
          const to = new Date(query.dateTo);
          to.setHours(23, 59, 59, 999);
          createdAt.lte = to;
        }
        if (Object.keys(createdAt).length > 0) {
          where.createdAt = createdAt;
        }
      }
    }

    const rows = await prisma.lead.findMany({
      where,
      include: LEAD_INCLUDE,
    });

    const sortBy = query.sortBy || 'lastActivity';
    const multiplier = (query.sortDir || 'desc') === 'asc' ? 1 : -1;

    rows.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name) * multiplier;
        case 'status':
          return ((STATUS_SORT_ORDER[a.status] || 99) - (STATUS_SORT_ORDER[b.status] || 99)) * multiplier;
        case 'createdAt':
          return (a.createdAt.getTime() - b.createdAt.getTime()) * multiplier;
        case 'nextFollowUpAt': {
          const aTime = a.automation?.nextFollowUpAt?.getTime() ?? null;
          const bTime = b.automation?.nextFollowUpAt?.getTime() ?? null;
          if (aTime === null && bTime === null) return 0;
          if (aTime === null) return 1;
          if (bTime === null) return -1;
          return (aTime - bTime) * multiplier;
        }
        case 'lastActivity':
        default:
          return (getLastActivityMs(a) - getLastActivityMs(b)) * multiplier;
      }
    });

    const pageSize = Math.max(1, query.pageSize || 8);
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(1, query.page || 1), totalPages);
    const start = (page - 1) * pageSize;

    return {
      items: rows.slice(start, start + pageSize).map(serializeLead),
      total,
      page,
      pageSize,
      totalPages,
    };
  },

  async getLeadById(id) {
    const lead = await prisma.lead.findFirst({
      where: { id, deletedAt: null },
      include: LEAD_INCLUDE,
    });

    if (!lead) {
      throw new AppError('Lead not found.', 404, 'NOT_FOUND');
    }

    return serializeLead(lead);
  },

  async createLead(input, currentUser) {
    if (input.status === 'Contacted') {
      throw new AppError(
        'A lead cannot be marked as Contacted until the first outbound message has been sent.',
        422,
        'BUSINESS_RULE_VIOLATION'
      );
    }

    const prismaStatus = FRONTEND_TO_PRISMA_STATUS[input.status || 'Interested'];
    const isOptedOut = prismaStatus === 'OPTED_OUT';
    const isClosed =
      prismaStatus === 'CONVERTED' ||
      prismaStatus === 'LOST' ||
      prismaStatus === 'PAUSED' ||
      isOptedOut;

    const emailConsent = isOptedOut ? false : Boolean(input.emailConsent);
    const whatsappConsent = isOptedOut ? false : Boolean(input.whatsappConsent);
    const followUpActive = !isClosed;
    const nextFollowUpAt = isClosed
      ? null
      : input.nextFollowUpAt
        ? new Date(input.nextFollowUpAt)
        : new Date(Date.now() + 24 * 3600000);

    const actorName = currentUser?.name || 'CRM User';
    const actorUserId = currentUser?.id || null;
    const assignedToName = input.assignedTo || 'Unassigned';
    const ownerUser = await resolveOwnerUser(prisma, assignedToName);

    const created = await prisma.lead.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        source: input.source,
        message: input.message || '',
        status: prismaStatus,
        assignedToId: ownerUser?.id || null,
        assignedToName,
        consent: {
          create: {
            emailConsent,
            whatsappConsent,
            optedOut: isOptedOut,
            optedOutAt: isOptedOut ? new Date() : null,
          },
        },
        automation: {
          create: {
            followUpActive,
            nextFollowUpAt,
            pausedAt: prismaStatus === 'PAUSED' ? new Date() : null,
          },
        },
        activities: {
          create: {
            type: 'NOTE',
            channel: 'INTERNAL',
            summary: 'Lead added in CRM',
            content: `Captured from ${input.source}. Email consent: ${
              emailConsent ? 'Yes' : 'No'
            }, WhatsApp consent: ${whatsappConsent ? 'Yes' : 'No'}.`,
            actor: actorName,
            actorUserId,
          },
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: prismaStatus,
            changedById: actorUserId,
            changedByName: actorName,
            reason: 'Initial lead creation',
          },
        },
        ...(assignedToName !== 'Unassigned'
          ? {
              ownershipHistory: {
                create: {
                  fromOwner: null,
                  toOwner: assignedToName,
                  assignedById: actorUserId,
                  assignedByName: actorName,
                },
              },
            }
          : {}),
      },
      include: LEAD_INCLUDE,
    });

    return serializeLead(created);
  },

  async updateLead(id, input, currentUser) {
    const actorName = currentUser?.name || 'CRM User';
    const actorUserId = currentUser?.id || null;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.lead.findFirst({
        where: { id, deletedAt: null },
        include: LEAD_INCLUDE,
      });

      if (!existing) {
        throw new AppError('Lead not found.', 404, 'NOT_FOUND');
      }

      const existingOptedOut = Boolean(existing.consent?.optedOut);

      if (input.status === 'Contacted' && !hasOutboundMessage(existing)) {
        throw new AppError(
          'A lead cannot be marked as Contacted until the first outbound message has been sent.',
          422,
          'BUSINESS_RULE_VIOLATION'
        );
      }

      if (
        existingOptedOut &&
        input.optedOut !== false &&
        ((input.status !== undefined && input.status !== 'Opted Out') ||
          input.emailConsent === true ||
          input.whatsappConsent === true)
      ) {
        throw new AppError(
          'Opted-out leads have automation and channel consent locked. Re-opt-in is required before changing status or consent.',
          422,
          'BUSINESS_RULE_VIOLATION'
        );
      }

      const nextOptedOut =
        input.optedOut !== undefined
          ? input.optedOut
          : input.status === 'Opted Out'
            ? true
            : existingOptedOut;

      const nextPrismaStatus = nextOptedOut
        ? 'OPTED_OUT'
        : input.status
          ? FRONTEND_TO_PRISMA_STATUS[input.status]
          : existing.status;

      const nextEmailConsent = nextOptedOut
        ? false
        : input.emailConsent !== undefined
          ? input.emailConsent
          : Boolean(existing.consent?.emailConsent);

      const nextWhatsappConsent = nextOptedOut
        ? false
        : input.whatsappConsent !== undefined
          ? input.whatsappConsent
          : Boolean(existing.consent?.whatsappConsent);

      const isTerminal =
        nextOptedOut || nextPrismaStatus === 'CONVERTED' || nextPrismaStatus === 'LOST';

      const nextFollowUpActive = isTerminal
        ? false
        : input.followUpActive !== undefined
          ? input.followUpActive
          : nextPrismaStatus === 'PAUSED'
            ? false
            : Boolean(existing.automation?.followUpActive);

      const nextFollowUpAt = nextOptedOut
        ? null
        : input.nextFollowUpAt !== undefined
          ? input.nextFollowUpAt
            ? new Date(input.nextFollowUpAt)
            : null
          : existing.automation?.nextFollowUpAt ?? null;

      let nextAssignedToId = existing.assignedToId;
      let nextAssignedToName = existing.assignedToName;
      if (input.assignedTo !== undefined && input.assignedTo !== existing.assignedToName) {
        nextAssignedToName = input.assignedTo;
        const ownerUser = await resolveOwnerUser(tx, input.assignedTo);
        nextAssignedToId = ownerUser?.id || null;
      }

      const activityCreates = [];

      if (nextPrismaStatus !== existing.status) {
        const fromLabel = PRISMA_TO_FRONTEND_STATUS[existing.status];
        const toLabel = PRISMA_TO_FRONTEND_STATUS[nextPrismaStatus];

        activityCreates.push({
          type: 'STATUS_CHANGE',
          channel: 'SYSTEM',
          summary: `Status changed from ${fromLabel} to ${toLabel}`,
          content:
            nextPrismaStatus === 'OPTED_OUT'
              ? 'Follow-up automation stopped and consent revoked.'
              : null,
          actor: actorName,
          actorUserId,
          metadata: { fromStatus: fromLabel, toStatus: toLabel },
        });

        await tx.leadStatusHistory.create({
          data: {
            leadId: id,
            fromStatus: existing.status,
            toStatus: nextPrismaStatus,
            changedById: actorUserId,
            changedByName: actorName,
          },
        });
      }

      if (input.assignedTo !== undefined && input.assignedTo !== existing.assignedToName) {
        activityCreates.push({
          type: 'ASSIGNMENT_CHANGE',
          channel: 'SYSTEM',
          summary: `Owner changed from ${existing.assignedToName} to ${input.assignedTo}`,
          actor: actorName,
          actorUserId,
          metadata: { fromOwner: existing.assignedToName, toOwner: input.assignedTo },
        });

        await tx.leadOwnershipHistory.create({
          data: {
            leadId: id,
            fromOwner: existing.assignedToName,
            toOwner: input.assignedTo,
            assignedById: actorUserId,
            assignedByName: actorName,
          },
        });
      }

      if (
        !nextOptedOut &&
        (nextEmailConsent !== Boolean(existing.consent?.emailConsent) ||
          nextWhatsappConsent !== Boolean(existing.consent?.whatsappConsent))
      ) {
        activityCreates.push({
          type: 'CONSENT_CHANGE',
          channel: 'SYSTEM',
          summary: 'Communication consent preferences updated',
          content: `Email consent: ${nextEmailConsent ? 'Granted' : 'No'} · WhatsApp consent: ${
            nextWhatsappConsent ? 'Granted' : 'No'
          }`,
          actor: actorName,
          actorUserId,
        });
      }

      const saved = await tx.lead.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.email !== undefined ? { email: input.email } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.source !== undefined ? { source: input.source } : {}),
          ...(input.message !== undefined ? { message: input.message } : {}),
          status: nextPrismaStatus,
          assignedToId: nextAssignedToId,
          assignedToName: nextAssignedToName,
          consent: {
            upsert: {
              create: {
                emailConsent: nextEmailConsent,
                whatsappConsent: nextWhatsappConsent,
                optedOut: nextOptedOut,
                optedOutAt: nextOptedOut ? new Date() : null,
              },
              update: {
                emailConsent: nextEmailConsent,
                whatsappConsent: nextWhatsappConsent,
                optedOut: nextOptedOut,
                optedOutAt: nextOptedOut
                  ? existing.consent?.optedOutAt || new Date()
                  : null,
              },
            },
          },
          automation: {
            upsert: {
              create: {
                followUpActive: nextFollowUpActive,
                nextFollowUpAt,
                pausedAt: nextFollowUpActive ? null : new Date(),
              },
              update: {
                followUpActive: nextFollowUpActive,
                nextFollowUpAt,
                pausedAt: nextFollowUpActive ? null : new Date(),
              },
            },
          },
          ...(activityCreates.length > 0
            ? {
                activities: {
                  create: activityCreates,
                },
              }
            : {}),
        },
        include: LEAD_INCLUDE,
      });

      return saved;
    }, TX_OPTIONS);

    return serializeLead(updated);
  },

  async addLeadActivity(id, input, currentUser) {
    const actorName = input.actor || currentUser?.name || 'CRM User';
    const actorUserId = currentUser?.id || null;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.lead.findFirst({
        where: { id, deletedAt: null },
        include: LEAD_INCLUDE,
      });

      if (!existing) {
        throw new AppError('Lead not found.', 404, 'NOT_FOUND');
      }

      const now = new Date();
      const prismaType = FRONTEND_TO_PRISMA_ACTIVITY_TYPE[input.type];
      const prismaChannel = FRONTEND_TO_PRISMA_CHANNEL[input.channel];

      const leadUpdateData = {};
      const activitiesToCreate = [
        {
          type: prismaType,
          channel: prismaChannel,
          summary: input.summary,
          content: input.content || null,
          actor: actorName,
          actorUserId,
        },
      ];

      if (input.type === 'outbound_message') {
        leadUpdateData.lastOutboundAt = now;
        if (existing.status === 'INTERESTED') {
          leadUpdateData.status = 'CONTACTED';
          activitiesToCreate.push({
            type: 'STATUS_CHANGE',
            channel: 'SYSTEM',
            summary: 'Status automatically updated to Contacted',
            content: null,
            actor: 'System',
            actorUserId,
            metadata: { fromStatus: 'Interested', toStatus: 'Contacted' },
          });
          await tx.leadStatusHistory.create({
            data: {
              leadId: id,
              fromStatus: existing.status,
              toStatus: 'CONTACTED',
              changedById: actorUserId,
              changedByName: 'System',
              reason: 'Outbound message logged',
            },
          });
        }
      } else if (input.type === 'inbound_reply') {
        leadUpdateData.lastInboundAt = now;
        if (existing.status === 'INTERESTED' || existing.status === 'CONTACTED') {
          const fromLabel = PRISMA_TO_FRONTEND_STATUS[existing.status];
          leadUpdateData.status = 'RESPONDED';
          activitiesToCreate.push({
            type: 'STATUS_CHANGE',
            channel: 'SYSTEM',
            summary: `Status automatically updated from ${fromLabel} to Responded`,
            content: null,
            actor: 'System',
            actorUserId,
            metadata: { fromStatus: fromLabel, toStatus: 'Responded' },
          });
          await tx.leadStatusHistory.create({
            data: {
              leadId: id,
              fromStatus: existing.status,
              toStatus: 'RESPONDED',
              changedById: actorUserId,
              changedByName: 'System',
              reason: 'Inbound reply logged',
            },
          });
        }
      }

      return tx.lead.update({
        where: { id },
        data: {
          ...leadUpdateData,
          activities: {
            create: activitiesToCreate,
          },
        },
        include: LEAD_INCLUDE,
      });
    }, TX_OPTIONS);

    return serializeLead(updated);
  },

  async pauseAutomation(id, currentUser) {
    const actorName = currentUser?.name || 'CRM User';
    const actorUserId = currentUser?.id || null;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.lead.findFirst({
        where: { id, deletedAt: null },
        include: LEAD_INCLUDE,
      });

      if (!existing) {
        throw new AppError('Lead not found.', 404, 'NOT_FOUND');
      }

      if (existing.consent?.optedOut) {
        throw new AppError(
          'Automation is permanently disabled for opted-out leads.',
          422,
          'BUSINESS_RULE_VIOLATION'
        );
      }

      return tx.lead.update({
        where: { id },
        data: {
          automation: {
            upsert: {
              create: {
                followUpActive: false,
                pausedAt: new Date(),
              },
              update: {
                followUpActive: false,
                pausedAt: new Date(),
              },
            },
          },
          activities: {
            create: {
              type: 'AUTOMATION_CHANGE',
              channel: 'SYSTEM',
              summary: 'Follow-up automation paused',
              content:
                'Follow-up automation paused. Scheduled follow-ups will be skipped for this lead.',
              actor: actorName,
              actorUserId,
              metadata: { automationState: 'paused' },
            },
          },
        },
        include: LEAD_INCLUDE,
      });
    }, TX_OPTIONS);

    return serializeLead(updated);
  },

  async resumeAutomation(id, currentUser) {
    const actorName = currentUser?.name || 'CRM User';
    const actorUserId = currentUser?.id || null;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.lead.findFirst({
        where: { id, deletedAt: null },
        include: LEAD_INCLUDE,
      });

      if (!existing) {
        throw new AppError('Lead not found.', 404, 'NOT_FOUND');
      }

      if (existing.consent?.optedOut) {
        throw new AppError(
          'Cannot resume automation for a lead who has opted out.',
          422,
          'BUSINESS_RULE_VIOLATION'
        );
      }

      const nextStatus =
        existing.status === 'PAUSED'
          ? existing.lastOutboundAt
            ? 'CONTACTED'
            : 'INTERESTED'
          : existing.status;

      const nextFollowUpAt =
        existing.automation?.nextFollowUpAt || new Date(Date.now() + 24 * 3600000);

      if (nextStatus !== existing.status) {
        await tx.leadStatusHistory.create({
          data: {
            leadId: id,
            fromStatus: existing.status,
            toStatus: nextStatus,
            changedById: actorUserId,
            changedByName: actorName,
            reason: 'Automation resumed',
          },
        });
      }

      return tx.lead.update({
        where: { id },
        data: {
          status: nextStatus,
          automation: {
            upsert: {
              create: {
                followUpActive: true,
                nextFollowUpAt,
                pausedAt: null,
              },
              update: {
                followUpActive: true,
                nextFollowUpAt,
                pausedAt: null,
              },
            },
          },
          activities: {
            create: {
              type: 'AUTOMATION_CHANGE',
              channel: 'SYSTEM',
              summary: 'Follow-up automation resumed',
              content: 'Follow-up automation resumed. Next follow-up is active.',
              actor: actorName,
              actorUserId,
              metadata: { automationState: 'active' },
            },
          },
        },
        include: LEAD_INCLUDE,
      });
    }, TX_OPTIONS);

    return serializeLead(updated);
  },

  async deleteLead(id) {
    const existing = await prisma.lead.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });

    if (!existing) {
      throw new AppError('Lead not found.', 404, 'NOT_FOUND');
    }

    await prisma.lead.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        automation: {
          upsert: {
            create: {
              followUpActive: false,
              pausedAt: new Date(),
            },
            update: {
              followUpActive: false,
              pausedAt: new Date(),
            },
          },
        },
      },
    });

    return { deleted: true, id };
  },

  async getDashboardMetrics() {
    const leads = await prisma.lead.findMany({
      where: { deletedAt: null },
      include: {
        consent: true,
        automation: true,
      },
    });

    const countsByStatus = {
      Interested: 0,
      Contacted: 0,
      Responded: 0,
      'Onboarding Requested': 0,
      Converted: 0,
      Lost: 0,
      Paused: 0,
      'Opted Out': 0,
    };

    let activeAutomationCount = 0;
    let pausedCount = 0;
    let optedOutCount = 0;
    let followUpsDueSoonCount = 0;

    const within72h = Date.now() + 72 * 3600000;

    for (const lead of leads) {
      const label = PRISMA_TO_FRONTEND_STATUS[lead.status];
      if (label && countsByStatus[label] !== undefined) {
        countsByStatus[label] += 1;
      }

      const optedOut = Boolean(lead.consent?.optedOut);
      const followUpActive = Boolean(lead.automation?.followUpActive);

      if (optedOut) {
        optedOutCount += 1;
      } else if (followUpActive) {
        activeAutomationCount += 1;
      } else {
        pausedCount += 1;
      }

      if (
        followUpActive &&
        !optedOut &&
        lead.automation?.nextFollowUpAt &&
        lead.status !== 'CONVERTED' &&
        lead.status !== 'LOST' &&
        lead.status !== 'OPTED_OUT' &&
        lead.automation.nextFollowUpAt.getTime() <= within72h
      ) {
        followUpsDueSoonCount += 1;
      }
    }

    return {
      totalLeads: leads.length,
      countsByStatus,
      activeAutomationCount,
      pausedCount,
      optedOutCount,
      followUpsDueSoonCount,
    };
  },
};
