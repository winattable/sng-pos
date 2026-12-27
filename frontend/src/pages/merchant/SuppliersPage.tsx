import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Check,
  Copy,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Star,
  X,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { hasPerm, type CustomerEntity } from '../../types/sng';
import { formatDateTime, formatPaise, rupeesToPaise } from '../../utils/money';

export const SuppliersPage: React.FC = () => {
  const {
    state,
    currentUser,
    upsertCustomer,
    toggleCustomerFavorite,
    recordPartyPayment,
  } = useSng();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'ALL' | 'TO_PAY' | 'STARRED'>(
    searchParams.get('filter') === 'due' ? 'TO_PAY' : 'ALL'
  );
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('select'));
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Add / Edit Supplier form (GSTIN upfront!)
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [category, setCategory] = useState('Wholesale');
  const [notes, setNotes] = useState('');
  const [alsoCustomer, setAlsoCustomer] = useState(false);
  const [nameError, setNameError] = useState('');

  // Record Supplier Payment form
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'UPI' | 'BANK' | 'CASH' | 'CHEQUE'>('UPI');
  const [payRef, setPayRef] = useState('');
  const [payError, setPayError] = useState('');

  const hidden = state.hideDashboardAmounts || !hasPerm(currentUser, 'viewSalesTotals');

  useEffect(() => {
    if (searchParams.get('filter') === 'due') setTab('TO_PAY');
    const sel = searchParams.get('select');
    if (sel) setSelectedId(sel);
  }, [searchParams]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modalOpen) setModalOpen(false);
        else if (selectedId) setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [modalOpen, selectedId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  // Strictly SUPPLIER or BOTH — NEVER shows default walk-in "Cash Sale"
  const suppliers = useMemo(
    () =>
      state.customers.filter(
        (c) =>
          (c.partyType === 'SUPPLIER' || c.partyType === 'BOTH') &&
          c.name.trim().toLowerCase() !== 'cash sale'
      ),
    [state.customers]
  );

  const payableStats = useMemo(() => {
    const due = suppliers.filter((s) => s.payableBalancePaise > 0);
    return {
      totalPaise: due.reduce((acc, s) => acc + s.payableBalancePaise, 0),
      pendingCount: due.length,
    };
  }, [suppliers]);

  const paidThisMonthPaise = useMemo(() => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const supIds = new Set(suppliers.map((s) => s.id));
    return state.creditEntries
      .filter(
        (e) =>
          e.type === 'SUPPLIER_PAYMENT' &&
          supIds.has(e.customerId) &&
          e.createdAt >= startOfMonth
      )
      .reduce((acc, e) => acc + e.amountPaise, 0);
  }, [state.creditEntries, suppliers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (tab === 'TO_PAY' && s.payableBalancePaise <= 0) return false;
      if (tab === 'STARRED' && !s.isFavorite) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.gstin.toLowerCase().includes(q)
      );
    });
  }, [suppliers, tab, search]);

  const activeSupplier = useMemo(
    () => (selectedId ? suppliers.find((s) => s.id === selectedId) || null : null),
    [selectedId, suppliers]
  );

  const vendorHistory = useMemo(() => {
    if (!activeSupplier) return [];
    const purchases = state.ledgerTransactions
      .filter(
        (t) =>
          t.kind === 'PURCHASE' &&
          (t.partyId === activeSupplier.id ||
            t.partyName.toLowerCase() === activeSupplier.name.toLowerCase())
      )
      .map((t) => ({
        id: `po-${t.id}`,
        kind: 'PURCHASE' as const,
        title: `Purchase ${t.refNumber}`,
        note: t.note || t.mode,
        amountPaise: t.amountPaise,
        createdAt: t.dateMillis || t.createdAt,
      }));
    const payments = state.creditEntries
      .filter((e) => e.customerId === activeSupplier.id && e.type === 'SUPPLIER_PAYMENT')
      .map((e) => ({
        id: `sp-${e.id}`,
        kind: 'SUPPLIER_PAYMENT' as const,
        title: `Paid (${e.mode || 'UPI'})`,
        note: e.note,
        amountPaise: e.amountPaise,
        createdAt: e.createdAt,
      }));
    return [...purchases, ...payments].sort((a, b) => b.createdAt - a.createdAt);
  }, [activeSupplier, state.ledgerTransactions, state.creditEntries]);

  const openAddModal = (editSup?: CustomerEntity) => {
    setNameError('');
    if (editSup) {
      setEditingId(editSup.id);
      setName(editSup.name);
      setPhone(editSup.phone);
      setGstin(editSup.gstin || '');
      setBillingAddress(editSup.billingAddress || '');
      setCategory(editSup.category || 'Wholesale');
      setNotes(editSup.notes || '');
      setAlsoCustomer(editSup.partyType === 'BOTH');
    } else {
      setEditingId(null);
      setName('');
      setPhone('');
      setGstin('');
      setBillingAddress('');
      setCategory('Wholesale');
      setNotes('');
      setAlsoCustomer(false);
    }
    setModalOpen(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError('Business / Supplier name is required.');
      return;
    }
    upsertCustomer({
      id: editingId || undefined,
      name: name.trim(),
      phone: phone.trim(),
      gstin: gstin.trim().toUpperCase(),
      billingAddress: billingAddress.trim(),
      category: category.trim() || 'Wholesale',
      notes: notes.trim(),
      partyType: alsoCustomer ? 'BOTH' : 'SUPPLIER',
    });
    setModalOpen(false);
    showToast(editingId ? `Updated ${name.trim()}` : `Added supplier ${name.trim()}`);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSupplier) return;
    const amt = rupeesToPaise(payAmount);
    if (amt <= 0) {
      setPayError('Enter a valid amount greater than ₹0.');
      return;
    }
    setPayError('');
    recordPartyPayment(activeSupplier.id, amt, 'SUPPLIER_PAYMENT', payRef.trim(), payMode);
    setPayAmount('');
    setPayRef('');
    showToast(`Recorded ${formatPaise(amt)} (${payMode}) payment to ${activeSupplier.name}`);
  };

  const copyGstin = (id: string, value: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-5 sng-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Suppliers
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Wholesale vendors, GSTIN records, purchase payables, and settlements
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAddModal()}
          className="h-[36px] px-3.5 rounded-[6px] bg-[var(--accent)] text-white text-[13px] font-medium hover:opacity-92 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus size={15} /> Add Supplier
        </button>
      </div>

      {/* Top 3-Cell Flat KPI Bar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-default)]">
        <div className="p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">Active Vendors</div>
          <div className="mt-1 text-[24px] leading-[30px] font-semibold tabular-nums text-[var(--text-primary)]">
            {suppliers.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">You Must Pay</div>
          <div className="mt-1 text-[24px] leading-[30px] font-semibold tabular-nums text-[var(--status-danger)]">
            {formatPaise(payableStats.totalPaise, { masked: hidden })}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
            {payableStats.pendingCount} vendor{payableStats.pendingCount === 1 ? '' : 's'} pending
          </div>
        </div>
        <div className="p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">Paid This Month</div>
          <div className="mt-1 text-[24px] leading-[30px] font-semibold tabular-nums text-[var(--text-primary)]">
            {formatPaise(paidThisMonthPaise, { masked: hidden })}
          </div>
        </div>
      </div>

      {/* Search + Tabs */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-[420px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            data-search-input="true"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendor name, phone, or GSTIN... (/)"
            className="w-full h-[36px] pl-9 pr-3 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-default)] focus:border-[var(--accent)] text-[13.5px] outline-none"
          />
        </div>
        <div className="inline-flex p-0.5 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-default)] self-start">
          {(
            [
              { id: 'ALL', label: `All (${suppliers.length})` },
              { id: 'TO_PAY', label: `To Pay (${payableStats.pendingCount})` },
              { id: 'STARRED', label: 'Starred' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                if (t.id !== 'TO_PAY' && searchParams.get('filter')) {
                  searchParams.delete('filter');
                  setSearchParams(searchParams, { replace: true });
                }
              }}
              className={`px-3 py-1 rounded-[5px] text-[12.5px] font-medium cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table / Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] p-10 text-center space-y-2.5">
          <Building2 size={24} className="mx-auto text-[var(--text-muted)]" />
          <p className="text-[13.5px] text-[var(--text-secondary)]">
            {search ? `No suppliers match "${search}".` : 'No suppliers added yet.'}
          </p>
          <button
            type="button"
            onClick={() => openAddModal()}
            className="h-[34px] px-3.5 rounded-[6px] bg-[var(--accent)] text-white text-[13px] font-medium cursor-pointer"
          >
            Add Supplier
          </button>
        </div>
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-default)] text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                  <th className="py-2.5 px-4">Supplier</th>
                  <th className="py-2.5 px-3">GSTIN</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3 text-right">Payable</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] text-[13.5px]">
                {filtered.map((sup) => (
                  <tr
                    key={sup.id}
                    onClick={() => setSelectedId(sup.id)}
                    style={{ height: 'var(--row-height)' }}
                    className={`hover:bg-[var(--bg-subtle)]/70 cursor-pointer transition-colors ${
                      selectedId === sup.id ? 'bg-[var(--accent-soft)]/50' : ''
                    }`}
                  >
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={sup.isFavorite ? 'Unstar supplier' : 'Star supplier'}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCustomerFavorite(sup.id);
                          }}
                          className="p-0.5 text-[var(--text-muted)] hover:text-[#B45309] cursor-pointer"
                        >
                          <Star
                            size={14}
                            className={sup.isFavorite ? 'fill-[#B45309] text-[#B45309]' : ''}
                          />
                        </button>
                        <span className="font-medium text-[var(--text-primary)]">{sup.name}</span>
                        {sup.partyType === 'BOTH' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-medium">
                            Both
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {sup.gstin ? (
                        <span className="inline-flex items-center gap-1.5 font-mono-code text-[12px] text-[var(--text-secondary)]">
                          <span>{sup.gstin}</span>
                          <button
                            type="button"
                            aria-label="Copy GSTIN"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyGstin(sup.id, sup.gstin);
                            }}
                            className="p-0.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                          >
                            {copiedId === sup.id ? <Check size={12} className="text-[var(--status-positive)]" /> : <Copy size={12} />}
                          </button>
                        </span>
                      ) : (
                        <span className="text-[12px] text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono-code text-[12.5px] text-[var(--text-secondary)] whitespace-nowrap">
                      {sup.phone || '—'}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {sup.payableBalancePaise > 0 ? (
                        <div>
                          <span className="font-semibold tabular-nums text-[var(--status-danger)]">
                            {formatPaise(sup.payableBalancePaise, { masked: hidden })}
                          </span>
                          <span className="ml-1.5 text-[11px] text-[var(--status-danger)]">You owe</span>
                        </div>
                      ) : (
                        <span className="text-[12.5px] text-[var(--text-muted)]">Settled</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(sup.id);
                        }}
                        className="h-[28px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
                      >
                        Settle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 420px Right Slide-Over Vendor Drawer */}
      {activeSupplier && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/30"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="w-full max-w-[420px] h-full bg-[var(--bg-surface)] border-l border-[var(--border-default)] flex flex-col overflow-hidden sng-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
                  {activeSupplier.name}
                </h2>
                <p className="text-[12px] font-mono-code text-[var(--text-secondary)] mt-0.5">
                  {activeSupplier.gstin || 'No GSTIN'} · {activeSupplier.phone || 'No phone'}
                </p>
                {activeSupplier.billingAddress && (
                  <p className="text-[12px] text-[var(--text-muted)] mt-0.5 truncate">
                    {activeSupplier.billingAddress}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openAddModal(activeSupplier)}
                  aria-label="Edit supplier"
                  className="w-8 h-8 rounded-[6px] hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close drawer"
                  className="w-8 h-8 rounded-[6px] hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Payable Summary + Create PO */}
              <div className="p-4 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] font-medium text-[var(--text-secondary)]">Payable Balance</span>
                  <span className="text-[22px] font-semibold tabular-nums text-[var(--status-danger)]">
                    {formatPaise(activeSupplier.payableBalancePaise, { masked: hidden })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/transactions/PURCHASE')}
                  className="h-[32px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] font-medium inline-flex items-center gap-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <ShoppingCart size={13} /> Create Purchase Order
                </button>
              </div>

              {/* Record Supplier Payment Form */}
              <form
                onSubmit={handleRecordPayment}
                className="p-4 rounded-[8px] border border-[var(--border-default)] space-y-3"
              >
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Record Supplier Payment
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={payAmount}
                      onChange={(e) => {
                        setPayAmount(e.target.value);
                        setPayError('');
                      }}
                      placeholder="0.00"
                      className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] tabular-nums outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                      Mode
                    </label>
                    <select
                      value={payMode}
                      onChange={(e) =>
                        setPayMode(e.target.value as 'UPI' | 'BANK' | 'CASH' | 'CHEQUE')
                      }
                      className="w-full h-[36px] px-2 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
                    >
                      <option value="UPI">UPI</option>
                      <option value="BANK">Bank NEFT/RTGS</option>
                      <option value="CASH">Cash</option>
                      <option value="CHEQUE">Cheque</option>
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="UTR / Reference / Cheque #"
                  className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-mono-code outline-none focus:border-[var(--accent)]"
                />
                {payError && <div className="text-[12px] text-[var(--status-danger)]">{payError}</div>}
                <button
                  type="submit"
                  className="w-full h-[36px] rounded-[6px] bg-[var(--accent)] text-white text-[13px] font-medium hover:opacity-92 cursor-pointer"
                >
                  Record Vendor Settlement
                </button>
              </form>

              {/* Purchase Bills & Payments History */}
              <div className="space-y-2">
                <div className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                  Purchases &amp; Payments
                </div>
                {vendorHistory.length === 0 ? (
                  <p className="text-[13px] text-[var(--text-muted)]">No purchase bills or payments yet.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-default)] border border-[var(--border-default)] rounded-[8px]">
                    {vendorHistory.map((row) => (
                      <div key={row.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px]">
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-primary)] truncate">{row.title}</div>
                          <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                            {formatDateTime(row.createdAt)} {row.note ? `· ${row.note}` : ''}
                          </div>
                        </div>
                        <span
                          className={`font-semibold tabular-nums shrink-0 ${
                            row.kind === 'SUPPLIER_PAYMENT'
                              ? 'text-[var(--status-positive)]'
                              : 'text-[var(--status-danger)]'
                          }`}
                        >
                          {row.kind === 'SUPPLIER_PAYMENT' ? '-' : ''}
                          {formatPaise(row.amountPaise, { masked: hidden })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Supplier Modal (GSTIN Upfront!) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveSupplier}
            className="w-full max-w-[440px] rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] p-5 space-y-3.5 sng-fade-in max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
                {editingId ? 'Edit Supplier' : 'Add Supplier'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-[6px] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Business / Supplier Name *
              </label>
              <input
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError('');
                }}
                placeholder="e.g. Bharat Wholesale Distributors"
                className="w-full h-[38px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] outline-none focus:border-[var(--accent)]"
              />
              {nameError && <div className="text-[12px] text-[var(--status-danger)] mt-1">{nameError}</div>}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Phone
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-mono-code outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Supplier GSTIN
                </label>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="27AAACS1234F1Z5"
                  className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-mono-code uppercase outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Billing Address
              </label>
              <input
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                placeholder="Market yard, city, pincode"
                className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Group
                </label>
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Wholesale / Dairy"
                  className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Notes
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Credit terms, payment day"
                  className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-[13px] text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={alsoCustomer}
                onChange={(e) => setAlsoCustomer(e.target.checked)}
              />
              Also a customer (shows in Customers too)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-[36px] px-3.5 rounded-[6px] border border-[var(--border-default)] text-[13px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-[36px] px-4 rounded-[6px] bg-[var(--accent)] text-white text-[13px] font-medium hover:opacity-92 cursor-pointer"
              >
                {editingId ? 'Save Changes' : 'Add Supplier'}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-3.5 py-2.5 rounded-[8px] bg-[var(--text-primary)] text-[var(--bg-surface)] text-[13px] font-medium sng-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
};
