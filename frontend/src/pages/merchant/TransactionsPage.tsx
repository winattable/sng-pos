import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Plus, Printer, RefreshCw, Search, X } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import type { TransactionKind } from '../../types/sng';
import { formatDateTime, formatPaise, rupeesToPaise } from '../../utils/money';
import { ReceiptModal } from '../../components/ReceiptModal';
import { SNG_HARDWARE_PLANS } from '../../data/sngPlans';

const KIND_META: Record<TransactionKind, { title: string; cta: string }> = {
  SALE: { title: 'Sales', cta: 'New Bill' },
  SALE_RETURN: { title: 'Returns', cta: 'Add Return' },
  PURCHASE: { title: 'Purchases', cta: 'Add Purchase' },
  PURCHASE_RETURN: { title: 'Purchase Returns', cta: 'Add Return' },
  ESTIMATE: { title: 'Estimates', cta: 'New Estimate' },
  EXPENSE: { title: 'Expenses', cta: 'Add Expense' },
  MONEY_IN: { title: 'Money In', cta: 'Record Receipt' },
  MONEY_OUT: { title: 'Money Out', cta: 'Record Payment' },
};

const ALL_KINDS = Object.keys(KIND_META) as TransactionKind[];

export const TransactionsPage: React.FC = () => {
  const { kind: kindParam } = useParams();
  const isPlansTab = kindParam?.toUpperCase() === 'PLANS';
  const kind = (ALL_KINDS.includes(kindParam as TransactionKind) ? kindParam : 'SALE') as TransactionKind;
  const { state, addLedgerTransaction, convertEstimateToBill } = useSng();
  const navigate = useNavigate();

  const [showAdd, setShowAdd] = useState(false);
  const [billId, setBillId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [party, setParty] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<'CASH' | 'UPI' | 'BANK'>('CASH');
  const [note, setNote] = useState('');
  const [activePlanCode, setActivePlanCode] = useState<'BASIC' | 'SILVER' | 'GOLD'>('SILVER');
  const [toast, setToast] = useState<string | null>(null);

  const hidden = state.hideDashboardAmounts;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list =
      kind === 'SALE'
        ? state.bills.map((b) => ({
            id: b.id,
            ref: b.billNumber,
            party: b.customerName || 'Walk-in',
            amount: b.totalPaise,
            status: b.status,
            mode: state.payments.find((p) => p.billId === b.id)?.method || 'CASH',
            note: b.tableLabel ? `Table ${b.tableLabel}` : b.orderType,
            date: b.createdAt,
            isBill: true,
            convertible: false,
          }))
        : state.ledgerTransactions
            .filter((t) => t.kind === kind)
            .map((t) => ({
              id: t.id,
              ref: t.refNumber,
              party: t.partyName,
              amount: t.amountPaise,
              status: t.status,
              mode: t.mode,
              note: t.itemsSummary || t.note,
              date: t.dateMillis,
              isBill: false,
              convertible: t.kind === 'ESTIMATE' && !t.convertedBillId,
            }));
    if (!q) return list;
    return list.filter(
      (r) =>
        r.ref.toLowerCase().includes(q) ||
        r.party.toLowerCase().includes(q) ||
        r.note.toLowerCase().includes(q)
    );
  }, [kind, search, state.bills, state.payments, state.ledgerTransactions]);

  const total = rows.filter((r) => r.status !== 'CANCELLED').reduce((a, r) => a + r.amount, 0);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = rupeesToPaise(amount);
    if (!party.trim() || amt <= 0) return;
    const prefix: Record<TransactionKind, string> = {
      SALE: 'INV',
      SALE_RETURN: 'SR',
      PURCHASE: 'PUR',
      PURCHASE_RETURN: 'PR',
      ESTIMATE: 'EST',
      EXPENSE: 'EXP',
      MONEY_IN: 'RC',
      MONEY_OUT: 'PV',
    };
    addLedgerTransaction({
      kind,
      refNumber: `${prefix[kind]}-${100 + rows.length + 1}`,
      partyId: null,
      partyName: party.trim(),
      amountPaise: amt,
      mode,
      status: kind === 'ESTIMATE' ? 'OPEN' : 'PAID',
      note,
      dateMillis: Date.now(),
    });
    setParty('');
    setAmount('');
    setNote('');
    setShowAdd(false);
    showToast(`Recorded ${KIND_META[kind].title.slice(0, -1) || 'entry'} for ${party.trim()}`);
  };

  return (
    <div className="space-y-5 sng-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            {isPlansTab ? 'Plans & Subscription' : KIND_META[kind].title}
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            {isPlansTab
              ? 'Choose the SNG POS plan that fits your counter, staff, and cloud sync needs'
              : `${rows.length} entries · Total ${formatPaise(total, { masked: hidden })}`}
          </p>
        </div>
        {!isPlansTab && (
          <button
            type="button"
            onClick={() => (kind === 'SALE' ? navigate('/new-bill') : setShowAdd(true))}
            className="h-[36px] px-3.5 rounded-[6px] bg-[var(--accent)] text-white text-[13px] font-medium hover:opacity-92 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} /> {KIND_META[kind].cta}
          </button>
        )}
      </div>

      {/* Filter Tabs (Transactions + Plans) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 p-0.5 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-default)]">
          {ALL_KINDS.map((k) => {
            const active = !isPlansTab && k === kind;
            return (
              <button
                key={k}
                type="button"
                onClick={() => navigate(`/transactions/${k}`)}
                className={`px-2.5 py-1 rounded-[5px] text-[12.5px] font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {KIND_META[k].title}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => navigate('/transactions/PLANS')}
            className={`px-2.5 py-1 rounded-[5px] text-[12.5px] font-medium cursor-pointer transition-colors ${
              isPlansTab
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] border border-[var(--border-default)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            Plans
          </button>
        </div>

        {!isPlansTab && (
          <div className="relative w-full sm:w-[260px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              data-search-input="true"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref, party, note... (/)"
              className="w-full h-[34px] pl-8 pr-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
            />
          </div>
        )}
      </div>

      {/* PLANS VIEW — Basic, Silver & Gold Hardware + Software Plans */}
      {isPlansTab ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] text-[var(--text-secondary)]">
              Selected plan:{' '}
              <strong className="text-[var(--text-primary)]">
                {SNG_HARDWARE_PLANS.find((p) => p.code === activePlanCode)?.name}
              </strong>
            </div>
            <span className="text-[12px] text-[var(--text-muted)]">
              Includes POS Billing Machine + 1-Year Warranty
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            {SNG_HARDWARE_PLANS.map((plan) => {
              const isCurrent = plan.code === activePlanCode;
              return (
                <div
                  key={plan.code}
                  className={`sng-card sng-hover-lift p-5 h-full flex flex-col ${
                    isCurrent ? 'ring-2 ring-[var(--sng-primary)]/40' : ''
                  }`}
                >
                  <div className="min-h-[118px] flex flex-col justify-between pb-3.5 border-b border-[var(--border-default)]">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 min-h-[26px]">
                        <h3 className="text-[17px] font-bold text-[var(--text-primary)]">
                          {plan.name}
                        </h3>
                        {isCurrent ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-bold shrink-0">
                            Selected
                          </span>
                        ) : plan.popular ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-bold shrink-0">
                            Popular
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[12.5px] text-[var(--text-muted)]">{plan.subtitle}</p>
                    </div>
                    <div className="text-[24px] leading-[30px] font-extrabold tabular-nums text-[var(--sng-primary)] pt-2">
                      {plan.priceRange}
                    </div>
                  </div>

                  <ul className="flex-1 py-4 space-y-2 text-[13px] text-[var(--text-primary)]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check size={14} className="text-[var(--status-positive)] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-3 pb-4 border-t border-[var(--border-default)] min-h-[104px] space-y-1">
                    <div className="text-[11.5px] font-bold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                      Renewal Options
                    </div>
                    {plan.renewals.map((ren) => (
                      <div key={ren} className="text-[12.5px] font-medium text-[var(--text-secondary)] tabular-nums">
                        {ren}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActivePlanCode(plan.code);
                      showToast(`Selected ${plan.name} (${plan.priceRange})`);
                    }}
                    className={`w-full h-[42px] rounded-full text-[13.5px] font-bold cursor-pointer mt-auto transition-all ${
                      isCurrent
                        ? 'border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        : 'bg-[var(--sng-primary)] text-white hover:brightness-105'
                    }`}
                  >
                    {isCurrent ? 'Active Plan' : `Choose ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* TRANSACTIONS TABLE */
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] overflow-hidden">
          {rows.length === 0 ? (
            <div className="p-10 text-center text-[13.5px] text-[var(--text-muted)]">
              No {KIND_META[kind].title.toLowerCase()} recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-default)] text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                    <th className="py-2.5 px-4">Reference</th>
                    <th className="py-2.5 px-3">Date &amp; Time</th>
                    <th className="py-2.5 px-3">Party</th>
                    <th className="py-2.5 px-3">Mode / Status</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)] text-[13.5px]">
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      style={{ height: 'var(--row-height)' }}
                      className="hover:bg-[var(--bg-subtle)]/70 transition-colors"
                    >
                      <td className="px-4 py-2 font-mono-code text-[12.5px] font-medium whitespace-nowrap">
                        {r.ref}
                      </td>
                      <td className="px-3 py-2 text-[12.5px] text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                        {formatDateTime(r.date)}
                      </td>
                      <td className="px-3 py-2 font-medium text-[var(--text-primary)] truncate max-w-[180px]">
                        {r.party}
                        {r.note && (
                          <div className="text-[11.5px] font-normal text-[var(--text-muted)] truncate">
                            {r.note}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            r.status === 'CANCELLED'
                              ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {r.status === 'CANCELLED' ? 'VOID' : r.mode}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap">
                        {formatPaise(r.amount, { masked: hidden })}
                      </td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        {r.isBill ? (
                          <button
                            type="button"
                            onClick={() => setBillId(r.id)}
                            className="h-[28px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer size={12} /> Print
                          </button>
                        ) : r.convertible ? (
                          <button
                            type="button"
                            onClick={() => {
                              const b = convertEstimateToBill(r.id);
                              if (b) setBillId(b.id);
                            }}
                            className="h-[28px] px-2.5 rounded-[6px] bg-[var(--accent)] text-white text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw size={12} /> Convert to Bill
                          </button>
                        ) : (
                          <span className="text-[12px] text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add Transaction Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowAdd(false)}
        >
          <form
            onSubmit={save}
            className="w-full max-w-[420px] rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] p-5 space-y-3.5 sng-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold">{KIND_META[kind].cta}</h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1 rounded-[6px] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <input
              required
              autoFocus
              value={party}
              onChange={(e) => setParty(e.target.value)}
              placeholder="Party / Vendor / Expense category *"
              className="w-full h-[38px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] outline-none focus:border-[var(--accent)]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount (₹) *"
                className="h-[38px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] tabular-nums outline-none focus:border-[var(--accent)]"
              />
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'CASH' | 'UPI' | 'BANK')}
                className="h-[38px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK">Bank</option>
              </select>
            </div>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note / reference"
              className="w-full h-[38px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="h-[36px] px-3.5 rounded-[6px] border border-[var(--border-default)] text-[13px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-[36px] px-4 rounded-[6px] bg-[var(--accent)] text-white text-[13px] font-medium cursor-pointer"
              >
                Save Entry
              </button>
            </div>
          </form>
        </div>
      )}

      {billId && <ReceiptModal billId={billId} onClose={() => setBillId(null)} />}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-3.5 py-2.5 rounded-[8px] bg-[var(--text-primary)] text-[var(--bg-surface)] text-[13px] font-medium sng-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
};
