import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, MessageSquare, Plus, Search, Users, X } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { useChromeVisible } from '../../components/AppShell';
import { hasPerm, type CustomerEntity } from '../../types/sng';
import { formatDateTime, formatPaise, rupeesToPaise } from '../../utils/money';
import {
  SngCard,
  SngEmptyState,
  SngFilterPill,
  SngSegmentedTabs,
  SngStatusPill,
} from '../../components/SngComponents';

export const CustomersPage: React.FC = () => {
  const { state, currentUser, upsertCustomer, recordPartyPayment, getCustomerLoyaltyPoints } = useSng();
  const chromeVisible = useChromeVisible();
  const [tab, setTab] = useState<'PARTIES' | 'GROUPS'>('PARTIES');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'RECEIVABLE' | 'PAYABLE' | 'ZERO'>('ALL');
  const [selectedParty, setSelectedParty] = useState<CustomerEntity | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add party state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [partyType, setPartyType] = useState<'CUSTOMER' | 'SUPPLIER'>('CUSTOMER');
  const [category, setCategory] = useState('Regular');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');

  // Record payment state
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');

  const hidden = state.hideDashboardAmounts || !hasPerm(currentUser, 'viewSalesTotals');

  const totalToReceive = useMemo(
    () => state.customers.reduce((acc, c) => acc + c.creditBalancePaise, 0),
    [state.customers]
  );
  const totalToPay = useMemo(
    () => state.customers.reduce((acc, c) => acc + c.payableBalancePaise, 0),
    [state.customers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.customers.filter((c) => {
      if (filter === 'RECEIVABLE' && c.creditBalancePaise <= 0) return false;
      if (filter === 'PAYABLE' && c.payableBalancePaise <= 0) return false;
      if (filter === 'ZERO' && (c.creditBalancePaise > 0 || c.payableBalancePaise > 0)) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
    });
  }, [state.customers, filter, search]);

  const groups = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of state.customers) {
      map.set(c.category || 'General', (map.get(c.category || 'General') || 0) + 1);
    }
    return Array.from(map.entries());
  }, [state.customers]);

  const handleSaveParty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    upsertCustomer({ name: name.trim(), phone: phone.trim(), partyType, category, gstin, billingAddress: address });
    setName('');
    setPhone('');
    setGstin('');
    setAddress('');
    setShowAddModal(false);
  };

  const activeParty = selectedParty
    ? state.customers.find((c) => c.id === selectedParty.id) || null
    : null;

  return (
    <div className="space-y-4 sng-fade-in">
      <SngSegmentedTabs
        tabs={[
          { id: 'PARTIES', label: `Customers & Suppliers (${state.customers.length})` },
          { id: 'GROUPS', label: `Groups (${groups.length})` },
        ]}
        activeId={tab}
        onChange={(id) => setTab(id as 'PARTIES' | 'GROUPS')}
      />

      {/* Glance To Receive / To Pay Banner */}
      <div className="grid grid-cols-2 gap-3.5">
        <SngCard className="!bg-[var(--sng-success-soft)]/70 !border-[#86EFAC]/50">
          <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--sng-success)]">
            <ArrowDownLeft size={16} /> TO RECEIVE
          </div>
          <div className="text-[20px] sm:text-[26px] font-bold text-[var(--sng-growth-green)] tabular-nums mt-1 truncate">
            {formatPaise(totalToReceive, { masked: hidden })}
          </div>
        </SngCard>
        <SngCard className="!bg-[var(--sng-danger-soft)]/70 !border-[#FCA5A5]/50">
          <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--sng-danger)]">
            <ArrowUpRight size={16} /> TO PAY
          </div>
          <div className="text-[20px] sm:text-[26px] font-bold text-[var(--sng-danger)] tabular-nums mt-1 truncate">
            {formatPaise(totalToPay, { masked: hidden })}
          </div>
        </SngCard>
      </div>

      {tab === 'PARTIES' ? (
        <>
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer or supplier..."
                className="w-full h-[46px] pl-11 pr-4 rounded-full bg-[var(--sng-surface)] border border-[var(--sng-border)] text-[14.5px] outline-none focus:border-[var(--sng-primary)]"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="hidden lg:inline-flex sng-primary-btn px-5 items-center gap-2 text-[14.5px] cursor-pointer"
            >
              <Plus size={18} /> Add party
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <SngFilterPill label="All" selected={filter === 'ALL'} onClick={() => setFilter('ALL')} />
            <SngFilterPill label="Receivable" selected={filter === 'RECEIVABLE'} onClick={() => setFilter('RECEIVABLE')} />
            <SngFilterPill label="Payable" selected={filter === 'PAYABLE'} onClick={() => setFilter('PAYABLE')} />
            <SngFilterPill label="Zero Balance" selected={filter === 'ZERO'} onClick={() => setFilter('ZERO')} />
          </div>

          {filtered.length === 0 ? (
            <SngCard>
              <SngEmptyState icon={<Users size={30} />} title="No matching parties found" />
            </SngCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((party) => (
                <SngCard
                  key={party.id}
                  onClick={() => setSelectedParty(party)}
                  className="!p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] font-bold flex items-center justify-center shrink-0">
                      {party.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="text-[15px] font-bold break-words">{party.name}</span>
                        <SngStatusPill
                          text={party.partyType}
                          variant={party.partyType === 'SUPPLIER' ? 'amber' : 'blue'}
                        />
                        {party.partyType === 'CUSTOMER' && getCustomerLoyaltyPoints(party.id, party.phone, party.name) > 0 && (
                          <SngStatusPill
                            text={`${getCustomerLoyaltyPoints(party.id, party.phone, party.name)} pts`}
                            variant="green"
                          />
                        )}
                      </div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)] truncate">
                        {party.phone || 'No phone'} · {party.category}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {party.creditBalancePaise > 0 ? (
                      <>
                        <div className="text-[15.5px] font-bold text-[var(--sng-growth-green)] tabular-nums">
                          {formatPaise(party.creditBalancePaise, { masked: hidden })}
                        </div>
                        <div className="text-[11px] text-[var(--sng-growth-green)] font-semibold">To Receive</div>
                      </>
                    ) : party.payableBalancePaise > 0 ? (
                      <>
                        <div className="text-[15.5px] font-bold text-[var(--sng-danger)] tabular-nums">
                          {formatPaise(party.payableBalancePaise, { masked: hidden })}
                        </div>
                        <div className="text-[11px] text-[var(--sng-danger)] font-semibold">To Pay</div>
                      </>
                    ) : (
                      <span className="text-[13px] font-semibold text-[var(--sng-text-secondary)]">Settled</span>
                    )}
                  </div>
                </SngCard>
              ))}
            </div>
          )}

          <div
            className={`lg:hidden fixed bottom-[86px] left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[440px] z-30 sng-fab-glide ${
              chromeVisible ? '' : 'sng-fab-glide-down'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="sng-primary-btn w-full flex items-center justify-center gap-2 text-[15.5px] cursor-pointer"
            >
              <Plus size={20} /> Add customer / supplier
            </button>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {groups.map(([grp, cnt]) => (
            <SngCard key={grp} className="flex items-center justify-between">
              <div>
                <div className="text-[15.5px] font-bold">{grp}</div>
                <div className="text-[12.5px] text-[var(--sng-text-secondary)]">{cnt} parties</div>
              </div>
              <SngStatusPill text="Group" variant="blue" />
            </SngCard>
          ))}
        </div>
      )}

      {/* Party Ledger Modal */}
      {activeParty && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          onClick={() => setSelectedParty(null)}
        >
          <div
            className="w-full max-w-[500px] max-h-[90dvh] rounded-t-[24px] sm:rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-4 shadow-2xl overflow-y-auto sng-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[19px] font-bold">{activeParty.name}</h3>
                <p className="text-[13px] text-[var(--sng-text-secondary)]">
                  {activeParty.phone || 'Walk-in'} · {activeParty.partyType}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedParty(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="p-3.5 rounded-[16px] bg-[var(--sng-highlight-end)] border border-[var(--sng-highlight-border)] flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-[12px] font-semibold text-[var(--sng-text-secondary)]">
                  {activeParty.partyType === 'SUPPLIER' ? 'Payable Balance' : 'Receivable Balance'}
                </div>
                <div className="text-[24px] font-bold text-[var(--sng-primary)] tabular-nums">
                  {formatPaise(
                    activeParty.partyType === 'SUPPLIER'
                      ? activeParty.payableBalancePaise
                      : activeParty.creditBalancePaise
                  )}
                </div>
              </div>
              {activeParty.phone && (
                <button
                  type="button"
                  onClick={() => {
                    const bal = formatPaise(activeParty.creditBalancePaise);
                    const msg = `Namaste ${activeParty.name}, gentle reminder from ${state.shop.name} for your pending balance of ${bal}. Pay via UPI: ${state.shop.upiId}`;
                    window.open(`https://wa.me/${activeParty.phone.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
                  }}
                  className="px-3.5 py-2 rounded-full bg-[#16A34A] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare size={14} /> WhatsApp Reminder
                </button>
              )}
            </div>

            {/* Record Payment */}
            <div className="p-3.5 rounded-[16px] border border-[var(--sng-border)] space-y-2.5">
              <div className="text-[13.5px] font-bold">Record Payment (Money In / Out)</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Amount (₹)"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[14px] bg-[var(--sng-surface)]"
                />
                <input
                  type="text"
                  placeholder="Note (UPI / Cash)"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[14px] bg-[var(--sng-surface)]"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const amt = rupeesToPaise(payAmount);
                    if (amt > 0) {
                      recordPartyPayment(activeParty.id, amt, 'COLLECTION', payNote);
                      setPayAmount('');
                      setPayNote('');
                    }
                  }}
                  className="flex-1 min-h-[42px] rounded-full bg-[var(--sng-primary)] text-white text-[13.5px] font-bold cursor-pointer"
                >
                  {activeParty.partyType === 'SUPPLIER' ? 'Record Paid Out' : 'Record Money Received'}
                </button>
              </div>
            </div>

            {/* Ledger Entries */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              <div className="text-[12.5px] font-bold text-[var(--sng-text-secondary)]">Ledger Timeline</div>
              {state.creditEntries
                .filter((e) => e.customerId === activeParty.id)
                .map((entry) => (
                  <div key={entry.id} className="p-2.5 rounded-xl bg-[var(--sng-surface-muted)] flex items-center justify-between text-[13px]">
                    <div>
                      <div className="font-semibold">{entry.note}</div>
                      <div className="text-[11.5px] text-[var(--sng-text-secondary)]">{formatDateTime(entry.createdAt)}</div>
                    </div>
                    <span
                      className={`font-bold tabular-nums ${
                        entry.type === 'COLLECTION' ? 'text-[var(--sng-growth-green)]' : 'text-[var(--sng-danger)]'
                      }`}
                    >
                      {entry.type === 'COLLECTION' ? '−' : '+'} {formatPaise(entry.amountPaise)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Party Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={handleSaveParty}
            className="w-full max-w-[440px] rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold">Add Customer / Supplier</h3>
              <button type="button" onClick={() => setShowAddModal(false)}><X size={18} /></button>
            </div>
            <div className="flex gap-2">
              {(['CUSTOMER', 'SUPPLIER'] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPartyType(pt)}
                  className={`flex-1 py-2 rounded-full text-[13px] font-bold border cursor-pointer ${
                    partyType === pt
                      ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-primary)] text-[var(--sng-primary)]'
                      : 'border-[var(--sng-border)]'
                  }`}
                >
                  {pt}
                </button>
              ))}
            </div>
            <input required placeholder="Full / Business Name *" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14px] bg-[var(--sng-surface)]" />
            <input placeholder="Phone (+91...)" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14px] bg-[var(--sng-surface)]" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Group (Regular / VIP)" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[14px] bg-[var(--sng-surface)]" />
              <input placeholder="GSTIN (Optional)" value={gstin} onChange={(e) => setGstin(e.target.value)} className="rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[14px] bg-[var(--sng-surface)]" />
            </div>
            <input placeholder="Billing Address" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2 text-[14px] bg-[var(--sng-surface)]" />
            <button type="submit" className="sng-primary-btn w-full text-[15px] cursor-pointer">
              Save Party
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
