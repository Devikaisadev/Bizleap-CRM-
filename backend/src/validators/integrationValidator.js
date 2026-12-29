import { z } from 'zod';

const CHANNELS = ['Email', 'WhatsApp', 'Social', 'Internal', 'System'];

export const n8nLeadIngestSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    contactName: z.string().trim().max(120).optional(),
    companyName: z.string().trim().max(150).optional(),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    phone: z.string().trim().max(40).optional().default('Not provided'),
    service: z.string().trim().max(120).optional(),
    source: z.string().trim().min(1).max(60).optional().default('Gmail'),
    channel: z.enum(CHANNELS).optional().default('Email'),
    message: z.string().trim().max(3000).optional().default(''),
    assignedTo: z.string().trim().max(100).optional().default('Unassigned'),
    emailConsent: z.boolean().optional().default(false),
    whatsappConsent: z.boolean().optional().default(false),
    outboundSent: z.boolean().optional().default(false),
    outreachSentAt: z.string().datetime().optional(),
    outreachSummary: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) => Boolean(data.contactName || data.name || data.companyName),
    {
      message: 'At least one of contactName, name, or companyName is required',
      path: ['contactName'],
    }
  );
