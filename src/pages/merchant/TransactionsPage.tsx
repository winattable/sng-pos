import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Printer, RefreshCw, X } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import type { TransactionKind } from '../../types/sng';
import { formatDateTime, formatPaise, rupeesToPaise } from '../../utils/money';
import { SngCard, SngEmptyState, SngFilterPill, SngStatusPill } from '../../components/SngComponents';
import { SngReceiptOutlineIcon } from '../../components/SngIcons';
import { ReceiptModal } from '../../components/ReceiptModal';

const KIND_META: Record<TransactionKind, { title: string; cta: string }> = {
  SALE: { title: 'Sales', cta: 'New Bill' },
  SALE_RETURN: { title: 'Sale Returns', cta: 'Add Return' },
  PURCHASE: { title: 'Purchases', cta: 'Add Purchase' },
  PURCHASE_RETURN: { title: 'Purchase Returns', cta: 'Add Return' },
  ESTIMATE: { title: 'Estimates / Quotations', cta: 'New Estimate' },
  EXPENSE: { title: 'Expenses', cta: 'Add Expense' },
  MONEY_IN: { title: 'Money In', cta: 'Record Receipt' },
  MONEY_OUT: { title: 'Money Out', cta: 'Record Payment' },
};

const ALL_KINDS = Object.keys(KIND_META) as TransactionKind[];

export const TransactionsPage: React.FC = () => {
  const { kind: kindParam } = useParams();
  const kind = (ALL_KINDS.includes(kindParam as TransactionKind) ? kindParam : 'SALE') as TransactionKind;
  const { state, addLedgerTransaction, convertEstimateToBill } = useSng();
  const navigate = useNavigate();
  const [showAdd, setShowAdd] = useState(false);
  const [billId, setBillId] = useState<string | null>(null);
  const [party, setParty] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<'CASH' | 'UPI' | 'BANK'>('CASH');
  const [note, setNote] = useState('');
  const hidden = state.hideDashboardAmounts;

  const rows = useMemo(() => {
    if (kind === 'SALE') {
      return state.bills.map((b) => ({
        id: b.id,
        ref: b.billNumber,
        party: b.customerName,
        amount: b.totalPaise,
        status: b.status,
        mode: state.payments.find((p) => p.billId === b.id)?.method || '',
        note: b.tableLabel ? `Table ${b.tableLabel}` : b.orderType,
        date: b.createdAt,
        isBill: true,
        convertible: false,
      }));
    }
    return state.ledgerTransactions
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
  }, [kind, state.bills, state.payments, state.ledgerTransactions]);

  const total = rows.filter((r) => r.status !== 'CANCELLED').reduce((a, r) => a + r.amount, 0);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = rupeesToPaise(amount);
    if (!party.trim() || amt <= 0) return;
    const prefix: Record<TransactionKind, string> = {
      SALE: 'INV', SALE_RETURN: 'SR', PURCHASE: 'PUR', PURCHASE_RETURN: 'PR', ESTIMATE: 'EST', EXPENSE: 'EXP', MONEY_IN: 'RC', MONEY_OUT: 'PV',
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
    setParty(''); setAmount(''); setNote(''); setShowAdd(false);
  };

  return (
    <div className="space-y-4 sng-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold tracking-[-0.3px] truncate">{KIND_META[kind].title}</h1>
          <p className="text-[13px] text-[var(--sng-text-secondary)]">
            {rows.length} entries · Total {formatPaise(total, { masked: hidden })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => (kind === 'SALE' ? navigate('/billing/new') : setShowAdd(true))}
          className="sng-primary-btn px-5 inline-flex items-center gap-2 text-[14px] cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus size={18} /> {KIND_META[kind].cta}
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {ALL_KINDS.map((k) => (
          <SngFilterPill key={k} label={KIND_META[k].title} selected={k === kind} onClick={() => navigate(`/transactions/${k}`)} />
        ))}
      </div>

      <SngCard>
        {rows.length === 0 ? (
          <SngEmptyState icon={<SngReceiptOutlineIcon size={30} />} title={`No ${KIND_META[kind].title.toLowerCase()} yet`} />
        ) : (
          <div className="divide-y divide-[var(--sng-border)]">
            {rows.map((r) => (
              <div
                key={r.id}
                onClick={() => r.isBill && setBillId(r.id)}
                className={`py-3 px-1 flex items-center gap-3 ${r.isBill ? 'cursor-pointer hover:bg-[var(--sng-surface-muted)]/60 rounded-xl' : ''}`}
              >
                <div className="w-[38px] h-[38px] rounded-[12px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center shrink-0">
                  <SngReceiptOutlineIcon size={19} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[14.5px] font-semibold">{r.ref}</span>
                    {r.mode && <SngStatusPill text={r.mode} variant="muted" />}
                    <SngStatusPill text={r.status} variant={r.status === 'CANCELLED' ? 'red' : r.status === 'OPEN' || r.status === 'PARTIAL' ? 'amber' : 'green'} />
                  </div>
                  <div className="text-[12.5px] text-[var(--sng-text-secondary)] truncate">
                    {r.party} · {r.note} · {formatDateTime(r.date)}
                  </div>
                </div>
                <div className="text-right shrink-0 flex items-center gap-2">
                  <div>
                    <div className={`text-[15px] font-bold tabular-nums ${['EXPENSE', 'MONEY_OUT', 'PURCHASE', 'SALE_RETURN'].includes(kind) ? 'text-[var(--sng-danger)]' : 'text-[var(--sng-growth-green)]'}`}>
                      {formatPaise(r.amount, { masked: hidden })}
                    </div>
                    {r.convertible && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const bill = convertEstimateToBill(r.id);
                          if (bill) setBillId(bill.id);
                        }}
                        className="text-[11.5px] font-bold text-[var(--sng-primary)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw size={12} /> Convert to Bill
                      </button>
                    )}
                  </div>
                  {r.isBill && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setBillId(r.id);
                      }}
                      title="Print bill"
                      className="w-9 h-9 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center cursor-pointer"
                    >
                      <Printer size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </SngCard>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form onSubmit={save} className="w-full max-w-[420px] rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold">{KIND_META[kind].cta}</h3>
              <button type="button" onClick={() => setShowAdd(false)}><X size={18} /></button>
            </div>
            <input required list="party-list" placeholder={kind === 'EXPENSE' ? 'Expense category / payee' : 'Party name'} value={party} onChange={(e) => setParty(e.target.value)} className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14px] bg-[var(--sng-surface)]" />
            <datalist id="party-list">
              {state.customers.map((c) => <option key={c.id} value={c.name} />)}
            </datalist>
            <input required type="number" step="0.01" placeholder="Amount (₹)" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14px] bg-[var(--sng-surface)]" />
            <div className="flex gap-2">
              {(['CASH', 'UPI', 'BANK'] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} className={`flex-1 py-2 rounded-full text-[13px] font-bold border cursor-pointer ${mode === m ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-primary)] text-[var(--sng-primary)]' : 'border-[var(--sng-border)]'}`}>{m}</button>
              ))}
            </div>
            <input placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14px] bg-[var(--sng-surface)]" />
            <button type="submit" className="sng-primary-btn w-full text-[15px] cursor-pointer">Save</button>
          </form>
        </div>
      )}

      {billId && <ReceiptModal billId={billId} onClose={() => setBillId(null)} />}
    </div>
  );
};
