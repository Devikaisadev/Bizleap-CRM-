import { FormEvent, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail, MessageCircle } from 'lucide-react';
import {
  CreateLeadInput,
  LEAD_OWNERS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  Lead,
  LeadStatus,
} from '../types/lead';
import { canSetStatusContacted } from '../utils/leadHelpers';

interface LeadFormPageProps {
  mode: 'create' | 'edit';
  initialLead?: Lead;
  onCancel: () => void;
  onSubmit: (data: CreateLeadInput) => Promise<void>;
}

interface FormErrors {
  name?: string;
  email?: string;
  phone?: string;
  source?: string;
  message?: string;
  status?: string;
  submit?: string;
}

export function LeadFormPage({ mode, initialLead, onCancel, onSubmit }: LeadFormPageProps) {
  const [name, setName] = useState(initialLead?.name || '');
  const [email, setEmail] = useState(initialLead?.email || '');
  const [phone, setPhone] = useState(initialLead?.phone || '');
  const [source, setSource] = useState(initialLead?.source || 'Website');
  const [message, setMessage] = useState(initialLead?.message || '');
  const [assignedTo, setAssignedTo] = useState(initialLead?.assignedTo || 'Unassigned');
  const [status, setStatus] = useState<LeadStatus>(initialLead?.status || 'Interested');
  const [emailConsent, setEmailConsent] = useState(initialLead?.emailConsent ?? true);
  const [whatsappConsent, setWhatsappConsent] = useState(initialLead?.whatsappConsent ?? false);

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const canBeContacted =
    mode === 'edit' && initialLead ? canSetStatusContacted(initialLead) : false;

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!name.trim()) next.name = 'Full name is required.';
    else if (name.trim().length < 2) next.name = 'Name must be at least 2 characters.';

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim()) next.email = 'Email address is required.';
    else if (!emailRegex.test(email.trim())) next.email = 'Enter a valid email address.';

    const digits = phone.replace(/\D/g, '');
    if (!phone.trim()) next.phone = 'Phone number is required.';
    else if (digits.length < 7) next.phone = 'Enter a valid phone number (at least 7 digits).';

    if (!source.trim()) next.source = 'Please select a lead source.';

    if (status === 'Contacted' && !canBeContacted) {
      next.status =
        'A lead cannot be marked as Contacted until the first outbound message has been sent.';
    }

    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        source,
        message: message.trim(),
        assignedTo,
        status,
        emailConsent: status === 'Opted Out' ? false : emailConsent,
        whatsappConsent: status === 'Opted Out' ? false : whatsappConsent,
      });
    } catch (err) {
      setErrors({
        submit: err instanceof Error ? err.message : 'Could not save lead. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-1.5 rounded-lg border border-biz-border bg-white px-3 py-2 text-sm font-medium text-biz-charcoal hover:bg-biz-bg"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back
      </button>

      <div className="rounded-xl border border-biz-border bg-white p-6 shadow-card sm:p-8">
        <div className="border-b border-biz-border pb-4">
          <h2 className="text-lg font-bold text-biz-charcoal">
            {mode === 'create' ? 'Add New Lead' : `Edit Lead: ${initialLead?.name}`}
          </h2>
          <p className="mt-1 text-xs text-biz-charcoal-muted">
            {mode === 'create'
              ? 'Add a new lead with contact details and channel consent preferences.'
              : 'Update contact details, ownership, status, and channel consent preferences.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
          {errors.submit && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-[#E2CECE] bg-[#FDF8F8] p-3.5 text-sm text-[#6E3B3B]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errors.submit}</span>
            </div>
          )}

          {/* Contact Information */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="lead-name" className="mb-1.5 block text-xs font-semibold text-biz-charcoal">
                Full Name <span className="text-[#8B3A3A]">*</span>
              </label>
              <input
                id="lead-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'lead-name-error' : undefined}
                placeholder="e.g., Jordan Lee"
                className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-biz-charcoal focus:outline-none ${
                  errors.name
                    ? 'border-[#B85C5C] bg-[#FDF8F8]'
                    : 'border-biz-border bg-white focus:border-biz-charcoal'
                }`}
              />
              {errors.name && (
                <p id="lead-name-error" className="mt-1 text-xs font-medium text-[#8B3A3A]">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="lead-email" className="mb-1.5 block text-xs font-semibold text-biz-charcoal">
                Email Address <span className="text-[#8B3A3A]">*</span>
              </label>
              <input
                id="lead-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'lead-email-error' : undefined}
                placeholder="jordan@company.com"
                className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-biz-charcoal focus:outline-none ${
                  errors.email
                    ? 'border-[#B85C5C] bg-[#FDF8F8]'
                    : 'border-biz-border bg-white focus:border-biz-charcoal'
                }`}
              />
              {errors.email && (
                <p id="lead-email-error" className="mt-1 text-xs font-medium text-[#8B3A3A]">
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="lead-phone" className="mb-1.5 block text-xs font-semibold text-biz-charcoal">
                Phone / WhatsApp <span className="text-[#8B3A3A]">*</span>
              </label>
              <input
                id="lead-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'lead-phone-error' : undefined}
                placeholder="+1 (555) 123-4567"
                className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-biz-charcoal focus:outline-none ${
                  errors.phone
                    ? 'border-[#B85C5C] bg-[#FDF8F8]'
                    : 'border-biz-border bg-white focus:border-biz-charcoal'
                }`}
              />
              {errors.phone && (
                <p id="lead-phone-error" className="mt-1 text-xs font-medium text-[#8B3A3A]">
                  {errors.phone}
                </p>
              )}
            </div>
          </div>

          {/* Pipeline Fields */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="lead-source" className="mb-1.5 block text-xs font-semibold text-biz-charcoal">
                Source <span className="text-[#8B3A3A]">*</span>
              </label>
              <select
                id="lead-source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full rounded-lg border border-biz-border bg-white px-3 py-2.5 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
              >
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lead-owner" className="mb-1.5 block text-xs font-semibold text-biz-charcoal">
                Owner
              </label>
              <select
                id="lead-owner"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full rounded-lg border border-biz-border bg-white px-3 py-2.5 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
              >
                {LEAD_OWNERS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lead-status" className="mb-1.5 block text-xs font-semibold text-biz-charcoal">
                Status
              </label>
              <select
                id="lead-status"
                value={status}
                disabled={mode === 'edit' && Boolean(initialLead?.optedOut)}
                onChange={(e) => {
                  const next = e.target.value as LeadStatus;
                  setStatus(next);
                  if (errors.status) setErrors((prev) => ({ ...prev, status: undefined }));
                  if (next === 'Opted Out') {
                    setEmailConsent(false);
                    setWhatsappConsent(false);
                  }
                }}
                aria-invalid={Boolean(errors.status)}
                aria-describedby={errors.status ? 'lead-status-error' : undefined}
                className={`w-full rounded-lg border px-3 py-2.5 text-sm text-biz-charcoal focus:outline-none disabled:cursor-not-allowed disabled:bg-biz-bg/60 disabled:opacity-75 ${
                  errors.status
                    ? 'border-[#B85C5C] bg-[#FDF8F8]'
                    : 'border-biz-border bg-white focus:border-biz-charcoal'
                }`}
              >
                {LEAD_STATUSES.map((st) => (
                  <option key={st} value={st} disabled={st === 'Contacted' && !canBeContacted}>
                    {st}
                    {st === 'Contacted' && !canBeContacted ? ' (after 1st msg)' : ''}
                  </option>
                ))}
              </select>
              {errors.status && (
                <p id="lead-status-error" className="mt-1 text-xs font-medium text-[#8B3A3A]">
                  {errors.status}
                </p>
              )}
            </div>
          </div>

          {!canBeContacted && (
            <p className="rounded-lg border border-[#EDD98A] bg-biz-yellow-soft px-3.5 py-2.5 text-xs text-[#6B540A]">
              <strong>Note:</strong> Leads are not treated as <strong>Contacted</strong> until the
              first outbound message has been sent.
            </p>
          )}

          {/* Inquiry Message */}
          <div>
            <label htmlFor="lead-message" className="mb-1.5 block text-xs font-semibold text-biz-charcoal">
              Lead Message / Context
            </label>
            <textarea
              id="lead-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What did the lead inquire about on your website or social platform?"
              className="w-full rounded-lg border border-biz-border bg-white px-3.5 py-2.5 text-sm text-biz-charcoal placeholder:text-biz-charcoal-muted focus:border-biz-charcoal focus:outline-none"
            />
          </div>

          {/* Separate Consent Checkboxes */}
          <fieldset className="rounded-xl border border-biz-border bg-biz-bg/60 p-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-biz-charcoal-muted">
              Communication Consent
            </legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-biz-border bg-white p-3.5 transition-colors hover:border-biz-charcoal/40">
                <input
                  type="checkbox"
                  checked={status === 'Opted Out' ? false : emailConsent}
                  disabled={status === 'Opted Out'}
                  onChange={(e) => setEmailConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-biz-border accent-biz-charcoal"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-biz-charcoal">
                    <Mail className="h-3.5 w-3.5 text-biz-blue-ink" aria-hidden="true" />
                    Email consent
                  </div>
                  <p className="mt-0.5 text-xs text-biz-charcoal-muted">
                    Lead agreed to receive email follow-ups and updates.
                  </p>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-biz-border bg-white p-3.5 transition-colors hover:border-biz-charcoal/40">
                <input
                  type="checkbox"
                  checked={status === 'Opted Out' ? false : whatsappConsent}
                  disabled={status === 'Opted Out'}
                  onChange={(e) => setWhatsappConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-biz-border accent-biz-charcoal"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-biz-charcoal">
                    <MessageCircle className="h-3.5 w-3.5 text-[#25543A]" aria-hidden="true" />
                    WhatsApp consent
                  </div>
                  <p className="mt-0.5 text-xs text-biz-charcoal-muted">
                    Lead opted in to WhatsApp messages and reminders.
                  </p>
                </div>
              </label>
            </div>
            {status === 'Opted Out' && (
              <p className="mt-2.5 text-xs font-medium text-[#6E3B3B]">
                Consent checkboxes are automatically disabled when status is Opted Out.
              </p>
            )}
          </fieldset>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-biz-border pt-5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-biz-border bg-white px-4 py-2.5 text-sm font-medium text-biz-charcoal hover:bg-biz-bg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-biz-yellow px-5 py-2.5 text-sm font-semibold text-biz-charcoal hover:bg-biz-yellow-hover disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Saving...' : mode === 'create' ? 'Create Lead' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
