import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Barcode,
  BarChart3,
  Building2,
  CloudCog,
  CreditCard,
  FileText,
  LogOut,
  MonitorSmartphone,
  Printer,
  Receipt,
  RotateCcw,
  Settings,
  ShoppingCart,
  Upload,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, hasPerm } from '../../types/sng';
import { formatTimeAgo } from '../../utils/money';
import { SngCard, SngPillServiceCard } from '../../components/SngComponents';
import { SngChefHatIcon, SngTablesIcon } from '../../components/SngIcons';

export const MorePage: React.FC = () => {
  const { state, currentUser, switchStaffUser, triggerSyncNow, toggleOnline, resetDemoData, logoutMerchant } = useSng();
  const navigate = useNavigate();
  const activeMeta = BUSINESS_TYPES[state.shop.businessType];
  const isRestaurant = activeMeta.usesTablesAndKot;
  const canViewReports = hasPerm(currentUser, 'viewReports');
  const canViewTx = hasPerm(currentUser, 'viewTransactions');
  const canManageItems = hasPerm(currentUser, 'manageItems');
  const canLoyalty = hasPerm(currentUser, 'manageLoyalty');
  const canHub = hasPerm(currentUser, 'accessIndustryHub');
  const canSettings = hasPerm(currentUser, 'manageSettings');

  const core = [
    ...(hasPerm(currentUser, 'viewCustomers')
      ? [{ title: 'Suppliers', subtitle: 'Wholesale vendors, GSTIN & payables', icon: <Building2 size={19} />, path: '/suppliers' }]
      : []),
    { title: 'Barcode Studio', subtitle: 'Generate & print Code 128, EAN-13, Code 39, QR', icon: <Barcode size={19} />, path: '/barcode-studio' },
    ...(canViewTx ? [{ title: 'Purchases', subtitle: 'Supplier purchases & balance', icon: <ShoppingCart size={19} />, path: '/transactions/PURCHASE' }] : []),
    ...(canViewReports ? [{ title: 'Reports', subtitle: 'GST, P&L, Day book, Stock', icon: <BarChart3 size={19} />, path: '/reports' }] : []),
    ...(canSettings ? [{ title: 'Printers', subtitle: `${state.printers.length} saved printers`, icon: <Printer size={19} />, path: '/admin/printers' }] : []),
    ...(canSettings ? [{ title: 'Settings', subtitle: 'Profile, GST, UPI, receipt', icon: <Settings size={19} />, path: '/admin/shop' }] : []),
    ...(canLoyalty
      ? [{ title: 'Loyalty Points', subtitle: `${state.loyaltySettings.enabled ? `${state.loyaltySettings.pointsPer100Inr} pts / ₹100` : 'Paused'} · all businesses`, icon: <CreditCard size={19} />, path: '/loyalty' }]
      : []),
    ...(activeMeta.isCustomIndustryHub && canHub
      ? [
          {
            title: `${activeMeta.shortLabel} Hub`,
            subtitle: activeMeta.tagline,
            icon: <Settings size={19} />,
            path: activeMeta.hubPath,
          },
          ...(canSettings
            ? [{
                title: `${activeMeta.shortLabel} Config`,
                subtitle: 'Modules, tax & defaults',
                icon: <Settings size={19} />,
                path: '/industry-config',
              }]
            : []),
        ]
      : []),
    ...(canHub ? [{ title: 'Fashion Retail Suite', subtitle: 'Catalogue, POS, GST slabs, schemes & alterations', icon: <Settings size={19} />, path: '/fashion/catalogue' }] : []),
    ...(canSettings ? [{ title: 'Setup Wizard', subtitle: 'Switch business type (10 industries)', icon: <Settings size={19} />, path: '/onboarding' }] : []),
    ...(canViewTx
      ? [
          { title: 'Sales', subtitle: 'All bills & invoices', icon: <Receipt size={19} />, path: '/transactions/SALE' },
          { title: 'Expenses', subtitle: 'Daily shop expenses', icon: <Wallet size={19} />, path: '/transactions/EXPENSE' },
          { title: 'Money received', subtitle: 'Payments in by Cash / UPI', icon: <CreditCard size={19} />, path: '/transactions/MONEY_IN' },
          { title: 'Money paid', subtitle: 'Payments out to suppliers', icon: <CreditCard size={19} />, path: '/transactions/MONEY_OUT' },
          { title: 'Estimates / Quotes', subtitle: 'Convert quotes to bills', icon: <FileText size={19} />, path: '/transactions/ESTIMATE' },
          { title: 'Sale returns', subtitle: 'Refunds & returned goods', icon: <RotateCcw size={19} />, path: '/transactions/SALE_RETURN' },
        ]
      : []),
    ...(canManageItems ? [{ title: 'CSV Import', subtitle: 'Bulk upload catalog', icon: <Upload size={19} />, path: '/items/import' }] : []),
    ...(canSettings
      ? [
          { title: 'Staff & Visibility', subtitle: 'Owner & staff logins, hide details', icon: <UserCog size={19} />, path: '/admin/staff' },
          { title: 'Active Devices', subtitle: 'Android & Web sync', icon: <MonitorSmartphone size={19} />, path: '/admin/devices' },
        ]
      : []),
  ];

  return (
    <div className="space-y-4 sng-fade-in">
      <h1 className="text-[22px] font-bold tracking-[-0.3px]">More</h1>

      {isRestaurant && (
        <div className="grid grid-cols-2 gap-3.5">
          <SngCard onClick={() => navigate('/tables')} className="flex items-center gap-2.5">
            <SngTablesIcon size={22} /> <span className="text-[15.5px] font-bold">Tables</span>
          </SngCard>
          <SngCard onClick={() => navigate('/kitchen')} className="flex items-center gap-2.5">
            <SngChefHatIcon size={22} /> <span className="text-[15.5px] font-bold">Kitchen</span>
          </SngCard>
        </div>
      )}

      {/* Sync & Offline Card */}
      <div className="sng-highlight-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/70 text-[var(--sng-primary)] flex items-center justify-center shrink-0"><CloudCog size={20} /></div>
          <div className="min-w-0">
            <div className="text-[15px] font-bold">Cloud Sync {state.isOnline ? 'Active' : 'Paused (Offline)'}</div>
            <div className="text-[12.5px] text-[var(--sng-text-secondary)]">Last synced {formatTimeAgo(state.lastSyncedAt)} · offline-first queue safe</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button type="button" onClick={toggleOnline} className="flex-1 sm:flex-none px-3.5 py-2 rounded-full bg-[var(--sng-surface)] border border-[var(--sng-border)] text-[12.5px] font-semibold cursor-pointer whitespace-nowrap">
            Go {state.isOnline ? 'Offline' : 'Online'}
          </button>
          <button type="button" onClick={triggerSyncNow} className="flex-1 sm:flex-none px-3.5 py-2 rounded-full bg-[var(--sng-primary)] text-white text-[12.5px] font-bold cursor-pointer whitespace-nowrap">Sync now</button>
        </div>
      </div>

      {/* Switch Staff (Owner only, or quick logout for Staff) */}
      {currentUser.role === 'OWNER' && (
      <SngCard>
        <div className="flex items-center gap-2 mb-3">
          <Users size={18} />
          <span className="text-[15.5px] font-bold">Switch active login (Owner Preview)</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {state.staff.filter((s) => s.isActive).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => switchStaffUser(s.id)}
              className={`px-3.5 py-2 rounded-full border text-[13px] font-semibold cursor-pointer ${
                s.id === currentUser.id ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-primary)] text-[var(--sng-primary)]' : 'border-[var(--sng-border)]'
              }`}
            >
              {s.name} · <span className="text-[11px]">{s.role}</span>
            </button>
          ))}
        </div>
      </SngCard>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {core.map((c) => (
          <SngPillServiceCard key={c.title} title={c.title} subtitle={c.subtitle} icon={c.icon} onClick={() => navigate(c.path)} />
        ))}
        <SngPillServiceCard
          title="Sign Out"
          subtitle="Return to SNG POS landing page"
          icon={<LogOut size={19} />}
          iconTint="var(--sng-danger)"
          iconCircleBg="var(--sng-danger-soft)"
          onClick={() => {
            logoutMerchant();
            navigate('/', { replace: true });
          }}
        />
      </div>

      {canSettings && (
      <button
        type="button"
        onClick={() => {
          if (confirm('Reset all demo data to initial seed?')) resetDemoData();
        }}
        className="w-full text-center text-[12.5px] text-[var(--sng-text-secondary)] underline py-3 cursor-pointer"
      >
        Reset demo data
      </button>
      )}
    </div>
  );
};
