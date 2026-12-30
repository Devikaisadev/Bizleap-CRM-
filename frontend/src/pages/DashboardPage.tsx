import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart2,
  Building2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  TrendingUp,
} from 'lucide-react';
import { DashboardMetrics, LEAD_STATUSES, Lead, LeadStatus } from '../types/lead';
import {
  formatRelativeTime,
  getInitials,
  isFollowUpDueSoon,
} from '../utils/leadHelpers';
import {
  AdminProfileSettings,
  CurrencyCode,
  MetaAdsSettings,
  formatCurrencyAmount,
} from '../utils/workspaceSettings';
import { MetaAdsBrandIcon } from '../components/BrandIcons';
import { StatusBadge } from '../components/StatusBadge';

interface DashboardPageProps {
  leads: Lead[];
  metrics: DashboardMetrics | null;
  metaAdsSettings: MetaAdsSettings;
  adminProfile: AdminProfileSettings;
  onSaveMetaAdsSettings: (next: MetaAdsSettings) => void;
  onSaveAdminProfile: (next: AdminProfileSettings) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onViewLead: (leadId: string) => void;
  onFilterByStatus: (status: LeadStatus) => void;
  onNavigateToLeads: () => void;
  onPauseAutomation: (leadId: string) => void;
}

type SummaryTimeframe = 'month' | 'all';
type GraphMode = '7d' | 'source' | 'status';

