import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  Mail,
  Menu,
  MessageSquare,
  Search,
  Settings,
  UserCheck,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { LeadStatus } from '../types/lead';
import { GmailBrandIcon, MetaAdsBrandIcon, WhatsAppBrandIcon } from './BrandIcons';

export type AppRoute =
  | 'dashboard'
  | 'leads'
  | 'lead-detail'
  | 'lead-create'
  | 'lead-edit'
  | 'activity'
  | 'automation'
  | 'reports'
  | 'settings';

export type CommsChannelFilter = 'all' | 'Email' | 'WhatsApp';

interface LayoutProps {
  activeRoute: AppRoute;
  leadsFilterStatus?: LeadStatus | 'All';
  activityChannelFilter?: CommsChannelFilter;
  onNavigate: (route: AppRoute) => void;
  onNavigateQualified?: () => void;
  onNavigateComms?: (channel: CommsChannelFilter) => void;
  onGlobalSearch?: (query: string) => void;
  totalLeads: number;
  pageTitle: string;
  children: ReactNode;
}

export function Layout({
  activeRoute,
  leadsFilterStatus = 'All',
  activityChannelFilter = 'all',
  onNavigate,
  onNavigateQualified,
  onNavigateComms,
  onGlobalSearch,
  totalLeads,
  pageTitle,
  children,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [leadsOpen, setLeadsOpen] = useState(true);
  const [commsOpen, setCommsOpen] = useState(true);
  const [searchValue, setSearchValue] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavClick = (route: AppRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (onGlobalSearch) {
      onGlobalSearch(searchValue.trim());
    }
  };

  const navItemClass = (isActive: boolean) =>
    `flex w-full items-center ${
      sidebarCollapsed ? 'justify-center px-1.5' : 'justify-between px-2'
    } rounded-full py-1.5 text-[13px] font-medium transition-colors ${
      isActive
        ? 'bg-[#122022] text-white shadow-sm'
        : 'text-[#2D3B3D] hover:bg-white/75 hover:text-[#122022]'
    }`;

  const navIconWrap = (isActive: boolean) =>
    `flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
      isActive ? 'bg-white/15 text-white' : 'bg-white text-[#122022] shadow-[0_1px_2px_rgba(18,32,34,0.06)]'
    }`;

  const isLeadsListActive =
    (activeRoute === 'leads' && leadsFilterStatus !== 'Converted') ||
    activeRoute === 'lead-detail' ||
    activeRoute === 'lead-create' ||
    activeRoute === 'lead-edit';
  const isQualifiedActive = activeRoute === 'leads' && leadsFilterStatus === 'Converted';
  const isEmailsActive = activeRoute === 'activity' && activityChannelFilter === 'Email';
  const isWhatsappActive = activeRoute === 'activity' && activityChannelFilter === 'WhatsApp';
  const isTimelineActive = activeRoute === 'activity' && activityChannelFilter === 'all';

  return (
    <div className="min-h-screen bg-[#EFF4F4] text-[#122022]">
      {/* Seamless Horizontal Top Bar (scrolls with page) */}
      <header className="relative z-30 bg-[#EFF4F4]">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Official BizLeap Brand Logo (no "CRM" text) */}
          <div className="flex w-60 shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl bg-white p-1.5 text-[#122022] shadow-sm lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="inline-flex items-center rounded-xl bg-[#122022] px-4 py-2 shadow-sm transition-opacity hover:opacity-95"
              aria-label="BizLeap Home"
            >
              <img
                src="/bizleap-logo.png"
                alt="BizLeap"
                className="h-9 w-auto object-contain"
              />
            </button>
          </div>

          {/* Search Pill */}
          {onGlobalSearch && (
            <form
              onSubmit={handleSearchSubmit}
              className="relative hidden flex-1 max-w-md md:block"
            >
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6B6D]"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Search"
                aria-label="Search leads"
                className="h-11 w-full rounded-full bg-white/90 py-2.5 pl-11 pr-4 text-sm text-[#122022] placeholder:text-[#7D8A8D] shadow-sm focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#122022]/20"
              />
            </form>
          )}

          {/* Right Integration Text + Real Brand Icons (Gmail, WhatsApp, Meta Ads) */}
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-xs font-medium text-[#122022] sm:inline">
              Integration
            </span>

            <div className="flex items-center -space-x-1.5">
              <button
                type="button"
                onClick={() => handleNavClick('settings')}
                title="Gmail Integration"
                aria-label="Gmail Integration"
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-white shadow-sm transition-transform hover:z-10 hover:scale-105"
              >
                <GmailBrandIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('settings')}
                title="WhatsApp Integration"
                aria-label="WhatsApp Integration"
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#25D366] shadow-sm transition-transform hover:z-10 hover:scale-105"
              >
                <WhatsAppBrandIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('settings')}
                title="Meta Ads Integration"
                aria-label="Meta Ads Integration"
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#0081FB] shadow-sm transition-transform hover:z-10 hover:scale-105"
              >
                <MetaAdsBrandIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#122022]/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Main Body: Left Sidebar + Workspace */}
      <div className="mx-auto flex max-w-[1440px]">
        {/* Narrow Left Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#EFF4F4] px-4 py-5 transition-all duration-200 ease-out lg:static lg:translate-x-0 lg:bg-transparent ${
            sidebarCollapsed ? 'lg:w-20' : 'w-60'
          } ${mobileMenuOpen ? 'translate-x-0 shadow-elevated' : '-translate-x-full'}`}
          aria-label="Main navigation"
        >
          {/* Mobile Header */}
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <span className="inline-flex items-center rounded-lg bg-[#122022] px-2.5 py-1">
              <img src="/bizleap-logo.png" alt="BizLeap" className="h-5 w-auto object-contain" />
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1 text-[#5F6B6D] hover:bg-white"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto">
            {/* Menu Section */}
            <div>
              <div
                className={`mb-2 flex items-center ${
                  sidebarCollapsed ? 'justify-center' : 'justify-between px-2'
                }`}
              >
                {!sidebarCollapsed && (
                  <span className="text-xs font-semibold text-[#122022]">Menu</span>
                )}
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((c) => !c)}
                  title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="hidden rounded-md p-1 text-[#5F6B6D] hover:bg-white/70 hover:text-[#122022] lg:inline-flex"
                >
                  {sidebarCollapsed ? (
                    <Menu className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <X className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavClick('dashboard')}
                  title="My Activity"
                  className={navItemClass(activeRoute === 'dashboard')}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={navIconWrap(activeRoute === 'dashboard')}>
                      <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </span>
                    {!sidebarCollapsed && <span>My Activity</span>}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('reports')}
                  title="My Stats"
                  className={navItemClass(activeRoute === 'reports')}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={navIconWrap(activeRoute === 'reports')}>
                      <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </span>
                    {!sidebarCollapsed && <span>My Stats</span>}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('automation')}
                  title="Overview"
                  className={navItemClass(activeRoute === 'automation')}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={navIconWrap(activeRoute === 'automation')}>
                      <Workflow className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </span>
                    {!sidebarCollapsed && <span>Overview</span>}
                  </span>
                </button>
              </div>
            </div>

            {/* Leads Section */}
            <div>
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setLeadsOpen((o) => !o)}
                  className="mb-2 flex w-full items-center justify-between px-2 text-xs font-semibold text-[#5F6B6D]"
                >
                  <span>Leads</span>
                  {leadsOpen ? (
                    <ChevronUp className="h-3.5 w-3.5 text-[#8A979A]" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-[#8A979A]" />
                  )}
                </button>
              )}
              {(leadsOpen || sidebarCollapsed) && (
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => handleNavClick('leads')}
                    title="Leads List"
                    className={navItemClass(isLeadsListActive)}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={navIconWrap(isLeadsListActive)}>
                        <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </span>
                      {!sidebarCollapsed && <span>Leads List</span>}
                    </span>
                    {!sidebarCollapsed && (
                      <span
                        className={`mr-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isLeadsListActive
                            ? 'bg-[#DAF4AA] text-[#122022]'
                            : 'bg-white text-[#122022]'
                        }`}
                      >
                        {totalLeads}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigateQualified) {
                        onNavigateQualified();
                        setMobileMenuOpen(false);
                      } else {
                        handleNavClick('leads');
                      }
                    }}
                    title="Converted Leads"
                    className={navItemClass(isQualifiedActive)}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={navIconWrap(isQualifiedActive)}>
                        <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </span>
                      {!sidebarCollapsed && <span>Converted Leads</span>}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Comms Section */}
            <div>
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setCommsOpen((o) => !o)}
                  className="mb-2 flex w-full items-center justify-between px-2 text-xs font-semibold text-[#5F6B6D]"
                >
                  <span>Comms</span>
                  {commsOpen ? (
                    <ChevronUp className="h-3.5 w-3.5 text-[#8A979A]" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-[#8A979A]" />
                  )}
                </button>
              )}
              {(commsOpen || sidebarCollapsed) && (
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigateComms) {
                        onNavigateComms('Email');
                        setMobileMenuOpen(false);
                      } else {
                        handleNavClick('activity');
                      }
                    }}
                    title="Emails"
                    className={navItemClass(isEmailsActive)}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={navIconWrap(isEmailsActive)}>
                        <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </span>
                      {!sidebarCollapsed && <span>Emails</span>}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigateComms) {
                        onNavigateComms('WhatsApp');
                        setMobileMenuOpen(false);
                      } else {
                        handleNavClick('activity');
                      }
                    }}
                    title="WhatsApp"
                    className={navItemClass(isWhatsappActive)}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={navIconWrap(isWhatsappActive)}>
                        <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </span>
                      {!sidebarCollapsed && <span>WhatsApp</span>}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigateComms) {
                        onNavigateComms('all');
                        setMobileMenuOpen(false);
                      } else {
                        handleNavClick('activity');
                      }
                    }}
                    title="Timeline"
                    className={navItemClass(isTimelineActive)}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={navIconWrap(isTimelineActive)}>
                        <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </span>
                      {!sidebarCollapsed && <span>Timeline</span>}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('settings')}
                    title="Settings"
                    className={navItemClass(activeRoute === 'settings')}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={navIconWrap(activeRoute === 'settings')}>
                        <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </span>
                      {!sidebarCollapsed && <span>Settings</span>}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 pb-8 pt-4 sm:px-6">
          {activeRoute !== 'dashboard' && (
            <div className="mb-5">
              <h1 className="text-xl font-bold tracking-tight text-[#122022]">{pageTitle}</h1>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
