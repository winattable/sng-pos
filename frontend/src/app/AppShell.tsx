import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  LayoutDashboard,
  Receipt,
  FileText,
  RotateCcw,
  Users,
  Truck,
  Package,
  Barcode,
  ShoppingBag,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  BarChart3,
  Printer,
  ShieldCheck,
  Settings,
  Search,
  Plus,
  UtensilsCrossed,
  ChefHat,
  Menu,
  X,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID } from '../db/database';
import { getBusinessTypeMeta } from '../domain/businessTypes';
import { useUiStore } from '../store/uiStore';
import { useT } from '../i18n';
import { CommandPalette } from './CommandPalette';
import { Modal, ToastHost } from '../components/ui';

export function AppShell() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const density = useUiStore((s) => s.density);
  const activeUserId = useUiStore((s) => s.activeUserId);
  const setActiveUserId = useUiStore((s) => s.setActiveUserId);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  const [moreOpen, setMoreOpen] = useState(false);
  const [staffSwitchOpen, setStaffSwitchOpen] = useState(false);

  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const users = useLiveQuery(() => db.users.toArray()) || [];
  const openShift = useLiveQuery(() => db.shifts.where('status').equals('OPEN').first());

  const activeUser = users.find((u) => u.id === activeUserId) || users[0];
  const bizMeta = getBusinessTypeMeta(shop?.businessType);

  // Global keyboard shortcuts (Ctrl/Cmd+K, N, B, C, S, /)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput || e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === 'n') {
        e.preventDefault();
        navigate('/new-bill');
      } else if (k === 'b') {
        e.preventDefault();
        navigate('/barcodes');
      } else if (k === 'c') {
        e.preventDefault();
        navigate('/customers');
      } else if (k === 's') {
        e.preventDefault();
        navigate('/suppliers');
      } else if (e.key === '/') {
        const searchEl = document.querySelector<HTMLInputElement>('[data-page-search="true"]');
        if (searchEl) {
          e.preventDefault();
          searchEl.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, setCommandPaletteOpen]);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-2.5 h-8 rounded-[6px] text-[13px] font-medium sng-transition ${
      isActive
        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
    }`;

  const hubRoute = bizMeta.hubRoute;
  const hubLabel = bizMeta.hubTabLabel;

  const isRestaurant = bizMeta.code === 'RESTAURANT';

  return (
    <div className={`min-h-screen flex bg-[var(--bg-canvas)] ${density === 'compact' ? 'density-compact' : ''}`}>
      {/* Desktop Sidebar (>= 1024px: 228px) & Tablet Icon Rail (640-1023px: 64px) */}
      <aside className="hidden sm:flex flex-col w-[64px] lg:w-[228px] shrink-0 bg-[var(--bg-surface)] border-r border-[var(--border-default)] h-screen sticky top-0">
        {/* Brand Header */}
        <div className="h-[52px] px-3 lg:px-4 border-b border-[var(--border-default)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--accent)] text-white font-semibold text-[12px] flex items-center justify-center shrink-0">
              SNG
            </div>
            <span className="hidden lg:inline font-semibold text-[14.5px] tracking-[-0.02em] text-[var(--text-primary)] truncate">
              SNG POS
            </span>
          </div>
          <span
            title="Offline · Saved locally"
            className="hidden lg:inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] shrink-0"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--positive-fg)]" />
            Local
          </span>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
          <div className="space-y-0.5">
            <NavLink to="/" end className={navLinkClass} title={t('dashboard')}>
              <LayoutDashboard size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('dashboard')}</span>
            </NavLink>
          </div>

          <div className="space-y-0.5">
            <div className="hidden lg:block px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
              Counter
            </div>
            <NavLink to="/new-bill" className={navLinkClass} title={`${t('newBill')} (N)`}>
              <Receipt size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('newBill')}</span>
            </NavLink>
            <NavLink to="/transactions/sale" className={navLinkClass} title={t('sales')}>
              <FileText size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('sales')}</span>
            </NavLink>
            <NavLink to="/transactions/estimate" className={navLinkClass} title={t('estimates')}>
              <FileText size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('estimates')}</span>
            </NavLink>
            <NavLink to="/transactions/sale-return" className={navLinkClass} title={t('returns')}>
              <RotateCcw size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('returns')}</span>
            </NavLink>
            {isRestaurant && (
              <>
                <NavLink to="/tables" className={navLinkClass} title={t('tables')}>
                  <UtensilsCrossed size={16} className="shrink-0" />
                  <span className="hidden lg:inline truncate">{t('tables')}</span>
                </NavLink>
                <NavLink to="/kitchen" className={navLinkClass} title={t('kitchen')}>
                  <ChefHat size={16} className="shrink-0" />
                  <span className="hidden lg:inline truncate">{t('kitchen')}</span>
                </NavLink>
              </>
            )}
          </div>

          <div className="space-y-0.5">
            <div className="hidden lg:block px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
              People
            </div>
            <NavLink to="/customers" className={navLinkClass} title={`${t('customers')} (C)`}>
              <Users size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('customers')}</span>
            </NavLink>
            <NavLink to="/suppliers" className={navLinkClass} title={`${t('suppliers')} (S)`}>
              <Truck size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('suppliers')}</span>
            </NavLink>
          </div>

          <div className="space-y-0.5">
            <div className="hidden lg:block px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
              Catalog & Labels
            </div>
            <NavLink to={hubRoute} className={navLinkClass} title={hubLabel}>
              <Package size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{hubLabel}</span>
            </NavLink>
            {hubRoute !== '/items' && (
              <NavLink to="/items" className={navLinkClass} title="All Items">
                <Package size={16} className="shrink-0" />
                <span className="hidden lg:inline truncate">All Items</span>
              </NavLink>
            )}
            <NavLink to="/barcodes" className={navLinkClass} title={`${t('barcodes')} (B)`}>
              <Barcode size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('barcodes')}</span>
            </NavLink>
            <NavLink to="/transactions/purchase" className={navLinkClass} title={t('purchases')}>
              <ShoppingBag size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('purchases')}</span>
            </NavLink>
          </div>

          <div className="space-y-0.5">
            <div className="hidden lg:block px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
              Finance
            </div>
            <NavLink to="/transactions/money-in" className={navLinkClass} title={t('moneyIn')}>
              <ArrowDownLeft size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('moneyIn')}</span>
            </NavLink>
            <NavLink to="/transactions/money-out" className={navLinkClass} title={t('moneyOut')}>
              <ArrowUpRight size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('moneyOut')}</span>
            </NavLink>
            <NavLink to="/transactions/expense" className={navLinkClass} title={t('expenses')}>
              <Wallet size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('expenses')}</span>
            </NavLink>
            <NavLink to="/reports" className={navLinkClass} title={t('reports')}>
              <BarChart3 size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('reports')}</span>
            </NavLink>
          </div>

          <div className="space-y-0.5">
            <div className="hidden lg:block px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
              System
            </div>
            <NavLink to="/printers" className={navLinkClass} title={t('printers')}>
              <Printer size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('printers')}</span>
            </NavLink>
            <NavLink to="/staff" className={navLinkClass} title={t('staff')}>
              <ShieldCheck size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('staff')}</span>
            </NavLink>
            <NavLink to="/settings" className={navLinkClass} title={t('settings')}>
              <Settings size={16} className="shrink-0" />
              <span className="hidden lg:inline truncate">{t('settings')}</span>
            </NavLink>
          </div>
        </nav>

        {/* Sidebar Footer: Staff Switcher & Shift Status */}
        <div className="p-2.5 border-t border-[var(--border-default)]">
          <button
            onClick={() => setStaffSwitchOpen(true)}
            className="w-full flex items-center gap-2.5 p-1.5 rounded-[6px] hover:bg-[var(--bg-subtle)] text-left cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12px] font-semibold text-[var(--text-primary)] flex items-center justify-center shrink-0">
              {(activeUser?.name || 'O')[0].toUpperCase()}
            </div>
            <div className="hidden lg:block min-w-0 flex-1">
              <div className="text-[12.5px] font-medium text-[var(--text-primary)] truncate">
                {activeUser?.name || 'Owner'} · {shop?.name || 'My Shop'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    openShift ? 'bg-[var(--positive-fg)]' : 'bg-[var(--text-muted)]'
                  }`}
                />
                Shift: {openShift ? 'Open' : 'Closed'}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (52px) */}
        <header className="h-[52px] sticky top-0 z-30 bg-[var(--bg-surface)] border-b border-[var(--border-default)] px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:hidden">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--accent)] text-white font-semibold text-[11px] flex items-center justify-center">
              SNG
            </div>
            <span className="font-semibold text-[14px] text-[var(--text-primary)] truncate max-w-[140px]">
              {shop?.name || 'SNG POS'}
            </span>
          </div>

          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden sm:flex items-center justify-between gap-3 w-full max-w-[380px] h-8 px-3 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[13px] text-[var(--text-muted)] hover:border-[var(--border-strong)] cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search size={14} />
              <span className="truncate">{t('searchPlaceholder')}</span>
            </span>
            <kbd className="text-[11px] font-mono-code px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-default)]">
              Ctrl K
            </kbd>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/new-bill')}
              data-testid="topbar_new_bill_btn"
              className="h-8 px-3 rounded-[6px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer sng-transition"
            >
              <Plus size={15} />
              <span>{t('newBill')}</span>
              <kbd className="hidden md:inline text-[10.5px] font-mono-code opacity-80 ml-0.5">N</kbd>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-6 py-5 pb-20 sm:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile Fixed 56px Bottom Bar (< 640px) — 4 Clear Tabs */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 h-[56px] bg-[var(--bg-surface)] border-t border-[var(--border-default)] grid grid-cols-4">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
            }`
          }
        >
          <LayoutDashboard size={18} />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/customers"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
            }`
          }
        >
          <Users size={18} />
          <span>Customers</span>
        </NavLink>
        <NavLink
          to={hubRoute}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
            }`
          }
        >
          <Package size={18} />
          <span className="truncate max-w-[72px]">{hubLabel}</span>
        </NavLink>
        <button
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            moreOpen ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          <Menu size={18} />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Sheet */}
      {moreOpen && (
        <div className="sm:hidden fixed inset-0 z-50 bg-black/40 flex flex-col justify-end">
          <div className="fixed inset-0" onClick={() => setMoreOpen(false)} />
          <div className="relative z-10 bg-[var(--bg-surface)] rounded-t-[12px] border-t border-[var(--border-default)] max-h-[80vh] overflow-y-auto p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="font-semibold text-[15px]">More</span>
              <button onClick={() => setMoreOpen(false)} aria-label="Close menu" className="p-2">
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Suppliers', to: '/suppliers' },
                { label: 'Barcodes', to: '/barcodes' },
                { label: 'Sales', to: '/transactions/sale' },
                { label: 'Purchases', to: '/transactions/purchase' },
                { label: 'Expenses', to: '/transactions/expense' },
                { label: 'Reports', to: '/reports' },
                { label: 'Printers', to: '/printers' },
                { label: 'Settings', to: '/settings' },
                { label: 'All Items', to: '/items' },
                { label: 'Staff & PINs', to: '/staff' },
                ...(isRestaurant
                  ? [
                      { label: 'Tables', to: '/tables' },
                      { label: 'Kitchen (KDS)', to: '/kitchen' },
                    ]
                  : []),
              ].map((item) => (
                <button
                  key={item.to}
                  onClick={() => {
                    setMoreOpen(false);
                    navigate(item.to);
                  }}
                  className={`h-12 px-3 rounded-[8px] border text-left text-[13.5px] font-medium ${
                    location.pathname === item.to
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Staff Switcher */}
      <Modal
        open={staffSwitchOpen}
        onClose={() => setStaffSwitchOpen(false)}
        title="Switch Active Staff"
      >
        <div className="space-y-2">
          {users
            .filter((u) => u.isActive)
            .map((u) => (
              <button
                key={u.id}
                onClick={() => {
                  setActiveUserId(u.id);
                  setStaffSwitchOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 rounded-[8px] border flex items-center justify-between text-left cursor-pointer ${
                  u.id === activeUser?.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-default)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <div>
                  <div className="text-[13.5px] font-medium text-[var(--text-primary)]">{u.name}</div>
                  <div className="text-[11.5px] text-[var(--text-secondary)]">
                    {u.role} · Max discount {u.maxDiscountPercent}%
                  </div>
                </div>
                {u.id === activeUser?.id && (
                  <span className="text-[11.5px] font-medium text-[var(--accent)]">Active</span>
                )}
              </button>
            ))}
        </div>
      </Modal>

      <CommandPalette />
      <ToastHost />
    </div>
  );
}