function formatSourceLabel(source: string): string {
  const t = source.trim();
  if (!t) return 'Direct';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function isCurrentMonth(iso: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

export function DashboardPage({
  leads,
  metrics,
  metaAdsSettings,
  adminProfile,
  onSaveMetaAdsSettings,
  onSaveAdminProfile,
  loading = false,
  error = null,
  onRetry,
  onViewLead,
  onFilterByStatus,
  onNavigateToLeads,
}: DashboardPageProps) {
  const [summaryTimeframe, setSummaryTimeframe] = useState<SummaryTimeframe>('month');
  const [graphMode, setGraphMode] = useState<GraphMode>('7d');
  const [editingProfile, setEditingProfile] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState(adminProfile.phone);
  const [emailDraft, setEmailDraft] = useState(adminProfile.email);
  const [locationDraft, setLocationDraft] = useState(adminProfile.location);
  const [orgDraft, setOrgDraft] = useState(adminProfile.organization);
  const [editingSpend, setEditingSpend] = useState(false);
  const [spendDraft, setSpendDraft] = useState<string>(String(metaAdsSettings.amountSpent));
  const [budgetDraft, setBudgetDraft] = useState<string>(String(metaAdsSettings.monthlyBudget));
  const [currencyDraft, setCurrencyDraft] = useState<CurrencyCode>(metaAdsSettings.currency);
  const [campaignDraft, setCampaignDraft] = useState<string>(metaAdsSettings.activeCampaign);

  const countsByStatus = LEAD_STATUSES.reduce(
    (acc, status) => {
      acc[status] = metrics?.countsByStatus?.[status] ?? 0;
      return acc;
    },
    {} as Record<LeadStatus, number>
  );

  const totalLeads = metrics?.totalLeads ?? leads.length;
  const contactedLeadsCount = countsByStatus.Contacted;
  const convertedCount = countsByStatus.Converted;
  const activeAutomationCount = metrics?.activeAutomationCount ?? 0;

  // Interactive My Summary metrics based on timeframe
  const summaryLeads = useMemo(
    () => (summaryTimeframe === 'month' ? leads.filter((l) => isCurrentMonth(l.createdAt)) : leads),
    [leads, summaryTimeframe]
  );

  const interestedCount =
    summaryTimeframe === 'all'
      ? countsByStatus.Interested
      : summaryLeads.filter((l) => l.status === 'Interested').length;

  const followUpPendingCount =
    summaryTimeframe === 'all'
      ? metrics?.followUpsDueSoonCount ?? leads.filter((l) => isFollowUpDueSoon(l, 72)).length
      : summaryLeads.filter((l) => isFollowUpDueSoon(l, 72)).length;

  const recentEnquiriesCount =
    summaryTimeframe === 'all' ? totalLeads : summaryLeads.length;

  const openProfileEditor = () => {
    setPhoneDraft(adminProfile.phone);
    setEmailDraft(adminProfile.email);
    setLocationDraft(adminProfile.location);
    setOrgDraft(adminProfile.organization);
    setEditingProfile((v) => !v);
  };

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveAdminProfile({
      phone: phoneDraft,
      email: emailDraft,
      location: locationDraft,
      organization: orgDraft,
    });
    setEditingProfile(false);
  };

  // 7-day lead inflow graph points
  const dailySeries = useMemo(() => {
    const today = new Date();
    const buckets: Array<{ key: string; label: string; count: number }> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      buckets.push({ key, label, count: 0 });
    }
    const indexByKey = new Map(buckets.map((b, idx) => [b.key, idx]));
    for (const lead of leads) {
      const d = new Date(lead.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const idx = indexByKey.get(key);
      if (idx !== undefined) {
        buckets[idx].count += 1;
      }
    }
    return buckets;
  }, [leads]);

  const sourceSeries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lead of leads) {
      const label = formatSourceLabel(lead.source);
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [leads]);

  const statusSeries = useMemo(
    () =>
      LEAD_STATUSES.map((st) => ({
        label: st,
        count: countsByStatus[st] ?? 0,
      })).filter((item) => item.count > 0 || ['Interested', 'Contacted', 'Responded', 'Converted'].includes(item.label)),
    [countsByStatus]
  );

  // Meta Ads Attribution from real Supabase leads
  const metaStats = useMemo(() => {
    const instagramLeads = leads.filter((l) => l.source.toLowerCase().includes('instagram'));
    const facebookLeads = leads.filter(
      (l) =>
        l.source.toLowerCase().includes('facebook') ||
        l.source.toLowerCase().includes('meta')
    );
    const metaIds = new Set([...instagramLeads, ...facebookLeads].map((l) => l.id));
    const allMetaLeads = leads
      .filter((l) => metaIds.has(l.id))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const metaCount = allMetaLeads.length;
    const cpl =
      metaAdsSettings.amountSpent > 0 && metaCount > 0
        ? metaAdsSettings.amountSpent / metaCount
        : null;
    const budgetPct =
      metaAdsSettings.monthlyBudget > 0
        ? Math.min(100, Math.round((metaAdsSettings.amountSpent / metaAdsSettings.monthlyBudget) * 100))
        : 0;

    return {
      instagramCount: instagramLeads.length,
      facebookCount: facebookLeads.length,
      metaCount,
      allMetaLeads,
      cpl,
      budgetPct,
    };
  }, [leads, metaAdsSettings]);

  const openSpendEditor = () => {
    setSpendDraft(String(metaAdsSettings.amountSpent));
    setBudgetDraft(String(metaAdsSettings.monthlyBudget));
    setCurrencyDraft(metaAdsSettings.currency);
    setCampaignDraft(metaAdsSettings.activeCampaign);
    setEditingSpend((v) => !v);
  };

  const handleSpendSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveMetaAdsSettings({
      amountSpent: Math.max(0, Number(spendDraft) || 0),
      monthlyBudget: Math.max(0, Number(budgetDraft) || 0),
      currency: currencyDraft,
      activeCampaign: campaignDraft.trim() || 'Meta Lead Generation',
      updatedAt: new Date().toISOString(),
    });
    setEditingSpend(false);
  };

  if (loading && !metrics) {
    return (
      <div className="grid gap-5 lg:grid-cols-12" aria-busy="true" aria-label="Loading dashboard">
        <div className="space-y-5 lg:col-span-8">
          <div className="h-56 animate-pulse rounded-3xl bg-white p-6 shadow-card" />
          <div className="h-44 animate-pulse rounded-3xl bg-white p-5 shadow-card" />
          <div className="h-60 animate-pulse rounded-3xl bg-white p-5 shadow-card" />
        </div>
        <div className="lg:col-span-4">
          <div className="h-[520px] animate-pulse rounded-3xl bg-white p-5 shadow-card" />
        </div>
      </div>
    );
  }

  if (error && !metrics) {
    return (
      <div
        role="alert"
        className="rounded-3xl border border-[#F1B4B9] bg-[#FDF0F1] p-8 text-center shadow-card"
      >
        <p className="text-sm font-semibold text-[#742C34]">Unable to load dashboard data</p>
        <p className="mt-1 text-xs text-[#742C34]/80">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-xl bg-[#122022] px-4 py-2 text-xs font-semibold text-[#DAF4AA] hover:bg-[#1B2F32]"
          >
            Try Again
          </button>
        )}
      </div>
    );
  }

  const activeBars =
    graphMode === '7d'
      ? dailySeries
      : graphMode === 'source'
        ? sourceSeries
        : statusSeries;

  const maxBarValue = Math.max(1, ...activeBars.map((b) => b.count));

  const barColors = ['#DAF4AA', '#96D8D0', '#F1B4B9', '#122022', '#DAF4AA', '#96D8D0', '#122022', '#F1B4B9'];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-12">
      {/* Central Dashboard Column */}
      <div className="space-y-5 lg:col-span-8">
        {/* Page Heading */}
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-[#122022]">
          My Activity
        </h1>

        {/* Overview Card (Replaces Fred Jhonson placeholder with BizLeap symbol logo only) */}
        <section
          aria-label="Workspace overview"
          className="rounded-3xl border border-[#E5E9EE] bg-white p-6 shadow-card"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            {/* BizLeap Symbol Only Logo */}
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#242424] p-2.5 shadow-sm">
              <img
                src="/favicon.png"
                alt="BizLeap Symbol"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#122022]">BizLeap Admin</h2>
                  <p className="text-xs text-[#5F6B6D]">
                    Lead Pipeline Workspace · {activeAutomationCount} active automation
                    {activeAutomationCount === 1 ? '' : 's'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openProfileEditor}
                  title="Edit Contact Details"
                  aria-label="Edit Contact Details"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F6F7] text-[#122022] transition-colors hover:bg-[#96D8D0]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* 2x2 Mobile, Email, Location, Organization Grid */}
              {editingProfile ? (
                <form
                  onSubmit={handleProfileSubmit}
                  className="mt-4 grid gap-2.5 rounded-2xl border border-[#E5E9EE] bg-[#F7FAFA] p-3 sm:grid-cols-2"
                >
                  <input
                    type="text"
                    value={phoneDraft}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    placeholder="Mobile number (e.g. +91 98765 43210)"
                    aria-label="Mobile number"
                    className="rounded-xl border border-[#DDE4E6] bg-white px-2.5 py-1.5 text-xs text-[#122022] focus:border-[#122022] focus:outline-none"
                  />
                  <input
                    type="email"
                    value={emailDraft}
                    onChange={(e) => setEmailDraft(e.target.value)}
                    placeholder="Email address"
                    aria-label="Email address"
                    className="rounded-xl border border-[#DDE4E6] bg-white px-2.5 py-1.5 text-xs text-[#122022] focus:border-[#122022] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={locationDraft}
                    onChange={(e) => setLocationDraft(e.target.value)}
                    placeholder="Location"
                    aria-label="Location"
                    className="rounded-xl border border-[#DDE4E6] bg-white px-2.5 py-1.5 text-xs text-[#122022] focus:border-[#122022] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={orgDraft}
                    onChange={(e) => setOrgDraft(e.target.value)}
                    placeholder="Organization"
                    aria-label="Organization"
                    className="rounded-xl border border-[#DDE4E6] bg-white px-2.5 py-1.5 text-xs text-[#122022] focus:border-[#122022] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2 sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => setEditingProfile(false)}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-[#5F6B6D] hover:bg-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#122022] px-3 py-1 text-[11px] font-semibold text-[#DAF4AA] hover:bg-[#1B2F32]"
                    >
                      Save
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-4 grid gap-x-6 gap-y-2 text-xs text-[#4B585A] sm:grid-cols-2">
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-[#7D8A8D]" aria-hidden="true" />
                    <span>{adminProfile.phone || 'Add mobile number'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-[#7D8A8D]" aria-hidden="true" />
                    <span className="truncate">{adminProfile.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#7D8A8D]" aria-hidden="true" />
                    <span>{adminProfile.location}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Building2 className="h-3.5 w-3.5 text-[#7D8A8D]" aria-hidden="true" />
                    <span>{adminProfile.organization}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3-Column Metrics + Unified 3-Segment Progress Bar */}
          <div className="mt-6 pt-1">
            <div className="grid grid-cols-3 gap-4">
              <button
                type="button"
                onClick={onNavigateToLeads}
                className="group text-left"
              >
                <div className="text-xs text-[#5F6B6D] group-hover:text-[#122022]">Total Leads</div>
                <div className="mt-1 text-xl font-bold text-[#122022]">{totalLeads}</div>
              </button>

              <button
                type="button"
                onClick={() => onFilterByStatus('Contacted')}
                className="group text-left"
              >
                <div className="text-xs text-[#5F6B6D] group-hover:text-[#122022]">
                  Contacted Leads
                </div>
                <div className="mt-1 text-xl font-bold text-[#122022]">{contactedLeadsCount}</div>
              </button>

              <button
                type="button"
                onClick={() => onFilterByStatus('Converted')}
                className="group text-left"
              >
                <div className="text-xs text-[#5F6B6D] group-hover:text-[#122022]">
                  Converted Leads
                </div>
                <div className="mt-1 text-xl font-bold text-[#122022]">{convertedCount}</div>
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-1">
              <div className="h-1.5 rounded-full bg-[#F1B4B9]" />
              <div className="h-1.5 rounded-full bg-[#96D8D0]" />
              <div className="h-1.5 rounded-full bg-[#DAF4AA]" />
            </div>
          </div>
        </section>

        {/* My Summary Container Card */}
        <section
          aria-label="My Summary"
          className="rounded-3xl border border-[#E5E9EE] bg-white/95 p-5 shadow-card"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#122022]">My Summary</h2>
            <select
              aria-label="Summary timeframe"
              value={summaryTimeframe}
              onChange={(e) => setSummaryTimeframe(e.target.value as SummaryTimeframe)}
              className="rounded-full border border-[#E5E9EE] bg-white px-3 py-1 text-xs font-medium text-[#122022] focus:outline-none"
            >
              <option value="month">This Month</option>
              <option value="all">All Time</option>
            </select>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
            {/* Card 1: Light Lime #DAF4AA */}
            <button
              type="button"
              onClick={() => onFilterByStatus('Interested')}
              className="flex min-h-[116px] flex-col justify-between rounded-2xl bg-[#DAF4AA] p-4 text-left text-[#122022] transition-transform hover:-translate-y-0.5"
            >
              <span className="text-[13px] font-semibold leading-snug">
                Interested
                <br />
                Leads
              </span>
              <div className="pt-3 text-left text-3xl font-bold leading-none tracking-tight text-[#122022]">
                {interestedCount}
              </div>
            </button>

            {/* Card 2: Soft Turquoise #96D8D0 */}
            <button
              type="button"
              onClick={onNavigateToLeads}
              className="flex min-h-[116px] flex-col justify-between rounded-2xl bg-[#96D8D0] p-4 text-left text-[#122022] transition-transform hover:-translate-y-0.5"
            >
              <span className="text-[13px] font-semibold leading-snug">
                Follow-up
                <br />
                Pending
              </span>
              <div className="pt-3 text-left text-3xl font-bold leading-none tracking-tight text-[#122022]">
                {followUpPendingCount}
              </div>
            </button>

            {/* Card 3: Soft Pink #F1B4B9 */}
            <button
              type="button"
              onClick={onNavigateToLeads}
              className="flex min-h-[116px] flex-col justify-between rounded-2xl bg-[#F1B4B9] p-4 text-left text-[#122022] transition-transform hover:-translate-y-0.5"
            >
              <span className="text-[13px] font-semibold leading-snug">
                Recent
                <br />
                Enquiries
              </span>
              <div className="pt-3 text-left text-3xl font-bold leading-none tracking-tight text-[#122022]">
                {recentEnquiriesCount}
              </div>
            </button>
          </div>
        </section>

        {/* Lead Analytics Graph Card (Replaces New Leads section) */}
        <section
          aria-label="Lead Analytics Graph"
          className="rounded-3xl border border-[#E5E9EE] bg-white/95 p-5 shadow-card"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#DAF4AA] text-[#122022]">
                <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h2 className="text-base font-bold text-[#122022]">
                Lead Growth &amp; Distribution
              </h2>
            </div>

            <div className="flex items-center gap-1 rounded-full border border-[#E5E9EE] bg-[#F7FAFA] p-1">
              <button
                type="button"
                onClick={() => setGraphMode('7d')}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  graphMode === '7d'
                    ? 'bg-[#122022] text-white'
                    : 'text-[#5F6B6D] hover:text-[#122022]'
                }`}
              >
                Last 7 Days
              </button>
              <button
                type="button"
                onClick={() => setGraphMode('source')}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  graphMode === 'source'
                    ? 'bg-[#122022] text-white'
                    : 'text-[#5F6B6D] hover:text-[#122022]'
                }`}
              >
                By Source
              </button>
              <button
                type="button"
                onClick={() => setGraphMode('status')}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  graphMode === 'status'
                    ? 'bg-[#122022] text-white'
                    : 'text-[#5F6B6D] hover:text-[#122022]'
                }`}
              >
                By Status
              </button>
            </div>
          </div>

          {activeBars.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D5DCE0] bg-[#F7FAFA] py-10 text-center text-xs text-[#5F6B6D]">
              No lead data in Supabase yet for this view.
            </div>
          ) : (
            <div className="rounded-2xl border border-[#EEF2F4] bg-[#F9FBFC] p-4">
              {/* Crisp Vertical Bar Chart from Real Supabase Leads */}
              <div className="flex h-44 items-end justify-between gap-2 sm:gap-3">
                {activeBars.map((bar, idx) => {
                  const pct = Math.max(8, Math.round((bar.count / maxBarValue) * 100));
                  const barColor = barColors[idx % barColors.length];
                  const isDark = barColor === '#122022';
                  return (
                    <div
                      key={bar.label}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                    >
                      <span className="text-[11px] font-bold text-[#122022]">{bar.count}</span>
                      <div className="flex h-28 w-full max-w-[44px] items-end rounded-xl bg-[#EEF2F4]/70 p-1">
                        <div
                          style={{
                            height: `${bar.count === 0 ? 8 : pct}%`,
                            backgroundColor: barColor,
                          }}
                          title={`${bar.label}: ${bar.count} lead${bar.count === 1 ? '' : 's'}`}
                          className={`w-full rounded-lg transition-all duration-300 ${
                            isDark ? 'shadow-sm' : ''
                          }`}
                        />
                      </div>
                      <span className="max-w-full truncate text-[10px] font-medium text-[#5F6B6D]">
                        {bar.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E9EE] pt-3 text-[11px] text-[#5F6B6D]">
                <span>
                  {graphMode === '7d'
                    ? 'Daily lead inflows recorded over the last 7 days'
                    : graphMode === 'source'
                      ? 'Top lead acquisition sources from Supabase'
                      : 'Active pipeline breakdown by CRM status'}
                </span>
                <span className="font-semibold text-[#122022]">{totalLeads} total leads</span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Meta Ads Spending (Replaces Now online + Live Feed) */}
      <aside className="lg:col-span-4" aria-label="Meta Ads Spending">
        <section className="rounded-3xl border border-[#E5E9EE] bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0081FB] text-white">
                <MetaAdsBrandIcon className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold text-[#122022]">Meta Ads Spending</h2>
            </div>

            <button
              type="button"
              onClick={openSpendEditor}
              title="Configure Meta Ads Spend"
              aria-label="Configure Meta Ads Spend"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F4F6F7] text-[#122022] transition-colors hover:bg-[#DAF4AA]"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Featured Dark Spend Summary Card (mirrors top featured card in reference) */}
          <div className="rounded-2xl bg-[#122022] p-4 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#0081FB]/25 px-2.5 py-0.5 text-[10px] font-semibold text-[#96D8D0]">
                {metaAdsSettings.activeCampaign}
              </span>
              <span className="text-[10px] text-white/65">
                {metaAdsSettings.monthlyBudget > 0 ? `${metaStats.budgetPct}% used` : 'Budget unset'}
              </span>
            </div>

            <div className="mt-4">
              <div className="text-[11px] text-white/70">Monthly Ad Spend</div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold tracking-tight text-white">
                  {formatCurrencyAmount(metaAdsSettings.amountSpent, metaAdsSettings.currency)}
                </span>
                {metaAdsSettings.monthlyBudget > 0 && (
                  <span className="text-[11px] text-white/70">
                    of {formatCurrencyAmount(metaAdsSettings.monthlyBudget, metaAdsSettings.currency)}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1">
              <div className="h-1.5 rounded-full bg-[#DAF4AA]" />
              <div className="h-1.5 rounded-full bg-[#96D8D0]" />
              <div className="h-1.5 rounded-full bg-[#F1B4B9]" />
            </div>

            {metaAdsSettings.amountSpent === 0 && !editingSpend && (
              <button
                type="button"
                onClick={openSpendEditor}
                className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#DAF4AA] px-3 py-1 text-[11px] font-semibold text-[#122022] hover:bg-[#CBEB8E]"
              >
                Set Monthly Spend
              </button>
            )}
          </div>

          {/* Inline Spend Configuration Form */}
          {editingSpend && (
            <form
              onSubmit={handleSpendSubmit}
              className="mt-3 space-y-2.5 rounded-2xl border border-[#E5E9EE] bg-[#F7FAFA] p-3.5"
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#5F6B6D]">
                    Amount Spent
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={spendDraft}
                    onChange={(e) => setSpendDraft(e.target.value)}
                    className="w-full rounded-xl border border-[#DDE4E6] bg-white px-2.5 py-1.5 text-xs text-[#122022] focus:border-[#122022] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#5F6B6D]">
                    Monthly Budget
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={budgetDraft}
                    onChange={(e) => setBudgetDraft(e.target.value)}
                    className="w-full rounded-xl border border-[#DDE4E6] bg-white px-2.5 py-1.5 text-xs text-[#122022] focus:border-[#122022] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#5F6B6D]">
                    Currency
                  </label>
                  <select
                    value={currencyDraft}
                    onChange={(e) => setCurrencyDraft(e.target.value as CurrencyCode)}
                    className="w-full rounded-xl border border-[#DDE4E6] bg-white px-2.5 py-1.5 text-xs text-[#122022] focus:border-[#122022] focus:outline-none"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#5F6B6D]">
                    Campaign Label
                  </label>
                  <input
                    type="text"
                    value={campaignDraft}
                    onChange={(e) => setCampaignDraft(e.target.value)}
                    className="w-full rounded-xl border border-[#DDE4E6] bg-white px-2.5 py-1.5 text-xs text-[#122022] focus:border-[#122022] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingSpend(false)}
                  className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-[#5F6B6D] hover:bg-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#122022] px-3 py-1 text-[11px] font-semibold text-[#DAF4AA] hover:bg-[#1B2F32]"
                >
                  Save Spend
                </button>
              </div>
            </form>
          )}

          {/* Compact Attribution Rows below Featured Card */}
          <div className="mt-4 space-y-3">
            {/* Row 1: Meta Leads + CPL */}
            <div className="flex items-center justify-between rounded-2xl border border-[#E5E9EE] bg-[#F7FAFA] p-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#122022] shadow-sm">
                  <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#122022]">
                    {metaStats.metaCount} Meta Lead{metaStats.metaCount === 1 ? '' : 's'}
                  </div>
                  <div className="text-[11px] text-[#5F6B6D]">
                    {metaStats.cpl !== null
                      ? `CPL: ${formatCurrencyAmount(metaStats.cpl, metaAdsSettings.currency)}`
                      : 'Cost per lead: —'}
                  </div>
                </div>
              </div>
              <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#122022]">
                Live DB
              </span>
            </div>

            {/* Row 2: Instagram Attribution */}
            <div className="flex items-center justify-between rounded-2xl border border-[#E5E9EE] bg-[#F7FAFA] p-3">
              <div>
                <div className="text-xs font-bold text-[#122022]">Instagram Ads</div>
                <div className="text-[11px] text-[#5F6B6D]">Captured leads in pipeline</div>
              </div>
              <span className="rounded-full bg-[#DAF4AA] px-3 py-1 text-xs font-bold text-[#122022]">
                {metaStats.instagramCount}
              </span>
            </div>

            {/* Row 3: Facebook / Meta Attribution */}
            <div className="flex items-center justify-between rounded-2xl border border-[#E5E9EE] bg-[#F7FAFA] p-3">
              <div>
                <div className="text-xs font-bold text-[#122022]">Facebook Ads</div>
                <div className="text-[11px] text-[#5F6B6D]">Captured leads in pipeline</div>
              </div>
              <span className="rounded-full bg-[#96D8D0] px-3 py-1 text-xs font-bold text-[#122022]">
                {metaStats.facebookCount}
              </span>
            </div>

            {/* Recent Meta-Attributed Leads from Supabase */}
            {metaStats.allMetaLeads.length > 0 ? (
              <div className="space-y-2 pt-1">
                <div className="px-1 text-[11px] font-semibold text-[#5F6B6D]">
                  Recent Meta Leads
                </div>
                {metaStats.allMetaLeads.slice(0, 2).map((lead) => (
                  <div
                    key={lead.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5E9EE] bg-white p-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#122022] text-[10px] font-bold text-[#DAF4AA]">
                        {getInitials(lead.name)}
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onViewLead(lead.id)}
                          className="block truncate text-xs font-bold text-[#122022] hover:underline"
                        >
                          {lead.name}
                        </button>
                        <div className="truncate text-[10px] text-[#5F6B6D]">
                          {formatSourceLabel(lead.source)} · {formatRelativeTime(lead.createdAt)}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <StatusBadge status={lead.status} />
                      <button
                        type="button"
                        onClick={() => onViewLead(lead.id)}
                        aria-label={`Open ${lead.name}`}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F4F6F7] text-[#122022] hover:bg-[#DAF4AA]"
                      >
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#DDE4E6] bg-[#F7FAFA]/60 px-3 py-4 text-center text-[11px] text-[#5F6B6D]">
                No Instagram or Facebook sourced leads recorded yet.
              </div>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
