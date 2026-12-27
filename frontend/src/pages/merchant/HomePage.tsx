import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Barcode,
  CheckCircle2,
  Plus,
  Printer,
  Receipt,
  Settings,
  Store,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, hasPerm, type BusinessTypeCode } from '../../types/sng';
import { formatDateTime, formatPaise, isSameLocalDay } from '../../utils/money';
import { formatMg } from '../../utils/jewellery';
import { dateKey } from '../industry/hubKit';
import { ReceiptModal } from '../../components/ReceiptModal';

export const HomePage: React.FC = () => {
  const { state, currentUser, switchBusinessType } = useSng();
  const navigate = useNavigate();
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);

  const canViewSales = hasPerm(currentUser, 'viewSalesTotals');
  const canViewCustomers = hasPerm(currentUser, 'viewCustomers');
  const hidden = state.hideDashboardAmounts || !canViewSales;
  const activeMeta = BUSINESS_TYPES[state.shop.businessType];
  const isCustomHub = activeMeta.isCustomIndustryHub;

  const newBillPath =
    state.shop.businessType === 'FASHION_RETAIL' ? '/fashion/billing' : '/new-bill';

  const paidTodayBills = useMemo(
    () => state.bills.filter((b) => b.status === 'PAID' && isSameLocalDay(b.createdAt)),
    [state.bills]
  );

  const todaySalesPaise = useMemo(
    () => paidTodayBills.reduce((sum, b) => sum + b.totalPaise, 0),
    [paidTodayBills]
  );

  const { cashTodayPaise, upiTodayPaise } = useMemo(() => {
    const todayBillIds = new Set(paidTodayBills.map((b) => b.id));
    let cash = 0;
    let upi = 0;
    for (const pay of state.payments) {
      if (!todayBillIds.has(pay.billId)) continue;
      if (pay.method === 'CASH') cash += pay.amountPaise;
      if (pay.method === 'UPI') upi += pay.amountPaise;
    }
    return { cashTodayPaise: cash, upiTodayPaise: upi };
  }, [paidTodayBills, state.payments]);

  const customerReceivable = useMemo(() => {
    const list = state.customers.filter(
      (c) => (c.partyType === 'CUSTOMER' || c.partyType === 'BOTH') && c.creditBalancePaise > 0
    );
    return {
      total: list.reduce((s, c) => s + c.creditBalancePaise, 0),
      count: list.length,
    };
  }, [state.customers]);

  const supplierPayable = useMemo(() => {
    const list = state.customers.filter(
      (c) =>
        (c.partyType === 'SUPPLIER' || c.partyType === 'BOTH') &&
        c.name.toLowerCase() !== 'cash sale' &&
        c.payableBalancePaise > 0
    );
    return {
      total: list.reduce((s, c) => s + c.payableBalancePaise, 0),
      count: list.length,
    };
  }, [state.customers]);

  const paymentMethodForBill = (billId: string) => {
    const pays = state.payments.filter((p) => p.billId === billId);
    if (pays.length === 0) return 'CASH';
    if (pays.length > 1) return 'SPLIT';
    return pays[0].method;
  };

  // Dedicated Live Workspace per Business Type (all 10 industries)
  const activeWorkspace = useMemo(() => {
    const bt = state.shop.businessType;
    const d = state.industryData;
    const DAY_MS = 86400000;
    const now = Date.now();
    const todayKey = dateKey(now);

    if (bt === 'GYM_FITNESS') {
      const active = d.gymMembers.filter((m) => !m.isFrozen && m.endDateMillis >= now).length;
      const expiring = d.gymMembers.filter(
        (m) => !m.isFrozen && m.endDateMillis >= now && m.endDateMillis <= now + 7 * DAY_MS
      ).length;
      const todayAtt = d.gymAttendance.filter((a) => a.dateKey === todayKey).length;
      const dues = d.gymMembers.reduce((s, m) => s + m.balancePaise, 0);
      return {
        title: 'Gym & Fitness Dashboard',
        subtitle: `${active} active members · ${todayAtt} checked in today`,
        openHubPath: '/gym?tab=0',
        cards: [
          { label: 'Active Members', value: String(active), sub: expiring > 0 ? `${expiring} expiring ≤7d` : 'All current', path: '/gym?tab=0', alert: expiring > 0 },
          { label: 'Today Attendance', value: `${todayAtt} in`, sub: 'QR & manual check-in', path: '/gym?tab=2', alert: false },
          { label: 'Membership Plans', value: String(d.gymPlans.filter((p) => p.isActive).length), sub: `${d.gymTrainers.length} trainers`, path: '/gym?tab=1', alert: false },
          { label: 'Pending Dues', value: formatPaise(dues, { masked: hidden }), sub: 'Collect member fees', path: '/gym?tab=4', alert: dues > 0 },
        ],
        quickLinks: [
          { label: 'Members', path: '/gym?tab=0' },
          { label: 'Plans', path: '/gym?tab=1' },
          { label: 'Attendance', path: '/gym?tab=2' },
          { label: 'Trainers', path: '/gym?tab=3' },
          { label: 'Member QR Pass', path: '/barcode-studio' },
        ],
      };
    }

    if (bt === 'JEWELLERY') {
      const inStock = d.jewelItems.filter((i) => i.status === 'IN_STOCK');
      const goldMg = inStock.filter((i) => i.metalType === 'GOLD').reduce((s, i) => s + i.netWeightMg, 0);
      const silverMg = inStock.filter((i) => i.metalType === 'SILVER').reduce((s, i) => s + i.netWeightMg, 0);
      const gold22k = d.jewelMetalRates.find((r) => r.metalType === 'GOLD' && r.purity === '22K');
      const openOrders = d.jewelOrders.filter((o) => o.status !== 'DELIVERED').length;
      return {
        title: 'Jewellery Store Dashboard',
        subtitle: `Gold ${formatMg(goldMg)} · Silver ${formatMg(silverMg)} in stock`,
        openHubPath: '/jewellery?tab=0',
        cards: [
          { label: 'In-Stock Pieces', value: `${inStock.length} pcs`, sub: `Gold ${formatMg(goldMg)}`, path: '/jewellery?tab=0', alert: false },
          { label: '22K Gold Rate', value: gold22k ? `${formatPaise(gold22k.ratePerGramPaise)}/g` : 'Set Rate', sub: `${d.jewelMetalRates.length} metal rates`, path: '/jewellery?tab=1', alert: false },
          { label: 'Old Gold Logs', value: String(d.jewelExchanges.length), sub: 'Exchange valuations', path: '/jewellery?tab=2', alert: false },
          { label: 'Custom Orders', value: `${openOrders} open`, sub: 'Pending delivery', path: '/jewellery?tab=3', alert: openOrders > 0 },
        ],
        quickLinks: [
          { label: 'Inventory', path: '/jewellery?tab=0' },
          { label: 'Rates & Calc', path: '/jewellery?tab=1' },
          { label: 'Old Gold', path: '/jewellery?tab=2' },
          { label: 'Orders', path: '/jewellery?tab=3' },
          { label: 'HUID Tags', path: '/barcode-studio' },
        ],
      };
    }

    if (bt === 'GENERAL_STORE') {
      const expiring = d.gsBatches.filter((b) => b.expiryDateMillis <= now + 30 * DAY_MS).length;
      const low = state.items.filter((i) => i.isActive && i.stockQuantity <= i.lowStockAlert).length;
      return {
        title: 'General Store & Kirana Dashboard',
        subtitle: `${state.items.filter((i) => i.isActive).length} active SKUs · ${d.gsBatches.length} tracked batches`,
        openHubPath: '/general-store?tab=0',
        cards: [
          { label: 'Products & Stock', value: String(state.items.filter((i) => i.isActive).length), sub: low > 0 ? `${low} low stock` : 'Stock healthy', path: '/general-store?tab=0', alert: low > 0 },
          { label: 'Batches & Expiry', value: `${d.gsBatches.length} batches`, sub: expiring > 0 ? `${expiring} expiring ≤30d` : 'All fresh', path: '/general-store?tab=1', alert: expiring > 0 },
          { label: 'Wholesale Rates', value: 'Active', sub: 'Bulk pricing tiers', path: '/general-store?tab=2', alert: false },
          { label: 'Barcode Labels', value: '1-2-3 Print', sub: 'Code 128 & EAN-13', path: '/barcode-studio', alert: false },
        ],
        quickLinks: [
          { label: 'Products', path: '/general-store?tab=0' },
          { label: 'Batches & Expiry', path: '/general-store?tab=1' },
          { label: 'Wholesale', path: '/general-store?tab=2' },
          { label: 'Udhaar Customers', path: '/customers?filter=due' },
          { label: 'Suppliers', path: '/suppliers' },
        ],
      };
    }

    if (bt === 'BAKERY_SWEETS') {
      const openCakes = d.bakeryCustomOrders.filter((o) => o.status === 'BOOKED' || o.status === 'READY').length;
      return {
        title: 'Bakery & Sweet Shop Dashboard',
        subtitle: `${openCakes} custom cake orders · ${d.bakeryProductionBatches.length} production batches today`,
        openHubPath: '/bakery?tab=0',
        cards: [
          { label: 'Counter Menu', value: String(state.items.filter((i) => i.isActive).length), sub: 'Veg / Eggless tags', path: '/bakery?tab=0', alert: false },
          { label: 'Weight Billing', value: '250g – 2kg', sub: 'Quick weight presets', path: '/bakery?tab=1', alert: false },
          { label: 'Custom Cakes', value: `${openCakes} open`, sub: 'Advance & due dates', path: '/bakery?tab=2', alert: openCakes > 0 },
          { label: 'Production & Waste', value: `${d.bakeryProductionBatches.length} / ${d.bakeryWastageLogs.length}`, sub: 'Batches / Wastage', path: '/bakery?tab=3', alert: false },
        ],
        quickLinks: [
          { label: 'Bakery Counter', path: '/bakery?tab=0' },
          { label: 'Weight Billing', path: '/bakery?tab=1' },
          { label: 'Custom Orders', path: '/bakery?tab=2' },
          { label: 'Production', path: '/bakery?tab=3' },
          { label: 'Reports', path: '/bakery?tab=4' },
        ],
      };
    }

    if (bt === 'SALON_SPA') {
      const booked = d.salonAppointments.filter((a) => a.status === 'BOOKED' || a.status === 'IN_PROGRESS').length;
      return {
        title: 'Salon & Spa Dashboard',
        subtitle: `${booked} active appointments · ${d.salonStylists.length} stylists`,
        openHubPath: '/salon?tab=0',
        cards: [
          { label: 'Services Catalog', value: String(d.salonServices.length), sub: 'Hair, skin & grooming', path: '/salon?tab=0', alert: false },
          { label: 'Appointments', value: `${booked} active`, sub: 'Walk-in & booked', path: '/salon?tab=1', alert: booked > 0 },
          { label: 'Stylists', value: String(d.salonStylists.length), sub: 'Commission tracking', path: '/salon?tab=2', alert: false },
          { label: 'Memberships', value: String(d.salonMemberships.length), sub: 'Prepaid session packs', path: '/salon?tab=3', alert: false },
        ],
        quickLinks: [
          { label: 'Services', path: '/salon?tab=0' },
          { label: 'Appointments', path: '/salon?tab=1' },
          { label: 'Stylists', path: '/salon?tab=2' },
          { label: 'Memberships', path: '/salon?tab=3' },
          { label: 'Feedback', path: '/salon?tab=4' },
        ],
      };
    }

    if (bt === 'ELECTRONICS_MOBILE') {
      const openRepairs = d.elecRepairs.filter((r) => r.status !== 'DELIVERED').length;
      const inStockSerials = d.elecSerials.filter((s) => s.status === 'IN_STOCK').length;
      return {
        title: 'Electronics & Mobile Dashboard',
        subtitle: `${inStockSerials} IMEI/serials in stock · ${openRepairs} open repair job sheets`,
        openHubPath: '/electronics?tab=0',
        cards: [
          { label: 'Devices & Models', value: String(d.elecProducts.length), sub: '18% GST catalog', path: '/electronics?tab=0', alert: false },
          { label: 'IMEI / Serial Stock', value: `${inStockSerials} units`, sub: 'Warranty tracked', path: '/electronics?tab=1', alert: false },
          { label: 'Repair Job Sheets', value: `${openRepairs} open`, sub: 'Pending delivery', path: '/electronics?tab=2', alert: openRepairs > 0 },
          { label: 'EMI & Trade-Ins', value: `${d.elecEmiPlans.length} / ${d.elecTradeIns.length}`, sub: 'Active EMIs / Swaps', path: '/electronics?tab=4', alert: false },
        ],
        quickLinks: [
          { label: 'Devices', path: '/electronics?tab=0' },
          { label: 'Serial Stock', path: '/electronics?tab=1' },
          { label: 'Repairs', path: '/electronics?tab=2' },
          { label: 'Trade-Ins', path: '/electronics?tab=3' },
          { label: 'EMI Plans', path: '/electronics?tab=4' },
        ],
      };
    }

    if (bt === 'BOOKS_STATIONERY') {
      const low = d.bookProducts.filter((p) => p.isActive && p.stockQty <= p.lowStockAlert).length;
      const openBulk = d.bookBulkOrders.filter((o) => o.status !== 'DELIVERED').length;
      const openRes = d.bookReservations.filter((r) => r.status !== 'FULFILLED').length;
      return {
        title: 'Books & Stationery Dashboard',
        subtitle: `${d.bookProducts.length} titles · ${d.bookBundles.length} school sets ready`,
        openHubPath: '/books?tab=0',
        cards: [
          { label: 'Books & Items', value: String(d.bookProducts.length), sub: low > 0 ? `${low} low stock` : 'Stock healthy', path: '/books?tab=0', alert: low > 0 },
          { label: 'School Sets', value: `${d.bookBundles.length} sets`, sub: 'Ready class bundles', path: '/books?tab=1', alert: false },
          { label: 'Bulk Orders', value: `${openBulk} open`, sub: 'Schools & coaching', path: '/books?tab=2', alert: openBulk > 0 },
          { label: 'Reservations', value: `${openRes} holds`, sub: 'Customer book holds', path: '/books?tab=3', alert: openRes > 0 },
        ],
        quickLinks: [
          { label: 'Books & Items', path: '/books?tab=0' },
          { label: 'School Sets', path: '/books?tab=1' },
          { label: 'Bulk Orders', path: '/books?tab=2' },
          { label: 'Reservations', path: '/books?tab=3' },
          { label: 'ISBN Labels', path: '/barcode-studio' },
        ],
      };
    }

    if (bt === 'FOOTWEAR') {
      const totalPairs = d.fwVariants.reduce((s, v) => s + v.stockQty, 0);
      const lowSizes = d.fwVariants.filter((v) => v.isActive && v.stockQty <= v.lowStockAlert).length;
      return {
        title: 'Footwear Store Dashboard',
        subtitle: `${totalPairs} pairs across ${d.fwVariants.length} size variants`,
        openHubPath: '/footwear?tab=0',
        cards: [
          { label: 'Pairs in Stock', value: `${totalPairs} pairs`, sub: lowSizes > 0 ? `${lowSizes} low sizes` : 'Sizes healthy', path: '/footwear?tab=0', alert: lowSizes > 0 },
          { label: 'Size Exchanges', value: String(d.fwExchanges.length), sub: 'Atomic stock swap', path: '/footwear?tab=1', alert: false },
          { label: 'Active Offers', value: String(d.fwOffers.filter((o) => o.isActive).length), sub: 'Brand & combo promos', path: '/footwear?tab=2', alert: false },
          { label: 'Box Stickers', value: '1-2-3 Print', sub: 'Size & colour labels', path: '/barcode-studio', alert: false },
        ],
        quickLinks: [
          { label: 'Catalog & Sizes', path: '/footwear?tab=0' },
          { label: 'Exchanges', path: '/footwear?tab=1' },
          { label: 'Offers', path: '/footwear?tab=2' },
          { label: 'Reports', path: '/footwear?tab=3' },
          { label: 'Box Labels', path: '/barcode-studio' },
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
        title: 'Fashion Retail Suite Dashboard',
        subtitle: `${f.styles.length} styles · ${totalPcs} garments in stock`,
        openHubPath: '/fashion/catalogue',
        cards: [
          { label: 'Garment Stock', value: `${totalPcs} pcs`, sub: lowVars > 0 ? `${lowVars} low sizes` : `${f.styles.length} styles`, path: '/fashion/catalogue', alert: lowVars > 0 },
          { label: 'Alterations', value: `${pendingAlt} open`, sub: 'Tailor job queue', path: '/fashion/alterations', alert: pendingAlt > 0 },
          { label: 'Returns & Credit', value: String(f.returns.length), sub: 'Exchanges & store credit', path: '/fashion/returns', alert: false },
          { label: 'Online Orders', value: `${onlineOpen} open`, sub: 'Web storefront', path: '/fashion/online-store', alert: onlineOpen > 0 },
        ],
        quickLinks: [
          { label: 'Catalogue', path: '/fashion/catalogue' },
          { label: 'Fashion POS', path: '/fashion/billing' },
          { label: 'GST Slabs (5/12%)', path: '/fashion/tax-slabs' },
          { label: 'Alterations', path: '/fashion/alterations' },
          { label: 'Garment Tags', path: '/barcode-studio' },
        ],
      };
    }

    // Restaurant default
    const runningTables = state.tables.filter((t) => t.status === 'RUNNING').length;
    const activeKots = state.kots.filter((k) => k.status !== 'SERVED').length;
    const lowStock = state.items.filter((i) => i.isActive && i.stockQuantity <= i.lowStockAlert).length;
    return {
      title: 'Restaurant & Cafe Dashboard',
      subtitle: `${runningTables} running tables · ${activeKots} active kitchen KOTs`,
      openHubPath: '/items',
      cards: [
        { label: 'Running Tables', value: `${runningTables} / ${state.tables.length}`, sub: 'Live floor map', path: '/tables', alert: runningTables > 0 },
        { label: 'Kitchen KOTs', value: `${activeKots} active`, sub: 'Kitchen display queue', path: '/kitchen', alert: activeKots > 0 },
        { label: 'Menu (Left Rail)', value: `${state.items.filter((i) => i.isActive).length} dishes`, sub: `${state.categories.length} categories · ${lowStock} low`, path: '/items', alert: lowStock > 0 },
        { label: 'Fast Counter', value: '3-Tap POS', sub: 'Dine-in & Takeaway', path: '/new-bill', alert: false },
      ],
      quickLinks: [
        { label: 'Tables & Floor', path: '/tables' },
        { label: 'Kitchen KOT', path: '/kitchen' },
        { label: 'Menu (Categories)', path: '/items' },
        { label: 'New Bill', path: '/new-bill' },
        { label: 'Plans', path: '/transactions/PLANS' },
      ],
    };
  }, [state.shop.businessType, state.industryData, state.items, state.categories.length, state.tables, state.kots, hidden]);

  const attentionItems = useMemo(() => {
    const alerts: { id: string; label: string; detail: string; severity: 'warning' | 'danger'; path: string }[] = [];
    const lowItems = state.items.filter((i) => i.isActive && i.stockQuantity <= i.lowStockAlert);
    if (lowItems.length > 0) {
      alerts.push({
        id: 'low-stock',
        label: `${lowItems.length} item${lowItems.length > 1 ? 's' : ''} low on stock`,
        detail: lowItems.slice(0, 2).map((i) => `${i.name} (${i.stockQuantity})`).join(', '),
        severity: 'warning',
        path: isCustomHub ? `${activeMeta.hubPath}?tab=0` : '/items',
      });
    }
    const now = Date.now();
    if (state.shop.businessType === 'GENERAL_STORE') {
      const expiringBatches = state.industryData.gsBatches.filter(
        (b) => b.expiryDateMillis <= now + 7 * 86400000
      );
      if (expiringBatches.length > 0) {
        alerts.push({
          id: 'expiring-batches',
          label: `${expiringBatches.length} batch${expiringBatches.length > 1 ? 'es' : ''} expiring within 7 days`,
          detail: expiringBatches.slice(0, 2).map((b) => `${b.itemName} (${b.batchNo})`).join(', '),
          severity: 'warning',
          path: '/general-store?tab=1',
        });
      }
    }
    if (state.shop.businessType === 'GYM_FITNESS') {
      const expMembers = state.industryData.gymMembers.filter(
        (m) => !m.isFrozen && m.endDateMillis >= now && m.endDateMillis <= now + 7 * 86400000
      );
      if (expMembers.length > 0) {
        alerts.push({
          id: 'expiring-members',
          label: `${expMembers.length} gym membership${expMembers.length > 1 ? 's' : ''} expiring ≤7d`,
          detail: expMembers.map((m) => m.name).join(', '),
          severity: 'warning',
          path: '/gym?tab=0',
        });
      }
    }
    if (customerReceivable.count > 0 && canViewCustomers) {
      alerts.push({
        id: 'customer-dues',
        label: `${customerReceivable.count} customer${customerReceivable.count > 1 ? 's' : ''} with pending udhaar`,
        detail: `${formatPaise(customerReceivable.total, { masked: hidden })} receivable`,
        severity: 'warning',
        path: '/customers?filter=due',
      });
    }
    if (supplierPayable.count > 0 && canViewCustomers) {
      alerts.push({
        id: 'supplier-dues',
        label: `${supplierPayable.count} supplier payable${supplierPayable.count > 1 ? 's' : ''} due`,
        detail: `${formatPaise(supplierPayable.total, { masked: hidden })} to pay`,
        severity: 'danger',
        path: '/suppliers?filter=due',
      });
    }
    const failedPrints = state.printJobs.filter((j) => j.status === 'FAILED');
    if (failedPrints.length > 0) {
      alerts.push({
        id: 'failed-prints',
        label: `${failedPrints.length} failed print job${failedPrints.length > 1 ? 's' : ''}`,
        detail: 'Check thermal printer connection',
        severity: 'danger',
        path: '/admin/printers',
      });
    }
    return alerts;
  }, [state.items, state.shop.businessType, state.industryData.gsBatches, state.industryData.gymMembers, state.printJobs, customerReceivable, supplierPayable, canViewCustomers, hidden, isCustomHub, activeMeta.hubPath]);

  const recentBills = useMemo(() => state.bills.slice(0, 10), [state.bills]);

  return (
    <div className="space-y-5 sng-fade-in">
      {/* Header + 1-Click Business Switcher (All 10 Businesses) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] leading-[28px] font-extrabold tracking-[-0.4px] text-[var(--sng-text-primary)]">
            {state.shop.name}
          </h1>
          <p className="text-[13.5px] text-[var(--sng-text-secondary)]">
            {activeWorkspace.title} · {activeWorkspace.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 h-[38px] px-3 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[13px] font-semibold">
            <Store size={14} className="text-[var(--sng-primary)] shrink-0" />
            <select
              aria-label="Switch business dashboard"
              value={state.shop.businessType}
              onChange={(e) => switchBusinessType(e.target.value as BusinessTypeCode)}
              className="bg-transparent outline-none cursor-pointer text-[var(--sng-text-primary)] pr-1"
            >
              {Object.values(BUSINESS_TYPES).map((b) => (
                <option key={b.code} value={b.code} className="text-[#111827]">
                  {b.displayName}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => navigate('/barcode-studio')}
            className="h-[38px] px-3.5 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] hover:bg-[var(--sng-surface-muted)] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Barcode size={14} className="text-[var(--sng-primary)]" /> Barcode Studio
          </button>

          <button
            type="button"
            onClick={() => navigate(newBillPath)}
            className="h-[38px] px-4 rounded-full bg-[var(--sng-primary)] text-white text-[13.5px] font-bold shadow-[0_4px_14px_rgba(11,77,179,0.22)] hover:brightness-105 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} /> New Bill
          </button>
        </div>
      </div>

      {/* 4-Cell KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="sng-highlight-card p-4">
          <div className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">Today&apos;s Sales</div>
          <div className="mt-1 text-[25px] leading-[32px] font-extrabold tabular-nums text-[var(--sng-growth-green)]">
            {formatPaise(todaySalesPaise, { masked: hidden })}
          </div>
          <div className="mt-1 text-[12px] font-semibold text-[var(--sng-primary)] tabular-nums">
            {paidTodayBills.length} paid bill{paidTodayBills.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="sng-card p-4">
          <div className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">Cash / UPI Split</div>
          <div className="mt-1 text-[19px] leading-[32px] font-bold tabular-nums text-[var(--sng-text-primary)] truncate">
            {formatPaise(cashTodayPaise, { masked: hidden })} · {formatPaise(upiTodayPaise, { masked: hidden })}
          </div>
          <div className="mt-1 text-[12px] text-[var(--sng-text-secondary)]">Cash · UPI collected today</div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/customers?filter=due')}
          className="sng-card sng-hover-lift p-4 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">
            <span>Customer Dues (Receivable)</span>
            <ArrowUpRight size={14} className="text-[var(--sng-primary)]" />
          </div>
          <div className="mt-1 text-[25px] leading-[32px] font-extrabold tabular-nums text-[var(--sng-growth-green)]">
            {formatPaise(customerReceivable.total, { masked: hidden })}
          </div>
          <div className="mt-1 text-[12px] text-[var(--sng-text-secondary)] tabular-nums">
            {customerReceivable.count} customer{customerReceivable.count === 1 ? '' : 's'} pending
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/suppliers?filter=due')}
          className="sng-card sng-hover-lift p-4 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">
            <span>Supplier Dues (Payable)</span>
            <ArrowUpRight size={14} className="text-[var(--sng-danger)]" />
          </div>
          <div className="mt-1 text-[25px] leading-[32px] font-extrabold tabular-nums text-[var(--sng-danger)]">
            {formatPaise(supplierPayable.total, { masked: hidden })}
          </div>
          <div className="mt-1 text-[12px] text-[var(--sng-text-secondary)] tabular-nums">
            {supplierPayable.count} vendor{supplierPayable.count === 1 ? '' : 's'} to pay
          </div>
        </button>
      </div>

      {/* Dedicated Active Business Workspace Section (100% tailored per business type!) */}
      <section className="sng-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16.5px] font-bold text-[var(--sng-text-primary)]">
              {activeWorkspace.title}
            </h2>
            <p className="text-[12.5px] text-[var(--sng-text-secondary)]">{activeWorkspace.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            {isCustomHub && (
              <button
                type="button"
                onClick={() => navigate('/industry-config')}
                className="h-[34px] px-3 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface-muted)] hover:bg-[var(--sng-soft-blue)] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Settings size={13} /> Config
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(activeWorkspace.openHubPath)}
              className="h-[34px] px-3.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[12.5px] font-bold inline-flex items-center gap-1 cursor-pointer hover:brightness-95"
            >
              Open Full Hub <ArrowUpRight size={14} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {activeWorkspace.cards.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => navigate(c.path)}
              className={`p-3.5 rounded-[16px] border text-left transition-all cursor-pointer sng-hover-lift ${
                c.alert
                  ? 'border-[var(--sng-warning)]/40 bg-[var(--sng-warning-soft)]/40'
                  : 'border-[var(--sng-border)] bg-[var(--sng-surface-muted)]/60 hover:bg-[var(--sng-surface)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[12px] font-semibold text-[var(--sng-text-secondary)]">
                <span>{c.label}</span>
                <ArrowUpRight size={13} className="text-[var(--sng-primary)] shrink-0" />
              </div>
              <div className="mt-1 text-[20px] font-extrabold tabular-nums text-[var(--sng-text-primary)] truncate">
                {c.value}
              </div>
              <div className="text-[12px] text-[var(--sng-text-secondary)] truncate mt-0.5">{c.sub}</div>
            </button>
          ))}
        </div>

        {/* Quick Hub Tab Pills */}
        <div className="flex flex-wrap gap-2 pt-1">
          {activeWorkspace.quickLinks.map((ql) => (
            <button
              key={ql.label}
              type="button"
              onClick={() => navigate(ql.path)}
              className="px-3.5 py-1.5 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] hover:border-[var(--sng-primary)] hover:text-[var(--sng-primary)] text-[12.5px] font-semibold text-[var(--sng-text-primary)] transition-colors cursor-pointer"
            >
              {ql.label}
            </button>
          ))}
        </div>
      </section>

      {/* Bottom 2-Column Grid: Recent Bills (Left) + Needs Attention (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-8 sng-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--sng-border)] flex items-center justify-between">
            <h2 className="text-[14.5px] font-bold text-[var(--sng-text-primary)]">Recent Bills</h2>
            <button
              type="button"
              onClick={() => navigate('/transactions/SALE')}
              className="text-[12.5px] font-bold text-[var(--sng-primary)] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {recentBills.length === 0 ? (
            <div className="p-8 text-center space-y-2.5">
              <Receipt size={24} className="mx-auto text-[var(--sng-text-secondary)]" />
              <p className="text-[13.5px] text-[var(--sng-text-secondary)]">No bills recorded yet.</p>
              <button
                type="button"
                onClick={() => navigate(newBillPath)}
                className="sng-primary-btn px-5 text-[13.5px] cursor-pointer"
              >
                Create First Bill
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--sng-surface-muted)] border-b border-[var(--sng-border)] text-[11.5px] font-bold uppercase tracking-wider text-[var(--sng-text-secondary)]">
                    <th className="py-2.5 px-4">Invoice</th>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Mode</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-4 text-right">Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sng-border)] text-[13.5px]">
                  {recentBills.map((bill) => {
                    const mode = paymentMethodForBill(bill.id);
                    return (
                      <tr key={bill.id} className="hover:bg-[var(--sng-surface-muted)]/60 transition-colors">
                        <td className="px-4 py-2.5 font-mono-code text-[12.5px] font-semibold whitespace-nowrap">
                          {bill.billNumber}
                        </td>
                        <td className="px-3 py-2.5 text-[12.5px] text-[var(--sng-text-secondary)] tabular-nums whitespace-nowrap">
                          {formatDateTime(bill.createdAt)}
                        </td>
                        <td className="px-3 py-2.5 font-semibold truncate max-w-[150px]">
                          {bill.customerName || 'Walk-in'}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              bill.status === 'CANCELLED'
                                ? 'bg-[var(--sng-danger-soft)] text-[var(--sng-danger)]'
                                : 'bg-[var(--sng-soft-blue)] text-[var(--sng-primary)]'
                            }`}
                          >
                            {bill.status === 'CANCELLED' ? 'VOID' : mode}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                          {formatPaise(bill.totalPaise, { masked: hidden })}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedBillId(bill.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] hover:border-[var(--sng-primary)] text-[12px] font-semibold cursor-pointer"
                          >
                            <Printer size={12} /> Print
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Needs Attention */}
        <section className="lg:col-span-4 sng-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--sng-border)]">
            <h2 className="text-[14.5px] font-bold text-[var(--sng-text-primary)]">Needs Attention</h2>
          </div>
          {attentionItems.length === 0 ? (
            <div className="p-5 flex items-center gap-2.5 text-[13.5px] text-[var(--sng-text-secondary)]">
              <CheckCircle2 size={17} className="text-[var(--sng-growth-green)] shrink-0" />
              <span>All stock levels, dues, and printers look healthy.</span>
            </div>
          ) : (
            <div className="divide-y divide-[var(--sng-border)]">
              {attentionItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="w-full px-5 py-3.5 text-left hover:bg-[var(--sng-surface-muted)]/60 flex items-start justify-between gap-3 cursor-pointer transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle
                      size={16}
                      className={`shrink-0 mt-0.5 ${
                        item.severity === 'danger'
                          ? 'text-[var(--sng-danger)]'
                          : 'text-[var(--sng-warning)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-[var(--sng-text-primary)]">{item.label}</div>
                      <div className="text-[12px] text-[var(--sng-text-secondary)] truncate">{item.detail}</div>
                    </div>
                  </div>
                  <ArrowUpRight size={14} className="text-[var(--sng-text-secondary)] shrink-0 mt-0.5" />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {selectedBillId && (
        <ReceiptModal billId={selectedBillId} onClose={() => setSelectedBillId(null)} />
      )}
    </div>
  );
};
