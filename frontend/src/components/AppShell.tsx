import React, { createContext, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Barcode,
  BarChart3,
  Building2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Home,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  Package,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useSng } from '../store/SngContext';
import { BUSINESS_TYPES, hasPerm } from '../types/sng';
import { CommandPalette } from './CommandPalette';
import { SngWordmark } from './SngComponents';

const ChromeVisibilityContext = createContext<boolean>(true);
export function useChromeVisible(): boolean {
  return useContext(ChromeVisibilityContext);
}

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  active: boolean;
  show?: boolean;
  shortcut?: string;
}

export const AppShell: React.FC<{
  children: React.ReactNode;
  onOpenScanner?: () => void;
}> = ({ children }) => {
  const {
    state,
    currentUser,
    toggleHideAmounts,
    toggleDarkMode,
    triggerSyncNow,
    logoutMerchant,
  } = useSng();
  const location = useLocation();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeMeta = BUSINESS_TYPES[state.shop.businessType];
  const isCustomHub = activeMeta.isCustomIndustryHub;
  const isFashionMode = state.shop.businessType === 'FASHION_RETAIL';

  const canViewSales = hasPerm(currentUser, 'viewSalesTotals');
  const canViewReports = hasPerm(currentUser, 'viewReports');
  const canViewTx = hasPerm(currentUser, 'viewTransactions');
  const canViewCustomers = hasPerm(currentUser, 'viewCustomers');
  const canManageItems = hasPerm(currentUser, 'manageItems');
  const canHub = hasPerm(currentUser, 'accessIndustryHub');
  const canSettings = hasPerm(currentUser, 'manageSettings');

  const activeHubPath = isCustomHub
    ? `${activeMeta.hubPath}?tab=0`
    : isFashionMode
    ? '/fashion/catalogue'
    : '/items';

  const openShift = state.shifts.find((s) => s.closedAt === null);

  useEffect(() => {
    document.documentElement.setAttribute('data-density', state.density || 'comfortable');
  }, [state.density]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
        return;
      }
      if (paletteOpen || drawerOpen || isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'n') {
        e.preventDefault();
        navigate('/new-bill');
      } else if (k === 'b') {
        e.preventDefault();
        navigate('/barcode-studio');
      } else if (k === 'c' && canViewCustomers) {
        e.preventDefault();
        navigate('/customers');
      } else if (k === 's' && canViewCustomers) {
        e.preventDefault();
        navigate('/suppliers');
      } else if (e.key === '/') {
        const searchEl = document.querySelector<HTMLInputElement>('[data-search-input="true"]');
        if (searchEl) {
          e.preventDefault();
          searchEl.focus();
          searchEl.select();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, paletteOpen, drawerOpen, canViewCustomers]);

  const p = location.pathname;

  const topNavItems = [
    { label: 'Home', path: '/dashboard', active: p === '/dashboard', show: true },
    { label: 'Customers', path: '/customers', active: p.startsWith('/customers'), show: canViewCustomers },
    { label: 'Suppliers', path: '/suppliers', active: p.startsWith('/suppliers'), show: canViewCustomers },
    {
      label: activeMeta.primaryTabLabel,
      path: activeHubPath,
      active: p.startsWith('/items') || (isCustomHub && p === activeMeta.hubPath) || p.startsWith('/fashion'),
      show: canHub || canManageItems,
    },
    { label: 'Barcode', path: '/barcode-studio', active: p.startsWith('/barcode-studio'), show: true },
    { label: 'Plans', path: '/transactions/PLANS', active: p === '/transactions/PLANS', show: true },
    { label: 'Reports', path: '/reports', active: p.startsWith('/reports'), show: canViewReports },
    { label: 'More', path: '/more', active: p === '/more', show: true },
  ].filter((i) => i.show);

  const drawerGroups: { title?: string; items: NavItem[] }[] = [
    {
      items: [
        { label: 'Dashboard', path: '/dashboard', icon: <Home size={16} />, active: p === '/dashboard', show: true },
      ],
    },
    {
      title: 'COUNTER',
      items: [
        { label: 'New Bill', path: '/new-bill', icon: <Plus size={16} />, active: p === '/new-bill' || p.startsWith('/billing'), show: true, shortcut: 'N' },
        { label: 'Sales', path: '/transactions/SALE', icon: <Receipt size={16} />, active: p === '/transactions/SALE', show: canViewTx },
        { label: 'Estimates', path: '/transactions/ESTIMATE', icon: <FileSpreadsheet size={16} />, active: p === '/transactions/ESTIMATE', show: canViewTx },
        { label: 'Returns', path: '/transactions/SALE_RETURN', icon: <RotateCcw size={16} />, active: p === '/transactions/SALE_RETURN', show: canViewTx },
      ],
    },
    {
      title: 'PEOPLE',
      items: [
        { label: 'Customers', path: '/customers', icon: <Users size={16} />, active: p.startsWith('/customers'), show: canViewCustomers, shortcut: 'C' },
        { label: 'Suppliers', path: '/suppliers', icon: <Building2 size={16} />, active: p.startsWith('/suppliers'), show: canViewCustomers, shortcut: 'S' },
      ],
    },
    {
      title: 'CATALOG & LABELS',
      items: [
        { label: activeMeta.primaryTabLabel, path: activeHubPath, icon: <Package size={16} />, active: p.startsWith('/items') || (isCustomHub && p === activeMeta.hubPath) || p.startsWith('/fashion'), show: canHub || canManageItems },
        { label: 'Barcode Studio', path: '/barcode-studio', icon: <Barcode size={16} />, active: p.startsWith('/barcode-studio'), show: true, shortcut: 'B' },
        { label: 'Purchases', path: '/transactions/PURCHASE', icon: <ShoppingCart size={16} />, active: p === '/transactions/PURCHASE', show: canViewTx },
      ],
    },
    {
      title: 'FINANCE & PLANS',
      items: [
        { label: 'Money In / Out', path: '/transactions/MONEY_IN', icon: <ArrowLeftRight size={16} />, active: p === '/transactions/MONEY_IN' || p === '/transactions/MONEY_OUT', show: canViewTx },
        { label: 'Expenses', path: '/transactions/EXPENSE', icon: <Wallet size={16} />, active: p === '/transactions/EXPENSE', show: canViewTx },
        { label: 'Reports', path: '/reports', icon: <BarChart3 size={16} />, active: p.startsWith('/reports'), show: canViewReports },
        { label: 'Plans', path: '/transactions/PLANS', icon: <Wallet size={16} />, active: p === '/transactions/PLANS', show: true },
      ],
    },
    {
      title: 'SYSTEM',
      items: [
        { label: 'Printers', path: '/admin/printers', icon: <Printer size={16} />, active: p === '/admin/printers', show: canSettings },
        { label: 'Settings', path: '/admin/shop', icon: <Settings size={16} />, active: p.startsWith('/admin') && p !== '/admin/printers', show: canSettings },
      ],
    },
  ];

  const mobileTabs = [
    { label: 'Home', path: '/dashboard', icon: <Home size={19} />, active: p === '/dashboard' },
    { label: 'Customers', path: '/customers', icon: <Users size={19} />, active: p.startsWith('/customers') },
    {
      label: activeMeta.primaryTabLabel,
      path: activeHubPath,
      icon: <Package size={19} />,
      active: p.startsWith('/items') || (isCustomHub && p === activeMeta.hubPath) || p.startsWith('/fashion'),
    },
    { label: 'More', path: '/more', icon: <MoreHorizontal size={19} />, active: p === '/more' || p.startsWith('/suppliers') || p.startsWith('/barcode-studio') },
  ];

  const handleLogout = () => {
    logoutMerchant();
    navigate('/', { replace: true });
  };

  return (
    <ChromeVisibilityContext.Provider value={true}>
      <div className="min-h-screen flex flex-col bg-[var(--sng-bg)] text-[var(--sng-text-primary)]">
        {/* On-Demand Slide-Over Navigation Drawer (Zero permanent sidebar!) */}
        {drawerOpen && (
          <div className="no-print fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/40 sng-fade-in"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="relative z-10 w-[86%] max-w-[300px] h-full bg-[var(--sng-surface)] border-r border-[var(--sng-border)] flex flex-col shadow-2xl">
              <div className="h-[58px] px-4 flex items-center justify-between border-b border-[var(--sng-border)] shrink-0">
                <div className="flex items-center gap-2">
                  <SngWordmark size="md" className="text-[var(--sng-text-primary)]" />
                  <span className="px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-chip-blue-text)] text-[10.5px] font-bold">
                    POS
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="w-8 h-8 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto sng-no-scrollbar py-3 px-2.5 space-y-4">
                {drawerGroups.map((group, gi) => {
                  const visibleItems = group.items.filter((i) => i.show !== false);
                  if (visibleItems.length === 0) return null;
                  return (
                    <div key={group.title || gi}>
                      {group.title && (
                        <div className="px-2.5 mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--sng-text-secondary)]">
                          {group.title}
                        </div>
                      )}
                      <div className="space-y-0.5">
                        {visibleItems.map((item) => (
                          <button
                            key={item.path}
                            type="button"
                            onClick={() => {
                              navigate(item.path);
                              setDrawerOpen(false);
                            }}
                            className={`w-full h-[38px] px-3 rounded-xl flex items-center justify-between gap-2 text-[13.5px] transition-colors cursor-pointer ${
                              item.active
                                ? 'bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] font-bold'
                                : 'text-[var(--sng-text-secondary)] font-medium hover:bg-[var(--sng-surface-muted)] hover:text-[var(--sng-text-primary)]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              {item.icon}
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.shortcut && (
                              <kbd className="text-[10.5px] font-mono-code text-[var(--text-muted)]">
                                {item.shortcut}
                              </kbd>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </nav>

              <div className="p-3.5 border-t border-[var(--sng-border)] space-y-2.5 shrink-0">
                <div className="flex items-center justify-between text-[12px]">
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--sng-text-primary)] truncate">{state.shop.name}</div>
                    <div className="text-[11px] text-[var(--sng-text-secondary)] truncate">
                      {currentUser.name} · {openShift ? 'Shift Open' : 'Shift Closed'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={triggerSyncNow}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--sng-growth-green)] cursor-pointer shrink-0"
                  >
                    <span className="w-2 h-2 rounded-full bg-[var(--sng-growth-green)]" />
                    Local
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className="flex-1 h-[36px] rounded-full bg-[var(--sng-surface-muted)] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {state.darkMode ? <Sun size={14} /> : <Moon size={14} />}
                    {state.darkMode ? 'Light' : 'Dark'}
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="h-[36px] px-3.5 rounded-full bg-[var(--sng-danger-soft)] text-[var(--sng-danger)] text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut size={14} /> Logout
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sleek Top Navigation Bar (Full-Width, Zero Permanent Sidebar) */}
        <header className="no-print sticky top-0 z-30 h-[60px] bg-[var(--sng-surface)]/95 backdrop-blur-md border-b border-[var(--sng-border)]">
          <div className="h-full max-w-[1260px] mx-auto px-3.5 sm:px-6 flex items-center justify-between gap-3">
            {/* Left: Menu + SNG Wordmark */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="w-9 h-9 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center text-[var(--sng-text-primary)] cursor-pointer"
              >
                <Menu size={20} />
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="flex items-center gap-2 cursor-pointer"
              >
                <SngWordmark size="md" className="text-[var(--sng-text-primary)]" />
              </button>
            </div>

            {/* Center: Clean Desktop Pill Navigation */}
            <nav
              aria-label="Primary Navigation"
              className="hidden lg:flex items-center gap-1 bg-[var(--sng-surface-muted)] p-1 rounded-full border border-[var(--sng-border)] overflow-x-auto sng-no-scrollbar"
            >
              {topNavItems.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`px-3 py-1.5 rounded-full text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                    item.active
                      ? 'bg-[var(--sng-surface)] text-[var(--sng-primary)] font-bold shadow-[0_1px_4px_rgba(16,24,40,0.08)]'
                      : 'text-[var(--sng-text-secondary)] font-semibold hover:text-[var(--sng-text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            {/* Right: Search + Hide + New Bill */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Global search"
                title="Search (Ctrl+K)"
                className="inline-flex items-center gap-1.5 h-[36px] px-3 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface-muted)] hover:border-[var(--sng-primary)] text-[12.5px] font-semibold text-[var(--sng-text-secondary)] cursor-pointer"
              >
                <Search size={14} />
                <span className="hidden xl:inline">Search</span>
                <kbd className="hidden sm:inline text-[10.5px] font-mono-code opacity-80">Ctrl+K</kbd>
              </button>

              {canViewSales && (
                <button
                  type="button"
                  onClick={toggleHideAmounts}
                  aria-label={state.hideDashboardAmounts ? 'Show amounts' : 'Hide amounts'}
                  className="inline-flex items-center justify-center w-[36px] h-[36px] rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] hover:bg-[var(--sng-surface-muted)] text-[var(--sng-text-secondary)] cursor-pointer"
                >
                  {state.hideDashboardAmounts ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate('/new-bill')}
                className="inline-flex items-center gap-1.5 h-[38px] px-4 rounded-full bg-[var(--sng-primary)] text-white text-[13.5px] font-bold shadow-[0_4px_14px_rgba(11,77,179,0.22)] hover:brightness-105 cursor-pointer"
              >
                <Plus size={15} />
                <span>New Bill</span>
              </button>
            </div>
          </div>
        </header>

        {/* Full-Width Centered Main Content */}
        <main className="flex-1 w-full max-w-[1260px] mx-auto px-3.5 sm:px-6 py-5 pb-20 sm:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Bar (<640px) */}
        <nav
          aria-label="Mobile Navigation"
          className="no-print sm:hidden fixed bottom-0 inset-x-0 z-30 h-[56px] bg-[var(--sng-surface)] border-t border-[var(--sng-border)] grid grid-cols-4"
        >
          {mobileTabs.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => navigate(t.path)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
                t.active ? 'text-[var(--sng-primary)]' : 'text-[var(--sng-text-secondary)]'
              }`}
            >
              {t.icon}
              <span className="truncate max-w-[76px]">{t.label}</span>
            </button>
          ))}
        </nav>

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      </div>
    </ChromeVisibilityContext.Provider>
  );
};
