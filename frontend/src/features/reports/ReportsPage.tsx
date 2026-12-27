import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import Papa from 'papaparse';
import { Download, Printer, ChevronDown, ChevronRight, Lock, Unlock } from 'lucide-react';
import { db, baseMeta } from '../../db/database';
import { formatDate, formatDateTime, formatInr, nowMs, parseRupeesToPaise, startOfDayMs } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, HighlightCard, Input, Modal, PageHeader, Panel } from '../../components/ui';

type ReportCode =
  | 'TWO_YEAR_SALES'
  | 'BUSINESS_REPORT'
  | 'DAY_BOOK'
  | 'RECEIVABLE_PAYABLE'
  | 'STOCK_SUMMARY'
  | 'SALE'
  | 'DISCOUNT'
  | 'KOT'
  | 'STAFF_WISE_SALE'
  | 'PROFIT_AND_LOSS'
  | 'PURCHASE'
  | 'MONEY_IN'
  | 'MONEY_OUT'
  | 'EXPENSE'
  | 'ESTIMATE'
  | 'PARTY_LEDGER'
  | 'PARTY_DETAILS'
  | 'PARTY_BILL_COUNT'
  | 'ITEM_SALE'
  | 'CATEGORY_WISE_SALE'
  | 'ITEM_REPORT'
  | 'ITEM_DETAILS'
  | 'DAY_CUT_OFF';

const FEATURED_REPORTS: Array<{ code: ReportCode; label: string; desc: string }> = [
  { code: 'TWO_YEAR_SALES', label: '2-Year Sales History', desc: 'Past 24 months sales, YoY growth & payment split' },
  { code: 'BUSINESS_REPORT', label: 'Sales Summary', desc: 'Detailed invoice list, tax, discount & payment mode' },
  { code: 'DAY_BOOK', label: 'Day Book', desc: 'Chronological sales, purchases, expenses & money flow' },
  { code: 'STOCK_SUMMARY', label: 'Stock Summary', desc: 'Current qty, low-stock flags & stock value' },
];

const MORE_REPORTS: Array<{ code: ReportCode; group: string; label: string }> = [
  { code: 'RECEIVABLE_PAYABLE', group: 'Customers', label: 'Customer & Supplier Balances' },
  { code: 'SALE', group: 'Sales & Money', label: 'Sales List' },
  { code: 'DISCOUNT', group: 'Sales & Money', label: 'Discounts Given' },
  { code: 'KOT', group: 'Sales & Money', label: 'Kitchen Tickets (KOT)' },
  { code: 'STAFF_WISE_SALE', group: 'Sales & Money', label: 'Sales by Staff' },
  { code: 'PROFIT_AND_LOSS', group: 'Sales & Money', label: 'Profit & Loss' },
  { code: 'PURCHASE', group: 'Sales & Money', label: 'Purchases' },
  { code: 'MONEY_IN', group: 'Sales & Money', label: 'Money Received' },
  { code: 'MONEY_OUT', group: 'Sales & Money', label: 'Money Paid' },
  { code: 'EXPENSE', group: 'Sales & Money', label: 'Expenses' },
  { code: 'ESTIMATE', group: 'Sales & Money', label: 'Quotes & Estimates' },
  { code: 'PARTY_LEDGER', group: 'Customers', label: 'Customer Ledger' },
  { code: 'PARTY_DETAILS', group: 'Customers', label: 'Customer List' },
  { code: 'PARTY_BILL_COUNT', group: 'Customers', label: 'Bills per Customer' },
  { code: 'ITEM_SALE', group: 'Items & Stock', label: 'Sales by Item' },
  { code: 'CATEGORY_WISE_SALE', group: 'Items & Stock', label: 'Sales by Category' },
  { code: 'ITEM_REPORT', group: 'Items & Stock', label: 'Single Item Report' },
  { code: 'ITEM_DETAILS', group: 'Items & Stock', label: 'All Item Details' },
  { code: 'DAY_CUT_OFF', group: 'Other', label: 'Day Cut-Off & Shifts' },
];

