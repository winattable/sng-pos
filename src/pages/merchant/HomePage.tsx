import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Plus, Printer, X } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { useChromeVisible } from '../../components/AppShell';
import { BUSINESS_TYPES, hasPerm } from '../../types/sng';
import { formatDateTime, formatPaise, isSameLocalDay } from '../../utils/money';
import { formatMg } from '../../utils/jewellery';
import { dateKey } from '../industry/hubKit';
import {
  SngChefHatIcon,
  SngClockIcon,
  SngCubeIcon,
  SngCutleryIcon,
  SngFlameIcon,
  SngGrowthBarsIcon,
  SngReceiptOutlineIcon,
  SngReceiptSmallIcon,
  SngTablesIcon,
  SngTrendArrowIcon,
} from '../../components/SngIcons';
import {
  SngCard,
  SngEmptyState,
  SngHighlightCard,
  SngPillServiceCard,
  SngStatusPill,
} from '../../components/SngComponents';
import { ReceiptModal } from '../../components/ReceiptModal';

export const HomePage: React.FC = () => {
  const { state, currentUser } = useSng();
  const chromeVisible = useChromeVisible();
  const navigate = useNavigate();

  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [showItemsBreakdown, setShowItemsBreakdown] = useState(false);

  const canViewSales = hasPerm(currentUser, 'viewSalesTotals');
  const canViewTx = hasPerm(currentUser, 'viewTransactions');
  const canViewReports = hasPerm(currentUser, 'viewReports');
  const canHub = hasPerm(currentUser, 'accessIndustryHub');
  const hidden = state.hideDashboardAmounts || !canViewSales;
  const activeMeta = BUSINESS_TYPES[state.shop.businessType];
  const isRestaurant = activeMeta.usesTablesAndKot;
  const isCustomHub = activeMeta.isCustomIndustryHub;
  const failedJobs = state.printJobs.filter((j) => j.status === 'FAILED');

  // + New Bill routes to tab 0 of active custom hub (SALON_SPA -> tab 1 Appointments; FASHION_RETAIL -> /fashion/billing).
  const newBillPath = isCustomHub
    ? `${activeMeta.hubPath}?tab=${state.shop.businessType === 'SALON_SPA' ? '1' : '0'}`
    : state.shop.businessType === 'FASHION_RETAIL'
    ? '/fashion/billing'
    : '/billing/new';

  const workspaceBlock = useMemo(() => {
    const bt = state.shop.businessType;
    const d = state.industryData;
    const DAY_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const todayKey = dateKey(now);

    if (bt === 'GYM_FITNESS') {
      const reminderDays = state.industrySettings.GYM_FITNESS?.numbers?.gymReminderDays ?? 7;
      const active = d.gymMembers.filter((m) => !m.isFrozen && m.endDateMillis >= now).length;
      const expiring = d.gymMembers.filter(
        (m) => !m.isFrozen && m.endDateMillis >= now && m.endDateMillis <= now + reminderDays * DAY_MS
      ).length;
      const todayAtt = d.gymAttendance.filter((a) => a.dateKey === todayKey).length;
      const dues = d.gymMembers.reduce((s, m) => s + m.balancePaise, 0);
      return {
        title: 'Gym & Fitness Workspace',
        subtitle: undefined as string | undefined,
        cards: [
          { label: 'Members', value: `${active} active`, sub: expiring > 0 ? `${expiring} expiring ≤${reminderDays}d` : 'All current', alert: expiring > 0, path: '/gym?tab=0' },
          { label: 'Plans', value: String(d.gymPlans.filter((p) => p.isActive).length), sub: 'Membership plans', alert: false, path: '/gym?tab=1' },
          { label: 'Attendance', value: `${todayAtt} today`, sub: 'Check-ins logged', alert: false, path: '/gym?tab=2' },
          { label: 'Pending Dues', value: formatPaise(dues, { masked: hidden }), sub: dues > 0 ? 'Collect dues' : 'No dues', alert: dues > 0, path: '/gym?tab=4' },
        ],
        chips: [
          { label: 'Trainers', path: '/gym?tab=3' },
          { label: 'Reports', path: '/gym?tab=4' },
          { label: 'Config', path: '/industry-config' },
        ],
      };
    }
    if (bt === 'JEWELLERY') {
      const inStock = d.jewelItems.filter((i) => i.status === 'IN_STOCK');
      const goldMg = inStock.filter((i) => i.metalType === 'GOLD').reduce((s, i) => s + i.netWeightMg, 0);
      const silverMg = inStock.filter((i) => i.metalType === 'SILVER').reduce((s, i) => s + i.netWeightMg, 0);
      const openOrders = d.jewelOrders.filter((o) => o.status !== 'DELIVERED').length;
      return {
        title: 'Jewellery Workspace',
        subtitle: `Gold ${formatMg(goldMg)} · Silver ${formatMg(silverMg)}`,
        cards: [
          { label: 'Inventory', value: `${inStock.length} items`, sub: 'In-stock pieces', alert: false, path: '/jewellery?tab=0' },
          { label: 'Rates & Calc', value: String(d.jewelMetalRates.length), sub: 'Manual metal rates', alert: false, path: '/jewellery?tab=1' },
          { label: 'Old Gold', value: String(d.jewelExchanges.length), sub: 'Exchanges logged', alert: false, path: '/jewellery?tab=2' },
          { label: 'Custom Orders', value: `${openOrders} open`, sub: openOrders > 0 ? 'Pending delivery' : 'All delivered', alert: openOrders > 0, path: '/jewellery?tab=3' },
        ],
        chips: [
          { label: 'Purchase', path: '/transactions/PURCHASE' },
          { label: 'Reports', path: '/jewellery?tab=4' },
          { label: 'Config', path: '/industry-config' },
        ],
      };
    }
    if (bt === 'BOOKS_STATIONERY') {
      const low = d.bookProducts.filter((p) => p.isActive && p.stockQty <= p.lowStockAlert).length;
      const openBulk = d.bookBulkOrders.filter((o) => o.status !== 'DELIVERED').length;
      const openRes = d.bookReservations.filter((r) => r.status !== 'FULFILLED').length;
      return {
        title: 'Books & Stationery Workspace',
        subtitle: undefined as string | undefined,
        cards: [
          { label: 'Books & Items', value: `${d.bookProducts.length} titles`, sub: low > 0 ? `${low} low stock` : 'Stock healthy', alert: low > 0, path: '/books?tab=0' },
          { label: 'School Sets', value: `${d.bookBundles.length} sets`, sub: 'Ready bundles', alert: false, path: '/books?tab=1' },
          { label: 'Bulk Orders', value: `${openBulk} open`, sub: 'Institutional', alert: openBulk > 0, path: '/books?tab=2' },
          { label: 'Reservations', value: String(openRes), sub: 'Customer holds', alert: openRes > 0, path: '/books?tab=3' },
        ],
        chips: [
          { label: 'Purchase', path: '/transactions/PURCHASE' },
          { label: 'Reports', path: '/books?tab=4' },
          { label: 'Config', path: '/industry-config' },
        ],
      };
    }
    if (bt === 'FOOTWEAR') {
      const totalPairs = d.fwVariants.reduce((s, v) => s + v.stockQty, 0);
      const lowSizes = d.fwVariants.filter((v) => v.isActive && v.stockQty <= v.lowStockAlert).length;
      return {
        title: 'Footwear Workspace',
        subtitle: undefined as string | undefined,
        cards: [
          { label: 'Catalog & Sizes', value: `${totalPairs} pairs`, sub: lowSizes > 0 ? `${lowSizes} low-stock sizes` : 'Stock healthy', alert: lowSizes > 0, path: '/footwear?tab=0' },
          { label: 'Exchanges', value: `${d.fwExchanges.length} logged`, sub: 'Returns & swaps', alert: false, path: '/footwear?tab=1' },
          { label: 'Offers', value: String(d.fwOffers.filter((o) => o.isActive).length), sub: 'Active promos', alert: false, path: '/footwear?tab=2' },
          { label: 'Reports', value: lowSizes > 0 ? `${lowSizes} low` : 'Healthy', sub: 'Size inventory', alert: lowSizes > 0, path: '/footwear?tab=3' },
        ],
        chips: [
          { label: 'Purchase', path: '/transactions/PURCHASE' },
          { label: 'Reports', path: '/footwear?tab=3' },
          { label: 'Config', path: '/industry-config' },
        ],
      };
    }
    if (bt === 'GENERAL_STORE') {
      const alertDays = state.industrySettings.GENERAL_STORE?.numbers?.expiryAlertDays ?? 30;
      const expiring = d.gsBatches.filter((b) => b.expiryDateMillis <= now + alertDays * DAY_MS).length;
      const udhaar = state.customers.filter((c) => c.partyType === 'CUSTOMER').reduce((s, c) => s + c.creditBalancePaise, 0);
      return {
        title: 'General Store Workspace',
        subtitle: undefined as string | undefined,
        cards: [
          { label: 'Products', value: String(state.items.length), sub: 'Active catalog', alert: false, path: '/general-store?tab=0' },
          { label: 'Batches & Expiry', value: `${d.gsBatches.length} batches`, sub: expiring > 0 ? `${expiring} expiring` : 'All fresh', alert: expiring > 0, path: '/general-store?tab=1' },
          { label: 'Wholesale', value: 'Active', sub: 'Bulk pricing', alert: false, path: '/general-store?tab=2' },
          { label: 'Credit / Udhaar', value: formatPaise(udhaar, { masked: hidden }), sub: 'Receivables', alert: udhaar > 0, path: '/general-store?tab=3' },
        ],
        chips: [
          { label: 'Purchase', path: '/transactions/PURCHASE' },
          { label: 'Reports', path: '/general-store?tab=4' },
          { label: 'Config', path: '/industry-config' },
        ],
      };
    }
    if (bt === 'BAKERY_SWEETS') {
      const openCakes = d.bakeryCustomOrders.filter((o) => o.status === 'BOOKED' || o.status === 'READY').length;
      return {
        title: 'Bakery & Sweets Workspace',
        subtitle: undefined as string | undefined,
        cards: [
          { label: 'Bakery Menu', value: String(state.items.length), sub: 'Quick counter', alert: false, path: '/bakery?tab=0' },
          { label: 'Weight Billing', value: '250g–2kg', sub: 'Fast presets', alert: false, path: '/bakery?tab=1' },
          { label: 'Custom Cakes', value: `${openCakes} open`, sub: 'Pre-orders', alert: openCakes > 0, path: '/bakery?tab=2' },
          { label: 'Production', value: String(d.bakeryProductionBatches.length), sub: 'Batches logged', alert: false, path: '/bakery?tab=3' },
        ],
        chips: [
          { label: 'Purchase', path: '/transactions/PURCHASE' },
          { label: 'Reports', path: '/bakery?tab=4' },
          { label: 'Config', path: '/industry-config' },
        ],
      };
    }
    if (bt === 'SALON_SPA') {
      const booked = d.salonAppointments.filter((a) => a.status === 'BOOKED' || a.status === 'IN_PROGRESS').length;
      return {
        title: 'Salon & Spa Workspace',
        subtitle: undefined as string | undefined,
        cards: [
          { label: 'Services', value: String(d.salonServices.length), sub: 'Service catalog', alert: false, path: '/salon?tab=0' },
          { label: 'Appointments', value: `${booked} active`, sub: 'Walk-in & booked', alert: booked > 0, path: '/salon?tab=1' },
          { label: 'Stylists', value: String(d.salonStylists.length), sub: 'Staff commissions', alert: false, path: '/salon?tab=2' },
          { label: 'Memberships', value: String(d.salonMemberships.length), sub: 'Prepaid packages', alert: false, path: '/salon?tab=3' },
        ],
        chips: [
          { label: 'Purchase', path: '/transactions/PURCHASE' },
          { label: 'Feedback', path: '/salon?tab=4' },
          { label: 'Config', path: '/industry-config' },
        ],
      };
    }
    if (bt === 'ELECTRONICS_MOBILE') {
      const openRepairs = d.elecRepairs.filter((r) => r.status !== 'DELIVERED').length;
      return {
        title: 'Electronics & Mobile Workspace',
        subtitle: undefined as string | undefined,
        cards: [
          { label: 'Devices', value: String(d.elecProducts.length), sub: 'Models & spares', alert: false, path: '/electronics?tab=0' },
          { label: 'Serial / IMEI', value: String(d.elecSerials.length), sub: 'Warranty tracked', alert: false, path: '/electronics?tab=1' },
          { label: 'Repairs', value: `${openRepairs} open`, sub: 'Job sheets', alert: openRepairs > 0, path: '/electronics?tab=2' },
          { label: 'EMI Plans', value: String(d.elecEmiPlans.length), sub: 'Installments', alert: false, path: '/electronics?tab=4' },
        ],
        chips: [
          { label: 'Trade-ins', path: '/electronics?tab=3' },
          { label: 'Reports', path: '/reports' },
          { label: 'Config', path: '/industry-config' },
        ],
      };
    }
    if (bt === 'FASHION_RETAIL' && d.fashion) {
      const f = d.fashion;
      const totalPcs = f.variants.reduce((s, v) => s + v.stockQty, 0);
      const lowVars = f.variants.filter((v) => v.isActive && v.stockQty <= v.lowStockAlert).length;
      const pendingAlt = f.alterations.filter((a) => a.status !== 'DELIVERED').length;
      const onlineOpen = f.onlineOrders.filter((o) => o.status !== 'DELIVERED').length;
      return {
        title: 'Fashion Retail Workspace',
        subtitle: undefined as string | undefined,
        cards: [
          { label: 'Catalogue', value: `${totalPcs} pcs`, sub: `${f.styles.length} styles · ${lowVars} low`, alert: lowVars > 0, path: '/fashion/catalogue' },
          { label: 'Returns', value: String(f.returns.length), sub: 'Exchanges & credit', alert: false, path: '/fashion/returns' },
          { label: 'Alterations', value: `${pendingAlt} open`, sub: 'Tailor jobs', alert: pendingAlt > 0, path: '/fashion/alterations' },
          { label: 'Online Orders', value: `${onlineOpen} open`, sub: 'Web storefront', alert: onlineOpen > 0, path: '/fashion/online-store' },
        ],
        chips: [
          { label: 'Tax Slabs', path: '/fashion/tax-slabs' },
          { label: 'Schemes', path: '/fashion/schemes' },
          { label: 'Analytics', path: '/fashion/analytics' },
        ],
      };
    }
    return null;
  }, [state.shop.businessType, state.industryData, state.industrySettings, state.items.length, state.customers, hidden]);

  const todayBills = useMemo(
    () => state.bills.filter((b) => isSameLocalDay(b.createdAt)),
    [state.bills]
  );

  const paidTodayBills = useMemo(
    () => todayBills.filter((b) => b.status === 'PAID'),
    [todayBills]
  );

  const todaySalesPaise = useMemo(
    () => paidTodayBills.reduce((acc, b) => acc + b.totalPaise, 0),
    [paidTodayBills]
  );

  const todayRankedItems = useMemo(() => {
    const paidIds = new Set(paidTodayBills.map((b) => b.id));
    const map = new Map<string, { itemId: string; itemName: string; qty: number; revenuePaise: number }>();
    for (const line of state.billLines) {
      if (!paidIds.has(line.billId)) continue;
      const prev = map.get(line.itemId);
      if (prev) {
        prev.qty += line.quantity;
        prev.revenuePaise += line.lineTotalPaise;
      } else {
        map.set(line.itemId, {
          itemId: line.itemId,
          itemName: line.itemName,
          qty: line.quantity,
          revenuePaise: line.lineTotalPaise,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.qty - a.qty);
  }, [paidTodayBills, state.billLines]);

  const todayItemsSoldCount = useMemo(
    () => todayRankedItems.reduce((acc, r) => acc + r.qty, 0),
    [todayRankedItems]
  );

  // Hourly buckets for Desktop mini-chart (9 AM -> 10 PM)
  const hourlyBuckets = useMemo(() => {
    const hours = [9, 11, 13, 15, 17, 19, 21];
    const totals = hours.map((h) => {
      const sum = paidTodayBills
        .filter((b) => {
          const hr = new Date(b.createdAt).getHours();
          return hr >= h && hr < h + 2;
        })
        .reduce((a, b) => a + b.totalPaise, 0);
      return {
        label: h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`,
        paise: sum,
      };
    });
    const max = Math.max(1, ...totals.map((t) => t.paise));
    return totals.map((t) => ({ ...t, pct: Math.max(10, Math.round((t.paise / max) * 100)) }));
  }, [paidTodayBills]);

  const topLeader = todayRankedItems[0];

  return (
    <div className="space-y-4 sm:space-y-5 sng-fade-in">
      {/* Desktop Hero Action Bar */}
      <div className="hidden lg:flex items-center justify-between">
        <div>
          <h1 className="text-[24px] leading-[30px] font-bold tracking-[-0.35px] text-[var(--sng-text-primary)]">
            {state.shop.name}
          </h1>
          <p className="text-[13.5px] text-[var(--sng-text-secondary)]">
            Today&apos;s live overview · {BUSINESS_TYPES[state.shop.businessType].shortLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(newBillPath)}
          className="sng-primary-btn px-6 inline-flex items-center gap-2 text-[15.5px] cursor-pointer"
        >
          <Plus size={20} />
          <span>New Bill</span>
          <kbd className="ml-1 px-1.5 py-0.5 rounded bg-white/20 text-[11px] font-semibold">F2</kbd>
        </button>
      </div>

      {/* Failed Print Job Warning (shown ONLY when failed jobs > 0) */}
      {failedJobs.length > 0 && (
        <SngCard
          onClick={() => navigate('/admin/printers')}
          className="!bg-[var(--sng-danger-soft)] !border-[var(--sng-danger)]/30"
        >
          <div className="flex items-center gap-3">
            <div className="w-[42px] h-[42px] rounded-[12px] bg-[var(--sng-danger)]/15 text-[var(--sng-danger)] flex items-center justify-center shrink-0">
              <AlertTriangle size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-bold text-[var(--sng-danger)]">
                Printer needs attention
              </div>
              <div className="text-[13px] text-[var(--sng-text-primary)]">
                {failedJobs.length} bill{failedJobs.length === 1 ? '' : 's'} did not print. Tap to check printer.
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[14px] font-bold text-[var(--sng-danger)] shrink-0">
              <Printer size={17} /> Fix
            </span>
          </div>
        </SngCard>
      )}

      {/* Top KPI Row: 1-col on ultra-narrow, 2-col on mobile/tablet, 12-Col responsive grid on desktop */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-12 gap-3.5 sm:gap-4">
        {/* 1. Today's Sales Highlight Card */}
        <SngHighlightCard
          onClick={() => navigate('/transactions/SALE')}
          className="lg:col-span-4 flex flex-col justify-between min-h-[158px]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-[34px] h-[34px] rounded-[10px] bg-[var(--sng-growth-green-soft)] text-[var(--sng-growth-green)] flex items-center justify-center shrink-0">
                <SngTrendArrowIcon size={19} />
              </div>
              <span className="text-[14px] sm:text-[15px] font-bold text-[var(--sng-text-primary)] leading-tight">
                Today&apos;s sales
              </span>
            </div>
            <ChevronRight size={17} className="text-[var(--sng-text-secondary)] shrink-0" />
          </div>

          <div className="my-2.5 text-[24px] min-[420px]:text-[28px] sm:text-[34px] leading-[1.1] font-bold tracking-[-0.8px] text-[var(--sng-growth-green)] tabular-nums truncate">
            {formatPaise(todaySalesPaise, { masked: hidden })}
          </div>

          <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--sng-text-primary)]">
            <SngReceiptSmallIcon size={16} className="text-[var(--sng-primary)]" />
            <span>
              {paidTodayBills.length} Bill{paidTodayBills.length === 1 ? '' : 's'}
            </span>
          </div>
        </SngHighlightCard>

        {/* 2. Items Sold Today Card */}
        <SngCard
          onClick={() => setShowItemsBreakdown(true)}
          className="lg:col-span-3 flex flex-col justify-between min-h-[158px]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-[34px] h-[34px] rounded-[10px] bg-[var(--sng-surface-muted)] text-[var(--sng-text-primary)] flex items-center justify-center shrink-0">
                <SngCubeIcon size={19} />
              </div>
              <span className="text-[14px] sm:text-[15px] font-bold text-[var(--sng-text-primary)] leading-tight">
                Items sold today
              </span>
            </div>
            <ChevronRight size={17} className="text-[var(--sng-text-secondary)] shrink-0" />
          </div>

          <div className="my-2.5 text-[26px] min-[420px]:text-[30px] sm:text-[34px] leading-[1.1] font-bold tracking-[-0.8px] text-[var(--sng-text-primary)] tabular-nums">
            {todayItemsSoldCount}
          </div>

          <div>
            <span className="inline-block rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-chip-blue-text)] px-2.5 py-1 text-[11.5px] sm:text-[12px] font-semibold">
              Tap for breakdown
            </span>
          </div>
        </SngCard>

      {/* Desktop Hourly Sales Mini-Chart (hidden when owner hides revenue) */}
        {canViewSales && canViewReports && (
        <SngCard className="hidden lg:flex lg:col-span-5 flex-col justify-between min-h-[158px]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-[34px] h-[34px] rounded-[10px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center">
                <SngGrowthBarsIcon size={18} />
              </div>
              <div>
                <div className="text-[15px] font-bold text-[var(--sng-text-primary)]">Hourly Sales Pulse</div>
                <div className="text-[12px] text-[var(--sng-text-secondary)]">Live today across counter &amp; tables</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="text-[13px] font-semibold text-[var(--sng-primary)] hover:underline cursor-pointer"
            >
              Reports &gt;
            </button>
          </div>
          <div className="flex items-end justify-between gap-2 h-[74px] pt-2">
            {hourlyBuckets.map((b) => (
              <div key={b.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div
                  title={formatPaise(b.paise, { masked: hidden })}
                  className="w-full max-w-[28px] rounded-t-md bg-[var(--sng-primary)]/85 transition-all"
                  style={{ height: `${b.pct}%` }}
                />
                <span className="text-[11px] text-[var(--sng-text-secondary)] tabular-nums">{b.label}</span>
              </div>
            ))}
          </div>
        </SngCard>
        )}
      </div>

      {/* 3. Top-selling items today (RaseedPillServiceCard) */}
      <SngPillServiceCard
        title="Top-selling items today"
        subtitle={
          topLeader
            ? `#1 ${topLeader.itemName} · ${topLeader.qty} sold`
            : 'No items sold yet today.'
        }
        icon={<SngFlameIcon size={19} />}
        iconTint="var(--sng-flame)"
        iconCircleBg="var(--sng-flame-soft)"
        onClick={() => setShowItemsBreakdown(true)}
        expandedContent={
          todayRankedItems.length > 0 ? (
            <div className="space-y-2">
              {todayRankedItems.slice(0, 3).map((item, idx) => (
                <div key={item.itemId} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SngStatusPill
                      text={`#${idx + 1}`}
                      variant={idx === 0 ? 'primary' : 'blue'}
                    />
                    <span className="text-[14.5px] font-semibold text-[var(--sng-text-primary)] truncate">
                      {item.itemName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[13px] text-[var(--sng-text-secondary)] tabular-nums">
                      {formatPaise(item.revenuePaise, { masked: hidden })}
                    </span>
                    <SngStatusPill text={`${item.qty} sold`} variant="blue" />
                  </div>
                </div>
              ))}
            </div>
          ) : undefined
        }
      />

      {/* 4. Dynamic Industry Workspace Block (8 custom hubs + Fashion) */}
      {workspaceBlock && canHub && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
            <div>
              <h2 className="text-[19px] font-bold tracking-[-0.25px] text-[var(--sng-text-primary)]">
                {workspaceBlock.title}
              </h2>
              {workspaceBlock.subtitle && (
                <p className="text-[12.5px] font-semibold text-[var(--sng-primary)] mt-0.5">
                  {workspaceBlock.subtitle}
                </p>
              )}
            </div>
            <div className="flex gap-1.5 overflow-x-auto sng-no-scrollbar">
              {workspaceBlock.chips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => navigate(c.path)}
                  className="shrink-0 min-h-[34px] px-3 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[12px] font-bold cursor-pointer hover:brightness-95"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {workspaceBlock.cards.map((card) => (
              <SngCard
                key={card.label}
                onClick={() => navigate(card.path)}
                className={`!p-3.5 min-h-[82px] flex flex-col justify-between ${
                  card.alert ? '!border-[var(--sng-warning)]/50' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)] truncate">
                    {card.label}
                  </span>
                  <ChevronRight size={15} className="text-[var(--sng-text-secondary)] shrink-0" />
                </div>
                <div
                  className={`text-[18px] sm:text-[20px] font-bold tabular-nums truncate ${
                    card.alert ? 'text-[var(--sng-warning)]' : 'text-[var(--sng-text-primary)]'
                  }`}
                >
                  {card.value}
                </div>
                <div className="text-[11.5px] text-[var(--sng-text-secondary)] truncate">{card.sub}</div>
              </SngCard>
            ))}
          </div>
        </section>
      )}

      {/* 4b. Restaurant Section (Tables & Kitchen quick cards) */}
      {isRestaurant && canHub && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 px-0.5">
            <SngCutleryIcon size={21} className="text-[var(--sng-text-primary)]" />
            <h2 className="text-[19.5px] font-bold tracking-[-0.25px] text-[var(--sng-text-primary)]">
              Restaurant
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <SngCard
              onClick={() => navigate('/tables')}
              className="!py-3 !px-3.5 min-h-[52px] flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <SngTablesIcon size={22} />
                <div>
                  <div className="text-[15.5px] font-bold">Tables</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    {state.tables.filter((t) => t.status === 'RUNNING' || t.status === 'BILL_PRINTED').length} active
                  </div>
                </div>
              </div>
              <ChevronRight size={18} className="text-[var(--sng-text-secondary)]" />
            </SngCard>

            <SngCard
              onClick={() => navigate('/kitchen')}
              className="!py-3 !px-3.5 min-h-[52px] flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <SngChefHatIcon size={22} />
                <div>
                  <div className="text-[15.5px] font-bold">Kitchen</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    {state.kots.filter((k) => k.status !== 'SERVED').length} pending KOTs
                  </div>
                </div>
              </div>
              <ChevronRight size={18} className="text-[var(--sng-text-secondary)]" />
            </SngCard>
          </div>
        </section>
      )}

      {/* 5. Recent Sales (N) — hidden if owner restricts past bills */}
      {canViewTx && (
      <SngCard>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <SngClockIcon size={21} />
            <h2 className="text-[17px] font-bold text-[var(--sng-text-primary)]">
              Recent sales ({todayBills.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/transactions/SALE')}
            className="min-h-[40px] px-2 inline-flex items-center gap-0.5 text-[14.5px] font-semibold text-[var(--sng-text-primary)] hover:text-[var(--sng-primary)] cursor-pointer"
          >
            <span>See all</span>
            <ChevronRight size={18} />
          </button>
        </div>

        {todayBills.length === 0 ? (
          <SngEmptyState
            icon={<SngReceiptOutlineIcon size={30} />}
            title="No recent sales found"
            description="Tap + New Bill below to create your first invoice today."
          />
        ) : (
          <div className="divide-y divide-[var(--sng-border)]">
            {todayBills.slice(0, 10).map((bill) => {
              const payment = state.payments.find((p) => p.billId === bill.id);
              const isCancelled = bill.status === 'CANCELLED';
              return (
                <div
                  key={bill.id}
                  onClick={() => setSelectedBillId(bill.id)}
                  className="w-full py-2.5 px-1.5 rounded-xl flex items-center gap-2.5 sm:gap-3 text-left hover:bg-[var(--sng-surface-muted)]/70 transition-colors cursor-pointer"
                >
                  <div
                    className={`w-[38px] h-[38px] rounded-[12px] flex items-center justify-center shrink-0 ${
                      isCancelled
                        ? 'bg-[var(--sng-danger-soft)] text-[var(--sng-danger)]'
                        : 'bg-[var(--sng-soft-blue)] text-[var(--sng-primary)]'
                    }`}
                  >
                    <SngReceiptOutlineIcon size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[14.5px] sm:text-[15px] font-semibold text-[var(--sng-text-primary)]">
                        {bill.billNumber}
                      </span>
                      {bill.tableLabel && <SngStatusPill text={bill.tableLabel} variant="blue" />}
                      {payment && !isCancelled && (
                        <SngStatusPill text={payment.method} variant="muted" />
                      )}
                      {isCancelled && <SngStatusPill text="Cancelled" variant="red" />}
                    </div>
                    <div className="text-[12.5px] sm:text-[13px] text-[var(--sng-text-secondary)] truncate">
                      {bill.customerName} · {formatDateTime(bill.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div
                      className={`text-[15px] sm:text-[15.5px] font-bold tabular-nums ${
                        isCancelled ? 'text-[var(--sng-text-secondary)] line-through' : 'text-[var(--sng-growth-green)]'
                      }`}
                    >
                      {formatPaise(bill.totalPaise, { masked: hidden })}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBillId(bill.id);
                      }}
                      title="View & Print Bill"
                      className="w-9 h-9 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center cursor-pointer hover:brightness-95"
                    >
                      <Printer size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SngCard>
      )}

      {/* Mobile Floating "+ New Bill" CTA synced in lockstep with Floating Bottom Nav */}
      <div
        className={`lg:hidden fixed bottom-[86px] left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[440px] z-30 sng-fab-glide ${
          chromeVisible ? '' : 'sng-fab-glide-down'
        }`}
      >
        <button
          type="button"
          onClick={() => navigate(newBillPath)}
          className="sng-primary-btn w-full flex items-center justify-center gap-2 text-[15.5px] cursor-pointer"
        >
          <Plus size={20} />
          <span>New Bill</span>
        </button>
      </div>

      {/* Bill Detail & Thermal Receipt Modal */}
      {selectedBillId && (
        <ReceiptModal billId={selectedBillId} onClose={() => setSelectedBillId(null)} />
      )}

      {/* Items Sold Today Breakdown Modal */}
      {showItemsBreakdown && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-[480px] rounded-t-[24px] sm:rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] shadow-2xl p-5 max-h-[82vh] flex flex-col sng-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--sng-border)]">
              <div>
                <h3 className="text-[19px] font-bold">Items Sold Today</h3>
                <p className="text-[13px] text-[var(--sng-text-secondary)]">
                  {todayItemsSoldCount} total qty across {todayRankedItems.length} items
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowItemsBreakdown(false)}
                className="w-10 h-10 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <div className="overflow-y-auto py-3 space-y-2.5 flex-1">
              {todayRankedItems.length === 0 ? (
                <SngEmptyState
                  icon={<SngCubeIcon size={28} />}
                  title="No items sold today yet"
                  description="Create a bill to view item-wise rankings here."
                />
              ) : (
                todayRankedItems.map((item, idx) => (
                  <div
                    key={item.itemId}
                    className="p-3.5 rounded-[16px] border border-[var(--sng-border)] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SngStatusPill text={`#${idx + 1}`} variant={idx === 0 ? 'primary' : 'blue'} />
                      <div className="min-w-0">
                        <div className="text-[14.5px] font-bold truncate">{item.itemName}</div>
                        <div className="text-[12.5px] text-[var(--sng-text-secondary)] tabular-nums">
                          {formatPaise(item.revenuePaise, { masked: hidden })}
                        </div>
                      </div>
                    </div>
                    <SngStatusPill text={`${item.qty} sold`} variant="green" />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
