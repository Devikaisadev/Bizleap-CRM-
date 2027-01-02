import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Filter,
  Mail,
  MoreVertical,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { STATUS_STYLE_MAP } from '../constants/leadStyles';
import {
  LEAD_OWNERS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  Lead,
  LeadListFilters,
  LeadStatus,
  PaginatedLeadsResponse,
} from '../types/lead';
import { leadService } from '../services/leadService';
import {
  canSetStatusContacted,
  extractLeadMeta,
  formatDateTime,
  formatRelativeTime,
  getInitials,
  getLastActivityTimestamp,
  isFollowUpOverdue,
} from '../utils/leadHelpers';
import { AutomationBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';

function formatSourceLabel(source: string): string {
  const trimmed = source.trim();
  if (!trimmed) return '—';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

interface LeadsPageProps {
  initialStatusFilter?: LeadStatus | 'All';
  initialSearch?: string;
  refreshToken: number;
  onViewLead: (leadId: string) => void;
  onEditLead: (leadId: string) => void;
  onCreateLead: () => void;
  onAssignOwner: (leadId: string, owner: string) => Promise<void>;
  onUpdateStatus: (leadId: string, status: LeadStatus) => Promise<void>;
  onPauseAutomation: (leadId: string) => Promise<void>;
  onResumeAutomation: (leadId: string) => Promise<void>;
  onMarkOptedOut: (leadId: string) => Promise<void>;
  onDeleteLead: (leadId: string) => Promise<void>;
}

export function LeadsPage({
  initialStatusFilter = 'All',
  initialSearch = '',
  refreshToken,
  onViewLead,
  onEditLead,
  onCreateLead,
  onAssignOwner,
  onUpdateStatus,
  onPauseAutomation,
  onResumeAutomation,
  onMarkOptedOut,
  onDeleteLead,
}: LeadsPageProps) {
  const [filters, setFilters] = useState<LeadListFilters>({
    search: initialSearch,
    status: initialStatusFilter,
    source: 'All',
    owner: 'All',
    dateRange: 'all',
    dateFrom: '',
    dateTo: '',
    sortBy: 'lastActivity',
    sortDir: 'desc',
    page: 1,
    pageSize: 8,
  });

  const [data, setData] = useState<PaginatedLeadsResponse>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 8,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [showFilters, setShowFilters] = useState(true);
  const [assignModalLead, setAssignModalLead] = useState<Lead | null>(null);
  const [selectedOwner, setSelectedOwner] = useState<string>('Unassigned');
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [optOutTarget, setOptOutTarget] = useState<Lead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [openMenuLeadId, setOpenMenuLeadId] = useState<string | null>(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      status: initialStatusFilter,
      page: 1,
    }));
  }, [initialStatusFilter]);

  useEffect(() => {
    if (initialSearch !== undefined) {
      setFilters((prev) => ({
        ...prev,
        search: initialSearch,
        page: 1,
      }));
    }
  }, [initialSearch]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    leadService
      .getLeads(filters)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load leads.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, refreshToken, retryCount]);

  useEffect(() => {
    if (!assignModalLead) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !assignSubmitting) setAssignModalLead(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [assignModalLead, assignSubmitting]);

  useEffect(() => {
    if (!openMenuLeadId) return;
    const handleClose = () => setOpenMenuLeadId(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuLeadId(null);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuLeadId]);

  const updateFilter = <K extends keyof LeadListFilters>(key: K, value: LeadListFilters[K]) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === 'page' ? (value as number) : 1,
    }));
  };

  const toggleSort = (field: NonNullable<LeadListFilters['sortBy']>) => {
    setFilters((prev) => {
      if (prev.sortBy === field) {
        return { ...prev, sortDir: prev.sortDir === 'asc' ? 'desc' : 'asc', page: 1 };
      }
      return { ...prev, sortBy: field, sortDir: field === 'name' ? 'asc' : 'desc', page: 1 };
    });
  };

  const clearAllFilters = () => {
    setFilters({
      search: '',
      status: 'All',
      source: 'All',
      owner: 'All',
      dateRange: 'all',
      dateFrom: '',
      dateTo: '',
      sortBy: 'lastActivity',
      sortDir: 'desc',
      page: 1,
      pageSize: filters.pageSize,
    });
  };

  const hasActiveFilters =
    Boolean(filters.search?.trim()) ||
    filters.status !== 'All' ||
    filters.source !== 'All' ||
    filters.owner !== 'All' ||
    filters.dateRange !== 'all';

  const renderSortIcon = (field: NonNullable<LeadListFilters['sortBy']>) => {
    if (filters.sortBy !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-biz-charcoal-muted/60" aria-hidden="true" />;
    }
    return filters.sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-biz-charcoal" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-biz-charcoal" aria-hidden="true" />
    );
  };

  const getAriaSort = (
    field: NonNullable<LeadListFilters['sortBy']>
  ): 'ascending' | 'descending' | 'none' => {
    if (filters.sortBy !== field) return 'none';
    return filters.sortDir === 'asc' ? 'ascending' : 'descending';
  };

  const handleOpenAssign = (lead: Lead) => {
    setAssignModalLead(lead);
    setSelectedOwner(lead.assignedTo);
  };

  const handleConfirmAssign = async () => {
    if (!assignModalLead) return;
    setAssignSubmitting(true);
    try {
      await onAssignOwner(assignModalLead.id, selectedOwner);
      setAssignModalLead(null);
    } finally {
      setAssignSubmitting(false);
    }
  };

  const handleConfirmOptOut = async () => {
    if (!optOutTarget) return;
    await onMarkOptedOut(optOutTarget.id);
    setOptOutTarget(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await onDeleteLead(deleteTarget.id);
    setDeleteTarget(null);
  };

  const handleRowStatusChange = async (lead: Lead, nextStatus: LeadStatus) => {
    if (nextStatus === lead.status) return;
    if (nextStatus === 'Opted Out') {
      setOptOutTarget(lead);
      return;
    }
    setStatusUpdatingId(lead.id);
    try {
      await onUpdateStatus(lead.id, nextStatus);
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const renderStatusSelect = (lead: Lead) => {
    const style = STATUS_STYLE_MAP[lead.status];
    const canContact = canSetStatusContacted(lead);
    const isLocked = lead.optedOut || statusUpdatingId === lead.id;

    return (
      <div className="relative inline-flex items-center">
        <span
          className={`pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full ${style.dot}`}
          aria-hidden="true"
        />
        <select
          aria-label={`Status for ${lead.name}`}
          value={lead.status}
          disabled={isLocked}
          onChange={(e) => handleRowStatusChange(lead, e.target.value as LeadStatus)}
          className={`appearance-none rounded-full border py-1 pl-6 pr-6 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-biz-charcoal/30 disabled:cursor-not-allowed disabled:opacity-80 ${style.bg} ${style.text} ${style.border}`}
        >
          {LEAD_STATUSES.map((st) => (
            <option
              key={st}
              value={st}
              disabled={st === 'Contacted' && !canContact}
              className="bg-white text-biz-charcoal"
            >
              {st}
              {st === 'Contacted' && !canContact ? ' (after 1st msg)' : ''}
            </option>
          ))}
        </select>
        <ChevronDown
          className={`pointer-events-none absolute right-2 h-3 w-3 ${style.text}`}
          aria-hidden="true"
        />
      </div>
    );
  };

  const startItem = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const endItem = Math.min(data.page * data.pageSize, data.total);

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="rounded-xl border border-biz-border bg-white p-4 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Search */}
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-biz-charcoal-muted"
              aria-hidden="true"
            />
            <label htmlFor="leads-search" className="sr-only">
              Search leads by name, email, phone, source, or message
            </label>
            <input
              id="leads-search"
              type="search"
              value={filters.search || ''}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search by name, email, phone, source, or message..."
              className="w-full rounded-lg border border-biz-border bg-biz-bg/60 py-2 pl-9 pr-3 text-sm text-biz-charcoal placeholder:text-biz-charcoal-muted focus:border-biz-charcoal focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-biz-border bg-white px-3 py-2 text-sm font-medium text-biz-charcoal hover:bg-biz-bg"
              aria-expanded={showFilters}
            >
              <Filter className="h-4 w-4" aria-hidden="true" />
              Filters
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-biz-charcoal-muted hover:bg-biz-bg hover:text-biz-charcoal"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Filter Controls */}
        {showFilters && (
          <div className="mt-4 grid gap-3 border-t border-biz-border pt-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="filter-status"
                className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
              >
                Status
              </label>
              <select
                id="filter-status"
                value={filters.status || 'All'}
                onChange={(e) => updateFilter('status', e.target.value as LeadStatus | 'All')}
                className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
              >
                <option value="All">All statuses</option>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-source"
                className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
              >
                Source
              </label>
              <select
                id="filter-source"
                value={filters.source || 'All'}
                onChange={(e) => updateFilter('source', e.target.value)}
                className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
              >
                <option value="All">All sources</option>
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-owner"
                className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
              >
                Owner
              </label>
              <select
                id="filter-owner"
                value={filters.owner || 'All'}
                onChange={(e) => updateFilter('owner', e.target.value)}
                className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
              >
                <option value="All">All owners</option>
                {LEAD_OWNERS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-date"
                className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
              >
                Captured Date
              </label>
              <select
                id="filter-date"
                value={filters.dateRange || 'all'}
                onChange={(e) =>
                  updateFilter('dateRange', e.target.value as LeadListFilters['dateRange'])
                }
                className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
              >
                <option value="all">All time</option>
                <option value="today">Today</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="custom">Custom range</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sort-by"
                className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
              >
                Sort By
              </label>
              <select
                id="sort-by"
                value={`${filters.sortBy}:${filters.sortDir}`}
                onChange={(e) => {
                  const [sortBy, sortDir] = e.target.value.split(':') as [
                    NonNullable<LeadListFilters['sortBy']>,
                    'asc' | 'desc',
                  ];
                  setFilters((prev) => ({ ...prev, sortBy, sortDir, page: 1 }));
                }}
                className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
              >
                <option value="lastActivity:desc">Last activity (newest)</option>
                <option value="lastActivity:asc">Last activity (oldest)</option>
                <option value="createdAt:desc">Created date (newest)</option>
                <option value="createdAt:asc">Created date (oldest)</option>
                <option value="nextFollowUpAt:asc">Next follow-up (soonest)</option>
                <option value="name:asc">Name (A–Z)</option>
                <option value="status:asc">Status (pipeline order)</option>
              </select>
            </div>

            {filters.dateRange === 'custom' && (
              <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-5">
                <div>
                  <label
                    htmlFor="date-from"
                    className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
                  >
                    From date
                  </label>
                  <input
                    id="date-from"
                    type="date"
                    value={filters.dateFrom || ''}
                    onChange={(e) => updateFilter('dateFrom', e.target.value)}
                    className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="date-to"
                    className="mb-1 block text-xs font-medium text-biz-charcoal-muted"
                  >
                    To date
                  </label>
                  <input
                    id="date-to"
                    type="date"
                    value={filters.dateTo || ''}
                    onChange={(e) => updateFilter('dateTo', e.target.value)}
                    className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Results Container */}
      <div className="rounded-xl border border-biz-border bg-white shadow-card">
        {/* Desktop Table */}
        <div className="hidden overflow-visible lg:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-biz-border bg-biz-bg/70 text-xs font-semibold uppercase tracking-wide text-biz-charcoal-muted">
                <th className="px-5 py-3.5" aria-sort={getAriaSort('name')}>
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-biz-charcoal"
                  >
                    Lead & Contact
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th className="px-4 py-3.5">Company & Service</th>
                <th className="px-4 py-3.5">Source</th>
                <th className="px-4 py-3.5" aria-sort={getAriaSort('status')}>
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-biz-charcoal"
                  >
                    Status
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="px-4 py-3.5">Owner</th>
                <th className="px-4 py-3.5" aria-sort={getAriaSort('lastActivity')}>
                  <button
                    type="button"
                    onClick={() => toggleSort('lastActivity')}
                    className="inline-flex items-center gap-1 hover:text-biz-charcoal"
                  >
                    Last Activity
                    {renderSortIcon('lastActivity')}
                  </button>
                </th>
                <th className="px-4 py-3.5" aria-sort={getAriaSort('nextFollowUpAt')}>
                  <button
                    type="button"
                    onClick={() => toggleSort('nextFollowUpAt')}
                    className="inline-flex items-center gap-1 hover:text-biz-charcoal"
                  >
                    Next Follow-up
                    {renderSortIcon('nextFollowUpAt')}
                  </button>
                </th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-biz-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-biz-charcoal-muted">
                    Loading leads...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-[#742C34]">Unable to load leads</p>
                    <p className="mt-1 text-xs text-biz-charcoal-muted">{error}</p>
                    <button
                      type="button"
                      onClick={() => setRetryCount((c) => c + 1)}
                      className="mt-4 rounded-xl bg-[#122022] px-3.5 py-1.5 text-xs font-semibold text-[#DAF4AA] hover:bg-[#1B2F32]"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-biz-charcoal">No matching leads found</p>
                    <p className="mt-1 text-xs text-biz-charcoal-muted">
                      Try adjusting your filters or add a new lead to get started.
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-2">
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={clearAllFilters}
                          className="rounded-lg border border-biz-border bg-white px-3 py-1.5 text-xs font-medium text-biz-charcoal hover:bg-biz-bg"
                        >
                          Clear Filters
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onCreateLead}
                        className="inline-flex items-center gap-1 rounded-lg bg-biz-yellow px-3 py-1.5 text-xs font-semibold text-biz-charcoal hover:bg-biz-yellow-hover"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add Lead
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                data.items.map((lead) => {
                  const lastAct = getLastActivityTimestamp(lead);
                  const overdue = isFollowUpOverdue(lead);
                  const meta = extractLeadMeta(lead);
                  return (
                    <tr
                      key={lead.id}
                      className="transition-colors hover:bg-biz-bg/60"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#122022] text-xs font-semibold text-[#DAF4AA]">
                            {getInitials(lead.name)}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onViewLead(lead.id)}
                              className="block truncate font-semibold text-biz-charcoal hover:underline"
                            >
                              {lead.name}
                            </button>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-biz-charcoal-muted">
                              <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{lead.email}</span>
                            </div>
                            {lead.phone && (
                              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-biz-charcoal-muted">
                                <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>{lead.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-xs">
                        <div className="font-medium text-biz-charcoal">
                          {meta.company || '—'}
                        </div>
                        <div className="mt-0.5 text-biz-charcoal-muted">
                          {meta.service || '—'}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <span className="inline-block rounded-md border border-biz-border bg-biz-bg px-2.5 py-1 text-xs font-medium text-biz-charcoal">
                          {formatSourceLabel(lead.source)}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-col items-start gap-1.5">
                          {renderStatusSelect(lead)}
                          <AutomationBadge active={lead.followUpActive} optedOut={lead.optedOut} />
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => handleOpenAssign(lead)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-biz-charcoal hover:bg-biz-bg"
                          title="Click to reassign owner"
                        >
                          <UserPlus className="h-3.5 w-3.5 text-biz-charcoal-muted" aria-hidden="true" />
                          {lead.assignedTo}
                        </button>
                      </td>

                      <td className="px-4 py-4 text-xs">
                        <div className="font-medium text-biz-charcoal">
                          {formatRelativeTime(lastAct)}
                        </div>
                        <div className="mt-0.5 text-biz-charcoal-muted">
                          {formatDateTime(lastAct)}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-xs">
                        {lead.optedOut ? (
                          <span className="text-biz-charcoal-muted">Disabled</span>
                        ) : !lead.followUpActive ? (
                          <span className="text-biz-charcoal-muted">Paused</span>
                        ) : lead.nextFollowUpAt ? (
                          <>
                            <div
                              className={`font-medium ${
                                overdue ? 'text-[#8B3A3A]' : 'text-biz-charcoal'
                              }`}
                            >
                              {overdue ? 'Overdue · ' : ''}
                              {formatRelativeTime(lead.nextFollowUpAt)}
                            </div>
                            <div className="mt-0.5 text-biz-charcoal-muted">
                              {formatDateTime(lead.nextFollowUpAt)}
                            </div>
                          </>
                        ) : (
                          <span className="text-biz-charcoal-muted">—</span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <div className="relative inline-block text-left">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuLeadId((prev) => (prev === lead.id ? null : lead.id));
                            }}
                            className="rounded-lg p-1.5 text-biz-charcoal-muted hover:bg-biz-bg hover:text-biz-charcoal"
                            title="More actions"
                            aria-label={`Actions for ${lead.name}`}
                            aria-haspopup="menu"
                            aria-expanded={openMenuLeadId === lead.id}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>

                          {openMenuLeadId === lead.id && (
                            <div
                              role="menu"
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 z-30 mt-1.5 w-48 origin-top-right rounded-xl border border-biz-border bg-white py-1.5 text-left shadow-elevated"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuLeadId(null);
                                  onViewLead(lead.id);
                                }}
                                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-biz-charcoal hover:bg-biz-bg"
                              >
                                <Eye className="h-3.5 w-3.5 text-biz-charcoal-muted" />
                                View Details
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuLeadId(null);
                                  onEditLead(lead.id);
                                }}
                                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-biz-charcoal hover:bg-biz-bg"
                              >
                                <Edit3 className="h-3.5 w-3.5 text-biz-charcoal-muted" />
                                Edit Lead
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuLeadId(null);
                                  handleOpenAssign(lead);
                                }}
                                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-biz-charcoal hover:bg-biz-bg"
                              >
                                <UserPlus className="h-3.5 w-3.5 text-biz-charcoal-muted" />
                                Assign Owner
                              </button>
                              {!lead.optedOut &&
                                (lead.followUpActive ? (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuLeadId(null);
                                      onPauseAutomation(lead.id);
                                    }}
                                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-biz-charcoal hover:bg-biz-bg"
                                  >
                                    <PauseCircle className="h-3.5 w-3.5 text-biz-charcoal-muted" />
                                    Pause Automation
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuLeadId(null);
                                      onResumeAutomation(lead.id);
                                    }}
                                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-biz-charcoal hover:bg-biz-bg"
                                  >
                                    <PlayCircle className="h-3.5 w-3.5 text-biz-charcoal-muted" />
                                    Resume Automation
                                  </button>
                                ))}
                              {!lead.optedOut && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuLeadId(null);
                                    setOptOutTarget(lead);
                                  }}
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#6E3B3B] hover:bg-[#FDF8F8]"
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                  Mark Opted Out
                                </button>
                              )}
                              <div className="my-1 border-t border-biz-border" />
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuLeadId(null);
                                  setDeleteTarget(lead);
                                }}
                                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-[#8B3A3A] hover:bg-[#FDF8F8]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete Lead
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile / Tablet Card List */}
        <div className="divide-y divide-biz-border lg:hidden">
          {loading ? (
            <div className="px-4 py-10 text-center text-sm text-biz-charcoal-muted">
              Loading leads...
            </div>
          ) : error ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#6E3B3B]">Unable to load leads</p>
              <p className="mt-1 text-xs text-biz-charcoal-muted">{error}</p>
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="mt-4 rounded-lg bg-biz-yellow px-3.5 py-1.5 text-xs font-semibold text-biz-charcoal hover:bg-biz-yellow-hover"
              >
                Retry
              </button>
            </div>
          ) : data.items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-biz-charcoal">No matching leads found</p>
              <p className="mt-1 text-xs text-biz-charcoal-muted">
                Try adjusting your filters or add a new lead to get started.
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="rounded-lg border border-biz-border bg-white px-3 py-1.5 text-xs font-medium text-biz-charcoal hover:bg-biz-bg"
                  >
                    Clear Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCreateLead}
                  className="inline-flex items-center gap-1 rounded-lg bg-biz-yellow px-3 py-1.5 text-xs font-semibold text-biz-charcoal hover:bg-biz-yellow-hover"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Lead
                </button>
              </div>
            </div>
          ) : (
            data.items.map((lead) => {
              const lastAct = getLastActivityTimestamp(lead);
              const overdue = isFollowUpOverdue(lead);
              return (
                <div key={lead.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onViewLead(lead.id)}
                        className="truncate text-sm font-semibold text-biz-charcoal hover:underline"
                      >
                        {lead.name}
                      </button>
                      <div className="mt-0.5 text-xs text-biz-charcoal-muted">{lead.email}</div>
                      <div className="text-xs text-biz-charcoal-muted">{lead.phone}</div>
                    </div>
                    {renderStatusSelect(lead)}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-biz-charcoal-muted">
                    <span className="rounded border border-biz-border bg-biz-bg px-2 py-0.5 font-medium text-biz-charcoal">
                      {formatSourceLabel(lead.source)}
                    </span>
                    <span>Owner: {lead.assignedTo}</span>
                    <span>·</span>
                    <span>Active {formatRelativeTime(lastAct)}</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <AutomationBadge active={lead.followUpActive} optedOut={lead.optedOut} />
                    {lead.followUpActive && !lead.optedOut && lead.nextFollowUpAt && (
                      <span className={overdue ? 'font-medium text-[#8B3A3A]' : 'text-biz-charcoal-muted'}>
                        Next: {formatRelativeTime(lead.nextFollowUpAt)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onViewLead(lead.id)}
                      className="rounded-lg bg-biz-yellow px-3 py-1.5 text-xs font-semibold text-biz-charcoal"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditLead(lead.id)}
                      className="rounded-lg border border-biz-border bg-white px-3 py-1.5 text-xs font-medium text-biz-charcoal"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAssign(lead)}
                      className="rounded-lg border border-biz-border bg-white px-3 py-1.5 text-xs font-medium text-biz-charcoal"
                    >
                      Assign
                    </button>
                    {!lead.optedOut &&
                      (lead.followUpActive ? (
                        <button
                          type="button"
                          onClick={() => onPauseAutomation(lead.id)}
                          className="rounded-lg border border-biz-border bg-white px-3 py-1.5 text-xs font-medium text-biz-charcoal"
                        >
                          Pause
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onResumeAutomation(lead.id)}
                          className="rounded-lg border border-biz-border bg-white px-3 py-1.5 text-xs font-medium text-biz-charcoal"
                        >
                          Resume
                        </button>
                      ))}
                    {!lead.optedOut && (
                      <button
                        type="button"
                        onClick={() => setOptOutTarget(lead)}
                        className="rounded-lg border border-[#E2CECE] bg-[#FDF8F8] px-3 py-1.5 text-xs font-medium text-[#6E3B3B]"
                      >
                        Opt Out
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(lead)}
                      className="rounded-lg border border-[#E2CECE] bg-[#FDF8F8] px-3 py-1.5 text-xs font-semibold text-[#8B3A3A]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-biz-border bg-biz-bg/40 px-5 py-3.5 text-xs sm:flex-row">
          <div className="flex items-center gap-3 text-biz-charcoal-muted">
            <span>
              Showing <strong className="font-semibold text-biz-charcoal">{startItem}</strong>–
              <strong className="font-semibold text-biz-charcoal">{endItem}</strong> of{' '}
              <strong className="font-semibold text-biz-charcoal">{data.total}</strong> leads
            </span>
            <select
              aria-label="Rows per page"
              value={filters.pageSize}
              onChange={(e) => updateFilter('pageSize', Number(e.target.value))}
              className="rounded-md border border-biz-border bg-white px-2 py-1 text-xs text-biz-charcoal"
            >
              <option value={8}>8 / page</option>
              <option value={15}>15 / page</option>
              <option value={25}>25 / page</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={data.page <= 1}
              onClick={() => updateFilter('page', data.page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-biz-border bg-white px-2.5 py-1.5 font-medium text-biz-charcoal hover:bg-biz-bg disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <span className="px-2 font-medium text-biz-charcoal">
              Page {data.page} of {data.totalPages}
            </span>
            <button
              type="button"
              disabled={data.page >= data.totalPages}
              onClick={() => updateFilter('page', data.page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-biz-border bg-white px-2.5 py-1.5 font-medium text-biz-charcoal hover:bg-biz-bg disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Assign Owner Modal */}
      {assignModalLead && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-biz-charcoal/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-modal-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-biz-border bg-white p-6 shadow-elevated">
            <h2 id="assign-modal-title" className="text-base font-semibold text-biz-charcoal">
              Assign Owner
            </h2>
            <p className="mt-1 text-xs text-biz-charcoal-muted">
              Choose the team member responsible for <strong>{assignModalLead.name}</strong>.
            </p>
            <div className="mt-4">
              <label
                htmlFor="assign-owner-select"
                className="mb-1.5 block text-xs font-medium text-biz-charcoal"
              >
                Owner
              </label>
              <select
                id="assign-owner-select"
                value={selectedOwner}
                onChange={(e) => setSelectedOwner(e.target.value)}
                className="w-full rounded-lg border border-biz-border bg-white px-3 py-2 text-sm text-biz-charcoal focus:border-biz-charcoal focus:outline-none"
              >
                {LEAD_OWNERS.map((owner) => (
                  <option key={owner} value={owner}>
                    {owner}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={assignSubmitting}
                onClick={() => setAssignModalLead(null)}
                className="rounded-lg border border-biz-border bg-white px-3.5 py-2 text-sm font-medium text-biz-charcoal hover:bg-biz-bg disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={assignSubmitting}
                onClick={handleConfirmAssign}
                className="rounded-lg bg-biz-yellow px-3.5 py-2 text-sm font-semibold text-biz-charcoal hover:bg-biz-yellow-hover disabled:opacity-60"
              >
                {assignSubmitting ? 'Saving...' : 'Save Owner'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Opt Out Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(optOutTarget)}
        title={`Mark ${optOutTarget?.name ?? 'lead'} as Opted Out?`}
        description="This will immediately stop follow-up automation, revoke email and WhatsApp consent flags, and log an Opted Out status change."
        confirmLabel="Mark Opted Out"
        onConfirm={handleConfirmOptOut}
        onCancel={() => setOptOutTarget(null)}
      />

      {/* Delete Lead Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name ?? 'lead'}?`}
        description="This will remove the lead from the active CRM directory and stop any scheduled follow-up automation."
        confirmLabel="Delete Lead"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
