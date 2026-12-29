import { z } from 'zod';

const LEAD_STATUS_VALUES = [
  'Interested',
  'Contacted',
  'Responded',
  'Onboarding Requested',
  'Converted',
  'Lost',
  'Paused',
  'Opted Out',
];

const ACTIVITY_TYPE_VALUES = ['outbound_message', 'inbound_reply', 'note'];
const ACTIVITY_CHANNEL_VALUES = ['Email', 'WhatsApp', 'System', 'Internal', 'Social'];

export const leadListQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum([...LEAD_STATUS_VALUES, 'All']).optional(),
  source: z.string().trim().optional(),
  owner: z.string().trim().optional(),
  dateRange: z.enum(['all', 'today', '7d', '30d', 'custom']).optional().default('all'),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
  sortBy: z
    .enum(['createdAt', 'lastActivity', 'nextFollowUpAt', 'name', 'status'])
    .optional()
    .default('lastActivity'),
  sortDir: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(1000).optional().default(8),
});

export const createLeadSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z
    .string()
    .trim()
    .refine((val) => val.replace(/\D/g, '').length >= 7, 'Valid phone number is required'),
  source: z.string().trim().min(1, 'Source is required').max(60),
  message: z.string().trim().max(2000).optional().default(''),
  assignedTo: z.string().trim().max(100).optional().default('Unassigned'),
  status: z.enum(LEAD_STATUS_VALUES).optional().default('Interested'),
  emailConsent: z.boolean().optional().default(false),
  whatsappConsent: z.boolean().optional().default(false),
  nextFollowUpAt: z.string().datetime().nullable().optional(),
});

export const updateLeadSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    phone: z
      .string()
      .trim()
      .refine((val) => val.replace(/\D/g, '').length >= 7, 'Valid phone number is required')
      .optional(),
    source: z.string().trim().min(1).max(60).optional(),
    message: z.string().trim().max(2000).optional(),
    assignedTo: z.string().trim().max(100).optional(),
    status: z.enum(LEAD_STATUS_VALUES).optional(),
    emailConsent: z.boolean().optional(),
    whatsappConsent: z.boolean().optional(),
    optedOut: z.boolean().optional(),
    followUpActive: z.boolean().optional(),
    nextFollowUpAt: z.string().datetime().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const createActivitySchema = z.object({
  type: z.enum(ACTIVITY_TYPE_VALUES),
  channel: z.enum(ACTIVITY_CHANNEL_VALUES),
  summary: z.string().trim().min(1, 'Summary is required').max(300),
  content: z.string().trim().max(4000).optional(),
  actor: z.string().trim().max(100).optional(),
});

