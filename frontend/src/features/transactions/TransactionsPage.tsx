import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Printer, Ban, ArrowRightLeft, FileText } from 'lucide-react';
import { db, baseMeta } from '../../db/database';
import { completeBill, recordPurchase, recordReturnWithStock, voidBill } from '../../db/repositories';
import type { PaymentMode } from '../../db/types';
import { formatDate, formatDateTime, formatInr, nowMs, parseRupeesToPaise, startOfDayMs } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Panel,
  Select,
} from '../../components/ui';
import { ReceiptPreviewModal } from '../billing/ReceiptPreviewModal';

const EXPENSE_CATS = ['Rent', 'Electricity', 'Salary', 'Transport', 'Packaging', 'Tea/Snacks', 'Maintenance', 'Misc'];

export function TransactionsPage() {
  const { kind = 'sale' } = useParams();
  const activeUserId = useUiStore((s) => s.activeUserId);
  const pushToast = useUiStore((s) => s.pushToast);

  const [range, setRange] = useState<'TODAY' | 'MONTH' | 'YEAR_1' | 'YEAR_2' | 'ALL'>('YEAR_2');
  const [previewBillId, setPreviewBillId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<{ id: string; billNumber: string } | null>(null);
  const [voidReason, setVoidReason] = useState('Voided by staff');
  const [voidRestock, setVoidRestock] = useState(true);

  const bills = useLiveQuery(() => db.bills.orderBy('createdAt').reverse().toArray()) || [];
  const purchases = useLiveQuery(() => db.purchases.orderBy('createdAt').reverse().toArray()) || [];
  const returns = useLiveQuery(() => db.returns.orderBy('createdAt').reverse().toArray()) || [];
  const estimates = useLiveQuery(() => db.estimates.orderBy('createdAt').reverse().toArray()) || [];
  const expenses = useLiveQuery(() => db.expenses.orderBy('dateMillis').reverse().toArray()) || [];
  const moneyTx = useLiveQuery(() => db.money_transactions.orderBy('dateMillis').reverse().toArray()) || [];
  const items = useLiveQuery(() => db.items.orderBy('name').toArray()) || [];
  const suppliers =
    useLiveQuery(() =>
      db.customers
        .filter((c) => (c.partyType === 'SUPPLIER' || c.partyType === 'BOTH') && c.name !== 'Cash Sale')
        .toArray()
    ) || [];
  const customers =
    useLiveQuery(() =>
      db.customers.filter((c) => c.partyType === 'CUSTOMER' || c.partyType === 'BOTH').toArray()
    ) || [];

  // Create form states
  const [partyId, setPartyId] = useState('');
  const [itemId, setItemId] = useState('');
  const [itemName, setItemName] = useState('');
  const [qtyStr, setQtyStr] = useState('1');
  const [amountStr, setAmountStr] = useState('');
  const [paidStr, setPaidStr] = useState('');
  const [mode, setMode] = useState<PaymentMode>('CASH');
  const [category, setCategory] = useState(EXPENSE_CATS[0]);
  const [restockReturn, setRestockReturn] = useState(true);
  const [note, setNote] = useState('');

  const resetCreateForm = () => {
    setPartyId('');
    setItemId('');
    setItemName('');
    setQtyStr('1');
    setAmountStr('');
    setPaidStr('');
    setMode('CASH');
    setCategory(EXPENSE_CATS[0]);
    setRestockReturn(true);
    setNote('');
  };

  useEffect(() => {
    setCreateOpen(false);
    resetCreateForm();
  }, [kind]);

  const openCreateModal = () => {
    resetCreateForm();
    setCreateOpen(true);
  };

  const handleItemSelect = (nextItemId: string) => {
    setItemId(nextItemId);
    const picked = items.find((i) => i.id === nextItemId);
    if (!picked) return;
    const qty = Math.max(1, Number(qtyStr) || 1);
    if (kind === 'purchase') {
      const unitP = picked.costPricePaise > 0 ? picked.costPricePaise : picked.salePricePaise;
      setAmountStr((unitP / 100).toFixed(2).replace(/\.00$/, ''));
    } else if (kind === 'estimate') {
      setAmountStr((picked.salePricePaise / 100).toFixed(2).replace(/\.00$/, ''));
    } else if (kind === 'sale-return' || kind === 'purchase-return') {
      const unitP = kind === 'purchase-return' && picked.costPricePaise > 0 ? picked.costPricePaise : picked.salePricePaise;
      setAmountStr(((unitP * qty) / 100).toFixed(2).replace(/\.00$/, ''));
    }
  };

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

  const singularTitleMap: Record<string, string> = {
    sale: 'Sale',
    'sale-return': 'Sale Return',
    purchase: 'Purchase',
    'purchase-return': 'Purchase Return',
    estimate: 'Estimate',
    expense: 'Expense',
    'money-in': 'Money In',
    'money-out': 'Money Out',
  };

  const titleMap: Record<string, string> = {
    sale: 'Sales',
    'sale-return': 'Sale Returns',
    purchase: 'Purchases',
    'purchase-return': 'Purchase Returns',
    estimate: 'Quotes & Estimates',
    expense: 'Expenses',
    'money-in': 'Money In',
    'money-out': 'Money Out',
  };

  const handleSaveEntry = async () => {
    try {
      const amtPaise = parseRupeesToPaise(amountStr);
      const qty = Math.max(1, Number(qtyStr) || 1);

      if (kind === 'purchase') {
        const supId = partyId || suppliers[0]?.id;
        if (!supId) throw new Error('Add a supplier first.');
        const picked = items.find((i) => i.id === itemId);
        await recordPurchase({
          supplierId: supId,
          lines: [
            {
              itemId: picked?.id,
              itemName: picked?.name || itemName.trim() || 'Purchased Stock',
              quantity: qty,
              costPaise: amtPaise,
              gstRateBps: picked?.gstRateBps ?? 500,
            },
          ],
          paidPaise: parseRupeesToPaise(paidStr),
          paymentMode: mode,
          note: note.trim(),
        });
        pushToast({ message: 'Purchase saved & stock incremented.' });
      } else if (kind === 'expense') {
        if (amtPaise <= 0) throw new Error('Enter expense amount.');
        await db.transaction('rw', [db.expenses, db.shifts], async () => {
          await db.expenses.add({
            ...baseMeta(),
            category,
            amountPaise: amtPaise,
            paymentMode: mode,
            dateMillis: nowMs(),
            note: note.trim(),
            staffId: activeUserId,
          });
          if (mode === 'CASH') {
            const openShift = await db.shifts.where('status').equals('OPEN').first();
            if (openShift) {
              await db.shifts.update(openShift.id, {
                expectedCashPaise: Math.max(0, openShift.expectedCashPaise - amtPaise),
              });
            }
          }
        });
        pushToast({ message: 'Expense recorded.' });
      } else if (kind === 'money-in' || kind === 'money-out') {
        if (amtPaise <= 0) throw new Error('Enter amount.');
        const p = [...customers, ...suppliers].find((x) => x.id === partyId);
        await db.money_transactions.add({
          ...baseMeta(),
          direction: kind === 'money-in' ? 'IN' : 'OUT',
          partyId: p?.id,
          partyName: p?.name || note.trim() || 'General',
          amountPaise: amtPaise,
          paymentMode: mode,
          reference: note.trim(),
          note: note.trim(),
          dateMillis: nowMs(),
        });
        pushToast({ message: `Recorded ${titleMap[kind]}.` });
      } else if (kind === 'estimate') {
        const cust = customers.find((c) => c.id === partyId) || customers[0];
        const picked = items.find((i) => i.id === itemId);
        const unitP = amtPaise || picked?.salePricePaise || 0;
        const count = await db.estimates.count();
        await db.estimates.add({
          ...baseMeta(),
          estimateNumber: `EST-${String(count + 1).padStart(4, '0')}`,
          customerId: cust?.id || 'customer_cash_sale',
          customerName: cust?.name || 'Cash Sale',
          validUntilMillis: nowMs() + 7 * 86400000,
          grandTotalPaise: unitP * qty,
          status: 'OPEN',
          note: note.trim(),
          linesJson: JSON.stringify([
            {
              itemId: picked?.id,
              itemName: picked?.name || itemName.trim() || 'Quoted Item',
              quantity: qty,
              unitPricePaise: unitP,
              gstRateBps: picked?.gstRateBps ?? 500,
            },
          ]),
        });
        pushToast({ message: 'Estimate created.' });
      } else if (kind === 'sale-return' || kind === 'purchase-return') {
        const isSale = kind === 'sale-return';
        const p = (isSale ? customers : suppliers).find((x) => x.id === partyId);
        await recordReturnWithStock({
          returnType: isSale ? 'SALE_RETURN' : 'PURCHASE_RETURN',
          partyId: p?.id || 'customer_cash_sale',
          partyName: p?.name || 'Walk-in',
          itemId: itemId || undefined,
          quantity: qty,
          totalPaise: amtPaise,
          refundMode: mode,
          restockItems: isSale ? restockReturn : true,
          reason: note.trim() || 'Return',
        });
        pushToast({
          message: isSale
            ? restockReturn && itemId
              ? 'Sale return saved & stock restored.'
              : 'Sale return recorded.'
            : 'Purchase return saved & stock deducted.',
        });
      }
      setCreateOpen(false);
      setAmountStr('');
      setPaidStr('');
      setNote('');
    } catch (err) {
      pushToast({
        message: err instanceof Error ? err.message : 'Failed to save.',
        tone: 'danger',
      });
    }
  };

  const convertEstimateToBill = async (estId: string) => {
    const est = await db.estimates.get(estId);
    if (!est || est.status === 'CONVERTED') return;
    const parsed = JSON.parse(est.linesJson || '[]') as Array<{
      itemId?: string;
      itemName: string;
      quantity: number;
      unitPricePaise: number;
      gstRateBps: number;
    }>;
    const bill = await completeBill({
      customerId: est.customerId,
      staffId: activeUserId,
      lines: parsed.map((l) => ({
        ...l,
        unit: 'pcs',
        mrpPaise: l.unitPricePaise,
        discountPaise: 0,
        priceIncludesGst: true,
      })),
      billDiscountPaise: 0,
      isInterState: false,
      payments: [{ mode: 'CASH', amountPaise: est.grandTotalPaise }],
      notes: `Converted from ${est.estimateNumber}`,
    });
    await db.estimates.update(est.id, { status: 'CONVERTED', convertedBillId: bill.id });
    pushToast({ message: `Converted ${est.estimateNumber} to ${bill.billNumber}` });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={titleMap[kind] || 'Transactions'}
        actions={
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['TODAY', 'MONTH', 'YEAR_1', 'YEAR_2', 'ALL'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-2.5 h-8 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                  range === r
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)]'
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
            {kind !== 'sale' && (
              <Button variant="primary" onClick={openCreateModal}>
                <Plus size={14} /> Add {singularTitleMap[kind] || 'Entry'}
              </Button>
            )}
          </div>
        }
      />

      <Panel className="overflow-hidden">
        {kind === 'sale' && (
          <div className="overflow-x-auto">
            {bills.filter((b) => b.createdAt >= minMillis).length === 0 ? (
              <EmptyState
                icon={<FileText size={18} />}
                title="No sales in this period"
                description="Completed bills from the POS counter will appear here."
              />
            ) : (
              <table className="sng-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Date & Time</th>
                    <th>Customer</th>
                    <th>Mode</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bills
                    .filter((b) => b.createdAt >= minMillis)
                    .map((b) => (
                      <tr key={b.id}>
                        <td className="font-mono-code text-[12.5px] font-medium">{b.billNumber}</td>
                        <td className="text-[var(--text-secondary)] tabular-nums">
                          {formatDateTime(b.createdAt)}
                        </td>
                        <td className="font-medium">{b.customerName}</td>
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
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setPreviewBillId(b.id)}
                            >
                              <Printer size={13} /> Reprint
                            </Button>
                            {b.status !== 'VOID' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setVoidTarget({ id: b.id, billNumber: b.billNumber });
                                  setVoidReason('Voided by staff');
                                  setVoidRestock(true);
                                }}
                              >
                                <Ban size={13} /> Void
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {kind === 'purchase' && (
          <div className="overflow-x-auto">
            {purchases.filter((p) => p.createdAt >= minMillis).length === 0 ? (
              <EmptyState
                icon={<FileText size={18} />}
                title="No purchases recorded"
                description="Record supplier stock-in bills to increment inventory and track payables."
                action={
                  <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus size={14} /> Add Purchase
                  </Button>
                }
              />
            ) : (
              <table className="sng-table">
                <thead>
                  <tr>
                    <th>PO #</th>
                    <th>Date</th>
                    <th>Supplier</th>
                    <th>Status</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases
                    .filter((p) => p.createdAt >= minMillis)
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="font-mono-code text-[12.5px]">{p.purchaseNumber}</td>
                        <td className="text-[var(--text-secondary)] tabular-nums">
                          {formatDate(p.createdAt)}
                        </td>
                        <td className="font-medium">{p.supplierName}</td>
                        <td>
                          <Badge tone={p.status === 'PAID' ? 'positive' : 'warning'}>
                            {p.status}
                          </Badge>
                        </td>
                        <td className="text-right tabular-nums">{formatInr(p.grandTotalPaise)}</td>
                        <td className="text-right tabular-nums text-[var(--danger-fg)]">
                          {formatInr(p.balancePaise)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {kind === 'estimate' && (
          <div className="overflow-x-auto">
            {estimates.length === 0 ? (
              <EmptyState
                icon={<FileText size={18} />}
                title="No quotes or estimates"
                description="Create non-inventory price quotes and convert them to bills in one tap."
                action={
                  <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus size={14} /> New Estimate
                  </Button>
                }
              />
            ) : (
              <table className="sng-table">
                <thead>
                  <tr>
                    <th>Quote #</th>
                    <th>Customer</th>
                    <th>Valid Till</th>
                    <th>Status</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {estimates.map((e) => (
                    <tr key={e.id}>
                      <td className="font-mono-code text-[12.5px]">{e.estimateNumber}</td>
                      <td className="font-medium">{e.customerName}</td>
                      <td className="tabular-nums text-[var(--text-secondary)]">
                        {formatDate(e.validUntilMillis)}
                      </td>
                      <td>
                        <Badge tone={e.status === 'CONVERTED' ? 'positive' : 'accent'}>
                          {e.status}
                        </Badge>
                      </td>
                      <td className="text-right tabular-nums font-medium">
                        {formatInr(e.grandTotalPaise)}
                      </td>
                      <td className="text-right">
                        {e.status === 'OPEN' && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => convertEstimateToBill(e.id)}
                          >
                            <ArrowRightLeft size={13} /> Convert to Bill
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {kind === 'expense' && (
          <div className="overflow-x-auto">
            {expenses.filter((e) => e.dateMillis >= minMillis).length === 0 ? (
              <EmptyState
                icon={<FileText size={18} />}
                title="No expenses logged"
                description="Track daily rent, electricity, transport, and misc shop expenses."
                action={
                  <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus size={14} /> Add Expense
                  </Button>
                }
              />
            ) : (
              <table className="sng-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Mode</th>
                    <th>Note</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses
                    .filter((e) => e.dateMillis >= minMillis)
                    .map((e) => (
                      <tr key={e.id}>
                        <td className="tabular-nums text-[var(--text-secondary)]">
                          {formatDate(e.dateMillis)}
                        </td>
                        <td className="font-medium">{e.category}</td>
                        <td>
                          <Badge>{e.paymentMode}</Badge>
                        </td>
                        <td className="text-[var(--text-secondary)]">{e.note || '—'}</td>
                        <td className="text-right tabular-nums font-medium">
                          {formatInr(e.amountPaise)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {(kind === 'money-in' || kind === 'money-out') && (() => {
          const dir = kind === 'money-in' ? 'IN' : 'OUT';
          const filtered = moneyTx.filter((m) => m.direction === dir && m.dateMillis >= minMillis);
          const totalAmt = filtered.reduce((s, m) => s + m.amountPaise, 0);
          const cashAmt = filtered
            .filter((m) => m.paymentMode === 'CASH')
            .reduce((s, m) => s + m.amountPaise, 0);
          const digitalAmt = totalAmt - cashAmt;
          return (
            <div>
              <div className="p-4 border-b border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[var(--bg-subtle)]/40">
                <div>
                  <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
                    Total {kind === 'money-in' ? 'Money Received' : 'Money Paid'} ({filtered.length} entries)
                  </div>
                  <div
                    className={`font-display text-[22px] font-bold tabular-nums mt-0.5 ${
                      kind === 'money-in' ? 'text-[var(--growth-green)]' : 'text-[var(--danger)]'
                    }`}
                  >
                    {formatInr(totalAmt)}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] font-semibold text-[var(--text-secondary)]">UPI / Bank / Card</div>
                  <div className="font-display text-[18px] font-bold tabular-nums mt-0.5 text-[var(--text-primary)]">
                    {formatInr(digitalAmt)}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Cash</div>
                  <div className="font-display text-[18px] font-bold tabular-nums mt-0.5 text-[var(--text-primary)]">
                    {formatInr(cashAmt)}
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                {filtered.length === 0 ? (
                  <EmptyState
                    icon={<FileText size={18} />}
                    title={`No ${titleMap[kind]} entries`}
                    description="Record standalone cash, UPI, bank, or cheque receipts and payouts."
                    action={
                      <Button variant="primary" size="sm" onClick={openCreateModal}>
                        <Plus size={14} /> Add Entry
                      </Button>
                    }
                  />
                ) : (
                  <table className="sng-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Party / Label</th>
                        <th>Mode</th>
                        <th>Reference</th>
                        <th className="text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((m) => (
                        <tr key={m.id}>
                          <td className="tabular-nums text-[var(--text-secondary)]">
                            {formatDate(m.dateMillis)}
                          </td>
                          <td className="font-medium">{m.partyName}</td>
                          <td>
                            <Badge>{m.paymentMode}</Badge>
                          </td>
                          <td className="text-[var(--text-secondary)]">{m.reference || '—'}</td>
                          <td
                            className={`text-right tabular-nums font-semibold ${
                              kind === 'money-in' ? 'text-[var(--growth-green)]' : 'text-[var(--danger)]'
                            }`}
                          >
                            {formatInr(m.amountPaise)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          );
        })()}

        {(kind === 'sale-return' || kind === 'purchase-return') && (
          <div className="overflow-x-auto">
            {returns.filter(
              (r) => r.returnType === (kind === 'sale-return' ? 'SALE_RETURN' : 'PURCHASE_RETURN')
            ).length === 0 ? (
              <EmptyState
                icon={<FileText size={18} />}
                title={`No ${titleMap[kind]}`}
                description="Record returned items and refund mode here."
                action={
                  <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus size={14} /> Record Return
                  </Button>
                }
              />
            ) : (
              <table className="sng-table">
                <thead>
                  <tr>
                    <th>Return #</th>
                    <th>Date</th>
                    <th>Party</th>
                    <th>Reason</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {returns
                    .filter(
                      (r) =>
                        r.returnType ===
                        (kind === 'sale-return' ? 'SALE_RETURN' : 'PURCHASE_RETURN')
                    )
                    .map((r) => (
                      <tr key={r.id}>
                        <td className="font-mono-code text-[12.5px]">{r.returnNumber}</td>
                        <td className="tabular-nums text-[var(--text-secondary)]">
                          {formatDate(r.createdAt)}
                        </td>
                        <td className="font-medium">{r.partyName}</td>
                        <td className="text-[var(--text-secondary)]">{r.reason}</td>
                        <td className="text-right tabular-nums font-medium">
                          {formatInr(r.totalPaise)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </Panel>

      {/* Universal Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={`New ${singularTitleMap[kind] || 'Entry'}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveEntry}>
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {kind === 'expense' ? (
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {EXPENSE_CATS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          ) : (
            <Select
              label={kind === 'purchase' || kind === 'purchase-return' ? 'Supplier' : 'Customer / Party'}
              value={partyId}
              onChange={(e) => setPartyId(e.target.value)}
            >
              <option value="">Select…</option>
              {(kind === 'purchase' || kind === 'purchase-return' ? suppliers : customers).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          )}

          {(kind === 'purchase' || kind === 'estimate' || kind === 'sale-return' || kind === 'purchase-return') && (
            <>
              <Select label="Item (optional)" value={itemId} onChange={(e) => handleItemSelect(e.target.value)}>
                <option value="">Manual item</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} (Stock: {it.stockQuantity} {it.unit})
                  </option>
                ))}
              </Select>
              {!itemId && (kind === 'purchase' || kind === 'estimate') && (
                <Input
                  label="Item Name"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                />
              )}
              <Input
                label="Quantity"
                type="number"
                value={qtyStr}
                onChange={(e) => {
                  const nextQty = e.target.value;
                  setQtyStr(nextQty);
                  if (itemId && (kind === 'sale-return' || kind === 'purchase-return')) {
                    const picked = items.find((i) => i.id === itemId);
                    if (picked) {
                      const q = Math.max(1, Number(nextQty) || 1);
                      const unitP = kind === 'purchase-return' && picked.costPricePaise > 0 ? picked.costPricePaise : picked.salePricePaise;
                      setAmountStr(((unitP * q) / 100).toFixed(2).replace(/\.00$/, ''));
                    }
                  }
                }}
              />
              {kind === 'sale-return' && (
                <label className="flex items-center gap-2 text-[13px] font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restockReturn}
                    onChange={(e) => setRestockReturn(e.target.checked)}
                  />
                  Restock returned item quantity back into inventory
                </label>
              )}
            </>
          )}

          <Input
            label={kind === 'purchase' ? 'Unit Cost (₹)' : 'Amount (₹)'}
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
          />

          {kind === 'purchase' && (
            <Input
              label="Amount Paid Now (₹)"
              placeholder="0 for full credit"
              value={paidStr}
              onChange={(e) => setPaidStr(e.target.value)}
            />
          )}

          <Select label="Payment Mode" value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="BANK">Bank / NEFT</option>
            <option value="CARD">Card</option>
            <option value="CHEQUE">Cheque</option>
          </Select>

          <Input label="Note / Reference" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </Modal>

      {/* Confirm Void Bill Modal */}
      <Modal
        open={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        title={voidTarget ? `Void Bill ${voidTarget.billNumber}?` : 'Void Bill'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setVoidTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (!voidTarget) return;
                await voidBill(
                  voidTarget.id,
                  voidReason.trim() || 'Voided by staff',
                  voidRestock,
                  activeUserId
                );
                pushToast({
                  message: voidRestock
                    ? `Voided ${voidTarget.billNumber} & restored stock.`
                    : `Voided ${voidTarget.billNumber}.`,
                });
                setVoidTarget(null);
              }}
            >
              Confirm Void
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-[13.5px] text-[var(--text-secondary)]">
            This marks the invoice as VOID and excludes it from sales totals.
          </p>
          <Input
            label="Void Reason"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
          />
          <label className="flex items-center gap-2 text-[13px] font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={voidRestock}
              onChange={(e) => setVoidRestock(e.target.checked)}
            />
            Restore sold item quantities back into inventory
          </label>
        </div>
      </Modal>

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
