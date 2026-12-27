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
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID } from '../../db/database';
import { getBusinessTypeMeta } from '../../domain/businessTypes';
import { formatInr, formatTime, startOfDayMs } from '../../domain/money';
import { formatMg } from '../../domain/jewelleryCalc';
import { useT } from '../../i18n';
import { Badge, Button, EmptyState, PageHeader, Panel } from '../../components/ui';
import { ReceiptPreviewModal } from '../billing/ReceiptPreviewModal';

export function HomePage() {
  const t = useT();
  const navigate = useNavigate();
  const [previewBillId, setPreviewBillId] = useState<string | null>(null);

  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const bills = useLiveQuery(() => db.bills.orderBy('createdAt').reverse().limit(50).toArray()) || [];
  const payments = useLiveQuery(() => db.payments.toArray()) || [];
  const parties = useLiveQuery(() => db.customers.toArray()) || [];
  const items = useLiveQuery(() => db.items.toArray()) || [];
  const barcodesCount = useLiveQuery(() => db.saved_barcodes.count()) ?? 0;

  // Industry-specific quick counts
  const gymMembers = useLiveQuery(() => db.gym_members.toArray()) || [];
  const gymPlansCount = useLiveQuery(() => db.gym_plans.count()) ?? 0;
  const jewelItems = useLiveQuery(() => db.jewel_items.toArray()) || [];
  const jewelOrdersCount = useLiveQuery(() => db.jewel_orders.where('status').notEqual('DELIVERED').count()) ?? 0;
  const diningTables = useLiveQuery(() => db.dining_tables.toArray()) || [];
  const activeKots = useLiveQuery(() => db.kots.where('status').anyOf(['NEW', 'PREPARING']).count()) ?? 0;
  const gsBatches = useLiveQuery(() => db.gs_batches.toArray()) || [];

  const bizMeta = getBusinessTypeMeta(shop?.businessType);
  const todayStart = startOfDayMs();

  const stats = useMemo(() => {
    const todayBills = bills.filter((b) => b.createdAt >= todayStart && b.status !== 'VOID');
    const todayTotal = todayBills.reduce((s, b) => s + b.grandTotalPaise, 0);
    const todayBillIds = new Set(todayBills.map((b) => b.id));
    let cashToday = 0;
    let upiToday = 0;
    for (const p of payments) {
      if (!todayBillIds.has(p.billId)) continue;
      if (p.mode === 'CASH') cashToday += p.amountPaise;
      if (p.mode === 'UPI') upiToday += p.amountPaise;
    }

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
    const expiringBatches = gsBatches.filter(
      (b) => b.stockQty > 0 && b.expiryMillis <= Date.now() + 7 * 86400000
    );

    return {
      todayTotal,
      todayCount: todayBills.length,
      cashToday,
      upiToday,
      receivableTotal,
      receivableCount: customersWithDue.length,
      payableTotal,
      payableCount: suppliersWithDue.length,
      lowStock,
      expiringBatches,
    };
  }, [bills, payments, parties, items, gsBatches, todayStart]);

  const handlePrimaryCta = () => {
    if (bizMeta.hasCustomHub) {
      const tab = bizMeta.code === 'SALON_SPA' ? 1 : 0;
      navigate(`${bizMeta.hubRoute}?tab=${tab}`);
    } else {
      navigate('/new-bill');
    }
  };

  const showDay1Checklist = bills.length === 0 && items.length === 0;

  // Dynamic 2x2 Active Business Metrics
  const businessMetrics = useMemo(() => {
    if (bizMeta.code === 'GYM_FITNESS') {
      const activeM = gymMembers.filter((m) => !m.isFrozen && m.endMillis >= Date.now()).length;
      const dueM = gymMembers.filter((m) => m.balancePaise > 0).length;
      return [
        { label: 'Active Members', value: String(activeM), to: '/gym?tab=0' },
        { label: 'Plans', value: String(gymPlansCount), to: '/gym?tab=1' },
        { label: 'Attendance', value: 'Check-In', to: '/gym?tab=2' },
        { label: 'Pending Dues', value: String(dueM), to: '/gym?tab=0' },
      ];
    }
    if (bizMeta.code === 'JEWELLERY') {
      const inStock = jewelItems.filter((j) => j.status === 'IN_STOCK');
      const goldMg = inStock
        .filter((j) => j.metalType === 'GOLD')
        .reduce((s, j) => s + j.netWeightMg, 0);
      const silverMg = inStock
        .filter((j) => j.metalType === 'SILVER')
        .reduce((s, j) => s + j.netWeightMg, 0);
      return [
        { label: 'In-Stock Pieces', value: String(inStock.length), to: '/jewellery?tab=0' },
        { label: 'Gold Net Wt', value: formatMg(goldMg), to: '/jewellery?tab=0' },
        { label: 'Silver Net Wt', value: formatMg(silverMg), to: '/jewellery?tab=0' },
        { label: 'Open Orders', value: String(jewelOrdersCount), to: '/jewellery?tab=3' },
      ];
    }
    if (bizMeta.code === 'RESTAURANT') {
      const occ = diningTables.filter((t) => t.status === 'OCCUPIED').length;
      return [
        { label: 'Occupied Tables', value: `${occ}/${diningTables.length}`, to: '/tables' },
        { label: 'Active KOTs', value: String(activeKots), to: '/kitchen' },
        { label: 'Menu Items', value: String(items.length), to: '/items' },
        { label: 'Quick Counter', value: 'Takeaway', to: '/new-bill' },
      ];
    }
    return [
      { label: bizMeta.hubTabLabel, value: String(items.length), to: bizMeta.hubRoute },
      { label: 'Saved Barcodes', value: String(barcodesCount), to: '/barcodes' },
      { label: 'Low Stock', value: String(stats.lowStock.length), to: '/items?filter=low' },
      { label: 'Reports', value: '22', to: '/reports' },
    ];
  }, [
    bizMeta,
    gymMembers,
    gymPlansCount,
    jewelItems,
    jewelOrdersCount,
    diningTables,
    activeKots,
    items.length,
    barcodesCount,
    stats.lowStock.length,
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={shop?.name || 'Dashboard'}
        subtitle={`${bizMeta.displayName} · FY ${shop?.financialYear || '2026-27'}`}
        actions={
          <Button variant="primary" onClick={handlePrimaryCta}>
            <Plus size={15} />
            <span>{t('newBill')}</span>
          </Button>
        }
      />

      {/* Single Flat Bordered 4-Cell KPI Strip */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[var(--border-default)]">
        <button
          onClick={() => navigate('/transactions/sale')}
          className="p-4 text-left hover:bg-[var(--bg-subtle)] sng-transition cursor-pointer"
        >
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            {t('todaySales')}
          </div>
          <div className="mt-1.5 text-[24px] leading-[30px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--text-primary)]">
            {formatInr(stats.todayTotal)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-secondary)] tabular-nums">
            {stats.todayCount} {stats.todayCount === 1 ? 'bill' : 'bills'} today
          </div>
        </button>

        <div className="p-4 text-left">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            {t('cashUpiSplit')}
          </div>
          <div className="mt-1.5 text-[18px] leading-[30px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--text-primary)]">
            {formatInr(stats.cashToday)} <span className="text-[var(--text-muted)] font-normal">·</span>{' '}
            {formatInr(stats.upiToday)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-secondary)]">Cash · UPI</div>
        </div>

        <button
          onClick={() => navigate('/customers?filter=due')}
          className="p-4 text-left hover:bg-[var(--bg-subtle)] sng-transition cursor-pointer"
        >
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            {t('customerDues')}
          </div>
          <div className="mt-1.5 text-[24px] leading-[30px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--positive-fg)]">
            {formatInr(stats.receivableTotal)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-secondary)] tabular-nums">
            {stats.receivableCount} {stats.receivableCount === 1 ? 'customer' : 'customers'} owe you
          </div>
        </button>

        <button
          onClick={() => navigate('/suppliers?filter=due')}
          className="p-4 text-left hover:bg-[var(--bg-subtle)] sng-transition cursor-pointer"
        >
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            {t('supplierDues')}
          </div>
          <div className="mt-1.5 text-[24px] leading-[30px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--danger-fg)]">
            {formatInr(stats.payableTotal)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-secondary)] tabular-nums">
            {stats.payableCount} {stats.payableCount === 1 ? 'supplier' : 'suppliers'} to pay
          </div>
        </button>
      </div>

      {/* Day-1 Empty Checklist */}
      {showDay1Checklist && (
        <Panel className="p-4">
          <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] mb-3">
            Get Started in 3 Steps
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {[
              { label: 'Add your first item', done: items.length > 0, to: '/items' },
              { label: 'Create a sample barcode', done: barcodesCount > 0, to: '/barcodes' },
              { label: 'Make your first bill', done: bills.length > 0, to: '/new-bill' },
            ].map((step) => (
              <button
                key={step.label}
                onClick={() => navigate(step.to)}
                className="p-3 rounded-[6px] border border-[var(--border-default)] hover:bg-[var(--bg-subtle)] flex items-center justify-between text-left cursor-pointer sng-transition"
              >
                <span className="flex items-center gap-2 text-[13.5px] font-medium text-[var(--text-primary)]">
                  {step.done ? (
                    <CheckCircle2 size={16} className="text-[var(--positive-fg)]" />
                  ) : (
                    <Circle size={16} className="text-[var(--text-muted)]" />
                  )}
                  {step.label}
                </span>
                <ArrowRight size={14} className="text-[var(--text-muted)]" />
              </button>
            ))}
          </div>
        </Panel>
      )}

      {/* 2-Column Operational Grid (60% / 40%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left (60% -> 7 cols): Recent Bills */}
        <Panel className="lg:col-span-7 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
              {t('recentBills')}
            </h2>
            <button
              onClick={() => navigate('/transactions/sale')}
              className="text-[12.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>
          {bills.length === 0 ? (
            <EmptyState
              icon={<Receipt size={18} />}
              title="No bills recorded yet"
              description="Create your first bill from the counter to see live sales and receipts here."
              action={
                <Button variant="primary" size="sm" onClick={() => navigate('/new-bill')}>
                  <Plus size={14} /> New Bill
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="sng-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Time</th>
                    <th>Customer</th>
                    <th>Mode</th>
                    <th className="text-right">Total</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {bills.slice(0, 10).map((b) => (
                    <tr
                      key={b.id}
                      className="clickable"
                      onClick={() => setPreviewBillId(b.id)}
                    >
                      <td className="font-mono-code text-[12.5px] font-medium">{b.billNumber}</td>
                      <td className="text-[var(--text-secondary)] tabular-nums">
                        {formatTime(b.createdAt)}
                      </td>
                      <td className="font-medium truncate max-w-[160px]">{b.customerName}</td>
                      <td>
                        <Badge
                          tone={
                            b.status === 'VOID'
                              ? 'danger'
                              : b.status === 'PAID'
                              ? 'positive'
                              : 'warning'
                          }
                        >
                          {b.status === 'VOID' ? 'VOID' : b.paymentSummary}
                        </Badge>
                      </td>
                      <td className="text-right font-medium tabular-nums">
                        {formatInr(b.grandTotalPaise)}
                      </td>
                      <td className="text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewBillId(b.id);
                          }}
                          aria-label="Reprint receipt"
                          className="p-1.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
                        >
                          <Printer size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        {/* Right (40% -> 5 cols): Active Business 2x2 + Needs Attention */}
        <div className="lg:col-span-5 space-y-5">
          <Panel className="overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                {bizMeta.shortName} Workspace
              </h2>
              <button
                onClick={() => navigate(bizMeta.hubRoute)}
                className="text-[12.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                Open hub
              </button>
            </div>
            <div className="grid grid-cols-2 divide-x divide-y divide-[var(--border-default)]">
              {businessMetrics.map((m) => (
                <button
                  key={m.label}
                  onClick={() => navigate(m.to)}
                  className="p-3.5 text-left hover:bg-[var(--bg-subtle)] sng-transition cursor-pointer"
                >
                  <div className="text-[11.5px] text-[var(--text-secondary)]">{m.label}</div>
                  <div className="mt-1 text-[18px] font-semibold tabular-nums text-[var(--text-primary)]">
                    {m.value}
                  </div>
                </button>
              ))}
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-default)]">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                {t('needsAttention')}
              </h2>
            </div>
            <div className="divide-y divide-[var(--border-default)]">
              {stats.lowStock.length === 0 &&
              stats.expiringBatches.length === 0 &&
              stats.receivableCount === 0 &&
              stats.payableCount === 0 ? (
                <div className="px-4 py-6 text-[13px] text-[var(--text-muted)] text-center">
                  All clear — no low stock, expiring batches, or overdue dues.
                </div>
              ) : (
                <>
                  {stats.lowStock.slice(0, 3).map((it) => (
                    <button
                      key={it.id}
                      onClick={() => navigate('/items?filter=low')}
                      className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-[var(--bg-subtle)] text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2 text-[13px] truncate">
                        <AlertTriangle size={14} className="text-[var(--warning-fg)] shrink-0" />
                        <span className="truncate">{it.name}</span>
                      </span>
                      <Badge tone={it.stockQuantity <= 0 ? 'danger' : 'warning'}>
                        {it.stockQuantity} {it.unit}
                      </Badge>
                    </button>
                  ))}
                  {stats.expiringBatches.slice(0, 2).map((b) => (
                    <button
                      key={b.id}
                      onClick={() => navigate('/general-store?tab=1')}
                      className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-[var(--bg-subtle)] text-left cursor-pointer"
                    >
                      <span className="text-[13px] truncate">
                        Expiring: {b.itemName} ({b.batchCode})
                      </span>
                      <Badge tone="danger">Expiring</Badge>
                    </button>
                  ))}
                  {stats.receivableCount > 0 && (
                    <button
                      onClick={() => navigate('/customers?filter=due')}
                      className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-[var(--bg-subtle)] text-left cursor-pointer"
                    >
                      <span className="text-[13px]">
                        {stats.receivableCount} customers with pending Udhaar
                      </span>
                      <span className="text-[13px] font-medium tabular-nums text-[var(--positive-fg)]">
                        {formatInr(stats.receivableTotal)}
                      </span>
                    </button>
                  )}
                  {stats.payableCount > 0 && (
                    <button
                      onClick={() => navigate('/suppliers?filter=due')}
                      className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-[var(--bg-subtle)] text-left cursor-pointer"
                    >
                      <span className="text-[13px]">
                        {stats.payableCount} suppliers awaiting payment
                      </span>
                      <span className="text-[13px] font-medium tabular-nums text-[var(--danger-fg)]">
                        {formatInr(stats.payableTotal)}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          </Panel>
        </div>
      </div>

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
