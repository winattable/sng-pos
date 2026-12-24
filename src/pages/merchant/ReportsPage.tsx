import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Boxes,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Layers,
  PieChart,
  Receipt,
  Timer,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { formatDateTime, formatPaise, formatPaiseExact } from '../../utils/money';
import { downloadCsv } from '../../utils/exportCsv';
import { SngCard, SngFilterPill, SngPillServiceCard, SngStatusPill } from '../../components/SngComponents';

type RangeKey = 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'ALL';
type ReportKey =
  | 'SALES_SUMMARY'
  | 'DAY_BOOK'
  | 'ITEM_SALES'
  | 'CATEGORY_SALES'
  | 'GST'
  | 'PNL'
  | 'LOW_STOCK'
  | 'PARTY_OUTSTANDING'
  | 'SHIFTS';

const REPORTS: { key: ReportKey; title: string; subtitle: string; icon: React.ReactNode; featured?: boolean }[] = [
  { key: 'SALES_SUMMARY', title: 'Sales Summary', subtitle: 'Bills, payment modes, discount & trend', icon: <TrendingUp size={19} />, featured: true },
  { key: 'DAY_BOOK', title: 'Day Book', subtitle: 'All sales, purchases, money in & out', icon: <BookOpen size={19} />, featured: true },
  { key: 'PARTY_OUTSTANDING', title: 'Party Outstanding', subtitle: 'Customers owe you & amounts you must pay', icon: <Users size={19} />, featured: true },
  { key: 'LOW_STOCK', title: 'Low Stock Valuation', subtitle: 'Current stock, low items & total value', icon: <Boxes size={19} />, featured: true },
  { key: 'ITEM_SALES', title: 'Item-wise Sales', subtitle: 'Quantity sold & revenue per item', icon: <BarChart3 size={19} /> },
  { key: 'CATEGORY_SALES', title: 'Category Sales', subtitle: 'Sales grouped by item category', icon: <Layers size={19} /> },
  { key: 'GST', title: 'GST / Tax Report (GSTR-1)', subtitle: 'HSN & rate-wise CGST/SGST CSV for your CA', icon: <FileSpreadsheet size={19} /> },
  { key: 'PNL', title: 'Profit & Loss', subtitle: 'Sales vs cost of goods & expenses', icon: <PieChart size={19} /> },
  { key: 'SHIFTS', title: 'Cashier Shift Register', subtitle: 'Opening, expected & closing cash', icon: <Timer size={19} /> },
];

function rangeStart(r: RangeKey): [number, number] {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const sod = d.getTime();
  const day = 86400000;
  switch (r) {
    case 'TODAY': return [sod, Infinity];
    case 'YESTERDAY': return [sod - day, sod];
    case 'WEEK': return [sod - 6 * day, Infinity];
    case 'MONTH': return [sod - 29 * day, Infinity];
    default: return [0, Infinity];
  }
}

