import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const STATUS_MAP = {
  new: 'INTERESTED',
  interested: 'INTERESTED',
  contacted: 'CONTACTED',
  responded: 'RESPONDED',
  'onboarding requested': 'ONBOARDING_REQUESTED',
  onboarding_requested: 'ONBOARDING_REQUESTED',
  converted: 'CONVERTED',
  lost: 'LOST',
  paused: 'PAUSED',
  'opted out': 'OPTED_OUT',
  opted_out: 'OPTED_OUT',
};

function mapChannel(rawChannel) {
  const normalized = (rawChannel || '').trim().toLowerCase();
  switch (normalized) {
    case 'email':
      return 'EMAIL';
    case 'whatsapp':
      return 'WHATSAPP';
    case 'social':
      return 'SOCIAL';
    case 'system':
      return 'SYSTEM';
    default:
      return 'INTERNAL';
  }
}

function formatSource(rawSource) {
  const s = (rawSource || '').trim();
  if (!s) return 'n8n';
  if (s.toLowerCase() === 'email') return 'Email';
  return s;
}

async function main() {
  // Ensure idempotent mapping table exists without modifying Prisma-managed tables
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.legacy_lead_migrations (
      legacy_id INTEGER PRIMARY KEY,
      lead_id TEXT NOT NULL,
      legacy_email TEXT,
      migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const legacyRows = await prisma.$queryRawUnsafe(
    'SELECT * FROM public.leads_legacy ORDER BY id ASC'
  );

  const summary = {
    legacyTotal: legacyRows.length,
    migrated: 0,
    skippedAlreadyMapped: 0,
    skippedDuplicates: 0,
    skippedInvalid: 0,
    failed: 0,
    details: [],
  };

  for (const row of legacyRows) {
    try {
      const existingMapping = await prisma.$queryRawUnsafe(
        'SELECT lead_id FROM public.legacy_lead_migrations WHERE legacy_id = $1',
        row.id
      );

      if (existingMapping.length > 0) {
        summary.skippedAlreadyMapped += 1;
        summary.details.push({
          legacyId: row.id,
          action: 'skipped_already_mapped',
          leadId: existingMapping[0].lead_id,
        });
        continue;
      }

      const rawStatus = (row.status || '').trim().toLowerCase();
      let mappedStatus = STATUS_MAP[rawStatus];
      if (!mappedStatus) {
        summary.skippedInvalid += 1;
        summary.details.push({
          legacyId: row.id,
          action: 'skipped_invalid_status',
          reason: `Unknown legacy status: "${row.status}"`,
        });
        continue;
      }

      const normalizedEmail = row.email ? row.email.trim().toLowerCase() : '';
      const displayName =
        row.contact_name?.trim() ||
        row.name?.trim() ||
        row.company_name?.trim() ||
        '';

      if (!displayName || !normalizedEmail) {
        summary.skippedInvalid += 1;
        summary.details.push({
          legacyId: row.id,
          action: 'skipped_missing_identity',
          reason: 'Missing both name/contact_name/company_name or email',
        });
        continue;
      }

      const existingLeadByEmail = await prisma.lead.findFirst({
        where: {
          email: { equals: normalizedEmail, mode: 'insensitive' },
          deletedAt: null,
        },
        select: { id: true },
      });

      if (existingLeadByEmail) {
        summary.skippedDuplicates += 1;
        summary.details.push({
          legacyId: row.id,
          action: 'skipped_duplicate_email',
          email: normalizedEmail,
          existingLeadId: existingLeadByEmail.id,
        });
        continue;
      }

      const outboundAt = row.outreach_sent_at
        ? new Date(row.outreach_sent_at)
        : row.contacted_at
          ? new Date(row.contacted_at)
          : null;

      let statusDowngradedReason = null;
      if (mappedStatus === 'CONTACTED' && !outboundAt) {
        mappedStatus = 'INTERESTED';
        statusDowngradedReason =
          'Legacy status was "contacted" without outreach_sent_at or contacted_at; mapped to Interested.';
      }

      const nextFollowUpAt = row.next_followup_at ? new Date(row.next_followup_at) : null;
      const isFutureFollowUp =
        nextFollowUpAt !== null && nextFollowUpAt.getTime() > Date.now();
      const isTerminal =
        mappedStatus === 'CONVERTED' ||
        mappedStatus === 'LOST' ||
        mappedStatus === 'OPTED_OUT' ||
        mappedStatus === 'PAUSED';
      const followUpActive = !isTerminal && isFutureFollowUp;

      const messageParts = [];
      if (row.company_name?.trim()) messageParts.push(`Company: ${row.company_name.trim()}`);
      if (row.service?.trim()) messageParts.push(`Service: ${row.service.trim()}`);
      if (row.message?.trim()) messageParts.push(row.message.trim());

      const channelEnum = mapChannel(row.channel);
      const createdAt = row.created_at ? new Date(row.created_at) : new Date();

      const legacyMetadata = {
        legacyId: row.id,
        legacyTable: 'public.leads_legacy',
        legacyStatus: row.status,
        ...(row.company_name ? { companyName: row.company_name } : {}),
        ...(row.service ? { service: row.service } : {}),
        ...(row.channel ? { channel: row.channel } : {}),
        ...(row.followup_step !== null && row.followup_step !== undefined
          ? { followupStep: row.followup_step }
          : {}),
      };

      const activities = [
        {
          type: 'NOTE',
          channel: 'SYSTEM',
          summary: `Migrated from legacy n8n table (legacy #${row.id})`,
          content: statusDowngradedReason || messageParts.join(' · ') || null,
          actor: 'Migration Script',
          createdAt,
          metadata: legacyMetadata,
        },
      ];

      if (outboundAt) {
        activities.push({
          type: 'OUTBOUND_MESSAGE',
          channel: channelEnum,
          summary: 'Historical outreach recorded from legacy n8n workflow',
          content: row.service ? `Service: ${row.service}` : null,
          actor: 'n8n Workflow (Legacy)',
          createdAt: outboundAt,
          metadata: legacyMetadata,
        });
      }

      const migratedLead = await prisma.$transaction(
        async (tx) => {
          const lead = await tx.lead.create({
            data: {
              name: displayName,
              email: normalizedEmail,
              phone: row.phone?.trim() || '',
              source: formatSource(row.source),
              message: messageParts.join(' · '),
              status: mappedStatus,
              assignedToName: 'Unassigned',
              lastOutboundAt: outboundAt,
              createdAt,
              consent: {
                create: {
                  emailConsent: false,
                  whatsappConsent: false,
                  optedOut: mappedStatus === 'OPTED_OUT',
                  optedOutAt: mappedStatus === 'OPTED_OUT' ? createdAt : null,
                },
              },
              automation: {
                create: {
                  followUpActive,
                  nextFollowUpAt: followUpActive ? nextFollowUpAt : null,
                  pausedAt: followUpActive ? null : createdAt,
                },
              },
              activities: {
                create: activities,
              },
              statusHistory: {
                create: {
                  fromStatus: null,
                  toStatus: mappedStatus,
                  changedByName: 'Migration Script',
                  reason: `Migrated from public.leads_legacy (id=${row.id}, legacy_status="${row.status}")`,
                  createdAt,
                },
              },
            },
          });

          await tx.$executeRawUnsafe(
            'INSERT INTO public.legacy_lead_migrations (legacy_id, lead_id, legacy_email) VALUES ($1, $2, $3)',
            row.id,
            lead.id,
            normalizedEmail
          );

          return lead;
        },
        { maxWait: 10000, timeout: 15000 }
      );

      summary.migrated += 1;
      summary.details.push({
        legacyId: row.id,
        action: 'migrated',
        leadId: migratedLead.id,
        email: normalizedEmail,
        status: mappedStatus,
      });
    } catch (err) {
      summary.failed += 1;
      summary.details.push({
        legacyId: row.id,
        action: 'failed',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  console.log(JSON.stringify(summary, null, 2));
}

main()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
