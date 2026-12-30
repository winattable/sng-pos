import React, { useEffect, useRef, useState } from 'react';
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
  LogOut,
  ChevronDown,
  Store,
  Gift,
  Sliders,
  Landmark,
  Languages,
  Volume2,
  Database,
  Sparkles,
  Crown,
  Share2,
  HelpCircle,
  MessageSquare,
  Layers,
  Clock,
  Wand2,
  AlertTriangle,
  Boxes,
  Bot,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID } from '../db/database';
import { getBusinessTypeMeta } from '../domain/businessTypes';
import { getStaffVisibility, isRouteAllowedForStaff } from '../domain/staffVisibility';
import {
  PLAN_CATALOG,
  buildPlanWhatsAppUrl,
  isRouteAllowedForPlan,
  requiredPlanForRoute,
  useSubscription,
} from '../domain/subscription';
import { formatDateTime } from '../domain/money';
import { useUiStore } from '../store/uiStore';
import { useT } from '../i18n';
import { LanguageDomTranslator } from '../i18n/domTranslator';
import { CommandPalette } from './CommandPalette';
import { HelpBotDrawer } from '../components/HelpBotDrawer';
import { Badge, Button, Modal, Panel, ToastHost } from '../components/ui';

const SIDEBAR_ACCORDION_KEY = 'sng_pos_sidebar_open_groups_v11';

function loadOpenGroups(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(SIDEBAR_ACCORDION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    business: true,
    inventory: true,
    transactions: false,
    payments: false,
    tools: false,
    settings: false,
    help: false,
  };
}

interface SubItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  iconTone?: string;
}