export const ReportsPage: React.FC = () => {
  const { state, closeCurrentShift } = useSng();
  const [range, setRange] = useState<RangeKey>('MONTH');
  const [open, setOpen] = useState<ReportKey | null>(null);
  const [showAll, setShowAll] = useState(true);
  const [closingCash, setClosingCash] = useState('');

  const [from, to] = rangeStart(range);
  const inRange = (ms: number) => ms >= from && ms < to;

  const paidBills = useMemo(() => state.bills.filter((b) => b.status === 'PAID' && inRange(b.createdAt)), [state.bills, from, to]);
  const paidIds = useMemo(() => new Set(paidBills.map((b) => b.id)), [paidBills]);
  const lines = useMemo(() => state.billLines.filter((l) => paidIds.has(l.billId)), [state.billLines, paidIds]);

  const data = useMemo(() => {
    const sales = paidBills.reduce((a, b) => a + b.totalPaise, 0);
    const tax = paidBills.reduce((a, b) => a + b.cgstPaise + b.sgstPaise + b.igstPaise, 0);
    const discount = paidBills.reduce((a, b) => a + b.discountPaise, 0);
    const byMode: Record<string, number> = {};
    for (const p of state.payments.filter((p) => paidIds.has(p.billId))) byMode[p.method] = (byMode[p.method] || 0) + p.amountPaise;

    const itemMap = new Map<string, { name: string; qty: number; rev: number; cost: number; cat: string; hsn: string; rate: number; tax: number }>();
    for (const l of lines) {
      const it = state.items.find((i) => i.id === l.itemId);
      const prev = itemMap.get(l.itemId) || { name: l.itemName, qty: 0, rev: 0, cost: 0, cat: it?.categoryId || '', hsn: it?.hsnCode || '', rate: l.gstRateBasisPoints, tax: 0 };
      prev.qty += l.quantity;
      prev.rev += l.lineTotalPaise;
      prev.tax += l.taxPaise;
      prev.cost += (it?.costPricePaise || 0) * l.quantity;
      itemMap.set(l.itemId, prev);
    }
    const items = Array.from(itemMap.values()).sort((a, b) => b.rev - a.rev);
    const catMap = new Map<string, number>();
    for (const i of items) catMap.set(i.cat, (catMap.get(i.cat) || 0) + i.rev);
    const expenses = state.ledgerTransactions.filter((t) => t.kind === 'EXPENSE' && inRange(t.dateMillis)).reduce((a, t) => a + t.amountPaise, 0);
    const cogs = items.reduce((a, i) => a + i.cost, 0);
    return { sales, tax, discount, byMode, items, catMap, expenses, cogs };
  }, [paidBills, lines, paidIds, state.payments, state.items, state.ledgerTransactions, from, to]);

  const renderReport = (key: ReportKey) => {
    switch (key) {
      case 'SALES_SUMMARY':
        return {
          table: [
            ['Metric', 'Value'],
            ['Bills', paidBills.length],
            ['Gross Sales', formatPaiseExact(data.sales)],
            ['Discount', formatPaiseExact(data.discount)],
            ['GST Collected', formatPaiseExact(data.tax)],
            ['Average Bill', formatPaiseExact(paidBills.length ? Math.round(data.sales / paidBills.length) : 0)],
            ...Object.entries(data.byMode).map(([m, v]) => [`Via ${m}`, formatPaiseExact(v)]),
          ],
        };
      case 'DAY_BOOK': {
        const rows: (string | number)[][] = [['Date', 'Type', 'Ref', 'Party', 'Amount']];
        paidBills.forEach((b) => rows.push([formatDateTime(b.createdAt), 'SALE', b.billNumber, b.customerName, formatPaiseExact(b.totalPaise)]));
        state.ledgerTransactions.filter((t) => inRange(t.dateMillis)).forEach((t) => rows.push([formatDateTime(t.dateMillis), t.kind, t.refNumber, t.partyName, formatPaiseExact(t.amountPaise)]));
        return { table: rows };
      }
      case 'ITEM_SALES':
        return { table: [['Item', 'Qty', 'Revenue'], ...data.items.map((i) => [i.name, i.qty, formatPaiseExact(i.rev)])] };
      case 'CATEGORY_SALES':
        return {
          table: [['Category', 'Revenue'], ...Array.from(data.catMap.entries()).map(([c, v]) => [state.categories.find((x) => x.id === c)?.name || 'General', formatPaiseExact(v)])],
        };
      case 'GST': {
        const rows: (string | number)[][] = [['HSN', 'Item', 'GST %', 'Qty', 'Taxable Value', 'CGST', 'SGST', 'Total']];
        data.items.forEach((i) => {
          const cgst = Math.floor(i.tax / 2);
          rows.push([i.hsn || '-', i.name, i.rate / 100, i.qty, formatPaiseExact(i.rev - i.tax), formatPaiseExact(cgst), formatPaiseExact(i.tax - cgst), formatPaiseExact(i.rev)]);
        });
        return { table: rows };
      }
      case 'PNL':
        return {
          table: [
            ['Line', 'Amount'],
            ['Net Sales (ex-GST)', formatPaiseExact(data.sales - data.tax)],
            ['Cost of Goods Sold', formatPaiseExact(data.cogs)],
            ['Gross Profit', formatPaiseExact(data.sales - data.tax - data.cogs)],
            ['Expenses', formatPaiseExact(data.expenses)],
            ['Net Profit', formatPaiseExact(data.sales - data.tax - data.cogs - data.expenses)],
          ],
        };
      case 'LOW_STOCK':
        return {
          table: [
            ['Item', 'Stock', 'Alert At', 'Stock Value', 'Status'],
            ...state.items.map((i) => [i.name, `${i.stockQuantity} ${i.unit}`, i.lowStockAlert, formatPaiseExact(Math.round(i.costPricePaise * i.stockQuantity)), i.stockQuantity <= i.lowStockAlert ? 'LOW' : 'OK']),
          ],
        };
      case 'PARTY_OUTSTANDING':
        return {
          table: [
            ['Party', 'Type', 'Phone', 'To Receive', 'To Pay'],
            ...state.customers.filter((c) => c.creditBalancePaise || c.payableBalancePaise).map((c) => [c.name, c.partyType, c.phone, formatPaiseExact(c.creditBalancePaise), formatPaiseExact(c.payableBalancePaise)]),
          ],
        };
      case 'SHIFTS':
        return {
          table: [
            ['Cashier', 'Opened', 'Closed', 'Opening', 'Expected', 'Closing', 'Diff'],
            ...state.shifts.map((s) => [s.userName, formatDateTime(s.openedAt), s.closedAt ? formatDateTime(s.closedAt) : 'OPEN', formatPaiseExact(s.openingCashPaise), formatPaiseExact(s.expectedCashPaise), s.closingCashPaise !== null ? formatPaiseExact(s.closingCashPaise) : '—', s.differencePaise !== null ? formatPaiseExact(s.differencePaise) : '—']),
          ],
        };
    }
  };

  const openMeta = REPORTS.find((r) => r.key === open);
  const openData = open ? renderReport(open) : null;

  return (
    <div className="space-y-4 sng-fade-in">
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.3px]">Reports &amp; Analytics</h1>
        <p className="text-[13px] text-[var(--sng-text-secondary)]">1-click CSV / Excel export for every report</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(['TODAY', 'YESTERDAY', 'WEEK', 'MONTH', 'ALL'] as RangeKey[]).map((r) => (
          <SngFilterPill key={r} label={{ TODAY: 'Today', YESTERDAY: 'Yesterday', WEEK: 'This Week', MONTH: 'This Month', ALL: 'All Time' }[r]} selected={range === r} onClick={() => setRange(r)} />
        ))}
      </div>

      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="sng-highlight-card p-4 overflow-hidden">
          <div className="text-[13px] font-bold">Net Sales</div>
          <div className="text-[22px] sm:text-[26px] font-bold text-[var(--sng-growth-green)] tabular-nums mt-1 truncate">{formatPaise(data.sales, { masked: state.hideDashboardAmounts })}</div>
          <div className="text-[12px] text-[var(--sng-text-secondary)]">{paidBills.length} bills</div>
        </div>
        <SngCard>
          <div className="text-[13px] font-bold">GST Collected</div>
          <div className="text-[24px] font-bold tabular-nums mt-1">{formatPaise(data.tax, { masked: state.hideDashboardAmounts })}</div>
        </SngCard>
        <SngCard>
          <div className="text-[13px] font-bold">Expenses</div>
          <div className="text-[24px] font-bold text-[var(--sng-danger)] tabular-nums mt-1">{formatPaise(data.expenses, { masked: state.hideDashboardAmounts })}</div>
        </SngCard>
        <SngCard>
          <div className="text-[13px] font-bold">Est. Net Profit</div>
          <div className="text-[24px] font-bold text-[var(--sng-primary)] tabular-nums mt-1">{formatPaise(data.sales - data.tax - data.cogs - data.expenses, { masked: state.hideDashboardAmounts })}</div>
        </SngCard>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {REPORTS.filter((r) => r.featured).map((r) => (
          <SngPillServiceCard key={r.key} title={r.title} subtitle={r.subtitle} icon={r.icon} iconCircleBg="var(--sng-soft-blue)" onClick={() => setOpen(r.key)} />
        ))}
      </div>

      <button type="button" onClick={() => setShowAll((s) => !s)} className="w-full flex items-center justify-between px-1 py-2 cursor-pointer">
        <span className="text-[17px] font-bold">All reports</span>
        <ChevronDown size={18} className={`transition-transform ${showAll ? 'rotate-180' : ''}`} />
      </button>
      {showAll && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {REPORTS.filter((r) => !r.featured).map((r) => (
            <SngPillServiceCard key={r.key} title={r.title} subtitle={r.subtitle} icon={r.icon} onClick={() => setOpen(r.key)} />
          ))}
        </div>
      )}

      {open && openMeta && openData && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          onClick={() => setOpen(null)}
        >
          <div
            className="w-full max-w-[860px] max-h-[90dvh] rounded-t-[24px] sm:rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] shadow-2xl flex flex-col overflow-hidden sng-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 p-4 sm:p-5 border-b border-[var(--sng-border)]">
              <div>
                <h3 className="text-[19px] font-bold">{openMeta.title}</h3>
                <p className="text-[12.5px] text-[var(--sng-text-secondary)]">{state.shop.name} · {range}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => downloadCsv(`${open.toLowerCase()}_${range.toLowerCase()}.csv`, openData.table)} className="min-h-[40px] px-4 rounded-full bg-[var(--sng-primary)] text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Download size={15} /> CSV / Excel
                </button>
                <button type="button" onClick={() => window.print()} className="min-h-[40px] px-4 rounded-full border border-[var(--sng-border)] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Receipt size={15} /> PDF
                </button>
                <button type="button" onClick={() => setOpen(null)} className="w-10 h-10 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer"><X size={18} /></button>
              </div>
            </div>
            <div className="flex-1 min-h-0 p-4 sm:p-5 overflow-auto">
              <table className="w-full text-[13px] tabular-nums">
                <thead>
                  <tr className="text-left text-[var(--sng-text-secondary)]">
                    {openData.table[0].map((h, i) => <th key={i} className="py-2 pr-4 font-semibold border-b border-[var(--sng-border)]">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {openData.table.slice(1).map((row, ri) => (
                    <tr key={ri} className="border-b border-[var(--sng-border)]/60">
                      {row.map((c, ci) => (
                        <td key={ci} className={`py-2 pr-4 ${ci === 0 ? 'font-semibold' : ''}`}>
                          {c === 'LOW' ? <SngStatusPill text="LOW" variant="amber" /> : c === 'OPEN' ? <SngStatusPill text="OPEN" variant="blue" /> : c}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {openData.table.length === 1 && (
                    <tr><td className="py-6 text-center text-[var(--sng-text-secondary)]" colSpan={openData.table[0].length}>No data for this range</td></tr>
                  )}
                </tbody>
              </table>
              {open === 'SHIFTS' && state.shifts.some((s) => s.closedAt === null) && (
                <div className="mt-4 p-3.5 rounded-[16px] bg-[var(--sng-surface-muted)] flex flex-wrap items-center gap-2">
                  <span className="text-[13.5px] font-bold">Close current register:</span>
                  <input type="number" value={closingCash} onChange={(e) => setClosingCash(e.target.value)} placeholder="Counted cash ₹" className="rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[13px] bg-[var(--sng-surface)]" />
                  <button type="button" onClick={() => { closeCurrentShift(Math.round(parseFloat(closingCash || '0') * 100)); setClosingCash(''); }} className="px-4 py-2 rounded-full bg-[var(--sng-primary)] text-white text-[13px] font-bold cursor-pointer">Close Shift</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
