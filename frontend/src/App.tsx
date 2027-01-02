import { useCallback, useEffect, useState } from 'react';
import {
  ActivityChannel,
  ActivityType,
  CreateLeadInput,
  DashboardMetrics,
  Lead,
  LeadStatus,
} from './types/lead';
import { leadService } from './services/leadService';
import { generateId } from './utils/leadHelpers';
import {
  AdminProfileSettings,
  IntegrationConnections,
  MetaAdsSettings,
  loadAdminProfileSettings,
  loadIntegrationConnections,
  loadMetaAdsSettings,
  saveAdminProfileSettings,
  saveIntegrationConnections,
  saveMetaAdsSettings,
} from './utils/workspaceSettings';
import { AppRoute, CommsChannelFilter, Layout } from './components/Layout';
import { ToastContainer, ToastMessage } from './components/Toast';
import { DashboardPage } from './pages/DashboardPage';
import { LeadsPage } from './pages/LeadsPage';
import { LeadDetailPage } from './pages/LeadDetailPage';
import { LeadFormPage } from './pages/LeadFormPage';
import {
  ActivityTimelineView,
  AutomationView,
  ReportsView,
  SettingsView,
} from './pages/WorkspaceViews';

interface ParsedHashRoute {
  route: AppRoute;
  leadId: string | null;
}

function parseHashRoute(): ParsedHashRoute {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash || hash === '/' || hash === '/dashboard') {
    return { route: 'dashboard', leadId: null };
  }
  if (hash === '/leads') {
    return { route: 'leads', leadId: null };
  }
  if (hash === '/leads/new') {
    return { route: 'lead-create', leadId: null };
  }
  if (hash === '/activity') {
    return { route: 'activity', leadId: null };
  }
  if (hash === '/automation') {
    return { route: 'automation', leadId: null };
  }
  if (hash === '/reports') {
    return { route: 'reports', leadId: null };
  }
  if (hash === '/settings') {
    return { route: 'settings', leadId: null };
  }
  const editMatch = hash.match(/^\/leads\/([^/]+)\/edit$/);
  if (editMatch) {
    return { route: 'lead-edit', leadId: decodeURIComponent(editMatch[1]) };
  }
  const detailMatch = hash.match(/^\/leads\/([^/]+)$/);
  if (detailMatch) {
    return { route: 'lead-detail', leadId: decodeURIComponent(detailMatch[1]) };
  }
  return { route: 'dashboard', leadId: null };
}

function buildHash(route: AppRoute, leadId?: string | null): string {
  switch (route) {
    case 'leads':
      return '#/leads';
    case 'lead-create':
      return '#/leads/new';
    case 'lead-detail':
      return leadId ? `#/leads/${encodeURIComponent(leadId)}` : '#/leads';
    case 'lead-edit':
      return leadId ? `#/leads/${encodeURIComponent(leadId)}/edit` : '#/leads';
    case 'activity':
      return '#/activity';
    case 'automation':
      return '#/automation';
    case 'reports':
      return '#/reports';
    case 'settings':
      return '#/settings';
    case 'dashboard':
    default:
      return '#/dashboard';
  }
}

