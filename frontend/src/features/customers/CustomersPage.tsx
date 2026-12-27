import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Users,
  Plus,
  Search,
  Star,
  Phone,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  IndianRupee,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID, baseMeta } from '../../db/database';
import { collectCustomerUdhaar } from '../../db/repositories';
import type { Customer, PaymentMode } from '../../db/types';
import { formatDate, formatDateTime, formatInr, nowMs, parseRupeesToPaise, startOfDayMs } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Panel,
  Select,
} from '../../components/ui';

export function CustomersPage() {
  const [searchParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);

  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  // STRICT: CUSTOMER or BOTH only (zero supplier-only clutter)
  const customers =
    useLiveQuery(() =>
      db.customers
        .filter((c) => c.partyType === 'CUSTOMER' || c.partyType === 'BOTH')
        .toArray()
    ) || [];
  const creditEntries = useLiveQuery(() => db.credit_entries.toArray()) || [];
  const bills = useLiveQuery(() => db.bills.toArray()) || [];

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'ALL' | 'DUE' | 'STARRED'>(
    searchParams.get('filter') === 'due' ? 'DUE' : 'ALL'
  );

  // Selected customer for 420px Ledger Drawer
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedCustomer = customers.find((c) => c.id === selectedId) || null;

  // Collect Udhaar form
  const [collectAmtStr, setCollectAmtStr] = useState('');
  const [collectMode, setCollectMode] = useState<PaymentMode>('CASH');
  const [collectNote, setCollectNote] = useState('');

  // Add / Edit Customer Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameErr, setNameErr] = useState('');
  const [phone, setPhone] = useState('');
  const [alsoSupplier, setAlsoSupplier] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [address, setAddress] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gstin, setGstin] = useState('');
  const [isRegularTable, setIsRegularTable] = useState(false);
  const [notes, setNotes] = useState('');

  const kpis = useMemo(() => {
    const todayStart = startOfDayMs();
    const dueList = customers.filter((c) => c.creditBalancePaise > 0);
    const totalDue = dueList.reduce((s, c) => s + c.creditBalancePaise, 0);
    const collectedToday = creditEntries
      .filter((e) => e.entryType === 'COLLECTION' && e.createdAt >= todayStart)
      .reduce((s, e) => s + e.amountPaise, 0);
    return {
      totalCount: customers.length,
      dueTotal: totalDue,
      dueCount: dueList.length,
      collectedToday,
    };
  }, [customers, creditEntries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (tab === 'DUE' && c.creditBalancePaise <= 0) return false;
        if (tab === 'STARRED' && !c.isStarred) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.gstin.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.creditBalancePaise - a.creditBalancePaise || a.name.localeCompare(b.name));
  }, [customers, tab, search]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setNameErr('');
    setPhone('');
    setAlsoSupplier(false);
    setGroupName('');
    setAddress('');
    setBirthday('');
    setGstin('');
    setIsRegularTable(false);
    setNotes('');
    setMoreOpen(false);
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setNameErr('');
    setPhone(c.phone);
    setAlsoSupplier(c.partyType === 'BOTH');
    setGroupName(c.groupName);
    setAddress(c.address);
    setBirthday(c.birthday);
    setGstin(c.gstin);
    setIsRegularTable(c.isRegularTableCustomer);
    setNotes(c.notes);
    setMoreOpen(false);
    setModalOpen(true);
  };

  const saveCustomer = async () => {
    if (!name.trim()) {
      setNameErr('Enter customer name.');
      return;
    }
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      partyType: (alsoSupplier ? 'BOTH' : 'CUSTOMER') as Customer['partyType'],
      groupName: groupName.trim(),
      address: address.trim(),
      deliveryAddress: '',
      birthday: birthday.trim(),
      gstin: gstin.trim().toUpperCase(),
      isRegularTableCustomer: isRegularTable,
      notes: notes.trim(),
      updatedAt: nowMs(),
    };
    if (editing) {
      await db.customers.update(editing.id, payload);
      pushToast({ message: `Updated ${payload.name}` });
    } else {
      await db.customers.add({
        ...baseMeta(),
        ...payload,
        isStarred: false,
        creditBalancePaise: 0,
        payableBalancePaise: 0,
        loyaltyPoints: 0,
      });
      pushToast({ message: `Added customer ${payload.name}` });
    }
    setModalOpen(false);
  };

  const handleCollectUdhaar = async () => {
    if (!selectedCustomer) return;
    const amt = parseRupeesToPaise(collectAmtStr);
    if (amt <= 0) {
      pushToast({ message: 'Enter a valid collection amount.', tone: 'warning' });
      return;
    }
    await collectCustomerUdhaar({
      customerId: selectedCustomer.id,
      amountPaise: amt,
      paymentMode: collectMode,
      note: collectNote.trim() || undefined,
    });
    setCollectAmtStr('');
    setCollectNote('');
    pushToast({ message: `Collected ${formatInr(amt)} from ${selectedCustomer.name}` });
  };

  const openWhatsAppReminder = (c: Customer) => {
    const text = encodeURIComponent(
      `Hello ${c.name}, gentle reminder from ${shop?.name || 'SNG POS'}: your pending balance is ${formatInr(
        c.creditBalancePaise
      )}. Thank you!`
    );
    const digits = c.phone.replace(/\D/g, '');
    window.open(`https://wa.me/${digits}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const ledgerTimeline = useMemo(() => {
    if (!selectedCustomer) return [];
    const cBills = bills
      .filter((b) => b.customerId === selectedCustomer.id)
      .map((b) => ({
        id: `b_${b.id}`,
        date: b.createdAt,
        title: `Bill ${b.billNumber}`,
        subtitle: b.paymentSummary,
        amountPaise: b.grandTotalPaise,
        kind: 'BILL' as const,
      }));
    const cEntries = creditEntries
      .filter(
        (e) =>
          e.customerId === selectedCustomer.id &&
          (e.entryType === 'COLLECTION' || e.entryType === 'DEBIT')
      )
      .map((e) => ({
        id: `e_${e.id}`,
        date: e.createdAt,
        title: e.entryType === 'COLLECTION' ? `Collected (${e.paymentMode || 'CASH'})` : 'Udhaar Added',
        subtitle: e.note || '',
        amountPaise: e.amountPaise,
        kind: e.entryType,
      }));
    return [...cBills, ...cEntries].sort((a, b) => b.date - a.date);
  }, [selectedCustomer, bills, creditEntries]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        subtitle="Receivables, Udhaar collections, and retail buyer ledgers."
        actions={
          <Button variant="primary" onClick={openAdd} data-testid="add_customer_btn">
            <Plus size={15} /> Add Customer
          </Button>
        }
      />

      {/* Top KPI Bar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] grid grid-cols-3 divide-x divide-[var(--border-default)]">
        <div className="p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            Total Customers
          </div>
          <div className="mt-1 text-[22px] font-semibold tabular-nums">{kpis.totalCount}</div>
        </div>
        <div className="p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            Receivable Due ({kpis.dueCount})
          </div>
          <div className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--positive-fg)]">
            {formatInr(kpis.dueTotal)}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            Collected Today
          </div>
          <div className="mt-1 text-[22px] font-semibold tabular-nums">
            {formatInr(kpis.collectedToday)}
          </div>
        </div>
      </div>

      {/* Table Panel */}
      <Panel className="overflow-hidden">
        <div className="p-3 border-b border-[var(--border-default)] flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              data-page-search="true"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer by name or phone…"
              className="w-full h-8 pl-8 pr-3 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[13px] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                ['ALL', 'All'],
                ['DUE', 'Owes You'],
                ['STARRED', 'Starred'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`px-2.5 h-8 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                  tab === k
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users size={18} />}
            title="No customers found"
            description="Add customers to track billing history and Udhaar collections."
            action={
              <Button variant="primary" size="sm" onClick={openAdd}>
                <Plus size={14} /> Add Customer
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="sng-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Group</th>
                  <th>Last Bill</th>
                  <th className="text-right">Balance</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="clickable"
                    onClick={() => {
                      setSelectedId(c.id);
                      setCollectAmtStr(
                        c.creditBalancePaise > 0 ? (c.creditBalancePaise / 100).toFixed(2) : ''
                      );
                    }}
                  >
                    <td className="font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            db.customers.update(c.id, { isStarred: !c.isStarred });
                          }}
                          aria-label="Toggle star"
                          className="text-[var(--text-muted)] hover:text-[var(--warning-fg)] cursor-pointer"
                        >
                          <Star
                            size={13}
                            className={c.isStarred ? 'text-[var(--warning-fg)] fill-current' : ''}
                          />
                        </button>
                        <span>{c.name}</span>
                        {c.partyType === 'BOTH' && <Badge tone="accent">Both</Badge>}
                      </span>
                    </td>
                    <td className="tabular-nums text-[var(--text-secondary)]">{c.phone || '—'}</td>
                    <td className="text-[var(--text-secondary)]">{c.groupName || '—'}</td>
                    <td className="text-[var(--text-secondary)] tabular-nums">
                      {c.lastBillAt ? formatDate(c.lastBillAt) : '—'}
                    </td>
                    <td className="text-right tabular-nums font-medium">
                      {c.creditBalancePaise > 0 ? (
                        <span className="text-[var(--positive-fg)]">
                          Owes {formatInr(c.creditBalancePaise)}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">Settled</span>
                      )}
                    </td>
                    <td className="text-right">
                      <Button
                        variant={c.creditBalancePaise > 0 ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(c.id);
                          setCollectAmtStr(
                            c.creditBalancePaise > 0 ? (c.creditBalancePaise / 100).toFixed(2) : ''
                          );
                        }}
                      >
                        {c.creditBalancePaise > 0 ? 'Collect' : 'Ledger'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* 420px Right Slide-Over Customer Ledger Drawer */}
      <Drawer
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedId(null)}
        title={selectedCustomer?.name || ''}
        subtitle={selectedCustomer?.phone || 'Customer Ledger'}
        widthClass="max-w-[420px]"
      >
        {selectedCustomer && (
          <div className="space-y-5">
            {/* Contact Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => openEdit(selectedCustomer)}>
                Edit
              </Button>
              {selectedCustomer.phone && (
                <a
                  href={`tel:${selectedCustomer.phone}`}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[6px] border border-[var(--border-default)] text-[12.5px] font-medium hover:bg-[var(--bg-subtle)]"
                >
                  <Phone size={13} /> Call
                </a>
              )}
              {selectedCustomer.creditBalancePaise > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openWhatsAppReminder(selectedCustomer)}
                >
                  <MessageSquare size={13} /> WhatsApp Reminder
                </Button>
              )}
            </div>

            {/* Balance & Collect Udhaar Form */}
            <div className="p-4 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
                  Receivable Balance
                </span>
                <span className="text-[20px] font-semibold tabular-nums text-[var(--positive-fg)]">
                  {formatInr(selectedCustomer.creditBalancePaise)}
                </span>
              </div>

              {selectedCustomer.creditBalancePaise > 0 && (
                <div className="pt-2 border-t border-[var(--border-default)] space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      label="Amount (₹)"
                      value={collectAmtStr}
                      onChange={(e) => setCollectAmtStr(e.target.value)}
                    />
                    <Select
                      label="Mode"
                      value={collectMode}
                      onChange={(e) => setCollectMode(e.target.value as PaymentMode)}
                    >
                      <option value="CASH">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="CARD">Card</option>
                    </Select>
                  </div>
                  <Input
                    label="Note (optional)"
                    placeholder="e.g. Paid via GPay"
                    value={collectNote}
                    onChange={(e) => setCollectNote(e.target.value)}
                  />
                  <Button variant="primary" className="w-full" onClick={handleCollectUdhaar}>
                    <IndianRupee size={14} /> Collect Udhaar
                  </Button>
                </div>
              )}
            </div>

            {/* Chronological Ledger */}
            <div>
              <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] mb-2">
                Ledger History
              </div>
              {ledgerTimeline.length === 0 ? (
                <div className="text-[13px] text-[var(--text-muted)] py-4">
                  No transactions recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-default)] border border-[var(--border-default)] rounded-[8px]">
                  {ledgerTimeline.map((row) => (
                    <div key={row.id} className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium truncate">{row.title}</div>
                        <div className="text-[11.5px] text-[var(--text-secondary)]">
                          {formatDateTime(row.date)} {row.subtitle ? `· ${row.subtitle}` : ''}
                        </div>
                      </div>
                      <span
                        className={`text-[13px] font-semibold tabular-nums shrink-0 ${
                          row.kind === 'COLLECTION'
                            ? 'text-[var(--positive-fg)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {row.kind === 'COLLECTION' ? '-' : ''}
                        {formatInr(row.amountPaise)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Add / Edit Customer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Customer' : 'Add Customer'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={saveCustomer} data-testid="save_customer_btn">
              Save Customer
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Input
            label="Customer Name *"
            placeholder="e.g. Aarav Kulkarni"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameErr('');
            }}
            error={nameErr}
            autoFocus
          />
          <Input
            label="Phone"
            placeholder="10-digit mobile"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <label className="flex items-center gap-2 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={alsoSupplier}
              onChange={(e) => setAlsoSupplier(e.target.checked)}
            />
            Also a supplier (shows in both Customers and Suppliers)
          </label>

          <div className="border border-[var(--border-default)] rounded-[8px]">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <span>More details (Group, Address, Birthday, GSTIN)</span>
              {moreOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>
            {moreOpen && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-[var(--border-default)] space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    label="Group"
                    placeholder="Regular / VIP"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                  />
                  <Input
                    label="Birthday (DD/MM)"
                    placeholder="14/08"
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                  />
                </div>
                <Input
                  label="Address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
                <Input
                  label="GSTIN (optional)"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                />
                {shop?.businessType === 'RESTAURANT' && (
                  <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRegularTable}
                      onChange={(e) => setIsRegularTable(e.target.checked)}
                    />
                    Regular restaurant table customer
                  </label>
                )}
                <Input label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
