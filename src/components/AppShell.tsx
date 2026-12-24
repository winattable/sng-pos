import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Home,
  LogOut,
  Megaphone,
  Moon,
  Package,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Settings,
  Store,
  Sun,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useSng } from '../store/SngContext';
import { BUSINESS_TYPES, hasPerm } from '../types/sng';
import { formatTimeAgo } from '../utils/money';
import {
  SngCubeIcon,
  SngMenuStaggeredIcon,
  SngNavCustomersIcon,
  SngNavHomeIcon,
  SngNavMoreIcon,
} from './SngIcons';
import { SngHeaderActionPill, SngWordmark } from './SngComponents';

const ChromeVisibilityContext = createContext<boolean>(true);
export function useChromeVisible(): boolean {
  return useContext(ChromeVisibilityContext);
}

interface DrawerGroupProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const DrawerExpandableGroup: React.FC<DrawerGroupProps> = ({
  title,
  subtitle,
  icon,
  expanded,
  onToggle,
  children,
}) => (
  <div className="border-b border-[var(--sng-border)]">
    <button
      type="button"
      onClick={onToggle}
      className="w-full px-5 py-3.5 flex items-center gap-3.5 text-left hover:bg-[var(--sng-surface-muted)]/60 transition-colors cursor-pointer"
    >
      <span className="text-[var(--sng-text-primary)] shrink-0">{icon}</span>
      <div className="flex-1 min-w-0">
        <div className="text-[15.5px] font-bold text-[var(--sng-text-primary)] leading-tight">{title}</div>
        {subtitle && (
          <div className="text-[12.5px] text-[var(--sng-text-secondary)] truncate mt-0.5">{subtitle}</div>
        )}
      </div>
      <ChevronDown
        size={18}
        className={`text-[var(--sng-text-secondary)] transition-transform duration-200 ${
          expanded ? 'rotate-180' : ''
        }`}
      />
    </button>
    {expanded && <div className="pb-2 pl-12 pr-4 space-y-0.5">{children}</div>}
  </div>
);

