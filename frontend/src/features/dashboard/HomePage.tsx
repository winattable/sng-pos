import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Circle,
  ArrowRight,
  Receipt,
  TrendingUp,
  Flame,
  Eye,
  EyeOff,
  Package,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID } from '../../db/database';
import { getBusinessTypeMeta } from '../../domain/businessTypes';
import { getStaffVisibility } from '../../domain/staffVisibility';
import { formatInr, formatTime, startOfDayMs } from '../../domain/money';
import { useT } from '../../i18n';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  HeaderActionPill,
  HighlightCard,
  PageHeader,
  Panel,
  PillServiceCard,
} from '../../components/ui';
import { ReceiptPreviewModal } from '../billing/ReceiptPreviewModal';

export function HomePage() {
  const t = useT();
  const navigate = useNavigate();
  const amountsHidden = useUiStore((s) => s.amountsHidden);
  const toggleAmountsHidden = useUiStore((s) => s.toggleAmountsHidden);
  const activeUserId = useUiStore((s) => s.activeUserId);

  const [previewBillId, setPreviewBillId] = useState<string | null>(null);
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const activeUser = useLiveQuery(() => db.users.get(activeUserId), [activeUserId]);
  const isOwner = (activeUser?.role || 'OWNER') === 'OWNER';
  const staffVis = getStaffVisibility(activeUser?.id || 'user_owner', activeUser?.role || 'OWNER');
  const bills = useLiveQuery(() => db.bills.orderBy('createdAt').reverse().limit(50).toArray()) || [];
  const billLines = useLiveQuery(() => db.bill_lines.toArray()) || [];
  const parties = useLiveQuery(() => db.customers.toArray()) || [];
  const items = useLiveQuery(() => db.items.toArray()) || [];
  const barcodesCount = useLiveQuery(() => db.saved_barcodes.count()) ?? 0;
  const failedPrints =
    useLiveQuery(() => db.print_jobs.where('status').equals('FAILED').count()) ?? 0;

  const bizMeta = getBusinessTypeMeta(shop?.businessType);
  const todayStart = startOfDayMs();

  const fmt = (paise: number) => formatInr(paise, { masked: amountsHidden });

  const stats = useMemo(() => {
    const todayBills = bills.filter((b) => b.createdAt >= todayStart && b.status !== 'VOID');
    const todayTotal = todayBills.reduce((s, b) => s + b.grandTotalPaise, 0);
    const todayBillIds = new Set(todayBills.map((b) => b.id));

    let itemsSoldToday = 0;
    const itemSalesMap = new Map<string, { name: string; qty: number; revenuePaise: number }>();
    for (const l of billLines) {
      if (!todayBillIds.has(l.billId)) continue;
      itemsSoldToday += l.quantity;
      const prev = itemSalesMap.get(l.itemName) || { name: l.itemName, qty: 0, revenuePaise: 0 };
      prev.qty += l.quantity;
      prev.revenuePaise += l.lineTotalPaise;
      itemSalesMap.set(l.itemName, prev);
    }

    const topItems = Array.from(itemSalesMap.values()).sort((a, b) => b.qty - a.qty);

    const customersWithDue = parties.filter(
      (c) => (c.partyType === 'CUSTOMER' || c.partyType === 'BOTH') && c.creditBalancePaise > 0
    );
    const receivableTotal = customersWithDue.reduce((s, c) => s + c.creditBalancePaise, 0);

    const suppliersWithDue = parties.filter(
      (c) =>
        (c.partyType === 'SUPPLIER' || c.partyType === 'BOTH') &&
        c.name !== 'Cash Sale' &&
        c.payableBalancePaise > 0
    );
    const payableTotal = suppliersWithDue.reduce((s, c) => s + c.payableBalancePaise, 0);

    const lowStock = items.filter((it) => it.isAvailable && it.stockQuantity <= it.lowStockAlert);

    return {
      todayTotal,
      todayCount: todayBills.length,
      itemsSoldToday,
      topItems,
      receivableTotal,
      receivableCount: customersWithDue.length,
      payableTotal,
      payableCount: suppliersWithDue.length,
      lowStock,
    };
  }, [bills, billLines, parties, items, todayStart]);

  const handlePrimaryCta = () => {
    if (bizMeta.hasCustomHub) {
      const tab = bizMeta.code === 'SALON_SPA' ? 1 : 0;
      navigate(`${bizMeta.hubRoute}?tab=${tab}`);
    } else {
      navigate('/new-bill');
    }
  };

  const showDay1Checklist = bills.length === 0 && items.length === 0;
  const topOne = stats.topItems[0];

  // Staff Counter View: hides sales, transactions, supplier/customer dues, and financial amounts unless Owner enabled Sales & Amounts
  if (!isOwner && !staffVis.canViewSalesAndAmounts) {
    return (
      <div className="max-w-lg mx-auto my-10">
        <Panel className="p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
            <Receipt size={26} />
          </div>
          <div>
            <h1 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
              {shop?.name || 'SNG POS'} · Billing Counter
            </h1>
            <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
              Logged in as <strong>{activeUser?.name || 'Staff'}</strong> ({activeUser?.role}). Sales, transactions, suppliers, and financial amounts are hidden in Staff Mode.
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => navigate('/new-bill')}
            data-testid="staff_start_new_bill_btn"
          >
            <Plus size={18} /> Create New Bill (N)
          </Button>
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={shop?.name || 'Dashboard'}
        subtitle={`${bizMeta.displayName} · FY ${shop?.financialYear || '2026-27'}`}
        actions={
          <>
            <HeaderActionPill onClick={toggleAmountsHidden}>
              {amountsHidden ? <Eye size={15} /> : <EyeOff size={15} />}
              <span>{amountsHidden ? 'Show amounts' : 'Hide amounts'}</span>
            </HeaderActionPill>
            <Button variant="primary" size="lg" onClick={handlePrimaryCta}>
              <Plus size={18} strokeWidth={2.3} />
              <span>{t('newBill')}</span>
            </Button>
          </>
        }
      />

      {/* Alert Banner (ONLY when failed print jobs exist) */}
      {failedPrints > 0 && (
        <div className="rounded-[20px] bg-[var(--danger-soft)] border border-[var(--danger)]/20 px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[var(--bg-surface)] text-[var(--danger)] flex items-center justify-center shrink-0">
              <AlertTriangle size={18} />
            </div>
            <div>
              <div className="font-display text-[15px] font-bold text-[var(--danger)]">
                {failedPrints} print {failedPrints === 1 ? 'job' : 'jobs'} failed
              </div>
              <div className="text-[13px] text-[var(--text-secondary)]">
                Check your printer connection or retry from the print queue.
              </div>
            </div>
          </div>
          <Button variant="danger" size="sm" onClick={() => navigate('/printers')}>
            Fix
          </Button>
        </div>
      )}

      {/* Top Hero KPI Row: 2 equal-height cards on mobile, 2+2 balanced grid on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Hero 1: Today's Sales (Signature Light-Blue Gradient HighlightCard + Emerald Green ₹) */}
        <HighlightCard
          onClick={() => navigate('/transactions/sale')}
          className="p-5 flex flex-col justify-between min-h-[146px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] font-semibold text-[var(--text-secondary)]">
              {t('todaySales')}
            </span>
            <span className="w-8 h-8 rounded-full bg-[var(--growth-green-soft)] text-[var(--growth-green)] flex items-center justify-center">
              <TrendingUp size={16} strokeWidth={2.2} />
            </span>
          </div>
          <div className="my-2 font-display text-[28px] sm:text-[34px] leading-[1.12] font-bold tracking-[-0.03em] tabular-nums text-[var(--growth-green)]">
            {fmt(stats.todayTotal)}
          </div>
          <div>
            <Badge tone="accent">
              <Receipt size={12} /> {stats.todayCount} {stats.todayCount === 1 ? 'Bill' : 'Bills'}
            </Badge>
          </div>
        </HighlightCard>

        {/* Hero 2: Items Sold Today */}
        <button
          type="button"
          onClick={() => setBreakdownOpen(true)}
          className="sng-card p-5 text-left flex flex-col justify-between min-h-[146px] hover:border-[var(--highlight-border)] sng-transition sng-press cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] font-semibold text-[var(--text-secondary)]">
              Items sold today
            </span>
            <span className="w-8 h-8 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
              <Package size={16} strokeWidth={2} />
            </span>
          </div>
          <div className="my-2 font-display text-[28px] sm:text-[34px] leading-[1.12] font-bold tracking-[-0.03em] tabular-nums text-[var(--text-primary)]">
            {stats.itemsSoldToday}
          </div>
          <div>
            <Badge tone="accent">Tap for breakdown</Badge>
          </div>
        </button>

        {/* Hero 3: Customer Dues */}
        <button
          type="button"
          onClick={() => navigate('/customers?filter=due')}
          className="sng-card p-5 text-left flex flex-col justify-between min-h-[146px] hover:border-[var(--highlight-border)] sng-transition sng-press cursor-pointer"
        >
          <span className="text-[13.5px] font-semibold text-[var(--text-secondary)]">
            {t('customerDues')}
          </span>
          <div className="my-2 font-display text-[26px] sm:text-[30px] leading-[1.15] font-bold tracking-[-0.025em] tabular-nums text-[var(--growth-green)]">
            {fmt(stats.receivableTotal)}
          </div>
          <div>
            <Badge tone="positive">
              {stats.receivableCount} {stats.receivableCount === 1 ? 'customer' : 'customers'} owe you
            </Badge>
          </div>
        </button>

        {/* Hero 4: Supplier Dues */}
        <button
          type="button"
          onClick={() => navigate('/suppliers?filter=due')}
          className="sng-card p-5 text-left flex flex-col justify-between min-h-[146px] hover:border-[var(--highlight-border)] sng-transition sng-press cursor-pointer"
        >
          <span className="text-[13.5px] font-semibold text-[var(--text-secondary)]">
            {t('supplierDues')}
          </span>
          <div className="my-2 font-display text-[26px] sm:text-[30px] leading-[1.15] font-bold tracking-[-0.025em] tabular-nums text-[var(--danger)]">
            {fmt(stats.payableTotal)}
          </div>
          <div>
            <Badge tone="danger">
              {stats.payableCount} {stats.payableCount === 1 ? 'supplier' : 'suppliers'} to pay
            </Badge>
          </div>
        </button>
      </div>

      {/* Signature PillServiceCard: Top-Selling Items Today */}
      <PillServiceCard
        onClick={() => setBreakdownOpen(true)}
        icon={<Flame size={18} strokeWidth={2} />}
        iconBg="bg-[#FEE2E2] text-[var(--flame-accent)]"
        title="Top-selling items today"
        subtitle={
          topOne
            ? `#1 ${topOne.name} · ${topOne.qty} sold (${fmt(topOne.revenuePaise)})`
            : 'No items sold yet today — tap to view breakdown'
        }
      />

      {/* Day-1 Empty Checklist */}
      {showDay1Checklist && (
        <Panel className="p-5">
          <div className="font-display text-[16px] font-bold text-[var(--text-primary)] mb-3">
            Get Started in 3 Steps
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { label: 'Add your first item', done: items.length > 0, to: '/items' },
              { label: 'Create a sample barcode', done: barcodesCount > 0, to: '/barcodes' },
              { label: 'Make your first bill', done: bills.length > 0, to: '/new-bill' },
            ].map((step) => (
              <button
                key={step.label}
                onClick={() => navigate(step.to)}
                className="p-3.5 rounded-[16px] bg-[var(--bg-muted)] hover:bg-[var(--primary-soft)] border border-[var(--border-subtle)] flex items-center justify-between text-left sng-transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-[14px] font-semibold text-[var(--text-primary)]">
                  {step.done ? (
                    <CheckCircle2 size={18} className="text-[var(--growth-green)]" />
                  ) : (
                    <Circle size={18} className="text-[var(--text-secondary)]" />
                  )}
                  {step.label}
                </span>
                <ArrowRight size={15} className="text-[var(--primary)]" />
              </button>
            ))}
          </div>
        </Panel>
      )}

      {/* Recent Bills (Clean 20px Card with 38px Rounded-12px Receipt Icon Tiles) */}
      <Panel className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
            {t('recentBills')}
          </h2>
          <button
            onClick={() => navigate('/transactions/sale')}
            className="text-[13px] font-bold text-[var(--primary)] hover:underline cursor-pointer"
          >
            View all
          </button>
        </div>

        {bills.length === 0 ? (
          <EmptyState
            icon={<Receipt size={22} />}
            title="No bills recorded yet"
            description="Create your first bill from the counter to see live sales and receipts here."
            action={
              <Button variant="primary" onClick={() => navigate('/new-bill')}>
                <Plus size={16} /> New Bill
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {bills.slice(0, 10).map((b) => {
              const isVoid = b.status === 'VOID';
              return (
                <div
                  key={b.id}
                  onClick={() => setPreviewBillId(b.id)}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--primary-soft)]/30 sng-transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-[38px] h-[38px] rounded-[12px] flex items-center justify-center shrink-0 ${
                        isVoid
                          ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                          : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                      }`}
                    >
                      <Receipt size={18} strokeWidth={1.85} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-code text-[14px] font-bold text-[var(--text-primary)]">
                          {b.billNumber}
                        </span>
                        <Badge tone={isVoid ? 'danger' : b.status === 'PAID' ? 'positive' : 'warning'}>
                          {isVoid ? 'Cancelled' : b.paymentSummary}
                        </Badge>
                      </div>
                      <div className="text-[13px] text-[var(--text-secondary)] truncate mt-0.5">
                        {b.customerName} · {formatTime(b.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-display text-[16px] font-bold tabular-nums ${
                        isVoid ? 'text-[var(--danger)] line-through' : 'text-[var(--growth-green)]'
                      }`}
                    >
                      {fmt(b.grandTotalPaise)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewBillId(b.id);
                      }}
                      aria-label="Reprint receipt"
                      className="w-9 h-9 rounded-full bg-[var(--bg-muted)] hover:bg-[var(--primary-soft)] text-[var(--text-secondary)] hover:text-[var(--primary)] flex items-center justify-center cursor-pointer"
                    >
                      <Printer size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Items Sold Breakdown Drawer */}
      <Drawer
        open={breakdownOpen}
        onClose={() => setBreakdownOpen(false)}
        title="Items Sold Today"
        subtitle={`${stats.itemsSoldToday} total units sold across ${stats.todayCount} bills`}
      >
        {stats.topItems.length === 0 ? (
          <EmptyState
            icon={<Flame size={20} />}
            title="No sales yet today"
            description="Completed bills will show top-selling items and quantities here."
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {stats.topItems.map((it, i) => (
              <div key={it.name} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-display font-bold text-[12px] flex items-center justify-center shrink-0">
                    #{i + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-[14px] truncate">{it.name}</div>
                    <div className="text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                      {it.qty} sold
                    </div>
                  </div>
                </div>
                <span className="font-display font-bold tabular-nums text-[var(--growth-green)]">
                  {fmt(it.revenuePaise)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Drawer>

      {previewBillId && (
        <ReceiptPreviewModal
          billId={previewBillId}
          duplicate={true}
          onClose={() => setPreviewBillId(null)}
        />
      )}
    </div>
  );
}
