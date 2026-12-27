import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Truck,
  Plus,
  Search,
  Star,
  Copy,
  ShoppingBag,
  ChevronDown,
  ChevronRight,
  IndianRupee,
} from 'lucide-react';
import { db, baseMeta } from '../../db/database';
import { recordSupplierPayment } from '../../db/repositories';
import type { Customer, PaymentMode } from '../../db/types';
import { formatDateTime, formatInr, nowMs, parseRupeesToPaise } from '../../domain/money';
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

export function SuppliersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);

  // STRICT: SUPPLIER or BOTH only, NEVER "Cash Sale"
  const suppliers =
    useLiveQuery(() =>
      db.customers
        .filter(
          (c) =>
            (c.partyType === 'SUPPLIER' || c.partyType === 'BOTH') &&
            c.name !== 'Cash Sale'
        )
        .toArray()
    ) || [];
  const creditEntries = useLiveQuery(() => db.credit_entries.toArray()) || [];
  const purchases = useLiveQuery(() => db.purchases.toArray()) || [];

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'ALL' | 'TO_PAY' | 'STARRED'>(
    searchParams.get('filter') === 'due' ? 'TO_PAY' : 'ALL'
  );

  // Selected vendor for 420px Drawer
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedSupplier = suppliers.find((s) => s.id === selectedId) || null;

  // Pay Supplier form
  const [payAmtStr, setPayAmtStr] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [payRef, setPayRef] = useState('');

  // Add / Edit Supplier Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameErr, setNameErr] = useState('');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [alsoCustomer, setAlsoCustomer] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const kpis = useMemo(() => {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const toPayList = suppliers.filter((s) => s.payableBalancePaise > 0);
    const payableTotal = toPayList.reduce((acc, s) => acc + s.payableBalancePaise, 0);
    const paidThisMonth = creditEntries
      .filter((e) => e.entryType === 'SUPPLIER_PAYMENT' && e.createdAt >= monthStart.getTime())
      .reduce((acc, e) => acc + e.amountPaise, 0);
    return {
      activeVendors: suppliers.length,
      payableTotal,
      toPayCount: toPayList.length,
      paidThisMonth,
    };
  }, [suppliers, creditEntries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers
      .filter((s) => {
        if (tab === 'TO_PAY' && s.payableBalancePaise <= 0) return false;
        if (tab === 'STARRED' && !s.isStarred) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.phone.includes(q) ||
          s.gstin.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.payableBalancePaise - a.payableBalancePaise || a.name.localeCompare(b.name));
  }, [suppliers, tab, search]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setNameErr('');
    setPhone('');
    setGstin('');
    setAlsoCustomer(false);
    setGroupName('');
    setAddress('');
    setNotes('');
    setMoreOpen(false);
    setModalOpen(true);
  };

  const openEdit = (s: Customer) => {
    setEditing(s);
    setName(s.name);
    setNameErr('');
    setPhone(s.phone);
    setGstin(s.gstin);
    setAlsoCustomer(s.partyType === 'BOTH');
    setGroupName(s.groupName);
    setAddress(s.address);
    setNotes(s.notes);
    setMoreOpen(false);
    setModalOpen(true);
  };

  const saveSupplier = async () => {
    if (!name.trim()) {
      setNameErr('Enter supplier / business name.');
      return;
    }
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      gstin: gstin.trim().toUpperCase(),
      partyType: (alsoCustomer ? 'BOTH' : 'SUPPLIER') as Customer['partyType'],
      groupName: groupName.trim(),
      address: address.trim(),
      deliveryAddress: '',
      birthday: '',
      isRegularTableCustomer: false,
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
      pushToast({ message: `Added supplier ${payload.name}` });
    }
    setModalOpen(false);
  };

  const handlePaySupplier = async () => {
    if (!selectedSupplier) return;
    const amt = parseRupeesToPaise(payAmtStr);
    if (amt <= 0) {
      pushToast({ message: 'Enter a valid payment amount.', tone: 'warning' });
      return;
    }
    await recordSupplierPayment({
      supplierId: selectedSupplier.id,
      amountPaise: amt,
      paymentMode: payMode,
      reference: payRef.trim() || undefined,
      note: payRef.trim() ? `Ref: ${payRef.trim()}` : 'Supplier payment',
    });
    setPayAmtStr('');
    setPayRef('');
    pushToast({ message: `Recorded ${formatInr(amt)} payment to ${selectedSupplier.name}` });
  };

  const vendorTimeline = useMemo(() => {
    if (!selectedSupplier) return [];
    const vPurchases = purchases
      .filter((p) => p.supplierId === selectedSupplier.id)
      .map((p) => ({
        id: `p_${p.id}`,
        date: p.createdAt,
        title: `Purchase ${p.purchaseNumber}`,
        subtitle: p.status,
        amountPaise: p.grandTotalPaise,
        kind: 'PURCHASE' as const,
      }));
    const vPayments = creditEntries
      .filter(
        (e) =>
          e.customerId === selectedSupplier.id &&
          (e.entryType === 'SUPPLIER_PAYMENT' || e.entryType === 'SUPPLIER_CREDIT')
      )
      .map((e) => ({
        id: `e_${e.id}`,
        date: e.createdAt,
        title:
          e.entryType === 'SUPPLIER_PAYMENT'
            ? `Paid (${e.paymentMode || 'UPI'})`
            : 'Payable Added',
        subtitle: e.reference || e.note || '',
        amountPaise: e.amountPaise,
        kind: e.entryType,
      }));
    return [...vPurchases, ...vPayments].sort((a, b) => b.date - a.date);
  }, [selectedSupplier, purchases, creditEntries]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers"
        subtitle="Wholesale vendors, GSTIN directory, purchase bills, and payables."
        actions={
          <Button variant="primary" onClick={openAdd} data-testid="add_supplier_btn">
            <Plus size={15} /> Add Supplier
          </Button>
        }
      />

      {/* Top KPI Bar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] grid grid-cols-3 divide-x divide-[var(--border-default)]">
        <div className="p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            Active Vendors
          </div>
          <div className="mt-1 text-[22px] font-semibold tabular-nums">{kpis.activeVendors}</div>
        </div>
        <div className="p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            You Must Pay ({kpis.toPayCount})
          </div>
          <div className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--danger-fg)]">
            {formatInr(kpis.payableTotal)}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            Paid This Month
          </div>
          <div className="mt-1 text-[22px] font-semibold tabular-nums">
            {formatInr(kpis.paidThisMonth)}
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
              placeholder="Search supplier by name, phone, or GSTIN…"
              className="w-full h-8 pl-8 pr-3 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[13px] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                ['ALL', 'All'],
                ['TO_PAY', 'To Pay'],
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
            icon={<Truck size={18} />}
            title="No suppliers yet"
            description="Add wholesale vendors to track purchases, GSTINs, and payables."
            action={
              <Button variant="primary" size="sm" onClick={openAdd}>
                <Plus size={14} /> Add Supplier
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="sng-table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>GSTIN</th>
                  <th>Phone</th>
                  <th className="text-right">Payable</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr
                    key={s.id}
                    className="clickable"
                    onClick={() => {
                      setSelectedId(s.id);
                      setPayAmtStr(
                        s.payableBalancePaise > 0 ? (s.payableBalancePaise / 100).toFixed(2) : ''
                      );
                    }}
                  >
                    <td className="font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            db.customers.update(s.id, { isStarred: !s.isStarred });
                          }}
                          aria-label="Toggle star"
                          className="text-[var(--text-muted)] hover:text-[var(--warning-fg)] cursor-pointer"
                        >
                          <Star
                            size={13}
                            className={s.isStarred ? 'text-[var(--warning-fg)] fill-current' : ''}
                          />
                        </button>
                        <span>{s.name}</span>
                        {s.partyType === 'BOTH' && <Badge tone="accent">Both</Badge>}
                      </span>
                    </td>
                    <td className="font-mono-code text-[12px] text-[var(--text-secondary)]">
                      {s.gstin ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span>{s.gstin}</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard?.writeText(s.gstin);
                              pushToast({ message: `Copied GSTIN ${s.gstin}` });
                            }}
                            aria-label="Copy GSTIN"
                            className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <Copy size={12} />
                          </button>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="tabular-nums text-[var(--text-secondary)]">{s.phone || '—'}</td>
                    <td className="text-right tabular-nums font-medium">
                      {s.payableBalancePaise > 0 ? (
                        <span className="text-[var(--danger-fg)]">
                          You owe {formatInr(s.payableBalancePaise)}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">Settled</span>
                      )}
                    </td>
                    <td className="text-right">
                      <Button
                        variant={s.payableBalancePaise > 0 ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(s.id);
                          setPayAmtStr(
                            s.payableBalancePaise > 0
                              ? (s.payableBalancePaise / 100).toFixed(2)
                              : ''
                          );
                        }}
                      >
                        {s.payableBalancePaise > 0 ? 'Settle' : 'Ledger'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* 420px Right Slide-Over Vendor Drawer */}
      <Drawer
        open={Boolean(selectedSupplier)}
        onClose={() => setSelectedId(null)}
        title={selectedSupplier?.name || ''}
        subtitle={selectedSupplier?.gstin ? `GSTIN: ${selectedSupplier.gstin}` : 'Supplier Ledger'}
        widthClass="max-w-[420px]"
      >
        {selectedSupplier && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => openEdit(selectedSupplier)}>
                Edit
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate('/transactions/purchase')}
              >
                <ShoppingBag size={13} /> Create Purchase Order
              </Button>
            </div>

            {selectedSupplier.address && (
              <div className="text-[12.5px] text-[var(--text-secondary)]">
                Billing Address: {selectedSupplier.address}
              </div>
            )}

            <div className="p-4 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
                  Payable Balance
                </span>
                <span className="text-[20px] font-semibold tabular-nums text-[var(--danger-fg)]">
                  {formatInr(selectedSupplier.payableBalancePaise)}
                </span>
              </div>

              {selectedSupplier.payableBalancePaise > 0 && (
                <div className="pt-2 border-t border-[var(--border-default)] space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      label="Amount (₹)"
                      value={payAmtStr}
                      onChange={(e) => setPayAmtStr(e.target.value)}
                    />
                    <Select
                      label="Mode"
                      value={payMode}
                      onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                    >
                      <option value="UPI">UPI</option>
                      <option value="BANK">Bank NEFT/RTGS</option>
                      <option value="CASH">Cash</option>
                      <option value="CHEQUE">Cheque</option>
                    </Select>
                  </div>
                  <Input
                    label="Reference / UTR Note"
                    placeholder="UTR number or cheque #"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                  />
                  <Button variant="primary" className="w-full" onClick={handlePaySupplier}>
                    <IndianRupee size={14} /> Record Supplier Payment
                  </Button>
                </div>
              )}
            </div>

            <div>
              <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] mb-2">
                Purchase & Payment History
              </div>
              {vendorTimeline.length === 0 ? (
                <div className="text-[13px] text-[var(--text-muted)] py-4">
                  No purchase bills or payments yet.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-default)] border border-[var(--border-default)] rounded-[8px]">
                  {vendorTimeline.map((row) => (
                    <div key={row.id} className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium truncate">{row.title}</div>
                        <div className="text-[11.5px] text-[var(--text-secondary)]">
                          {formatDateTime(row.date)} {row.subtitle ? `· ${row.subtitle}` : ''}
                        </div>
                      </div>
                      <span
                        className={`text-[13px] font-semibold tabular-nums shrink-0 ${
                          row.kind === 'SUPPLIER_PAYMENT'
                            ? 'text-[var(--positive-fg)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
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

      {/* Add / Edit Supplier Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={saveSupplier} data-testid="save_supplier_btn">
              Save Supplier
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Input
            label="Business / Supplier Name *"
            placeholder="e.g. Deccan Wholesale Traders"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameErr('');
            }}
            error={nameErr}
            autoFocus
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Phone"
              placeholder="10-digit mobile"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Supplier GSTIN"
              placeholder="15-char GSTIN"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              className="font-mono-code"
            />
          </div>
          <label className="flex items-center gap-2 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={alsoCustomer}
              onChange={(e) => setAlsoCustomer(e.target.checked)}
            />
            Also a customer (shows in both Suppliers and Customers)
          </label>

          <div className="border border-[var(--border-default)] rounded-[8px]">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <span>More details (Billing Address, Group, Notes)</span>
              {moreOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>
            {moreOpen && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-[var(--border-default)] space-y-2.5">
                <Input
                  label="Billing Address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
                <Input
                  label="Group"
                  placeholder="Distributor / Wholesaler"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                />
                <Input label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
