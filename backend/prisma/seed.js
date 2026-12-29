import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const hoursAgo = (h) => new Date(Date.now() - h * 3600000);
const hoursFromNow = (h) => new Date(Date.now() + h * 3600000);
const daysAgo = (d) => new Date(Date.now() - d * 86400000);
const daysFromNow = (d) => new Date(Date.now() + d * 86400000);

async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin@12345', 12);
  const agentPasswordHash = await bcrypt.hash('Agent@12345', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@bizleap.in' },
    update: {},
    create: {
      name: 'BizLeap Admin',
      email: 'admin@bizleap.in',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  const maya = await prisma.user.upsert({
    where: { email: 'maya@bizleap.in' },
    update: {},
    create: {
      name: 'Maya Patel',
      email: 'maya@bizleap.in',
      passwordHash: agentPasswordHash,
      role: 'MANAGER',
    },
  });

  const daniel = await prisma.user.upsert({
    where: { email: 'daniel@bizleap.in' },
    update: {},
    create: {
      name: 'Daniel Brooks',
      email: 'daniel@bizleap.in',
      passwordHash: agentPasswordHash,
      role: 'AGENT',
    },
  });

  const existingLeadsCount = await prisma.lead.count();
  if (existingLeadsCount > 0) {
    console.log(`Seed skipped: ${existingLeadsCount} leads already present.`);
    return;
  }

  // Sample development leads (clearly separated from production)
  await prisma.lead.create({
    data: {
      name: 'Hannah Lindqvist',
      email: 'hannah@northstarstudio.co',
      phone: '+1 (415) 555-0192',
      source: 'Website',
      message: 'Interested in automating client onboarding and weekly follow-ups.',
      status: 'ONBOARDING_REQUESTED',
      assignedToId: maya.id,
      assignedToName: maya.name,
      lastInboundAt: hoursAgo(3),
      lastOutboundAt: hoursAgo(18),
      createdAt: daysAgo(6),
      consent: {
        create: {
          emailConsent: true,
          whatsappConsent: true,
          optedOut: false,
        },
      },
      automation: {
        create: {
          followUpActive: true,
          nextFollowUpAt: hoursFromNow(5),
        },
      },
      activities: {
        create: [
          {
            type: 'NOTE',
            channel: 'INTERNAL',
            summary: 'Sample seed lead captured from website form',
            actor: admin.name,
            actorUserId: admin.id,
            createdAt: daysAgo(6),
          },
          {
            type: 'OUTBOUND_MESSAGE',
            channel: 'EMAIL',
            summary: 'Outbound: Pricing & workflow overview',
            content: 'Hi Hannah, thanks for reaching out to BizLeap.',
            actor: maya.name,
            actorUserId: maya.id,
            createdAt: hoursAgo(18),
          },
          {
            type: 'INBOUND_REPLY',
            channel: 'WHATSAPP',
            summary: 'Reply: Requested onboarding call',
            content: 'Looks great! Could we schedule the onboarding kickoff next week?',
            actor: 'Hannah Lindqvist',
            createdAt: hoursAgo(3),
          },
        ],
      },
      statusHistory: {
        create: [
          {
            fromStatus: null,
            toStatus: 'INTERESTED',
            changedById: admin.id,
            changedByName: admin.name,
            createdAt: daysAgo(6),
          },
          {
            fromStatus: 'INTERESTED',
            toStatus: 'ONBOARDING_REQUESTED',
            changedById: maya.id,
            changedByName: maya.name,
            createdAt: hoursAgo(2),
          },
        ],
      },
      ownershipHistory: {
        create: {
          fromOwner: null,
          toOwner: maya.name,
          assignedById: admin.id,
          assignedByName: admin.name,
        },
      },
    },
  });

  await prisma.lead.create({
    data: {
      name: 'Priya Nair',
      email: 'priya.nair@vervehealth.io',
      phone: '+1 (312) 555-0134',
      source: 'Instagram',
      message: 'DM inquiry about WhatsApp lead reminders for clinic consultations.',
      status: 'INTERESTED',
      assignedToId: daniel.id,
      assignedToName: daniel.name,
      createdAt: hoursAgo(2),
      consent: {
        create: {
          emailConsent: true,
          whatsappConsent: false,
          optedOut: false,
        },
      },
      automation: {
        create: {
          followUpActive: true,
          nextFollowUpAt: daysFromNow(1),
        },
      },
      activities: {
        create: {
          type: 'NOTE',
          channel: 'INTERNAL',
          summary: 'Sample seed lead captured from Instagram',
          actor: admin.name,
          actorUserId: admin.id,
          createdAt: hoursAgo(2),
        },
      },
      statusHistory: {
        create: {
          fromStatus: null,
          toStatus: 'INTERESTED',
          changedById: admin.id,
          changedByName: admin.name,
          createdAt: hoursAgo(2),
        },
      },
      ownershipHistory: {
        create: {
          fromOwner: null,
          toOwner: daniel.name,
          assignedById: admin.id,
          assignedByName: admin.name,
        },
      },
    },
  });

  console.log('Seed completed: created sample users and leads.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
