import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Printer,
  Search,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { hasPerm, type CustomerEntity } from '../../types/sng';
import { formatDateTime, formatPaise, isSameLocalDay, rupeesToPaise } from '../../utils/money';

export const CustomersPage: React.FC = () => {
  const {
    state,
    currentUser,
    upsertCustomer,
    toggleCustomerFavorite,
    recordPartyPayment,
  } = useSng();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'ALL' | 'DUE' | 'STARRED'>(
    searchParams.get('filter') === 'due' ? 'DUE' : 'ALL'
  );
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('select'));
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Add / Edit Customer form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [category, setCategory] = useState('Regular');
  const [billingAddress, setBillingAddress] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gstin, setGstin] = useState('');
  const [isRegularTable, setIsRegularTable] = useState(false);
  const [notes, setNotes] = useState('');
  const [alsoSupplier, setAlsoSupplier] = useState(false);
  const [nameError, setNameError] = useState('');

  // Collect Udhaar form
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'CASH' | 'UPI' | 'CARD'>('UPI');
  const [payNote, setPayNote] = useState('');
  const [payError, setPayError] = useState('');

  const hidden = state.hideDashboardAmounts || !hasPerm(currentUser, 'viewSalesTotals');
  const isRestaurant = state.shop.businessType === 'RESTAURANT';

  useEffect(() => {
    if (searchParams.get('filter') === 'due') setTab('DUE');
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

  // Strictly CUSTOMER or BOTH — zero supplier clutter
  const customers = useMemo(
    () => state.customers.filter((c) => c.partyType === 'CUSTOMER' || c.partyType === 'BOTH'),
    [state.customers]
  );

  const receivableStats = useMemo(() => {
    const due = customers.filter((c) => c.creditBalancePaise > 0);
    return {
      totalPaise: due.reduce((s, c) => s + c.creditBalancePaise, 0),
      pendingCount: due.length,
    };
  }, [customers]);

  const collectedTodayPaise = useMemo(() => {
    const customerIds = new Set(customers.map((c) => c.id));
    return state.creditEntries
      .filter((e) => e.type === 'COLLECTION' && customerIds.has(e.customerId) && isSameLocalDay(e.createdAt))
      .reduce((s, e) => s + e.amountPaise, 0);
  }, [state.creditEntries, customers]);

  const lastBillByCustomer = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of state.bills) {
      if (!b.customerId) continue;
      const prev = map.get(b.customerId) || 0;
      if (b.createdAt > prev) map.set(b.customerId, b.createdAt);
    }
    return map;
  }, [state.bills]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (tab === 'DUE' && c.creditBalancePaise <= 0) return false;
      if (tab === 'STARRED' && !c.isFavorite) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [customers, tab, search]);

  const activeCustomer = useMemo(
    () => (selectedId ? customers.find((c) => c.id === selectedId) || null : null),
    [selectedId, customers]
  );

  const ledgerTimeline = useMemo(() => {
    if (!activeCustomer) return [];
    const bills = state.bills
      .filter((b) => b.customerId === activeCustomer.id)
      .map((b) => ({
        id: `bill-${b.id}`,
        kind: 'BILL' as const,
        title: `Invoice ${b.billNumber}`,
        note: b.status === 'CANCELLED' ? 'Voided' : b.orderType,
        amountPaise: b.totalPaise,
        createdAt: b.createdAt,
      }));
    const entries = state.creditEntries
      .filter((e) => e.customerId === activeCustomer.id && e.type !== 'SUPPLIER_PAYMENT')
      .map((e) => ({
        id: `entry-${e.id}`,
        kind: e.type,
        title: e.type === 'COLLECTION' ? `Collected (${e.mode || 'CASH'})` : 'Udhaar Charged',
        note: e.note,
        amountPaise: e.amountPaise,
        createdAt: e.createdAt,
      }));
    return [...bills, ...entries].sort((a, b) => b.createdAt - a.createdAt);
  }, [activeCustomer, state.bills, state.creditEntries]);

  const openAddModal = (editCust?: CustomerEntity) => {
    setNameError('');
    if (editCust) {
      setEditingId(editCust.id);
      setName(editCust.name);
      setPhone(editCust.phone);
      setCategory(editCust.category || 'Regular');
      setBillingAddress(editCust.billingAddress || '');
      setBirthday(editCust.birthday || '');
      setGstin(editCust.gstin || '');
      setIsRegularTable(!!editCust.isRegularTableCustomer);
      setNotes(editCust.notes || '');
      setAlsoSupplier(editCust.partyType === 'BOTH');
      setShowMore(true);
    } else {
      setEditingId(null);
      setName('');
      setPhone('');
      setCategory('Regular');
      setBillingAddress('');
      setBirthday('');
      setGstin('');
      setIsRegularTable(false);
      setNotes('');
      setAlsoSupplier(false);
      setShowMore(false);
    }
    setModalOpen(true);
  };

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError('Customer name is required.');
      return;
    }
    upsertCustomer({
      id: editingId || undefined,
      name: name.trim(),
      phone: phone.trim(),
      partyType: alsoSupplier ? 'BOTH' : 'CUSTOMER',
      category: category.trim() || 'Regular',
      billingAddress: billingAddress.trim(),
      birthday: birthday.trim(),
      gstin: gstin.trim().toUpperCase(),
      isRegularTableCustomer: isRestaurant ? isRegularTable : false,
      notes: notes.trim(),
    });
    setModalOpen(false);
    showToast(editingId ? `Updated ${name.trim()}` : `Added customer ${name.trim()}`);
  };

  const handleCollectUdhaar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer) return;
    const amt = rupeesToPaise(payAmount);
    if (amt <= 0) {
      setPayError('Enter a valid amount greater than ₹0.');
      return;
    }
    setPayError('');
    recordPartyPayment(activeCustomer.id, amt, 'COLLECTION', payNote.trim(), payMode);
    setPayAmount('');
    setPayNote('');
    showToast(`Collected ${formatPaise(amt)} (${payMode}) from ${activeCustomer.name}`);
  };

  return (
    <div className="space-y-5 sng-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Customers
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Retail buyers, credit balances (udhaar), and collections
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAddModal()}
          className="h-[36px] px-3.5 rounded-[6px] bg-[var(--accent)] text-white text-[13px] font-medium hover:opacity-92 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus size={15} /> Add Customer
        </button>
      </div>

      {/* Top 3-Cell Flat KPI Bar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-default)]">
        <div className="p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">Total Customers</div>
          <div className="mt-1 text-[24px] leading-[30px] font-semibold tabular-nums text-[var(--text-primary)]">
            {customers.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">Receivable Due</div>
          <div className="mt-1 text-[24px] leading-[30px] font-semibold tabular-nums text-[var(--status-positive)]">
            {formatPaise(receivableStats.totalPaise, { masked: hidden })}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
            {receivableStats.pendingCount} customer{receivableStats.pendingCount === 1 ? '' : 's'} pending
          </div>
        </div>
        <div className="p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">Collected Today</div>
          <div className="mt-1 text-[24px] leading-[30px] font-semibold tabular-nums text-[var(--text-primary)]">
            {formatPaise(collectedTodayPaise, { masked: hidden })}
          </div>
        </div>
      </div>

      {/* Toolbar: Search + Tabs */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-[420px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            data-search-input="true"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name or phone... (/)"
            className="w-full h-[36px] pl-9 pr-3 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-default)] focus:border-[var(--accent)] text-[13.5px] outline-none"
          />
        </div>
        <div className="inline-flex p-0.5 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-default)] self-start">
          {(
            [
              { id: 'ALL', label: `All (${customers.length})` },
              { id: 'DUE', label: `Owes You (${receivableStats.pendingCount})` },
              { id: 'STARRED', label: 'Starred' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                if (t.id !== 'DUE' && searchParams.get('filter')) {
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
          <Users size={24} className="mx-auto text-[var(--text-muted)]" />
          <p className="text-[13.5px] text-[var(--text-secondary)]">
            {search ? `No customers match "${search}".` : 'No customers in this view yet.'}
          </p>
          <button
            type="button"
            onClick={() => openAddModal()}
            className="h-[34px] px-3.5 rounded-[6px] bg-[var(--accent)] text-white text-[13px] font-medium cursor-pointer"
          >
            Add Customer
          </button>
        </div>
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-default)] text-[11.5px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3 hidden md:table-cell">Group</th>
                  <th className="py-2.5 px-3 hidden lg:table-cell">Last Bill</th>
                  <th className="py-2.5 px-3 text-right">Balance</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] text-[13.5px]">
                {filtered.map((cust) => {
                  const lastBill = lastBillByCustomer.get(cust.id);
                  return (
                    <tr
                      key={cust.id}
                      onClick={() => setSelectedId(cust.id)}
                      style={{ height: 'var(--row-height)' }}
                      className={`hover:bg-[var(--bg-subtle)]/70 cursor-pointer transition-colors ${
                        selectedId === cust.id ? 'bg-[var(--accent-soft)]/50' : ''
                      }`}
                    >
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={cust.isFavorite ? 'Unstar customer' : 'Star customer'}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCustomerFavorite(cust.id);
                            }}
                            className="p-0.5 text-[var(--text-muted)] hover:text-[#B45309] cursor-pointer"
                          >
                            <Star
                              size={14}
                              className={cust.isFavorite ? 'fill-[#B45309] text-[#B45309]' : ''}
                            />
                          </button>
                          <span className="font-medium text-[var(--text-primary)]">{cust.name}</span>
                          {cust.partyType === 'BOTH' && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-medium">
                              Both
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)] font-mono-code text-[12.5px] whitespace-nowrap">
                        {cust.phone || '—'}
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)] hidden md:table-cell">
                        {cust.category || 'Regular'}
                      </td>
                      <td className="px-3 py-2 text-[12.5px] text-[var(--text-secondary)] tabular-nums hidden lg:table-cell whitespace-nowrap">
                        {lastBill ? formatDateTime(lastBill) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {cust.creditBalancePaise > 0 ? (
                          <div>
                            <span className="font-semibold tabular-nums text-[var(--status-positive)]">
                              {formatPaise(cust.creditBalancePaise, { masked: hidden })}
                            </span>
                            <span className="ml-1.5 text-[11px] text-[var(--status-positive)]">Owes you</span>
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
                            setSelectedId(cust.id);
                          }}
                          className="h-[28px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
                        >
                          Pay
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 420px Right Slide-Over Customer Ledger Drawer */}
      {activeCustomer && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/30"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="w-full max-w-[420px] h-full bg-[var(--bg-surface)] border-l border-[var(--border-default)] flex flex-col overflow-hidden sng-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
                    {activeCustomer.name}
                  </h2>
                  {activeCustomer.partyType === 'BOTH' && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-medium">
                      Both
                    </span>
                  )}
                </div>
                <p className="text-[12.5px] text-[var(--text-secondary)] font-mono-code mt-0.5">
                  {activeCustomer.phone || 'No phone'} · {activeCustomer.category}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openAddModal(activeCustomer)}
                  aria-label="Edit customer"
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
              {/* Balance & Quick Actions */}
              <div className="p-4 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] font-medium text-[var(--text-secondary)]">Receivable Balance</span>
                  <span className="text-[22px] font-semibold tabular-nums text-[var(--status-positive)]">
                    {formatPaise(activeCustomer.creditBalancePaise, { masked: hidden })}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeCustomer.phone && (
                    <a
                      href={`tel:${activeCustomer.phone}`}
                      className="h-[32px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] font-medium inline-flex items-center gap-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <Phone size={13} /> Call
                    </a>
                  )}
                  {activeCustomer.phone && (
                    <button
                      type="button"
                      onClick={() => {
                        const bal = formatPaise(activeCustomer.creditBalancePaise);
                        const msg = `Namaste ${activeCustomer.name}, gentle reminder from ${state.shop.name} regarding your pending balance of ${bal}.${state.shop.upiId ? ` UPI: ${state.shop.upiId}` : ''}`;
                        window.open(
                          `https://wa.me/${activeCustomer.phone.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`,
                          '_blank'
                        );
                      }}
                      className="h-[32px] px-2.5 rounded-[6px] bg-[#15803D] text-white text-[12px] font-medium inline-flex items-center gap-1.5 hover:opacity-92 cursor-pointer"
                    >
                      <MessageSquare size={13} /> WhatsApp Reminder
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-[32px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] font-medium inline-flex items-center gap-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Printer size={13} /> Statement
                  </button>
                </div>
              </div>

              {/* Collect Udhaar Form */}
              <form
                onSubmit={handleCollectUdhaar}
                className="p-4 rounded-[8px] border border-[var(--border-default)] space-y-3"
              >
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">Collect Udhaar</div>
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
                      onChange={(e) => setPayMode(e.target.value as 'CASH' | 'UPI' | 'CARD')}
                      className="w-full h-[36px] px-2 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
                    >
                      <option value="UPI">UPI</option>
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card</option>
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Optional reference / note"
                  className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
                />
                {payError && <div className="text-[12px] text-[var(--status-danger)]">{payError}</div>}
                <button
                  type="submit"
                  className="w-full h-[36px] rounded-[6px] bg-[var(--accent)] text-white text-[13px] font-medium hover:opacity-92 cursor-pointer"
                >
                  Record Collection
                </button>
              </form>

              {/* Chronological Ledger Timeline */}
              <div className="space-y-2">
                <div className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                  Ledger History
                </div>
                {ledgerTimeline.length === 0 ? (
                  <p className="text-[13px] text-[var(--text-muted)]">No bills or collections yet.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-default)] border border-[var(--border-default)] rounded-[8px]">
                    {ledgerTimeline.map((row) => (
                      <div key={row.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px]">
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-primary)] truncate">{row.title}</div>
                          <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                            {formatDateTime(row.createdAt)} {row.note ? `· ${row.note}` : ''}
                          </div>
                        </div>
                        <span
                          className={`font-semibold tabular-nums shrink-0 ${
                            row.kind === 'COLLECTION'
                              ? 'text-[var(--status-positive)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {row.kind === 'COLLECTION' ? '-' : ''}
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

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveCustomer}
            className="w-full max-w-[440px] rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] p-5 space-y-4 sng-fade-in max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
                {editingId ? 'Edit Customer' : 'Add Customer'}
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

            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Customer Name *
                </label>
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setNameError('');
                  }}
                  placeholder="e.g. Priya Sharma"
                  className="w-full h-[38px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] outline-none focus:border-[var(--accent)]"
                />
                {nameError && <div className="text-[12px] text-[var(--status-danger)] mt-1">{nameError}</div>}
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Phone Number
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full h-[38px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] font-mono-code outline-none focus:border-[var(--accent)]"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent)] cursor-pointer"
              >
                <span>More details</span>
                <ChevronDown size={14} className={`transition-transform ${showMore ? 'rotate-180' : ''}`} />
              </button>

              {showMore && (
                <div className="space-y-3 pt-1 border-t border-[var(--border-default)]">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                        Group
                      </label>
                      <input
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        placeholder="Regular / VIP"
                        className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                        Birthday (DD/MM)
                      </label>
                      <input
                        value={birthday}
                        onChange={(e) => setBirthday(e.target.value)}
                        placeholder="15/08"
                        className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-mono-code outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      Address
                    </label>
                    <input
                      value={billingAddress}
                      onChange={(e) => setBillingAddress(e.target.value)}
                      placeholder="Street, area, city"
                      className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      Optional GSTIN
                    </label>
                    <input
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value)}
                      placeholder="27AAACS1234F1Z5"
                      className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-mono-code uppercase outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      Notes
                    </label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Delivery preferences, credit limit note..."
                      className="w-full h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  {isRestaurant && (
                    <label className="flex items-center gap-2 text-[13px] text-[var(--text-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isRegularTable}
                        onChange={(e) => setIsRegularTable(e.target.checked)}
                      />
                      Regular table customer
                    </label>
                  )}
                  <label className="flex items-center gap-2 text-[13px] text-[var(--text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alsoSupplier}
                      onChange={(e) => setAlsoSupplier(e.target.checked)}
                    />
                    Also a supplier (shows in Suppliers too)
                  </label>
                </div>
              )}
            </div>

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
                {editingId ? 'Save Changes' : 'Add Customer'}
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