function SidebarAccordion({
  id,
  label,
  icon,
  iconTone = 'bg-[var(--primary-soft)] text-[var(--primary)]',
  open,
  onToggle,
  items,
  currentPath,
}: {
  id: string;
  label: string;
  icon: React.ReactNode;
  iconTone?: string;
  open: boolean;
  onToggle: () => void;
  items: SubItem[];
  currentPath: string;
}) {
  const hasActiveChild = items.some((it) => currentPath === it.to.split('?')[0]);

  return (
    <div className="space-y-1">
      <button
        type="button"
        data-testid={`sidebar_group_${id}`}
        onClick={onToggle}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={`w-full flex items-center justify-between gap-2 px-3 min-h-[44px] rounded-[14px] text-[14px] sng-transition cursor-pointer border ${
          hasActiveChild && !open
            ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-bold border-[var(--highlight-border)]'
            : 'text-[var(--text-primary)] font-bold hover:bg-[var(--bg-muted)] border-transparent'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-7 h-7 rounded-[9px] flex items-center justify-center shrink-0 ${iconTone}`}
          >
            {icon}
          </span>
          <span className="hidden lg:inline truncate">{label}</span>
        </span>
        <ChevronDown
          size={16}
          className={`hidden lg:block text-[var(--text-secondary)] shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="hidden lg:block ml-2 pl-2 pr-1 py-1.5 rounded-[14px] bg-[var(--bg-muted)]/60 space-y-0.5">
          {items.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 min-h-[44px] rounded-[12px] text-[13.5px] sng-transition ${
                  isActive
                    ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-bold'
                    : 'text-[var(--text-secondary)] font-semibold hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              {it.iconTone ? (
                <span className={`w-6 h-6 rounded-[8px] flex items-center justify-center shrink-0 ${it.iconTone}`}>
                  {it.icon}
                </span>
              ) : (
                <span className="shrink-0">{it.icon}</span>
              )}
              <span className="truncate">{it.label}</span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export function AppShell() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const density = useUiStore((s) => s.density);
  const activeUserId = useUiStore((s) => s.activeUserId);
  const setActiveUserId = useUiStore((s) => s.setActiveUserId);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const logout = useUiStore((s) => s.logout);

  const [moreOpen, setMoreOpen] = useState(false);
  const [staffSwitchOpen, setStaffSwitchOpen] = useState(false);
  const [helpBotOpen, setHelpBotOpen] = useState(false);
  const [mobileNavVisible, setMobileNavVisible] = useState(true);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(loadOpenGroups);
  const lastScrollY = useRef(0);

  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const users = useLiveQuery(() => db.users.toArray()) || [];
  const openShift = useLiveQuery(() => db.shifts.where('status').equals('OPEN').first());

  const activeUser = users.find((u) => u.id === activeUserId) || users[0];
  const isOwner = (activeUser?.role || 'OWNER') === 'OWNER';
  const staffVis = getStaffVisibility(activeUser?.id || 'user_owner', activeUser?.role || 'OWNER');
  const bizMeta = getBusinessTypeMeta(shop?.businessType);
  const { sub, expired, daysRemaining, entitlements } = useSubscription();

  useEffect(() => {
    document.title = `${shop?.name || 'SNG POS'} — Offline-First Counter POS`;
  }, [shop?.name, location.pathname]);

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(SIDEBAR_ACCORDION_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Auto-expand whichever dropdown contains the active route
  useEffect(() => {
    const p = location.pathname;
    const autoOpen: string[] = [];
    if (p.startsWith('/transactions/money-') || p === '/reports/shifts') autoOpen.push('payments');
    else if (p.startsWith('/transactions/')) autoOpen.push('transactions');
    if (
      p.startsWith('/inventory') ||
      p === '/reports/stock-summary' ||
      p === '/items' ||
      p === '/customers' ||
      p === '/whatsapp-offers' ||
      p === '/suppliers'
    ) {
      autoOpen.push('inventory');
    }
    if (p.startsWith('/settings/') || p === '/industry-config') autoOpen.push('settings');
    if (['/staff', '/greetings', '/premium', '/referrals'].includes(p)) autoOpen.push('tools');
    if (['/help', '/feedback'].includes(p)) autoOpen.push('help');
    if (['/tables', '/kitchen', '/fashion'].some((x) => p.startsWith(x)) || p === bizMeta.hubRoute) {
      autoOpen.push('business');
    }
    if (autoOpen.length > 0) {
      setOpenGroups((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const k of autoOpen) {
          if (!next[k]) {
            next[k] = true;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
  }, [location.pathname, bizMeta.hubRoute]);

  // Smooth mobile bottom-bar scroll hide/reveal
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y > lastScrollY.current + 12 && y > 80) setMobileNavVisible(false);
      else if (y < lastScrollY.current - 8 || y <= 40) setMobileNavVisible(true);
      lastScrollY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    `flex items-center gap-3 px-3.5 min-h-[44px] rounded-[14px] text-[14px] sng-transition ${
      isActive
        ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-bold border border-[var(--highlight-border)]'
        : 'text-[var(--text-secondary)] font-semibold hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] border border-transparent'
    }`;

  // Build Active Business Dropdown Items dynamically (100% driven by Owner-configured StaffVisibility)
  const rawBusinessItems: Array<SubItem & { visible?: boolean }> =
    bizMeta.code === 'RESTAURANT'
      ? [
          { label: 'Tables', to: '/tables', icon: <UtensilsCrossed size={16} />, visible: true },
          { label: 'Kitchen (KDS)', to: '/kitchen', icon: <ChefHat size={16} />, visible: true },
          { label: 'Menu Items', to: '/items', icon: <Package size={16} />, visible: staffVis.canViewInventory },
          { label: 'Restaurant Settings', to: '/settings/industry-config', icon: <Sliders size={16} />, visible: staffVis.canManageSettings },
        ]
      : bizMeta.code === 'FASHION_RETAIL'
      ? [
          { label: 'Visual Fashion POS', to: '/fashion/catalogue', icon: <Receipt size={16} />, visible: staffVis.canBill },
          { label: 'Purchase Stock-In', to: '/transactions/purchase', icon: <ShoppingBag size={16} />, visible: staffVis.canViewSuppliers },
          { label: 'Returns & Exchanges', to: '/transactions/sale-return', icon: <RotateCcw size={16} />, visible: staffVis.canViewSalesAndAmounts },
          { label: 'Fashion Reports', to: '/reports', icon: <BarChart3 size={16} />, visible: staffVis.canViewReports && entitlements.hasOwnerPrivatePanel },
        ]
      : [
          ...bizMeta.hubTabs.map((ht, i) => ({
            label: ht.label,
            to: `${bizMeta.hubRoute}?tab=${i}`,
            icon: <Layers size={16} />,
            visible: ht.label.toLowerCase().includes('report')
              ? staffVis.canViewReports && entitlements.hasOwnerPrivatePanel
              : staffVis.canBill || staffVis.canViewInventory,
          })),
          { label: 'Suppliers & Purchase', to: '/transactions/purchase', icon: <ShoppingBag size={16} />, visible: staffVis.canViewSuppliers },
          { label: `${bizMeta.shortName} Settings`, to: '/settings/industry-config', icon: <Sliders size={16} />, visible: staffVis.canManageSettings },
        ];

  const businessItems: SubItem[] = rawBusinessItems
    .filter((it) => it.visible !== false)
    .map(({ visible: _v, ...rest }) => rest);

  // Obey Owner-configured StaffVisibility for every section
  const transactionItems: SubItem[] = [
    ...(staffVis.canViewSalesAndAmounts
      ? [
          { label: 'Sales', to: '/transactions/sale', icon: <FileText size={16} /> },
          { label: 'Sale Returns', to: '/transactions/sale-return', icon: <RotateCcw size={16} /> },
          { label: 'Quotes & Estimates', to: '/transactions/estimate', icon: <FileText size={16} /> },
        ]
      : []),
    ...(staffVis.canViewSuppliers
      ? [
          { label: 'Purchases', to: '/transactions/purchase', icon: <ShoppingBag size={16} /> },
          { label: 'Purchase Returns', to: '/transactions/purchase-return', icon: <RotateCcw size={16} /> },
        ]
      : []),
    ...(staffVis.canViewExpenses && entitlements.hasOwnerPrivatePanel
      ? [{ label: 'Expenses', to: '/transactions/expense', icon: <Wallet size={16} /> }]
      : []),
  ];

  const inventoryPeopleItems: SubItem[] = [
    ...(staffVis.canViewInventory
      ? [
          { label: 'Inventory & Stock', to: '/inventory', icon: <Boxes size={16} /> },
          { label: 'Low Stock Alerts', to: '/inventory/low-stock', icon: <AlertTriangle size={16} /> },
          ...(entitlements.hasOwnerPrivatePanel
            ? [{ label: 'Stock Summary Report', to: '/reports/stock-summary', icon: <BarChart3 size={16} /> }]
            : []),
          { label: 'Items / Menu', to: '/items', icon: <Package size={16} /> },
        ]
      : []),
    ...(staffVis.canViewCustomers
      ? [
          { label: 'Customers', to: '/customers', icon: <Users size={16} /> },
          ...(entitlements.hasOwnerPrivatePanel
            ? [{ label: 'WhatsApp Offers', to: '/whatsapp-offers', icon: <MessageSquare size={16} /> }]
            : []),
        ]
      : []),
    ...(staffVis.canViewSuppliers
      ? [{ label: 'Suppliers', to: '/suppliers', icon: <Truck size={16} /> }]
      : []),
  ];

  const paymentItems: SubItem[] =
    staffVis.canViewExpenses && entitlements.hasOwnerPrivatePanel
      ? [
          { label: 'Money Received / In', to: '/transactions/money-in', icon: <ArrowDownLeft size={16} /> },
          { label: 'Money Paid / Out', to: '/transactions/money-out', icon: <ArrowUpRight size={16} /> },
          { label: 'Cash Drawer & Shifts', to: '/reports/shifts', icon: <Clock size={16} /> },
        ]
      : [];

  const moreToolItems: SubItem[] = [
    ...(entitlements.hasDualOrMultiAccess
      ? [
          {
            label: 'Staff & PINs',
            to: '/staff',
            icon: <ShieldCheck size={14} />,
            iconTone: 'bg-[#E3EEFF] dark:bg-[#1A335C] text-[#1560E0] dark:text-[#60A5FA]',
          },
        ]
      : []),
    ...(entitlements.hasOwnerPrivatePanel
      ? [
          {
            label: 'Festival Greetings',
            to: '/greetings',
            icon: <Sparkles size={14} />,
            iconTone: 'bg-[#FCE7F3] dark:bg-[#500724] text-[#DB2777] dark:text-[#F472B6]',
          },
        ]
      : []),
    {
      label: 'Plan & Subscription',
      to: '/premium',
      icon: <Crown size={14} />,
      iconTone: 'bg-[#FEF3C7] dark:bg-[#451A03] text-[#D97706] dark:text-[#FBBF24]',
    },
    {
      label: 'Referrals',
      to: '/referrals',
      icon: <Share2 size={14} />,
      iconTone: 'bg-[#DCFCE7] dark:bg-[#14532D] text-[#149E4B] dark:text-[#4ADE80]',
    },
    {
      label: 'Super Admin / Sales HQ',
      to: '/super-admin',
      icon: <ShieldCheck size={14} />,
      iconTone: 'bg-[#F3E8FF] dark:bg-[#3B0764] text-[#7C3AED] dark:text-[#C084FC]',
    },
  ];

  const settingsItems: SubItem[] = [
    {
      label: 'Shop Profile',
      to: '/settings/profile',
      icon: <Store size={14} />,
      iconTone: 'bg-[#E3EEFF] dark:bg-[#1A335C] text-[#1560E0] dark:text-[#60A5FA]',
    },
    ...(entitlements.hasLoyaltyCard
      ? [
          {
            label: 'Loyalty & Discounts',
            to: '/settings/loyalty',
            icon: <Gift size={14} />,
            iconTone: 'bg-[#FEF3C7] dark:bg-[#451A03] text-[#D97706] dark:text-[#FBBF24]',
          },
        ]
      : []),
    { label: 'Billing Options', to: '/settings/billing', icon: <Sliders size={16} /> },
    { label: 'Payments & GST', to: '/settings/payments-gst', icon: <Landmark size={16} /> },
    { label: 'Bill Design & Print', to: '/settings/bill-design', icon: <Receipt size={16} /> },
    ...(entitlements.hasBarcodeSoftware
      ? [{ label: 'Barcode & Labels', to: '/barcodes', icon: <Barcode size={16} /> }]
      : []),
    ...(bizMeta.code !== 'FASHION_RETAIL'
      ? [{ label: `${bizMeta.shortName} Settings`, to: '/settings/industry-config', icon: <Sliders size={16} /> }]
      : []),
    { label: 'Language & Appearance', to: '/settings/appearance', icon: <Languages size={16} /> },
    { label: 'Voice Guidance', to: '/settings/voice', icon: <Volume2 size={16} /> },
    { label: 'Backup & Import', to: '/settings/data', icon: <Database size={16} /> },
    { label: 'Setup Wizard', to: '/onboarding', icon: <Wand2 size={16} /> },
  ];

  const helpItems: SubItem[] = [
    { label: 'Help & Support', to: '/help', icon: <HelpCircle size={16} /> },
    { label: 'Send Feedback', to: '/feedback', icon: <MessageSquare size={16} /> },
    { label: 'About & FAQ', to: '/about', icon: <FileText size={16} /> },
    { label: 'Contact Us', to: '/contact', icon: <MessageSquare size={16} /> },
    { label: 'Privacy Policy', to: '/privacy', icon: <ShieldCheck size={16} /> },
    { label: 'Terms & Conditions', to: '/terms', icon: <FileText size={16} /> },
  ];

  const hubRoute = bizMeta.hubRoute;
  const hubLabel = bizMeta.hubTabLabel;

  return (
    <div
      className={`min-h-screen flex bg-[var(--bg-canvas)] ${
        density === 'compact' ? 'density-compact' : ''
      }`}
    >
      {/* Desktop Sidebar (264px RaseedDrawer Twin) & Tablet Icon Rail (72px) */}
      <aside className="hidden sm:flex flex-col w-[72px] lg:w-[264px] shrink-0 bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] h-screen sticky top-0">
        {/* Editorial Shop Profile Header */}
        <div className="p-3 lg:p-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => staffVis.canManageSettings && navigate('/settings/profile')}
              title={staffVis.canManageSettings ? 'Upload or change profile logo' : shop?.name || 'SNG POS'}
              className={`relative group shrink-0 rounded-full ${
                staffVis.canManageSettings ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              {shop?.logoDataUrl ? (
                <img
                  src={shop.logoDataUrl}
                  alt="Shop profile logo"
                  className="w-11 h-11 rounded-full object-cover border border-[var(--border-subtle)]"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[var(--primary)] text-white font-brand text-[14px] flex items-center justify-center shadow-[0_3px_10px_rgba(21,96,224,0.28)]">
                  SNG
                </div>
              )}
              {staffVis.canManageSettings && (
                <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--primary)] flex items-center justify-center text-[10px] font-bold shadow-sm group-hover:bg-[var(--primary)] group-hover:text-white sng-transition">
                  +
                </span>
              )}
            </button>
            <div className="hidden lg:block min-w-0 flex-1">
              <div className="font-display text-[15.5px] font-bold text-[var(--text-primary)] truncate leading-tight">
                {shop?.name || 'SNG POS'}
              </div>
              {shop?.phone && (
                <div className="text-[12px] text-[var(--text-secondary)] tabular-nums truncate mt-0.5">
                  {shop.phone}
                </div>
              )}
              {staffVis.canManageSettings && (
                <button
                  onClick={() => navigate('/settings/profile')}
                  className="text-[12px] font-semibold text-[var(--primary)] hover:underline mt-0.5 cursor-pointer"
                >
                  View Profile
                </button>
              )}
            </div>
          </div>

          {isOwner && (
            <button
              type="button"
              onClick={() => navigate('/premium')}
              className="hidden lg:flex w-full mt-3 items-center justify-between px-3 py-1.5 rounded-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] hover:border-[var(--highlight-border)] sng-transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-primary)]">
                <Crown size={13} className="text-[var(--primary)]" />
                {entitlements.name}
              </span>
              <span
                className={`text-[10.5px] font-bold tabular-nums ${
                  expired
                    ? 'text-[var(--danger)]'
                    : daysRemaining <= 15
                    ? 'text-[var(--warning)]'
                    : 'text-[var(--growth-green)]'
                }`}
              >
                {expired ? 'Expired' : `${daysRemaining}d left`}
              </span>
            </button>
          )}
        </div>

        {/* Scrollable Navigation with Expandable Accordions & Tasteful Semantic Icon Colors */}
        <nav className="flex-1 overflow-y-auto px-2.5 lg:px-3 py-3 space-y-1.5">
          {/* 1. Dashboard & 2. New Bill */}
          <NavLink to="/" end className={navLinkClass} title={t('dashboard')}>
            <span className="w-7 h-7 rounded-[9px] bg-[#E3EEFF] dark:bg-[#1A335C] text-[#1560E0] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <LayoutDashboard size={16} strokeWidth={1.9} />
            </span>
            <span className="hidden lg:inline truncate">{t('dashboard')}</span>
          </NavLink>
          {staffVis.canBill && (
            <NavLink to="/new-bill" className={navLinkClass} title={`${t('newBill')} (N)`}>
              <span className="w-7 h-7 rounded-[9px] bg-[#DCFCE7] dark:bg-[#14532D] text-[#149E4B] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
                <Receipt size={16} strokeWidth={1.9} />
              </span>
              <span className="hidden lg:inline truncate">{t('newBill')}</span>
            </NavLink>
          )}

          <div className="border-t border-[var(--border-subtle)] my-2" />

          {/* 3. Active Business Dropdown */}
          {businessItems.length > 0 && (
            <SidebarAccordion
              id="business"
              label={bizMeta.shortName}
              icon={<Store size={16} strokeWidth={1.9} />}
              iconTone="bg-[#EEF2FF] dark:bg-[#1E1B4B] text-[#4F46E5] dark:text-[#818CF8]"
              open={Boolean(openGroups.business)}
              onToggle={() => toggleGroup('business')}
              items={businessItems}
              currentPath={location.pathname}
            />
          )}

          {/* 4. Transactions Dropdown */}
          {transactionItems.length > 0 && (
            <SidebarAccordion
              id="transactions"
              label="Transactions"
              icon={<FileText size={16} strokeWidth={1.9} />}
              iconTone="bg-[#E0F2FE] dark:bg-[#0C4A6E] text-[#0284C7] dark:text-[#38BDF8]"
              open={Boolean(openGroups.transactions)}
              onToggle={() => toggleGroup('transactions')}
              items={transactionItems}
              currentPath={location.pathname}
            />
          )}

          {/* 5. Payments & Shifts Dropdown */}
          {paymentItems.length > 0 && (
            <SidebarAccordion
              id="payments"
              label="Payments & Shifts"
              icon={<Wallet size={16} strokeWidth={1.9} />}
              iconTone="bg-[#DCFCE7] dark:bg-[#14532D] text-[#15803D] dark:text-[#4ADE80]"
              open={Boolean(openGroups.payments)}
              onToggle={() => toggleGroup('payments')}
              items={paymentItems}
              currentPath={location.pathname}
            />
          )}

          <div className="border-t border-[var(--border-subtle)] my-2" />

          {/* 6. Inventory, Customers & Suppliers Dropdown */}
          {inventoryPeopleItems.length > 0 && (
            <SidebarAccordion
              id="inventory"
              label="Inventory, Customers & Suppliers"
              icon={<Boxes size={16} strokeWidth={1.9} />}
              iconTone="bg-[#FEF3C7] dark:bg-[#451A03] text-[#B45309] dark:text-[#FBBF24]"
              open={Boolean(openGroups.inventory)}
              onToggle={() => toggleGroup('inventory')}
              items={inventoryPeopleItems}
              currentPath={location.pathname}
            />
          )}
          {staffVis.canViewBarcodes && entitlements.hasBarcodeSoftware && (
            <NavLink to="/barcodes" className={navLinkClass} title={`${t('barcodes')} (B)`}>
              <span className="w-7 h-7 rounded-[9px] bg-[#F3E8FF] dark:bg-[#3B0764] text-[#7C3AED] dark:text-[#C084FC] flex items-center justify-center shrink-0">
                <Barcode size={16} strokeWidth={1.9} />
              </span>
              <span className="hidden lg:inline truncate">{t('barcodes')}</span>
            </NavLink>
          )}

          {((staffVis.canViewReports && entitlements.hasOwnerPrivatePanel) || staffVis.canManageSettings) && (
            <div className="border-t border-[var(--border-subtle)] my-2" />
          )}

          {/* 7. Reports & 8. Printers */}
          {staffVis.canViewReports && entitlements.hasOwnerPrivatePanel && (
            <NavLink to="/reports" className={navLinkClass} title={t('reports')}>
              <span className="w-7 h-7 rounded-[9px] bg-[#CCFBF1] dark:bg-[#134E4A] text-[#0F766E] dark:text-[#2DD4BF] flex items-center justify-center shrink-0">
                <BarChart3 size={16} strokeWidth={1.9} />
              </span>
              <span className="hidden lg:inline truncate">{t('reports')}</span>
            </NavLink>
          )}
          {staffVis.canManageSettings && (
            <NavLink to="/printers" className={navLinkClass} title="Printers & Receipts">
              <span className="w-7 h-7 rounded-[9px] bg-[#FFE4E6] dark:bg-[#4C0519] text-[#E11D48] dark:text-[#FB7185] flex items-center justify-center shrink-0">
                <Printer size={16} strokeWidth={1.9} />
              </span>
              <span className="hidden lg:inline truncate">Printers & Receipts</span>
            </NavLink>
          )}

          {staffVis.canManageSettings && (
            <>
              <div className="border-t border-[var(--border-subtle)] my-2" />
              {/* 9. More Tools Dropdown */}
              <SidebarAccordion
                id="tools"
                label="More Tools"
                icon={<Sparkles size={16} strokeWidth={1.9} />}
                iconTone="bg-[#FEF3C7] dark:bg-[#451A03] text-[#D97706] dark:text-[#FBBF24]"
                open={Boolean(openGroups.tools)}
                onToggle={() => toggleGroup('tools')}
                items={moreToolItems}
                currentPath={location.pathname}
              />

              {/* 10. Settings Dropdown */}
              <SidebarAccordion
                id="settings"
                label="Settings"
                icon={<Settings size={16} strokeWidth={1.9} />}
                iconTone="bg-[#F1F5F9] dark:bg-[#1E293B] text-[#475569] dark:text-[#94A3B8]"
                open={Boolean(openGroups.settings)}
                onToggle={() => toggleGroup('settings')}
                items={settingsItems}
                currentPath={location.pathname}
              />
            </>
          )}

          {/* 11. Help & Feedback Dropdown */}
          <SidebarAccordion
            id="help"
            label="Help & Feedback"
            icon={<HelpCircle size={16} strokeWidth={1.9} />}
            iconTone="bg-[#E0E7FF] dark:bg-[#1E1B4B] text-[#4338CA] dark:text-[#A5B4FC]"
            open={Boolean(openGroups.help)}
            onToggle={() => toggleGroup('help')}
            items={helpItems}
            currentPath={location.pathname}
          />
        </nav>

        {/* Sidebar Footer: Staff, Shift & Sign Out */}
        <div className="p-3 border-t border-[var(--border-subtle)] flex items-center gap-1.5">
          <button
            onClick={() => setStaffSwitchOpen(true)}
            className="flex-1 min-w-0 flex items-center gap-2.5 p-2 rounded-[14px] hover:bg-[var(--bg-muted)] text-left sng-transition cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-display font-bold text-[13px] flex items-center justify-center shrink-0">
              {(activeUser?.name || 'O')[0].toUpperCase()}
            </div>
            <div className="hidden lg:block min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                {activeUser?.name || 'Owner'}
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)] flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    openShift ? 'bg-[var(--growth-green)]' : 'bg-[var(--text-muted)]'
                  }`}
                />
                Shift: {openShift ? 'Open' : 'Closed'}
              </div>
            </div>
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
            title="Sign Out"
            aria-label="Sign Out"
            className="hidden lg:flex w-9 h-9 rounded-[12px] text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] items-center justify-center shrink-0 sng-transition cursor-pointer"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Seamless Top Bar on --bg-canvas */}
        <header className="h-[64px] sticky top-0 z-30 bg-[var(--bg-canvas)]/90 backdrop-blur-sm px-4 lg:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:hidden">
            <span className="font-brand text-[20px] text-[var(--primary)]">SNG</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--growth-green-soft)] text-[var(--success)] text-[10.5px] font-bold">
              ACTIVE · OFFLINE
            </span>
          </div>

          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden sm:flex items-center justify-between gap-3 w-full max-w-[400px] h-10 px-4 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--card-shadow)] text-[13.5px] text-[var(--text-secondary)] hover:border-[var(--highlight-border)] sng-transition cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search size={15} className="text-[var(--primary)]" />
              <span className="truncate">{t('searchPlaceholder')}</span>
            </span>
            <kbd className="text-[11px] font-mono-code px-2 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)]">
              Ctrl K
            </kbd>
          </button>

          <div className="flex items-center gap-2">
            {/* SNG Help Bot — positioned directly on the left side of the Printer icon */}
            <button
              type="button"
              onClick={() => setHelpBotOpen(true)}
              data-testid="topbar_help_bot_btn"
              title="SNG Help Assistant"
              aria-label="SNG Help Assistant"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--primary-soft)] border border-[var(--highlight-border)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white sng-transition cursor-pointer"
            >
              <Bot size={18} strokeWidth={1.85} />
            </button>
            {staffVis.canManageSettings && (
              <>
                <button
                  onClick={() => navigate('/printers')}
                  aria-label="Printers"
                  className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--primary)] hover:border-[var(--highlight-border)] sng-transition cursor-pointer"
                >
                  <Printer size={17} strokeWidth={1.75} />
                </button>
                <button
                  onClick={() => navigate('/settings')}
                  aria-label="Settings overview"
                  className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--primary)] hover:border-[var(--highlight-border)] sng-transition cursor-pointer"
                >
                  <Settings size={17} strokeWidth={1.75} />
                </button>
              </>
            )}
            {staffVis.canBill && (
              <button
                onClick={() => navigate('/new-bill')}
                data-testid="topbar_new_bill_btn"
                className="h-10 px-4 rounded-[16px] bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white text-[13.5px] font-bold inline-flex items-center gap-1.5 shadow-[0_4px_14px_rgba(21,96,224,0.25)] sng-transition sng-press cursor-pointer"
              >
                <Plus size={16} strokeWidth={2.2} />
                <span>{t('newBill')}</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Content with Exact 1-Year Expiry Lock, Owner-Configured Staff Visibility Guard & Strict Plan Feature Gate */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-7 py-2 pb-28 sm:pb-8">
          {!isRouteAllowedForStaff(location.pathname, activeUser?.role || 'OWNER', staffVis) ? (
            <div className="max-w-md mx-auto my-12">
              <Panel className="p-7 text-center space-y-4">
                <h1 className="font-display text-[20px] font-bold text-[var(--text-primary)]">
                  Access Restricted
                </h1>
                <p className="text-[13.5px] text-[var(--text-secondary)]">
                  This section is hidden for <strong>{activeUser?.name || 'your account'}</strong>. Ask the Shop Owner to enable it in <strong>Staff &amp; PINs → Visibility &amp; Edit</strong>.
                </p>
                <Button variant="primary" className="w-full" onClick={() => navigate(staffVis.canBill ? '/new-bill' : '/')}>
                  <Plus size={16} /> {staffVis.canBill ? 'Go to New Bill' : 'Go to Home'}
                </Button>
              </Panel>
            </div>
          ) : expired && location.pathname !== '/premium' ? (
            <div className="max-w-lg mx-auto my-12">
              <Panel className="p-7 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-[var(--danger-soft)] text-[var(--danger)] flex items-center justify-center">
                  <Crown size={26} />
                </div>
                <h1 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
                  Yearly Subscription Expired
                </h1>
                <p className="text-[14px] text-[var(--text-secondary)]">
                  Your <strong>{entitlements.name}</strong> expired on{' '}
                  <strong className="tabular-nums">{formatDateTime(sub.expiresAt)}</strong>. Renew your
                  plan to restore full POS access.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <Button variant="secondary" onClick={() => navigate('/premium')}>
                    <Crown size={15} /> Choose Plan
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() =>
                      window.open(
                        buildPlanWhatsAppUrl({ plan: sub.plan, shopName: shop?.name, isRenewal: true }),
                        '_blank',
                        'noopener,noreferrer'
                      )
                    }
                  >
                    <MessageSquare size={15} /> Renew on WhatsApp (+91 73856 29784)
                  </Button>
                </div>
              </Panel>
            </div>
          ) : !isRouteAllowedForPlan(location.pathname, sub.plan) ? (
            (() => {
              const reqTier = requiredPlanForRoute(location.pathname) || 'GOLD';
              const reqMeta = PLAN_CATALOG[reqTier];
              return (
                <div className="max-w-lg mx-auto my-12">
                  <Panel className="p-7 text-center space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                      <Crown size={26} />
                    </div>
                    <Badge tone="accent">Requires {reqMeta.name}</Badge>
                    <h1 className="font-display text-[21px] font-bold text-[var(--text-primary)]">
                      Not Included in {entitlements.name}
                    </h1>
                    <p className="text-[14px] text-[var(--text-secondary)]">
                      This feature is available exclusively on the <strong>{reqMeta.name}</strong>{' '}
                      ({reqMeta.priceRange}). Upgrade your yearly subscription to unlock it.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                      <Button variant="secondary" onClick={() => navigate('/premium')}>
                        Compare Plans
                      </Button>
                      <Button
                        variant="primary"
                        onClick={() =>
                          window.open(
                            buildPlanWhatsAppUrl({ plan: reqTier, shopName: shop?.name }),
                            '_blank',
                            'noopener,noreferrer'
                          )
                        }
                      >
                        <MessageSquare size={15} /> Buy {reqMeta.name} on WhatsApp
                      </Button>
                    </div>
                  </Panel>
                </div>
              );
            })()
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      {/* Mobile Floating Rounded White Bottom Bar (< 640px) */}
      <nav
        className={`sm:hidden fixed bottom-3 inset-x-3 z-30 h-[62px] rounded-[22px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[0_8px_28px_rgba(16,24,40,0.12)] grid grid-cols-4 px-1.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileNavVisible ? 'translate-y-0' : 'translate-y-[120%]'
        }`}
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold rounded-[16px] my-1 ${
              isActive ? 'text-[var(--primary)] bg-[var(--primary-soft)]' : 'text-[var(--text-secondary)]'
            }`
          }
        >
          <LayoutDashboard size={19} strokeWidth={1.85} />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/customers"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold rounded-[16px] my-1 ${
              isActive ? 'text-[var(--primary)] bg-[var(--primary-soft)]' : 'text-[var(--text-secondary)]'
            }`
          }
        >
          <Users size={19} strokeWidth={1.85} />
          <span>Customers</span>
        </NavLink>
        <NavLink
          to={hubRoute}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold rounded-[16px] my-1 ${
              isActive ? 'text-[var(--primary)] bg-[var(--primary-soft)]' : 'text-[var(--text-secondary)]'
            }`
          }
        >
          <Package size={19} strokeWidth={1.85} />
          <span className="truncate max-w-[70px]">{hubLabel}</span>
        </NavLink>
        <button
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold rounded-[16px] my-1 cursor-pointer ${
            moreOpen ? 'text-[var(--primary)] bg-[var(--primary-soft)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          <Menu size={19} strokeWidth={1.85} />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Sheet */}
      {moreOpen && (
        <div className="sm:hidden fixed inset-0 z-50 bg-[#0F172A]/40 flex flex-col justify-end">
          <div className="fixed inset-0" onClick={() => setMoreOpen(false)} />
          <div className="relative z-10 bg-[var(--bg-surface)] rounded-t-[24px] border-t border-[var(--border-subtle)] max-h-[82vh] overflow-y-auto p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="font-display font-bold text-[18px]">More Tools & Settings</span>
              <button
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 rounded-full bg-[var(--bg-muted)] flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: 'Suppliers', to: '/suppliers' },
                { label: 'Barcodes', to: '/barcodes' },
                { label: 'Loyalty & Discounts', to: '/settings/loyalty' },
                { label: 'Payments & GST', to: '/settings/payments-gst' },
                { label: 'Bill Design', to: '/settings/bill-design' },
                { label: 'Voice Guidance', to: '/settings/voice' },
                { label: 'Reports', to: '/reports' },
                { label: 'Printers', to: '/printers' },
                { label: 'Staff & PINs', to: '/staff' },
                { label: 'Backup & Import', to: '/settings/data' },
                { label: 'Plan & Subscription', to: '/premium' },
                { label: 'Settings', to: '/settings' },
                { label: 'Help & Support', to: '/help' },
              ]
                .filter((item) => isRouteAllowedForPlan(item.to, sub.plan))
                .map((item) => (
                <button
                  key={item.to}
                  onClick={() => {
                    setMoreOpen(false);
                    navigate(item.to);
                  }}
                  className={`h-12 px-4 rounded-[16px] border text-left text-[13.5px] font-semibold sng-transition ${
                    location.pathname === item.to
                      ? 'border-[var(--highlight-border)] bg-[var(--primary-soft)] text-[var(--primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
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
      <Modal open={staffSwitchOpen} onClose={() => setStaffSwitchOpen(false)} title="Switch Active Staff">
        <div className="space-y-2.5">
          {users
            .filter((u) => u.isActive)
            .map((u) => (
              <button
                key={u.id}
                onClick={() => {
                  setActiveUserId(u.id);
                  setStaffSwitchOpen(false);
                }}
                className={`w-full px-4 py-3 rounded-[16px] border flex items-center justify-between text-left sng-transition cursor-pointer ${
                  u.id === activeUser?.id
                    ? 'border-[var(--highlight-border)] bg-[var(--primary-soft)]'
                    : 'border-[var(--border-subtle)] hover:bg-[var(--bg-muted)]'
                }`}
              >
                <div>
                  <div className="text-[14px] font-bold text-[var(--text-primary)]">{u.name}</div>
                  <div className="text-[12px] text-[var(--text-secondary)]">
                    {u.role} · Max discount {u.maxDiscountPercent}%
                  </div>
                </div>
                {u.id === activeUser?.id && (
                  <span className="text-[12px] font-bold text-[var(--primary)]">Active</span>
                )}
              </button>
            ))}
        </div>
      </Modal>

      <CommandPalette />
      <HelpBotDrawer open={helpBotOpen} onClose={() => setHelpBotOpen(false)} />
      <LanguageDomTranslator />
      <ToastHost />
    </div>
  );
}