export function ReportsPage() {
  const { reportType } = useParams();
  const activeUserId = useUiStore((s) => s.activeUserId);
  const pushToast = useUiStore((s) => s.pushToast);

  const [selected, setSelected] = useState<ReportCode>(
    reportType === 'stock-summary'
      ? 'STOCK_SUMMARY'
      : reportType === 'shifts'
      ? 'DAY_CUT_OFF'
      : 'TWO_YEAR_SALES'
  );

  useEffect(() => {
    if (reportType === 'stock-summary') setSelected('STOCK_SUMMARY');
    else if (reportType === 'shifts') setSelected('DAY_CUT_OFF');
  }, [reportType]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [range, setRange] = useState<'TODAY' | 'MONTH' | 'YEAR_1' | 'YEAR_2' | 'ALL'>('YEAR_2');
  const [shiftModal, setShiftModal] = useState<'OPEN' | 'CLOSE' | null>(null);
  const [cashFloatStr, setCashFloatStr] = useState('');

  const bills = useLiveQuery(() => db.bills.orderBy('createdAt').reverse().toArray()) || [];
  const billLines = useLiveQuery(() => db.bill_lines.toArray()) || [];
  const purchases = useLiveQuery(() => db.purchases.orderBy('createdAt').reverse().toArray()) || [];
  const expenses = useLiveQuery(() => db.expenses.orderBy('dateMillis').reverse().toArray()) || [];
  const moneyTx = useLiveQuery(() => db.money_transactions.toArray()) || [];
  const estimates = useLiveQuery(() => db.estimates.toArray()) || [];
  const kots = useLiveQuery(() => db.kots.toArray()) || [];
  const items = useLiveQuery(() => db.items.toArray()) || [];
  const parties = useLiveQuery(() => db.customers.toArray()) || [];
  const shifts = useLiveQuery(() => db.shifts.orderBy('openedAt').reverse().toArray()) || [];
  const users = useLiveQuery(() => db.users.toArray()) || [];

  const openShift = shifts.find((s) => s.status === 'OPEN');

  const minMillis = useMemo(() => {
    if (range === 'TODAY') return startOfDayMs();
    if (range === 'MONTH') {
      const d = new Date();
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }
    if (range === 'YEAR_1') {
      const d = new Date();
      d.setFullYear(d.getFullYear() - 1);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }
    if (range === 'YEAR_2') {
      const d = new Date();
      d.setFullYear(d.getFullYear() - 2);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    }
    return 0;
  }, [range]);

  const twoYearStats = useMemo(() => {
    const now = new Date();
    const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()).getTime();
    const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate()).getTime();
    const valid = bills.filter((b) => b.status !== 'VOID' && b.createdAt >= twoYearsAgo);
    let last12 = 0;
    let prev12 = 0;
    let totalBills = 0;
    for (const b of valid) {
      totalBills += 1;
      if (b.createdAt >= oneYearAgo) last12 += b.grandTotalPaise;
      else prev12 += b.grandTotalPaise;
    }
    const total24 = last12 + prev12;
    const yoyPct = prev12 > 0 ? Math.round(((last12 - prev12) / prev12) * 100) : null;
    return { total24, last12, prev12, totalBills, yoyPct };
  }, [bills]);

  const reportData = useMemo<{ columns: string[]; rows: string[][] }>(() => {
    const validBills = bills.filter((b) => b.createdAt >= minMillis && b.status !== 'VOID');

    switch (selected) {
      case 'TWO_YEAR_SALES': {
        const now = new Date();
        const buckets = new Map<
          string,
          { label: string; sortKey: number; count: number; cash: number; upi: number; other: number; tax: number; total: number }
        >();
        for (let i = 0; i < 24; i++) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const label = d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
          buckets.set(key, {
            label,
            sortKey: d.getTime(),
            count: 0,
            cash: 0,
            upi: 0,
            other: 0,
            tax: 0,
            total: 0,
          });
        }
        const twoYearsAgo = new Date(now.getFullYear(), now.getMonth() - 23, 1).getTime();
        for (const b of bills) {
          if (b.status === 'VOID' || b.createdAt < twoYearsAgo) continue;
          const d = new Date(b.createdAt);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const bk = buckets.get(key);
          if (!bk) continue;
          bk.count += 1;
          bk.tax += b.taxPaise;
          bk.total += b.grandTotalPaise;
          const mode = (b.paymentSummary || '').toUpperCase();
          if (mode.includes('UPI')) bk.upi += b.grandTotalPaise;
          else if (mode.includes('CASH')) bk.cash += b.grandTotalPaise;
          else bk.other += b.grandTotalPaise;
        }
        const ordered = Array.from(buckets.values()).sort((a, b) => b.sortKey - a.sortKey);
        return {
          columns: ['Month', 'Bills', 'Cash', 'UPI', 'Card / Credit', 'GST', 'Total Sales'],
          rows: ordered.map((m) => [
            m.label,
            String(m.count),
            formatInr(m.cash),
            formatInr(m.upi),
            formatInr(m.other),
            formatInr(m.tax),
            formatInr(m.total),
          ]),
        };
      }

      case 'BUSINESS_REPORT':
      case 'SALE':
        return {
          columns: ['Invoice #', 'Date', 'Customer', 'Mode', 'Tax', 'Discount', 'Total'],
          rows: validBills.map((b) => [
            b.billNumber,
            formatDateTime(b.createdAt),
            b.customerName,
            b.paymentSummary,
            formatInr(b.taxPaise),
            formatInr(b.discountPaise),
            formatInr(b.grandTotalPaise),
          ]),
        };

      case 'DAY_BOOK': {
        const entries: Array<{ ts: number; row: string[] }> = [
          ...validBills.map((b) => ({
            ts: b.createdAt,
            row: [formatDateTime(b.createdAt), 'SALE', b.billNumber, b.customerName, formatInr(b.grandTotalPaise)],
          })),
          ...purchases
            .filter((p) => p.createdAt >= minMillis)
            .map((p) => ({
              ts: p.createdAt,
              row: [formatDateTime(p.createdAt), 'PURCHASE', p.purchaseNumber, p.supplierName, `-${formatInr(p.grandTotalPaise)}`],
            })),
          ...expenses
            .filter((e) => e.dateMillis >= minMillis)
            .map((e) => ({
              ts: e.dateMillis,
              row: [formatDateTime(e.dateMillis), 'EXPENSE', e.category, e.note || '—', `-${formatInr(e.amountPaise)}`],
            })),
        ].sort((a, b) => b.ts - a.ts);
        return {
          columns: ['Date & Time', 'Type', 'Ref / Category', 'Party / Note', 'Amount'],
          rows: entries.map((e) => e.row),
        };
      }

      case 'RECEIVABLE_PAYABLE':
        return {
          columns: ['Party', 'Role', 'Phone', 'Receivable (Owes You)', 'Payable (You Owe)'],
          rows: parties
            .filter((p) => p.creditBalancePaise > 0 || p.payableBalancePaise > 0)
            .map((p) => [
              p.name,
              p.partyType,
              p.phone || '—',
              formatInr(p.creditBalancePaise),
              formatInr(p.payableBalancePaise),
            ]),
        };

      case 'STOCK_SUMMARY':
      case 'ITEM_DETAILS':
        return {
          columns: ['Item', 'Category', 'SKU / Barcode', 'Sale Price', 'Cost', 'Stock', 'Stock Value'],
          rows: items.map((i) => [
            i.name,
            i.categoryName,
            i.barcode || i.sku || '—',
            formatInr(i.salePricePaise),
            formatInr(i.costPricePaise),
            `${i.stockQuantity} ${i.unit}`,
            formatInr(Math.max(0, i.stockQuantity) * (i.costPricePaise || i.salePricePaise)),
          ]),
        };

      case 'DISCOUNT':
        return {
          columns: ['Invoice #', 'Date', 'Customer', 'Discount', 'Grand Total'],
          rows: validBills
            .filter((b) => b.discountPaise > 0)
            .map((b) => [
              b.billNumber,
              formatDate(b.createdAt),
              b.customerName,
              formatInr(b.discountPaise),
              formatInr(b.grandTotalPaise),
            ]),
        };

      case 'KOT':
        return {
          columns: ['KOT #', 'Table', 'Type', 'Status', 'Created'],
          rows: kots.map((k) => [
            `#${k.kotNumber}`,
            k.tableName,
            k.kotType,
            k.status,
            formatDateTime(k.createdAt),
          ]),
        };

      case 'STAFF_WISE_SALE': {
        const map = new Map<string, { name: string; count: number; total: number; disc: number }>();
        for (const b of validBills) {
          const cur = map.get(b.staffId) || { name: b.staffName, count: 0, total: 0, disc: 0 };
          cur.count += 1;
          cur.total += b.grandTotalPaise;
          cur.disc += b.discountPaise;
          map.set(b.staffId, cur);
        }
        return {
          columns: ['Staff', 'Bills', 'Discounts', 'Total Sales'],
          rows: Array.from(map.values()).map((r) => [
            r.name,
            String(r.count),
            formatInr(r.disc),
            formatInr(r.total),
          ]),
        };
      }

      case 'PROFIT_AND_LOSS': {
        const rev = validBills.reduce((s, b) => s + b.grandTotalPaise, 0);
        const purch = purchases
          .filter((p) => p.createdAt >= minMillis)
          .reduce((s, p) => s + p.grandTotalPaise, 0);
        const exp = expenses
          .filter((e) => e.dateMillis >= minMillis)
          .reduce((s, e) => s + e.amountPaise, 0);
        return {
          columns: ['Metric', 'Amount'],
          rows: [
            ['Total Sales Revenue', formatInr(rev)],
            ['Total Purchases (COGS)', formatInr(purch)],
            ['Total Expenses', formatInr(exp)],
            ['Net Profit / (Loss)', formatInr(rev - purch - exp)],
          ],
        };
      }

      case 'PURCHASE':
        return {
          columns: ['PO #', 'Date', 'Supplier', 'Status', 'Total', 'Balance'],
          rows: purchases
            .filter((p) => p.createdAt >= minMillis)
            .map((p) => [
              p.purchaseNumber,
              formatDate(p.createdAt),
              p.supplierName,
              p.status,
              formatInr(p.grandTotalPaise),
              formatInr(p.balancePaise),
            ]),
        };

      case 'MONEY_IN':
      case 'MONEY_OUT': {
        const dir = selected === 'MONEY_IN' ? 'IN' : 'OUT';
        return {
          columns: ['Date', 'Party', 'Mode', 'Reference', 'Amount'],
          rows: moneyTx
            .filter((m) => m.direction === dir && m.dateMillis >= minMillis)
            .map((m) => [
              formatDate(m.dateMillis),
              m.partyName,
              m.paymentMode,
              m.reference || '—',
              formatInr(m.amountPaise),
            ]),
        };
      }

      case 'EXPENSE':
        return {
          columns: ['Date', 'Category', 'Mode', 'Note', 'Amount'],
          rows: expenses
            .filter((e) => e.dateMillis >= minMillis)
            .map((e) => [
              formatDate(e.dateMillis),
              e.category,
              e.paymentMode,
              e.note || '—',
              formatInr(e.amountPaise),
            ]),
        };

      case 'ESTIMATE':
        return {
          columns: ['Estimate #', 'Customer', 'Status', 'Total'],
          rows: estimates.map((e) => [
            e.estimateNumber,
            e.customerName,
            e.status,
            formatInr(e.grandTotalPaise),
          ]),
        };

      case 'PARTY_DETAILS':
      case 'PARTY_LEDGER':
        return {
          columns: ['Name', 'Role', 'Phone', 'GSTIN', 'Receivable', 'Payable'],
          rows: parties.map((p) => [
            p.name,
            p.partyType,
            p.phone || '—',
            p.gstin || '—',
            formatInr(p.creditBalancePaise),
            formatInr(p.payableBalancePaise),
          ]),
        };

      case 'PARTY_BILL_COUNT': {
        const map = new Map<string, { name: string; count: number; total: number }>();
        for (const b of validBills) {
          const cur = map.get(b.customerId) || { name: b.customerName, count: 0, total: 0 };
          cur.count += 1;
          cur.total += b.grandTotalPaise;
          map.set(b.customerId, cur);
        }
        return {
          columns: ['Customer', 'Bills', 'Lifetime Spend'],
          rows: Array.from(map.values()).map((r) => [
            r.name,
            String(r.count),
            formatInr(r.total),
          ]),
        };
      }

      case 'ITEM_SALE':
      case 'ITEM_REPORT': {
        const validIds = new Set(validBills.map((b) => b.id));
        const map = new Map<string, { name: string; qty: number; rev: number }>();
        for (const l of billLines) {
          if (!validIds.has(l.billId)) continue;
          const cur = map.get(l.itemName) || { name: l.itemName, qty: 0, rev: 0 };
          cur.qty += l.quantity;
          cur.rev += l.lineTotalPaise;
          map.set(l.itemName, cur);
        }
        return {
          columns: ['Item', 'Qty Sold', 'Revenue'],
          rows: Array.from(map.values()).map((r) => [r.name, String(r.qty), formatInr(r.rev)]),
        };
      }

      case 'CATEGORY_WISE_SALE': {
        const validIds = new Set(validBills.map((b) => b.id));
        const itemCat = new Map(items.map((i) => [i.id, i.categoryName]));
        const map = new Map<string, number>();
        for (const l of billLines) {
          if (!validIds.has(l.billId)) continue;
          const cat = (l.itemId && itemCat.get(l.itemId)) || 'Uncategorized';
          map.set(cat, (map.get(cat) || 0) + l.lineTotalPaise);
        }
        return {
          columns: ['Category', 'Revenue'],
          rows: Array.from(map.entries()).map(([k, v]) => [k, formatInr(v)]),
        };
      }

      case 'DAY_CUT_OFF':
        return {
          columns: ['Opened', 'Staff', 'Opening Cash', 'Expected Cash', 'Actual Cash', 'Variance', 'Status'],
          rows: shifts.map((s) => [
            formatDateTime(s.openedAt),
            s.staffName,
            formatInr(s.openingCashPaise),
            formatInr(s.expectedCashPaise),
            s.actualCashPaise != null ? formatInr(s.actualCashPaise) : '—',
            s.variancePaise != null ? formatInr(s.variancePaise) : '—',
            s.status,
          ]),
        };
    }
  }, [selected, bills, billLines, purchases, expenses, moneyTx, estimates, kots, items, parties, shifts, minMillis]);

  const exportCsv = () => {
    const csv = Papa.unparse({ fields: reportData.columns, data: reportData.rows });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sng_report_${selected.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ message: `Exported ${selected} CSV.` });
  };

  const handleShiftSubmit = async () => {
    const amt = parseRupeesToPaise(cashFloatStr);
    const staff = users.find((u) => u.id === activeUserId);
    if (shiftModal === 'OPEN') {
      await db.shifts.add({
        ...baseMeta(),
        staffId: activeUserId,
        staffName: staff?.name || 'Owner',
        openedAt: nowMs(),
        openingCashPaise: amt,
        expectedCashPaise: amt,
        status: 'OPEN',
      });
      pushToast({ message: `Shift opened with ${formatInr(amt)} cash float.` });
    } else if (shiftModal === 'CLOSE' && openShift) {
      const variance = amt - openShift.expectedCashPaise;
      await db.shifts.update(openShift.id, {
        closedAt: nowMs(),
        actualCashPaise: amt,
        variancePaise: variance,
        status: 'CLOSED',
        updatedAt: nowMs(),
      });
      pushToast({ message: `Shift closed. Variance: ${formatInr(variance)}` });
    }
    setCashFloatStr('');
    setShiftModal(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Shifts"
        subtitle="22 everyday and financial reports with CSV export and print support."
        actions={
          <>
            {openShift ? (
              <Button variant="secondary" onClick={() => setShiftModal('CLOSE')}>
                <Lock size={14} /> Close Shift ({formatInr(openShift.expectedCashPaise)})
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setShiftModal('OPEN')}>
                <Unlock size={14} /> Open Shift
              </Button>
            )}
            <Button variant="secondary" onClick={exportCsv}>
              <Download size={14} /> Export CSV
            </Button>
            <Button variant="primary" onClick={() => window.print()}>
              <Printer size={14} /> Print / PDF
            </Button>
          </>
        }
      />

      {/* 2-Year Sales KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <HighlightCard className="p-4">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Past 2 Years Sales</div>
          <div className="mt-1 font-display text-[22px] sm:text-[24px] font-bold tabular-nums text-[var(--growth-green)]">
            {formatInr(twoYearStats.total24)}
          </div>
          <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5 tabular-nums">
            {twoYearStats.totalBills} bills · 24 months
          </div>
        </HighlightCard>
        <Panel className="p-4">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Last 12 Months</div>
          <div className="mt-1 font-display text-[22px] sm:text-[24px] font-bold tabular-nums text-[var(--text-primary)]">
            {formatInr(twoYearStats.last12)}
          </div>
        </Panel>
        <Panel className="p-4">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Previous 12 Months</div>
          <div className="mt-1 font-display text-[22px] sm:text-[24px] font-bold tabular-nums text-[var(--text-primary)]">
            {formatInr(twoYearStats.prev12)}
          </div>
        </Panel>
        <Panel className="p-4">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Year-over-Year Growth</div>
          <div
            className={`mt-1 font-display text-[22px] sm:text-[24px] font-bold tabular-nums ${
              twoYearStats.yoyPct != null && twoYearStats.yoyPct < 0
                ? 'text-[var(--danger)]'
                : 'text-[var(--growth-green)]'
            }`}
          >
            {twoYearStats.yoyPct == null
              ? '—'
              : `${twoYearStats.yoyPct >= 0 ? '+' : ''}${twoYearStats.yoyPct}%`}
          </div>
        </Panel>
      </div>

      {/* 4 Featured Everyday Reports */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {FEATURED_REPORTS.map((r) => (
          <button
            key={r.code}
            onClick={() => setSelected(r.code)}
            className={`p-3.5 rounded-[8px] border text-left sng-transition cursor-pointer ${
              selected === r.code
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">{r.label}</div>
            <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">{r.desc}</div>
          </button>
        ))}
      </div>

      {/* Expandable All 18 More Reports */}
      <Panel>
        <button
          onClick={() => setMoreOpen((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-[13px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <span>All Reports ({MORE_REPORTS.length} more)</span>
          {moreOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </button>
        {moreOpen && (
          <div className="px-4 pb-4 pt-2 border-t border-[var(--border-default)] flex flex-wrap gap-1.5">
            {MORE_REPORTS.map((r) => (
              <button
                key={r.code}
                onClick={() => setSelected(r.code)}
                className={`px-2.5 h-8 rounded-[6px] text-[12px] font-medium border cursor-pointer ${
                  selected === r.code
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </Panel>

      {/* Active Report Table */}
      <Panel className="overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[13.5px] font-semibold">
              {FEATURED_REPORTS.find((x) => x.code === selected)?.label ||
                MORE_REPORTS.find((x) => x.code === selected)?.label}
            </span>
            <Badge>
              {reportData.rows.length} {reportData.rows.length === 1 ? 'row' : 'rows'}
            </Badge>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {(['TODAY', 'MONTH', 'YEAR_1', 'YEAR_2', 'ALL'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-2.5 h-7 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                  range === r
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {r === 'TODAY'
                  ? 'Today'
                  : r === 'MONTH'
                  ? 'This Month'
                  : r === 'YEAR_1'
                  ? 'Last 1 Year'
                  : r === 'YEAR_2'
                  ? 'Last 2 Years'
                  : 'All Time'}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="sng-table">
            <thead>
              <tr>
                {reportData.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reportData.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={reportData.columns.length}
                    className="text-center py-8 text-[var(--text-muted)]"
                  >
                    No records for this report in the selected period.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, idx) => (
                  <tr key={idx}>
                    {row.map((cell, ci) => (
                      <td key={ci} className="tabular-nums">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Open / Close Shift Modal */}
      <Modal
        open={Boolean(shiftModal)}
        onClose={() => setShiftModal(null)}
        title={shiftModal === 'OPEN' ? 'Open Cash Drawer Shift' : 'Close Shift & Reconcile'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setShiftModal(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleShiftSubmit}>
              {shiftModal === 'OPEN' ? 'Open Shift' : 'Close Shift'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {shiftModal === 'CLOSE' && openShift && (
            <div className="p-3 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[13px] flex justify-between">
              <span>Expected Cash in Drawer</span>
              <strong className="tabular-nums">{formatInr(openShift.expectedCashPaise)}</strong>
            </div>
          )}
          <Input
            label={shiftModal === 'OPEN' ? 'Opening Cash Float (₹)' : 'Actual Counted Cash (₹)'}
            placeholder="0.00"
            value={cashFloatStr}
            onChange={(e) => setCashFloatStr(e.target.value)}
            autoFocus
          />
          {shiftModal === 'CLOSE' && openShift && cashFloatStr.trim() !== '' && (() => {
            const actual = parseRupeesToPaise(cashFloatStr);
            const variance = actual - openShift.expectedCashPaise;
            const tone =
              variance === 0
                ? 'text-[var(--text-primary)] bg-[var(--bg-subtle)] border-[var(--border-default)]'
                : variance > 0
                ? 'text-[var(--growth-green)] bg-[var(--growth-green-soft)] border-[var(--growth-green)]/30'
                : 'text-[var(--danger)] bg-[var(--danger-soft)] border-[var(--danger)]/30';
            return (
              <div className={`p-3 rounded-[12px] border text-[13px] flex items-center justify-between font-semibold ${tone}`}>
                <span>
                  {variance === 0 ? 'Cash Matched' : variance > 0 ? 'Cash Over' : 'Cash Short'}
                </span>
                <span className="tabular-nums">
                  {variance > 0 ? '+' : ''}
                  {formatInr(variance)}
                </span>
              </div>
            );
          })()}
        </div>
      </Modal>
    </div>
  );
}
