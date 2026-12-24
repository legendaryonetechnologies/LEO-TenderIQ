import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Sparkles,
  CheckSquare,
  FolderOpen,
  Calculator,
  ClipboardCheck,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  ShieldAlert,
  Building2,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useTenderStore } from '@/store/useTenderStore';
import { computeDashboardKPIs } from '@/store/selectors';
import { ROLE_LABELS } from '@/lib/constants';
import { cn, daysUntil } from '@/lib/utils';
import type { ModuleKey, RoleKey } from '@/types/models';

interface NavGroup {
  id: string;
  label: string;
  items: Array<{
    key: ModuleKey;
    label: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
    simulated?: boolean;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'workspace',
    label: 'Workspace',
    items: [
      { key: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard },
      { key: 'tenders', label: 'Tender Registry', path: '/tenders', icon: FileText },
    ],
  },
  {
    id: 'analysis',
    label: 'Analysis & Docs',
    items: [
      { key: 'requirements', label: 'Requirement Analyzer', path: '/requirements', icon: Sparkles, simulated: true },
      { key: 'eligibility', label: 'Eligibility Checklist', path: '/eligibility', icon: CheckSquare },
      { key: 'documents', label: 'Document Vault', path: '/documents', icon: FolderOpen },
    ],
  },
  {
    id: 'submission',
    label: 'Bid & Review',
    items: [
      { key: 'bids', label: 'Bid Preparation', path: '/bids', icon: Calculator },
      { key: 'reviews', label: 'Reviews & Deadlines', path: '/reviews', icon: ClipboardCheck },
    ],
  },
  {
    id: 'governance',
    label: 'Insights & Admin',
    items: [
      { key: 'reports', label: 'Reports & Analytics', path: '/reports', icon: BarChart3 },
      { key: 'settings', label: 'Settings', path: '/settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/tenders': 'Tender Registry',
  '/requirements': 'Requirement Analyzer',
  '/eligibility': 'Eligibility Checklist',
  '/documents': 'Document Vault',
  '/bids': 'Bid Preparation',
  '/reviews': 'Reviews & Deadlines',
  '/reports': 'Reports & Analytics',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const state = useTenderStore();
  const { settings, activeRole, activeUserId, branches, staff } = state;

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    workspace: true,
    analysis: true,
    submission: true,
    governance: true,
  });
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const activeUser = staff.find((u) => u.id === activeUserId) || staff[0];
  const kpis = useMemo(() => computeDashboardKPIs(state), [state]);

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; subtitle: string; path: string; urgent: boolean }> = [];
    for (const t of kpis.dueSoonTenders.slice(0, 4)) {
      const du = daysUntil(t.closingDate);
      items.push({
        id: `due_${t.id}`,
        title: `Due in ${du ?? 0}d: ${t.referenceId}`,
        subtitle: t.title,
        path: `/tenders/${t.id}`,
        urgent: (du ?? 99) <= 3,
      });
    }
    const expiringDocs = state.documents.filter(
      (d) => !d.isArchived && (d.status === 'expired' || d.status === 'expiring_soon')
    );
    for (const doc of expiringDocs.slice(0, 3)) {
      items.push({
        id: `doc_${doc.id}`,
        title: doc.status === 'expired' ? `Expired: ${doc.referenceId}` : `Expiring soon: ${doc.referenceId}`,
        subtitle: doc.documentName,
        path: `/documents`,
        urgent: doc.status === 'expired',
      });
    }
    if (kpis.pendingRequirementsCount > 0) {
      items.push({
        id: 'req_pending',
        title: `${kpis.pendingRequirementsCount} requirement(s) await human approval`,
        subtitle: 'Simulated / local demo rule suggestions',
        path: '/requirements',
        urgent: false,
      });
    }
    return items;
  }, [kpis, state.documents]);

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; kind: string; title: string; sub: string; path: string }> = [];
    for (const t of state.tenders.filter((x) => !x.isArchived)) {
      if (
        t.referenceId.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.authorityAlias.toLowerCase().includes(q) ||
        t.reference.toLowerCase().includes(q)
      ) {
        results.push({ id: t.id, kind: 'Tender', title: `${t.referenceId} — ${t.title}`, sub: t.authorityAlias, path: `/tenders/${t.id}` });
      }
    }
    for (const d of state.documents.filter((x) => !x.isArchived)) {
      if (d.documentName.toLowerCase().includes(q) || d.referenceId.toLowerCase().includes(q)) {
        results.push({ id: d.id, kind: 'Document', title: `${d.referenceId} — ${d.documentName}`, sub: d.fileName, path: '/documents' });
      }
    }
    for (const r of state.requirements.filter((x) => !x.isArchived)) {
      if (r.referenceId.toLowerCase().includes(q) || r.pastedText.toLowerCase().includes(q)) {
        results.push({ id: r.id, kind: 'Requirement', title: `${r.referenceId}`, sub: r.pastedText.slice(0, 65), path: '/requirements' });
      }
    }
    return results.slice(0, 8);
  }, [globalQuery, state.tenders, state.documents, state.requirements]);

  const basePath = '/' + (location.pathname.split('/')[1] || '');
  const currentTitle = ROUTE_TITLES[basePath] || 'LEO TenderIQ';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200 select-none">
      {/* Brand Header */}
      <div className={cn('flex h-16 items-center border-b border-navy-800 px-3.5', collapsed ? 'justify-center' : 'justify-between')}>
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
        >
          <BrandLogo size="md" />
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold tracking-tight text-white">
                {settings.businessProfile.productName}
              </div>
              <div className="truncate text-[10px] font-medium text-amber-400">
                Tender & Eligibility OS
              </div>
            </div>
          )}
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded p-1 text-slate-400 hover:bg-navy-800 hover:text-white lg:hidden cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const isOpen = openGroups[group.id] ?? true;
          return (
            <div key={group.id}>
              {!collapsed && (
                <button
                  onClick={() => setOpenGroups((g) => ({ ...g, [group.id]: !isOpen }))}
                  className="mb-1 flex w-full items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <span>{group.label}</span>
                  <ChevronDown className={cn('h-3 w-3 transition-transform', !isOpen && '-rotate-90')} />
                </button>
              )}
              {(collapsed || isOpen) && (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.key}
                        to={item.path}
                        end={item.path === '/'}
                        onClick={() => setMobileOpen(false)}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                            isActive
                              ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                              : 'text-slate-300 border border-transparent hover:bg-navy-800 hover:text-white',
                            collapsed && 'justify-center px-2'
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed && (
                          <span className="flex-1 truncate">{item.label}</span>
                        )}
                        {!collapsed && item.simulated && settings.notifications.showSimulatedBadges && (
                          <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300">
                            SIM
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Demo Footer & Collapse */}
      <div className="border-t border-navy-800 p-3 space-y-2">
        {!collapsed && (
          <div className="rounded-lg border border-amber-500/25 bg-navy-950/70 px-2.5 py-2 text-[10px] leading-relaxed text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold text-amber-400">
              <ShieldAlert className="h-3 w-3 shrink-0" />
              Frontend Demo Mode
            </div>
            <p className="mt-0.5 text-slate-400">
              Local browser storage only. No real AI calls or external submissions.
            </p>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          {!collapsed && (
            <a
              href={settings.businessProfile.website}
              target="_blank"
              rel="noreferrer"
              className="truncate text-[10px] text-slate-400 hover:text-amber-400"
            >
              Powered by {settings.businessProfile.companyName}
            </a>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex items-center justify-center rounded-md border border-navy-700 bg-navy-800 p-1.5 text-slate-300 hover:bg-navy-700 hover:text-white cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-navy-950">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200 border-r border-navy-800 no-print',
          collapsed ? 'w-[68px]' : 'w-64'
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-navy-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top App Header */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-navy-900 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800 lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>{settings.businessProfile.productName}</span>
                <span>/</span>
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {currentTitle}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-[10px] text-slate-400">
                <span>Role: <strong className="text-amber-600 dark:text-amber-400">{ROLE_LABELS[activeRole]}</strong></span>
                <span>•</span>
                <span>All data persisted locally</span>
              </div>
            </div>
          </div>

          {/* Search & Utilities */}
          <div className="flex items-center gap-2">
            {/* Global Search */}
            <div className="relative hidden md:block w-60 lg:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search tenders, docs, clauses..."
                aria-label="Global workspace search"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-slate-100"
              />
              {searchFocused && globalQuery.trim() && (
                <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-navy-900">
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500">No matches found.</div>
                  ) : (
                    searchResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onMouseDown={() => {
                          navigate(res.path);
                          setGlobalQuery('');
                        }}
                        className="flex w-full flex-col border-b border-slate-100 px-3 py-2 text-left last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-navy-800 cursor-pointer"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          {res.kind}
                        </span>
                        <span className="truncate text-xs font-medium text-slate-900 dark:text-white">
                          {res.title}
                        </span>
                        <span className="truncate text-[11px] text-slate-500">{res.sub}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Branch Filter */}
            <div className="hidden xl:flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 dark:border-slate-700 dark:bg-navy-950">
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={settings.activeBranchFilter}
                onChange={(e) => state.setActiveBranchFilter(e.target.value)}
                aria-label="Filter by branch"
                className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none dark:text-slate-200"
              >
                <option value="all" className="dark:bg-navy-900">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id} className="dark:bg-navy-900">
                    {b.city} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Theme Toggle */}
            <button
              onClick={() => state.setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800 cursor-pointer"
              title="Toggle light/dark theme"
              aria-label="Toggle light or dark theme"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800 cursor-pointer"
                aria-label="Open notifications"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-navy-950">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-navy-900">
                  <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Alerts & Deadlines ({notifications.length})
                    </span>
                    <button onClick={() => setNotifOpen(false)} className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer">
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500">All clear — no urgent alerts.</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            navigate(n.path);
                            setNotifOpen(false);
                          }}
                          className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-navy-800 cursor-pointer"
                        >
                          <span
                            className={cn(
                              'mt-1 h-2 w-2 shrink-0 rounded-full',
                              n.urgent ? 'bg-rose-500' : 'bg-amber-500'
                            )}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{n.title}</div>
                            <div className="text-[11px] text-slate-500 truncate">{n.subtitle}</div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile & Role Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-950 dark:hover:bg-navy-800 cursor-pointer"
                aria-label="Open profile and role switcher"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-900 text-[10px] font-bold text-amber-400 dark:bg-amber-500 dark:text-navy-950">
                  {activeUser?.avatarInitials || 'AD'}
                </div>
                <div className="hidden sm:block text-left">
                  <div className="text-[11px] font-semibold leading-none text-slate-900 dark:text-white">
                    {activeUser?.name.split(' ')[0] || 'Demo'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {ROLE_LABELS[activeRole]}
                  </div>
                </div>
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-navy-900">
                  <div className="border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{activeUser?.name}</div>
                    <div className="text-[11px] text-slate-500">{activeUser?.email}</div>
                    <div className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-[10px] text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                      Demo Role Switcher (not production security)
                    </div>
                  </div>
                  <div className="p-2 space-y-0.5">
                    {(Object.keys(ROLE_LABELS) as RoleKey[]).map((role) => (
                      <button
                        key={role}
                        onClick={() => {
                          state.setActiveRole(role);
                          state.pushToast({
                            title: `Switched demo role`,
                            message: `Viewing as ${ROLE_LABELS[role]} (simulated frontend permissions).`,
                            variant: 'info',
                          });
                          setProfileOpen(false);
                        }}
                        className={cn(
                          'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs cursor-pointer',
                          activeRole === role
                            ? 'bg-amber-50 font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-navy-800'
                        )}
                      >
                        <span>{ROLE_LABELS[role]}</span>
                        {activeRole === role && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
