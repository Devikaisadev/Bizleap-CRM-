import { ReactNode, useState } from 'react';
import {
  Database,
  LayoutDashboard,
  Menu,
  Plus,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

export type AppRoute = 'dashboard' | 'leads' | 'lead-detail' | 'lead-create' | 'lead-edit';

interface LayoutProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onResetDemoData: () => void;
  totalLeads: number;
  pageTitle: string;
  pageSubtitle?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function Layout({
  activeRoute,
  onNavigate,
  onResetDemoData,
  totalLeads,
  pageTitle,
  pageSubtitle,
  headerActions,
  children,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{
    id: AppRoute;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    isActive: boolean;
  }> = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      isActive: activeRoute === 'dashboard',
    },
    {
      id: 'leads',
      label: 'Leads',
      icon: Users,
      badge: totalLeads,
      isActive: activeRoute === 'leads' || activeRoute === 'lead-detail',
    },
    {
      id: 'lead-create',
      label: 'Add Lead',
      icon: Plus,
      isActive: activeRoute === 'lead-create' || activeRoute === 'lead-edit',
    },
  ];

  const handleNavClick = (route: AppRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-biz-bg text-biz-charcoal">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-biz-charcoal/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Charcoal Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-biz-charcoal text-white transition-transform duration-200 ease-out lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Main navigation"
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-biz-yellow"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-biz-yellow text-biz-charcoal shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">BizTask CRM</div>
              <div className="text-[11px] font-medium text-white/60">Lead Management</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 px-3 py-5">
          <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/40">
            Workspace
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={item.isActive ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-biz-yellow ${
                  item.isActive
                    ? 'bg-biz-yellow text-biz-charcoal shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      item.isActive
                        ? 'bg-biz-charcoal/15 text-biz-charcoal'
                        : 'bg-white/10 text-white/80'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Demo Mode Panel */}
        <div className="border-t border-white/10 p-4">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-biz-yellow">
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              Demo Data Mode
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-white/70">
              Using local mock data via the API-ready service layer. Connect Express + Neon + n8n
              later with zero UI rewrite.
            </p>
            <button
              type="button"
              onClick={onResetDemoData}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/90 transition-colors hover:bg-white/15"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Demo Data
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-biz-border bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-biz-border p-2 text-biz-charcoal hover:bg-biz-bg lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold text-biz-charcoal sm:text-xl">
                  {pageTitle}
                </h1>
                {pageSubtitle && (
                  <p className="hidden truncate text-xs text-biz-charcoal-muted sm:block">
                    {pageSubtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <span
                className="hidden items-center gap-1.5 rounded-full border border-[#EDD98A] bg-biz-yellow-soft px-2.5 py-1 text-xs font-medium text-[#6B540A] md:inline-flex"
                title="All data shown in this portal is mock demo data."
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#D9A71B]" aria-hidden="true" />
                Mock Data · Frontend Preview
              </span>
              {headerActions}
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