const DrawerSubItem: React.FC<{
  label: string;
  active?: boolean;
  badge?: string;
  onClick: () => void;
}> = ({ label, active, badge, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-[14px] transition-colors cursor-pointer ${
      active
        ? 'bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] font-bold'
        : 'text-[var(--sng-text-primary)] font-medium hover:bg-[var(--sng-surface-muted)]'
    }`}
  >
    <span className="truncate">{label}</span>
    {badge && (
      <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--sng-soft-blue)] text-[var(--sng-chip-blue-text)]">
        {badge}
      </span>
    )}
  </button>
);

export const AppShell: React.FC<{
  children: React.ReactNode;
  onOpenScanner?: () => void;
}> = ({ children, onOpenScanner }) => {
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

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const chromeVisibleRef = useRef(true);
  const lastScrollY = useRef(0);
  const scrollAcc = useRef(0);
  const rafId = useRef<number | null>(null);

  const isAdminRoute = location.pathname.startsWith('/admin');
  const activeMeta = BUSINESS_TYPES[state.shop.businessType];
  const isRestaurantMode = activeMeta.usesTablesAndKot;
  const isCustomHub = activeMeta.isCustomIndustryHub;
  const isFashionMode = state.shop.businessType === 'FASHION_RETAIL';

  const canViewSales = hasPerm(currentUser, 'viewSalesTotals');
  const canViewReports = hasPerm(currentUser, 'viewReports');
  const canViewTx = hasPerm(currentUser, 'viewTransactions');
  const canViewCustomers = hasPerm(currentUser, 'viewCustomers');
  const canManageItems = hasPerm(currentUser, 'manageItems');
  const canLoyalty = hasPerm(currentUser, 'manageLoyalty');
  const canHub = hasPerm(currentUser, 'accessIndustryHub');
  const canSettings = hasPerm(currentUser, 'manageSettings');

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    industry: true,
    restaurant: true,
    fashion: true,
    transactions: false,
    party: false,
    reports: false,
    admin: isAdminRoute,
  });

  useEffect(() => {
    chromeVisibleRef.current = true;
    setChromeVisible(true);
    setDrawerOpen(false);
    scrollAcc.current = 0;
    lastScrollY.current = 0;
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (isAdminRoute) setOpenGroups((g) => ({ ...g, admin: true }));
  }, [location.pathname, isAdminRoute]);

  // Smooth rAF-throttled scroll listener (zero listener re-attach churn)
  useEffect(() => {
    const updateChrome = (visible: boolean) => {
      if (chromeVisibleRef.current !== visible) {
        chromeVisibleRef.current = visible;
        setChromeVisible(visible);
      }
    };

    const onScroll = () => {
      if (rafId.current !== null) return;
      rafId.current = window.requestAnimationFrame(() => {
        rafId.current = null;
        const y = window.scrollY;
        const dy = y - lastScrollY.current;
        lastScrollY.current = y;

        if (y <= 24) {
          scrollAcc.current = 0;
          updateChrome(true);
          return;
        }

        const maxY = document.documentElement.scrollHeight - window.innerHeight;
        if (maxY > 60 && y >= maxY - 24) {
          scrollAcc.current = 0;
          updateChrome(true);
          return;
        }

        if ((dy > 0 && scrollAcc.current < 0) || (dy < 0 && scrollAcc.current > 0)) {
          scrollAcc.current = 0;
        }
        scrollAcc.current += dy;

        if (scrollAcc.current > 40) {
          updateChrome(false);
          scrollAcc.current = 0;
        } else if (scrollAcc.current < -24) {
          updateChrome(true);
          scrollAcc.current = 0;
        }
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId.current !== null) window.cancelAnimationFrame(rafId.current);
    };
  }, []);

  // Global keyboard shortcuts: F2 -> + New Bill, Ctrl+K -> Items Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        navigate('/billing/new');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        navigate(isCustomHub ? `${activeMeta.hubPath}?tab=0` : '/items');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, isCustomHub, activeMeta.hubPath]);

  const thirdTabPath = isCustomHub
    ? `${activeMeta.hubPath}?tab=0`
    : isFashionMode
    ? '/fashion/catalogue'
    : '/items';

  const navTabs = [
    { id: 'home', path: '/dashboard', label: 'Home', icon: <SngNavHomeIcon size={22} />, show: true },
    { id: 'customers', path: '/customers', label: 'Parties', icon: <SngNavCustomersIcon size={22} />, show: canViewCustomers },
    { id: 'items', path: thirdTabPath, label: activeMeta.primaryTabLabel, icon: <SngCubeIcon size={22} />, show: canHub || canManageItems },
    { id: 'more', path: '/more', label: 'More', icon: <SngNavMoreIcon size={22} />, show: true },
  ].filter((t) => t.show);

  const topNavItems = [
    { label: 'Home', path: '/dashboard', show: true, active: location.pathname === '/dashboard' || location.pathname === '/tables' || location.pathname === '/kitchen' },
    { label: 'Parties', path: '/customers', show: canViewCustomers, active: location.pathname.startsWith('/customers') },
    { label: activeMeta.primaryTabLabel, path: thirdTabPath, show: canHub || canManageItems, active: location.pathname.startsWith('/items') || (isCustomHub && location.pathname === activeMeta.hubPath) || location.pathname.startsWith('/fashion') },
    { label: 'Loyalty', path: '/loyalty', show: canLoyalty, active: location.pathname === '/loyalty' },
    { label: 'Reports', path: '/reports', show: canViewReports, active: location.pathname.startsWith('/reports') },
    { label: 'More', path: '/more', show: true, active: location.pathname === '/more' },
    { label: 'Admin', path: '/admin/shop', show: canSettings, active: isAdminRoute },
  ].filter((i) => i.show);

  const activeTabIndex = (() => {
    const p = location.pathname;
    if (p === '/dashboard' || p === '/tables' || p === '/kitchen') return 0;
    if (p.startsWith('/customers')) return 1;
    if (p.startsWith('/items') || (isCustomHub && p === activeMeta.hubPath) || p.startsWith('/fashion')) return 2;
    return 3;
  })();

  const hideBottomBarOn =
    location.pathname.startsWith('/billing') || location.pathname.startsWith('/bills/');
  const showFloatingBottomNav = !hideBottomBarOn;
  const activeBroadcast = state.broadcasts.find((b) => b.isActive);

  const go = (path: string) => {
    navigate(path);
    setDrawerOpen(false);
  };

  const handleLogout = () => {
    logoutMerchant();
    navigate('/', { replace: true });
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[var(--sng-surface)] text-[var(--sng-text-primary)] overflow-y-auto">
      {/* Top Profile Header */}
      <div className="px-6 pt-5 pb-4 border-b border-[var(--sng-border)]">
        <div className="flex items-center justify-between">
          <div className="w-[62px] h-[62px] rounded-full bg-[var(--sng-primary)] flex items-center justify-center shadow-sm overflow-hidden shrink-0">
            {state.shop.logoUrl ? (
              <img src={state.shop.logoUrl} alt={state.shop.name} className="w-full h-full object-cover" />
            ) : (
              <SngWordmark size="sm" className="text-white leading-none" />
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => go('/admin/printers')}
              title="Printers"
              className="relative w-11 h-11 rounded-full flex items-center justify-center hover:bg-[var(--sng-surface-muted)] cursor-pointer"
            >
              <Printer size={22} />
              {state.printers.length > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--sng-primary)] text-white text-[10.5px] font-bold flex items-center justify-center">
                  {state.printers.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => go('/admin/shop')}
              title="Shop Settings"
              className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-[var(--sng-surface-muted)] cursor-pointer"
            >
              <Settings size={22} />
            </button>
          </div>
        </div>

        <div className="mt-4">
          <div className="text-[20px] leading-[25px] font-bold tracking-[-0.3px] text-[var(--sng-text-primary)] truncate">
            {state.shop.name}
          </div>
          <div className="text-[14.5px] text-[var(--sng-text-secondary)] mt-1">
            {state.shop.phone}
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => go('/admin/shop')}
            className="text-[14.5px] font-medium text-[var(--sng-primary)] hover:underline cursor-pointer"
          >
            View Profile
          </button>
          <span className="text-[11.5px] text-[var(--sng-text-secondary)]">
            {currentUser.name} ({currentUser.role})
          </span>
        </div>

        {/* Status capsule */}
        <button
          type="button"
          onClick={triggerSyncNow}
          className="mt-3 w-full rounded-full bg-[var(--sng-surface-muted)] px-3.5 py-2 flex items-center justify-between text-[12px] font-semibold cursor-pointer hover:opacity-90"
        >
          <span className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                state.isOnline ? 'bg-[#16A34A]' : 'bg-[#D97706]'
              }`}
            />
            <span>SNG POS | {state.isOnline ? 'ACTIVE' : 'OFFLINE'}</span>
          </span>
          <span className="text-[var(--sng-text-secondary)] font-normal">
            {formatTimeAgo(state.lastSyncedAt)}
          </span>
        </button>
      </div>

      {/* Menu Tree: HOME ALWAYS FIRST */}
      <div className="flex-1">
        <button
          type="button"
          onClick={() => go('/dashboard')}
          className={`w-full px-5 py-3.5 border-b border-[var(--sng-border)] flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
            location.pathname === '/dashboard'
              ? 'bg-[var(--sng-soft-blue)]/65'
              : 'hover:bg-[var(--sng-surface-muted)]/60'
          }`}
        >
          <Home
            size={21}
            className={
              location.pathname === '/dashboard'
                ? 'text-[var(--sng-primary)]'
                : 'text-[var(--sng-text-primary)]'
            }
          />
          <div className="flex-1 min-w-0">
            <div
              className={`text-[15.5px] font-bold ${
                location.pathname === '/dashboard'
                  ? 'text-[var(--sng-primary)]'
                  : 'text-[var(--sng-text-primary)]'
              }`}
            >
              Home
            </div>
            <div className="text-[12px] text-[var(--sng-text-secondary)] truncate">
              Today&apos;s sales, bills &amp; daily overview
            </div>
          </div>
          <ChevronRight size={17} className="text-[var(--sng-text-secondary)]" />
        </button>

        {isCustomHub && canHub && (
          <DrawerExpandableGroup
            title={activeMeta.shortLabel}
            subtitle="Active industry hub shortcuts"
            icon={<Store size={20} />}
            expanded={!!openGroups.industry}
            onToggle={() => setOpenGroups((g) => ({ ...g, industry: !g.industry }))}
          >
            {activeMeta.hubTabs.map((t, idx) => (
              <DrawerSubItem
                key={t.key}
                label={t.label}
                active={location.pathname === activeMeta.hubPath && (location.search === `?tab=${idx}` || (idx === 0 && !location.search))}
                onClick={() => go(`${activeMeta.hubPath}?tab=${idx}`)}
              />
            ))}
            <DrawerSubItem
              label="Suppliers & Purchase"
              active={location.pathname === '/transactions/PURCHASE'}
              onClick={() => go('/transactions/PURCHASE')}
            />
            {canViewReports && (
              <DrawerSubItem
                label="Sales & Stock Reports"
                active={location.pathname === '/reports'}
                onClick={() => go('/reports')}
              />
            )}
            {canSettings && (
              <DrawerSubItem
                label={`${activeMeta.shortLabel} Config`}
                active={location.pathname === '/industry-config'}
                onClick={() => go('/industry-config')}
              />
            )}
          </DrawerExpandableGroup>
        )}

        {isFashionMode && canHub && (
          <DrawerExpandableGroup
            title="Fashion Retail Suite"
            subtitle="Catalogue, POS, GST slabs, schemes & alterations"
            icon={<Store size={20} />}
            expanded={!!openGroups.fashion}
            onToggle={() => setOpenGroups((g) => ({ ...g, fashion: !g.fashion }))}
          >
            <DrawerSubItem label="Catalogue" active={location.pathname === '/fashion/catalogue'} onClick={() => go('/fashion/catalogue')} />
            <DrawerSubItem label="POS Billing" active={location.pathname === '/fashion/billing'} onClick={() => go('/fashion/billing')} />
            <DrawerSubItem label="Tax Slabs (5% / 12%)" active={location.pathname === '/fashion/tax-slabs'} onClick={() => go('/fashion/tax-slabs')} />
            <DrawerSubItem label="Returns & Exchanges" active={location.pathname === '/fashion/returns'} onClick={() => go('/fashion/returns')} />
            <DrawerSubItem label="Stock Count & Transfers" active={location.pathname === '/fashion/stock-count'} onClick={() => go('/fashion/stock-count')} />
            <DrawerSubItem label="Schemes & Offers" active={location.pathname === '/fashion/schemes'} onClick={() => go('/fashion/schemes')} />
            <DrawerSubItem label="Loyalty Points" active={location.pathname === '/fashion/loyalty'} onClick={() => go('/fashion/loyalty')} />
            <DrawerSubItem label="Store Credit" active={location.pathname === '/fashion/credit'} onClick={() => go('/fashion/credit')} />
            <DrawerSubItem label="Alterations" active={location.pathname === '/fashion/alterations'} onClick={() => go('/fashion/alterations')} />
            <DrawerSubItem label="Online Store" active={location.pathname === '/fashion/online-store'} onClick={() => go('/fashion/online-store')} />
            <DrawerSubItem label="Reports & Analytics" active={location.pathname === '/fashion/reports'} onClick={() => go('/fashion/reports')} />
            <DrawerSubItem label="Fashion Settings" active={location.pathname === '/fashion/settings'} onClick={() => go('/fashion/settings')} />
          </DrawerExpandableGroup>
        )}

        {isRestaurantMode && canHub && (
          <DrawerExpandableGroup
            title="Restaurant"
            subtitle="Tables, Kitchen KOT & active orders"
            icon={<UtensilsCrossed size={20} />}
            expanded={!!openGroups.restaurant}
            onToggle={() => setOpenGroups((g) => ({ ...g, restaurant: !g.restaurant }))}
          >
            <DrawerSubItem
              label="POS Billing Counter"
              active={location.pathname === '/billing/new'}
              onClick={() => go('/billing/new')}
            />
            <DrawerSubItem
              label="Tables & Floor"
              active={location.pathname === '/tables'}
              onClick={() => go('/tables')}
            />
            <DrawerSubItem
              label="Kitchen Display (KOT)"
              active={location.pathname === '/kitchen'}
              badge={`${state.kots.filter((k) => k.status !== 'SERVED').length}`}
              onClick={() => go('/kitchen')}
            />
          </DrawerExpandableGroup>
        )}

        {canLoyalty && (
          <DrawerSubItem
            label="Loyalty Points"
            active={location.pathname === '/loyalty'}
            onClick={() => go('/loyalty')}
          />
        )}

        {canViewTx && (
          <DrawerExpandableGroup
            title="Transactions"
            subtitle="Sales, purchases, quotes, expenses"
            icon={<Receipt size={20} />}
            expanded={!!openGroups.transactions}
            onToggle={() => setOpenGroups((g) => ({ ...g, transactions: !g.transactions }))}
          >
          <DrawerSubItem
            label="Sales & Print Bills"
            active={location.pathname === '/transactions/SALE'}
            onClick={() => go('/transactions/SALE')}
          />
          <DrawerSubItem
            label="Sale Returns"
            active={location.pathname === '/transactions/SALE_RETURN'}
            onClick={() => go('/transactions/SALE_RETURN')}
          />
          <DrawerSubItem
            label="Purchases"
            active={location.pathname === '/transactions/PURCHASE'}
            onClick={() => go('/transactions/PURCHASE')}
          />
          <DrawerSubItem
            label="Estimates / Quotations"
            active={location.pathname === '/transactions/ESTIMATE'}
            onClick={() => go('/transactions/ESTIMATE')}
          />
          <DrawerSubItem
            label="Expenses"
            active={location.pathname === '/transactions/EXPENSE'}
            onClick={() => go('/transactions/EXPENSE')}
          />
          <DrawerSubItem
            label="Money In"
            active={location.pathname === '/transactions/MONEY_IN'}
            onClick={() => go('/transactions/MONEY_IN')}
          />
          <DrawerSubItem
            label="Money Out"
            active={location.pathname === '/transactions/MONEY_OUT'}
            onClick={() => go('/transactions/MONEY_OUT')}
          />
        </DrawerExpandableGroup>
        )}

        {(canViewCustomers || canManageItems) && (
        <DrawerExpandableGroup
          title="Party & Inventory"
          subtitle="Customers, items, low stock, CSV"
          icon={<Package size={20} />}
          expanded={!!openGroups.party}
          onToggle={() => setOpenGroups((g) => ({ ...g, party: !g.party }))}
        >
          {canViewCustomers && (
            <DrawerSubItem
              label="Customers & Suppliers"
              active={location.pathname === '/customers'}
              onClick={() => go('/customers')}
            />
          )}
          {canManageItems && (
            <>
              <DrawerSubItem
                label="Items Catalog"
                active={location.pathname === '/items'}
                onClick={() => go('/items')}
              />
              <DrawerSubItem
                label="CSV Bulk Import"
                active={location.pathname === '/items/import'}
                onClick={() => go('/items/import')}
              />
            </>
          )}
        </DrawerExpandableGroup>
        )}

        {canViewReports && (
        <DrawerExpandableGroup
          title="Reports & Analytics"
          subtitle="Day book, GST GSTR-1, P&L, shifts"
          icon={<BarChart3 size={20} />}
          expanded={!!openGroups.reports}
          onToggle={() => setOpenGroups((g) => ({ ...g, reports: !g.reports }))}
        >
          <DrawerSubItem
            label="Reports Hub"
            active={location.pathname === '/reports'}
            onClick={() => go('/reports')}
          />
        </DrawerExpandableGroup>
        )}

        {canSettings && (
          <DrawerExpandableGroup
            title="Shop Admin"
            subtitle="Staff RBAC, devices, tax, receipt, plan"
            icon={<Store size={20} />}
            expanded={!!openGroups.admin}
            onToggle={() => setOpenGroups((g) => ({ ...g, admin: !g.admin }))}
          >
            <DrawerSubItem
              label="Shop Profile & Branding"
              active={location.pathname === '/admin/shop'}
              onClick={() => go('/admin/shop')}
            />
            <DrawerSubItem
              label="Staff & Permissions"
              active={location.pathname === '/admin/staff'}
              onClick={() => go('/admin/staff')}
            />
            <DrawerSubItem
              label="Active Devices & Sync"
              active={location.pathname === '/admin/devices'}
              onClick={() => go('/admin/devices')}
            />
            <DrawerSubItem
              label="Billing & Receipt Designer"
              active={location.pathname === '/admin/billing'}
              onClick={() => go('/admin/billing')}
            />
            <DrawerSubItem
              label="Printers & KOT Stations"
              active={location.pathname === '/admin/printers'}
              onClick={() => go('/admin/printers')}
            />
            <DrawerSubItem
              label="Data Backup & Audit Log"
              active={location.pathname === '/admin/data'}
              onClick={() => go('/admin/data')}
            />
            {isCustomHub && canHub && (
              <DrawerSubItem
                label={`${activeMeta.shortLabel} Config`}
                active={location.pathname === '/industry-config'}
                onClick={() => go('/industry-config')}
              />
            )}
            <DrawerSubItem
              label="Setup Wizard (Switch Business)"
              active={location.pathname === '/onboarding'}
              onClick={() => go('/onboarding')}
            />
          </DrawerExpandableGroup>
        )}
      </div>

      {/* Bottom theme & Sign Out footer */}
      <div className="p-4 border-t border-[var(--sng-border)] flex items-center gap-2">
        <button
          type="button"
          onClick={toggleDarkMode}
          className="flex-1 min-h-[42px] px-3 rounded-full bg-[var(--sng-surface-muted)] text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {state.darkMode ? <Sun size={15} /> : <Moon size={15} />}
          {state.darkMode ? 'Light' : 'Dark'}
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="min-h-[42px] px-3.5 rounded-full bg-[var(--sng-danger-soft)] text-[var(--sng-danger)] text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut size={15} />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <ChromeVisibilityContext.Provider value={chromeVisible}>
      <div className="min-h-screen flex flex-col bg-[var(--sng-bg)] text-[var(--sng-text-primary)]">
        {/* Slide-Over Navigation Drawer (opened on demand only — zero permanent sidebar!) */}
        {drawerOpen && (
          <div className="no-print fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-[2px] sng-fade-in"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="relative w-[88%] max-w-[340px] h-full bg-[var(--sng-surface)] shadow-2xl z-10 border-r border-[var(--sng-border)]">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-[var(--sng-surface-muted)] hover:brightness-95 flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
              {renderSidebarContent()}
            </div>
          </div>
        )}

        {/* Main Full-Width Content Column */}
        <div className="flex-1 min-w-0 max-w-full overflow-x-clip flex flex-col">
          {/* Sleek Frosted Top Navigation Bar (no permanent sidebar) */}
          <header className="no-print sticky top-0 z-30 h-[62px] bg-[var(--sng-surface)]/92 backdrop-blur-md border-b border-[var(--sng-border)]/80">
            <div className="h-full max-w-[1240px] mx-auto px-3.5 sm:px-6 flex items-center justify-between gap-3">
              {/* Left: Menu trigger + Brand */}
              <div className="flex items-center gap-2 min-w-0 shrink-0">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open Menu"
                  className="w-[40px] h-[40px] flex items-center justify-center rounded-full hover:bg-[var(--sng-surface-muted)] text-[var(--sng-text-primary)] cursor-pointer shrink-0 transition-colors"
                >
                  <SngMenuStaggeredIcon size={21} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <SngWordmark size="md" className="text-[var(--sng-text-primary)]" />
                  {isAdminRoute && (
                    <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-chip-blue-text)] text-[10.5px] font-bold tracking-wide uppercase">
                      Admin
                    </span>
                  )}
                </button>
              </div>

              {/* Center: Clean Desktop Pill Navigation (filtered by staff permissions) */}
              <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1 bg-[var(--sng-surface-muted)]/85 p-1 rounded-full border border-[var(--sng-border)]/70">
                {topNavItems.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => navigate(item.path)}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                      item.active
                        ? 'bg-[var(--sng-surface)] text-[var(--sng-primary)] font-bold shadow-[0_1px_4px_rgba(16,24,40,0.08)]'
                        : 'text-[var(--sng-text-secondary)] font-semibold hover:text-[var(--sng-text-primary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>

              {/* Right: Status dot + Quick Action Pill */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={triggerSyncNow}
                  title={`Synced ${formatTimeAgo(state.lastSyncedAt)} — click to sync`}
                  className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--sng-surface-muted)]/85 text-[12px] font-semibold text-[var(--sng-text-secondary)] hover:text-[var(--sng-text-primary)] cursor-pointer transition-colors"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      state.isOnline ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                    }`}
                  />
                  <span className="truncate max-w-[140px]">{state.shop.name}</span>
                </button>

                {location.pathname === '/items' && onOpenScanner ? (
                  <SngHeaderActionPill
                    text="Scan QR"
                    icon={<QrCode size={17} />}
                    onClick={onOpenScanner}
                  />
                ) : canViewSales ? (
                  <SngHeaderActionPill
                    text={state.hideDashboardAmounts ? 'Show' : 'Hide'}
                    icon={state.hideDashboardAmounts ? <Eye size={17} /> : <EyeOff size={17} />}
                    onClick={toggleHideAmounts}
                  />
                ) : (
                  <span className="px-3 py-1.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[11.5px] font-bold">
                    {currentUser.role}
                  </span>
                )}
              </div>
            </div>
          </header>

          {/* Maintenance or Announcement Banner */}
          {state.globalConfig.maintenanceEnabled && (
            <div className="no-print bg-[var(--sng-warning-soft)] text-[var(--sng-warning)] px-4 py-2 text-[13px] font-medium border-b border-[var(--sng-warning)]/20 flex items-center justify-center gap-2">
              <Activity size={15} />
              <span>{state.globalConfig.maintenanceBanner}</span>
            </div>
          )}
          {activeBroadcast && (
            <div className="no-print bg-[var(--sng-soft-blue)] text-[var(--sng-deep-hero)] px-4 sm:px-6 py-2 text-[12.5px] border-b border-[var(--sng-highlight-border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Megaphone size={15} className="text-[var(--sng-primary)] shrink-0" />
                <span className="truncate">
                  <strong>{activeBroadcast.title}:</strong> {activeBroadcast.message}
                </span>
              </div>
              <button
                type="button"
                onClick={triggerSyncNow}
                className="shrink-0 px-2.5 py-1 rounded-full bg-white/80 hover:bg-white inline-flex items-center gap-1 font-bold text-[var(--sng-primary)] cursor-pointer"
              >
                <RefreshCw size={13} /> Sync
              </button>
            </div>
          )}

          {/* Main Screen Container — Clean Centered Editorial Layout */}
          <main
            className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 max-w-[1240px] ${
              showFloatingBottomNav ? 'pb-44 lg:pb-14' : 'pb-14'
            }`}
          >
            {children}
          </main>
        </div>

        {/* Floating Frosted-Glass Pill Bottom Navigation (< 1024px) */}
        {showFloatingBottomNav && (
          <nav
            aria-label="Bottom Navigation"
            className={`no-print lg:hidden fixed bottom-[16px] left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[440px] z-40 sng-chrome-glide ${
              chromeVisible ? '' : 'sng-chrome-glide-hidden'
            }`}
          >
            <div className="sng-glass-nav rounded-full px-[5px] py-[4px] relative">
              <div
                className="absolute top-[4px] bottom-[4px] left-[5px] rounded-full bg-[var(--sng-glass-pill-bg)] border border-[var(--sng-glass-pill-border)] shadow-[0_4px_12px_rgba(10,31,68,0.10)] pointer-events-none"
                style={{
                  width: `calc((100% - 10px) / ${navTabs.length})`,
                  transform: `translateX(${Math.min(activeTabIndex, Math.max(0, navTabs.length - 1)) * 100}%)`,
                  transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
              <div className="grid relative z-10" style={{ gridTemplateColumns: `repeat(${navTabs.length}, minmax(0, 1fr))` }}>
                {navTabs.map((tab, idx) => {
                  const selected = idx === activeTabIndex;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => navigate(tab.path)}
                      className="min-h-[54px] rounded-full flex flex-col items-center justify-center gap-[2px] px-1 cursor-pointer"
                    >
                      <span
                        className={`transition-transform duration-150 ${
                          selected
                            ? 'text-[var(--sng-primary)] scale-[1.06]'
                            : 'text-[var(--sng-text-primary)]/85'
                        }`}
                      >
                        {tab.icon}
                      </span>
                      <span
                        className={`text-[11.5px] leading-[14px] ${
                          selected
                            ? 'font-bold text-[var(--sng-primary)]'
                            : 'font-semibold text-[var(--sng-text-primary)]/85'
                        }`}
                      >
                        {tab.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>
        )}
      </div>
    </ChromeVisibilityContext.Provider>
  );
};