export function App() {
  const initialRoute = parseHashRoute();
  const [route, setRoute] = useState<AppRoute>(initialRoute.route);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loadingLeads, setLoadingLeads] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(initialRoute.leadId);
  const [directLead, setDirectLead] = useState<Lead | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [leadsStatusFilter, setLeadsStatusFilter] = useState<LeadStatus | 'All'>('All');
  const [activityChannelFilter, setActivityChannelFilter] = useState<CommsChannelFilter>('all');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);
  const [metaAdsSettings, setMetaAdsSettings] = useState<MetaAdsSettings>(() =>
    loadMetaAdsSettings()
  );
  const [adminProfile, setAdminProfile] = useState<AdminProfileSettings>(() =>
    loadAdminProfileSettings()
  );
  const [integrations, setIntegrations] = useState<IntegrationConnections>(() =>
    loadIntegrationConnections()
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((title: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, title, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadDashboardData = useCallback(async () => {
    setLoadingLeads(true);
    setLoadError(null);
    try {
      const [allLeads, dashMetrics] = await Promise.all([
        leadService.getAllLeads(),
        leadService.getDashboardMetrics(),
      ]);
      setLeads(allLeads);
      setMetrics(dashMetrics);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load data from backend API.';
      setLoadError(message);
      pushToast(message, 'error');
    } finally {
      setLoadingLeads(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setRoute(parsed.route);
      if (parsed.leadId) setSelectedLeadId(parsed.leadId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const selectedLead =
    (selectedLeadId ? leads.find((l) => l.id === selectedLeadId) : undefined) ||
    (directLead && directLead.id === selectedLeadId ? directLead : undefined);

  useEffect(() => {
    if (
      !selectedLeadId ||
      (route !== 'lead-detail' && route !== 'lead-edit') ||
      leads.some((l) => l.id === selectedLeadId)
    ) {
      return;
    }

    let active = true;
    setLoadingDetail(true);
    leadService
      .getLeadById(selectedLeadId)
      .then((lead) => {
        if (active) setDirectLead(lead);
      })
      .catch(() => {
        if (active) setDirectLead(null);
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [selectedLeadId, route, leads]);

  const bumpRefresh = useCallback(async () => {
    await loadDashboardData();
    setRefreshToken((t) => t + 1);
  }, [loadDashboardData]);

  const navigateTo = useCallback((nextRoute: AppRoute, leadId?: string | null) => {
    const nextHash = buildHash(nextRoute, leadId);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    if (leadId !== undefined) {
      setSelectedLeadId(leadId);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigate = (nextRoute: AppRoute) => {
    if (nextRoute === 'leads') {
      setLeadsStatusFilter('All');
      setGlobalSearchQuery('');
    }
    if (nextRoute === 'activity') {
      setActivityChannelFilter('all');
    }
    navigateTo(nextRoute, nextRoute === 'lead-create' ? null : undefined);
  };

  const handleNavigateQualified = () => {
    setLeadsStatusFilter('Converted');
    setGlobalSearchQuery('');
    navigateTo('leads');
  };

  const handleNavigateComms = (channel: CommsChannelFilter) => {
    setActivityChannelFilter(channel);
    navigateTo('activity');
  };

  const handleGlobalSearch = (query: string) => {
    setLeadsStatusFilter('All');
    setGlobalSearchQuery(query);
    navigateTo('leads');
  };

  const handleViewLead = (leadId: string) => {
    navigateTo('lead-detail', leadId);
  };

  const handleEditLead = (leadId: string) => {
    navigateTo('lead-edit', leadId);
  };

  const handleFilterByStatus = (status: LeadStatus) => {
    setLeadsStatusFilter(status);
    navigateTo('leads');
  };

  const handleCreateLead = async (input: CreateLeadInput) => {
    const created = await leadService.createLead(input);
    setDirectLead(created);
    await bumpRefresh();
    navigateTo('lead-detail', created.id);
    pushToast(`Added lead "${created.name}".`);
  };

  const handleSaveEditedLead = async (input: CreateLeadInput) => {
    if (!selectedLeadId) return;
    const updated = await leadService.updateLead(selectedLeadId, input);
    setDirectLead(updated);
    await bumpRefresh();
    navigateTo('lead-detail', selectedLeadId);
    pushToast(`Updated "${updated.name}".`);
  };

  const handleAssignOwner = async (leadId: string, owner: string) => {
    try {
      const updated = await leadService.updateLead(leadId, { assignedTo: owner });
      if (directLead?.id === leadId) setDirectLead(updated);
      await bumpRefresh();
      pushToast(`Owner updated to ${owner}.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update owner.', 'error');
    }
  };

  const handleUpdateStatus = async (leadId: string, status: LeadStatus) => {
    try {
      const updated = await leadService.updateLead(leadId, { status });
      if (directLead?.id === leadId) setDirectLead(updated);
      await bumpRefresh();
      pushToast(`Status updated to ${status}.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update status.', 'error');
      throw err;
    }
  };

  const handlePauseAutomation = async (leadId: string) => {
    try {
      const updated = await leadService.pauseAutomation(leadId);
      if (directLead?.id === leadId) setDirectLead(updated);
      await bumpRefresh();
      pushToast('Follow-up automation paused.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to pause automation.', 'error');
    }
  };

  const handleResumeAutomation = async (leadId: string) => {
    try {
      const updated = await leadService.resumeAutomation(leadId);
      if (directLead?.id === leadId) setDirectLead(updated);
      await bumpRefresh();
      pushToast('Follow-up automation resumed.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to resume automation.', 'error');
    }
  };

  const handleMarkOptedOut = async (leadId: string) => {
    try {
      const updated = await leadService.updateLead(leadId, {
        status: 'Opted Out',
        optedOut: true,
        followUpActive: false,
        emailConsent: false,
        whatsappConsent: false,
      });
      if (directLead?.id === leadId) setDirectLead(updated);
      await bumpRefresh();
      pushToast('Lead marked Opted Out. Automation stopped.', 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to mark lead opted out.', 'error');
    }
  };

  const handleAddActivity = async (
    leadId: string,
    payload: { type: ActivityType; channel: ActivityChannel; summary: string; content?: string }
  ) => {
    const updated = await leadService.addLeadActivity(leadId, payload);
    if (directLead?.id === leadId) setDirectLead(updated);
    await bumpRefresh();
    pushToast('Activity added to timeline.');
  };

  const handleDeleteLead = async (leadId: string) => {
    try {
      await leadService.deleteLead(leadId);
      if (directLead?.id === leadId) setDirectLead(null);
      await bumpRefresh();
      pushToast('Lead deleted.', 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to delete lead.', 'error');
    }
  };

  const handleSaveMetaAdsSettings = (next: MetaAdsSettings) => {
    const saved = saveMetaAdsSettings(next);
    setMetaAdsSettings(saved);
    pushToast('Meta Ads spending settings saved.');
  };

  const handleSaveAdminProfile = (next: AdminProfileSettings) => {
    const saved = saveAdminProfileSettings(next);
    setAdminProfile(saved);
    pushToast('Contact details updated.');
  };

  const handleSaveIntegrations = (next: IntegrationConnections) => {
    const saved = saveIntegrationConnections(next);
    setIntegrations(saved);
    pushToast('Integration settings updated.');
  };

  const pageMeta: Record<AppRoute, { title: string }> = {
    dashboard: { title: 'My Activity' },
    leads: { title: leadsStatusFilter === 'Converted' ? 'Converted Leads' : 'Leads List' },
    'lead-detail': { title: selectedLead ? selectedLead.name : 'Lead Detail' },
    'lead-create': { title: 'Add Lead' },
    'lead-edit': { title: selectedLead ? `Edit: ${selectedLead.name}` : 'Edit Lead' },
    activity: {
      title:
        activityChannelFilter === 'all'
          ? 'Timeline'
          : `${activityChannelFilter} Communications`,
    },
    automation: { title: 'Overview & Automation' },
    reports: { title: 'My Stats' },
    settings: { title: 'Settings & Integrations' },
  };

  return (
    <>
      <Layout
        activeRoute={route}
        leadsFilterStatus={leadsStatusFilter}
        activityChannelFilter={activityChannelFilter}
        onNavigate={handleNavigate}
        onNavigateQualified={handleNavigateQualified}
        onNavigateComms={handleNavigateComms}
        onGlobalSearch={handleGlobalSearch}
        totalLeads={metrics?.totalLeads ?? leads.length}
        pageTitle={pageMeta[route].title}
      >
        {route === 'dashboard' && (
          <DashboardPage
            leads={leads}
            metrics={metrics}
            metaAdsSettings={metaAdsSettings}
            adminProfile={adminProfile}
            onSaveMetaAdsSettings={handleSaveMetaAdsSettings}
            onSaveAdminProfile={handleSaveAdminProfile}
            loading={loadingLeads}
            error={loadError}
            onRetry={loadDashboardData}
            onViewLead={handleViewLead}
            onFilterByStatus={handleFilterByStatus}
            onNavigateToLeads={() => handleNavigate('leads')}
            onPauseAutomation={handlePauseAutomation}
          />
        )}

        {route === 'leads' && (
          <LeadsPage
            initialStatusFilter={leadsStatusFilter}
            initialSearch={globalSearchQuery}
            refreshToken={refreshToken}
            onViewLead={handleViewLead}
            onEditLead={handleEditLead}
            onCreateLead={() => handleNavigate('lead-create')}
            onAssignOwner={handleAssignOwner}
            onUpdateStatus={handleUpdateStatus}
            onPauseAutomation={handlePauseAutomation}
            onResumeAutomation={handleResumeAutomation}
            onMarkOptedOut={handleMarkOptedOut}
            onDeleteLead={handleDeleteLead}
          />
        )}

        {route === 'lead-detail' && selectedLead && (
          <LeadDetailPage
            lead={selectedLead}
            onBack={() => handleNavigate('leads')}
            onEdit={handleEditLead}
            onUpdateStatus={handleUpdateStatus}
            onUpdateOwner={handleAssignOwner}
            onPauseAutomation={handlePauseAutomation}
            onResumeAutomation={handleResumeAutomation}
            onMarkOptedOut={handleMarkOptedOut}
            onAddActivity={handleAddActivity}
          />
        )}

        {route === 'lead-detail' && !selectedLead && (
          <div className="rounded-3xl border border-biz-border bg-white p-10 text-center shadow-card">
            <p className="text-sm font-semibold text-biz-charcoal">
              {loadingDetail ? 'Loading lead details...' : 'Lead not found'}
            </p>
            {!loadingDetail && (
              <button
                type="button"
                onClick={() => handleNavigate('leads')}
                className="mt-4 rounded-xl bg-[#122022] px-4 py-2 text-xs font-semibold text-[#DAF4AA]"
              >
                Return to Leads
              </button>
            )}
          </div>
        )}

        {route === 'lead-create' && (
          <LeadFormPage
            mode="create"
            onCancel={() => handleNavigate('leads')}
            onSubmit={handleCreateLead}
          />
        )}

        {route === 'lead-edit' && selectedLead && (
          <LeadFormPage
            mode="edit"
            initialLead={selectedLead}
            onCancel={() => handleViewLead(selectedLead.id)}
            onSubmit={handleSaveEditedLead}
          />
        )}

        {route === 'activity' && (
          <ActivityTimelineView
            leads={leads}
            initialChannel={activityChannelFilter}
            onChannelChange={setActivityChannelFilter}
            onViewLead={handleViewLead}
          />
        )}

        {route === 'automation' && (
          <AutomationView
            leads={leads}
            onViewLead={handleViewLead}
            onPauseAutomation={handlePauseAutomation}
            onResumeAutomation={handleResumeAutomation}
          />
        )}

        {route === 'reports' && <ReportsView leads={leads} metrics={metrics} />}

        {route === 'settings' && (
          <SettingsView
            integrations={integrations}
            onSaveIntegrations={handleSaveIntegrations}
          />
        )}
      </Layout>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
