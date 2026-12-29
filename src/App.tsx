import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  ActivityChannel,
  ActivityType,
  CreateLeadInput,
  Lead,
  LeadStatus,
} from './types/lead';
import { leadService } from './services/leadService';
import { generateId } from './utils/leadHelpers';
import { AppRoute, Layout } from './components/Layout';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ToastContainer, ToastMessage } from './components/Toast';
import { DashboardPage } from './pages/DashboardPage';
import { LeadsPage } from './pages/LeadsPage';
import { LeadDetailPage } from './pages/LeadDetailPage';
import { LeadFormPage } from './pages/LeadFormPage';

export function App() {
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [leadsStatusFilter, setLeadsStatusFilter] = useState<LeadStatus | 'All'>('All');
  const [refreshToken, setRefreshToken] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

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

  const loadAllLeads = useCallback(async () => {
    try {
      const all = await leadService.getAllLeads();
      setLeads(all);
    } catch {
      pushToast('Failed to load leads from service layer.', 'error');
    }
  }, [pushToast]);

  useEffect(() => {
    loadAllLeads();
  }, [loadAllLeads]);

  const bumpRefresh = useCallback(async () => {
    await loadAllLeads();
    setRefreshToken((t) => t + 1);
  }, [loadAllLeads]);

  const selectedLead = selectedLeadId ? leads.find((l) => l.id === selectedLeadId) : undefined;

  const handleNavigate = (nextRoute: AppRoute) => {
    if (nextRoute === 'leads') {
      setLeadsStatusFilter('All');
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewLead = (leadId: string) => {
    setSelectedLeadId(leadId);
    setRoute('lead-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditLead = (leadId: string) => {
    setSelectedLeadId(leadId);
    setRoute('lead-edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFilterByStatus = (status: LeadStatus) => {
    setLeadsStatusFilter(status);
    setRoute('leads');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateLead = async (input: CreateLeadInput) => {
    const created = await leadService.createLead(input);
    await bumpRefresh();
    setSelectedLeadId(created.id);
    setRoute('lead-detail');
    pushToast(`Added lead "${created.name}" (demo data).`);
  };

  const handleSaveEditedLead = async (input: CreateLeadInput) => {
    if (!selectedLeadId) return;
    const updated = await leadService.updateLead(selectedLeadId, input);
    await bumpRefresh();
    setRoute('lead-detail');
    pushToast(`Updated "${updated.name}".`);
  };

  const handleAssignOwner = async (leadId: string, owner: string) => {
    await leadService.updateLead(leadId, { assignedTo: owner });
    await bumpRefresh();
    pushToast(`Owner updated to ${owner}.`);
  };

  const handleUpdateStatus = async (leadId: string, status: LeadStatus) => {
    await leadService.updateLead(leadId, { status });
    await bumpRefresh();
    pushToast(`Status updated to ${status}.`);
  };

  const handlePauseAutomation = async (leadId: string) => {
    try {
      await leadService.pauseAutomation(leadId);
      await bumpRefresh();
      pushToast('Follow-up automation paused (demo state).');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to pause automation.', 'error');
    }
  };

  const handleResumeAutomation = async (leadId: string) => {
    try {
      await leadService.resumeAutomation(leadId);
      await bumpRefresh();
      pushToast('Follow-up automation resumed (demo state).');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to resume automation.', 'error');
    }
  };

  const handleMarkOptedOut = async (leadId: string) => {
    await leadService.updateLead(leadId, {
      status: 'Opted Out',
      optedOut: true,
      followUpActive: false,
      emailConsent: false,
      whatsappConsent: false,
    });
    await bumpRefresh();
    pushToast('Lead marked Opted Out. Automation stopped.', 'info');
  };

  const handleAddActivity = async (
    leadId: string,
    payload: { type: ActivityType; channel: ActivityChannel; summary: string; content?: string }
  ) => {
    await leadService.addLeadActivity(leadId, payload);
    await bumpRefresh();
    pushToast('Demo activity added to timeline.');
  };

  const handleResetDemoData = () => {
    const fresh = leadService.resetDemoData();
    setLeads(fresh);
    setRefreshToken((t) => t + 1);
    setResetConfirmOpen(false);
    setRoute('dashboard');
    pushToast('Demo dataset restored to defaults.', 'info');
  };

  const pageMeta: Record<AppRoute, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Lead pipeline overview, follow-ups due soon, and recent demo activity.',
    },
    leads: {
      title: 'Leads',
      subtitle: 'Search, filter, assign, and manage follow-up automation across all leads.',
    },
    'lead-detail': {
      title: selectedLead ? selectedLead.name : 'Lead Detail',
      subtitle: 'Contact details, status controls, consent, automation state, and timeline.',
    },
    'lead-create': {
      title: 'Add Lead',
      subtitle: 'Capture a new website or social lead with explicit channel consent.',
    },
    'lead-edit': {
      title: 'Edit Lead',
      subtitle: selectedLead ? `Updating ${selectedLead.name}` : 'Update lead details.',
    },
  };

  const headerActions =
    route === 'dashboard' || route === 'leads' ? (
      <button
        type="button"
        onClick={() => handleNavigate('lead-create')}
        className="inline-flex items-center gap-1.5 rounded-lg bg-biz-yellow px-3.5 py-2 text-sm font-semibold text-biz-charcoal shadow-sm transition-colors hover:bg-biz-yellow-hover"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>New Lead</span>
      </button>
    ) : undefined;

  return (
    <>
      <Layout
        activeRoute={route}
        onNavigate={handleNavigate}
        onResetDemoData={() => setResetConfirmOpen(true)}
        totalLeads={leads.length}
        pageTitle={pageMeta[route].title}
        pageSubtitle={pageMeta[route].subtitle}
        headerActions={headerActions}
      >
        {route === 'dashboard' && (
          <DashboardPage
            leads={leads}
            onViewLead={handleViewLead}
            onFilterByStatus={handleFilterByStatus}
            onNavigateToLeads={() => handleNavigate('leads')}
            onPauseAutomation={handlePauseAutomation}
          />
        )}

        {route === 'leads' && (
          <LeadsPage
            initialStatusFilter={leadsStatusFilter}
            refreshToken={refreshToken}
            onViewLead={handleViewLead}
            onEditLead={handleEditLead}
            onCreateLead={() => handleNavigate('lead-create')}
            onAssignOwner={handleAssignOwner}
            onPauseAutomation={handlePauseAutomation}
            onResumeAutomation={handleResumeAutomation}
            onMarkOptedOut={handleMarkOptedOut}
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
          <div className="rounded-xl border border-biz-border bg-white p-10 text-center shadow-card">
            <p className="text-sm font-semibold text-biz-charcoal">Lead not found</p>
            <button
              type="button"
              onClick={() => handleNavigate('leads')}
              className="mt-4 rounded-lg bg-biz-yellow px-4 py-2 text-sm font-semibold text-biz-charcoal"
            >
              Return to Leads
            </button>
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
      </Layout>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset demo data?"
        description="This will discard any local edits, added leads, or timeline changes and restore the original sample dataset."
        confirmLabel="Reset Data"
        tone="warning"
        onConfirm={handleResetDemoData}
        onCancel={() => setResetConfirmOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
