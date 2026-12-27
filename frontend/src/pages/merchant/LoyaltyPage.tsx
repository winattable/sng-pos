import React, { useMemo, useState } from 'react';
import { Award, Gift, Minus, Plus, Search } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, hasPerm } from '../../types/sng';
import { formatDateTime, formatPaise, rupeesToPaise } from '../../utils/money';
import { EmptyNote, Field, HubCard, Kpi, Row, Toggle, inputCls, useToast } from '../industry/hubKit';

export const LoyaltyPage: React.FC = () => {
  const { state, currentUser, updateLoyaltySettings, addLoyaltyPoints } = useSng();
  const [toastNode, showToast] = useToast();
  const canEditRules = currentUser.role === 'OWNER' || hasPerm(currentUser, 'manageSettings');

  const [search, setSearch] = useState('');
  const [custId, setCustId] = useState('');
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [pointsInput, setPointsInput] = useState('25');
  const [noteInput, setNoteInput] = useState('');

  const rules = state.loyaltySettings;
  const activeMeta = BUSINESS_TYPES[state.shop.businessType];

  const memberBalances = useMemo(() => {
    const map = new Map<
      string,
      { key: string; customerId: string | null; name: string; phone: string; points: number; earned: number; redeemed: number }
    >();
    for (const tx of state.loyaltyTransactions) {
      const cleanPhone = tx.customerPhone.replace(/\D/g, '').slice(-10);
      const key = tx.customerId || cleanPhone || tx.customerName.trim().toLowerCase();
      const prev = map.get(key);
      if (prev) {
        prev.points += tx.pointsDelta;
        if (tx.pointsDelta > 0) prev.earned += tx.pointsDelta;
        else prev.redeemed += Math.abs(tx.pointsDelta);
      } else {
        map.set(key, {
          key,
          customerId: tx.customerId,
          name: tx.customerName,
          phone: tx.customerPhone,
          points: tx.pointsDelta,
          earned: tx.pointsDelta > 0 ? tx.pointsDelta : 0,
          redeemed: tx.pointsDelta < 0 ? Math.abs(tx.pointsDelta) : 0,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.points - a.points);
  }, [state.loyaltyTransactions]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return memberBalances;
    return memberBalances.filter((m) => m.name.toLowerCase().includes(q) || m.phone.includes(q));
  }, [memberBalances, search]);

  const totalActivePoints = memberBalances.reduce((s, m) => s + Math.max(0, m.points), 0);
  const totalLiabilityPaise = totalActivePoints * rules.redeemPaisePerPoint;

  const handleAdjust = (sign: 1 | -1) => {
    const selectedCust = state.customers.find((c) => c.id === custId);
    const name = selectedCust?.name || custName.trim();
    const phone = selectedCust?.phone || custPhone.trim();
    const pts = Math.max(1, Math.round(Number(pointsInput) || 0));
    if (!name) {
      showToast('Select a customer or enter a customer name.', 'error');
      return;
    }
    addLoyaltyPoints({
      customerId: selectedCust?.id ?? null,
      customerName: name,
      customerPhone: phone,
      pointsDelta: pts * sign,
      note: noteInput.trim() || (sign > 0 ? 'Bonus points added' : 'Points redeemed'),
    });
    setNoteInput('');
    showToast(`${sign > 0 ? 'Added' : 'Redeemed'} ${pts} points for ${name}`);
  };

  return (
    <div className="space-y-4 sng-fade-in">
      {toastNode}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.3px] inline-flex items-center gap-2">
            <Award size={22} className="text-[var(--sng-primary)]" />
            Loyalty Points
          </h1>
          <p className="text-[13px] text-[var(--sng-text-secondary)]">
            Works across all businesses · Active for {activeMeta.shortLabel}
          </p>
        </div>
        {canEditRules && (
          <Toggle
            checked={rules.enabled}
            onChange={(enabled) => updateLoyaltySettings({ enabled })}
            label={rules.enabled ? 'Program Active' : 'Program Paused'}
          />
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Active Points" value={`${totalActivePoints.toLocaleString('en-IN')} pts`} />
        <Kpi
          label="Reward Value"
          value={hasPerm(currentUser, 'viewSalesTotals') ? formatPaise(totalLiabilityPaise) : '••••'}
          sub={hasPerm(currentUser, 'viewSalesTotals') ? 'Redeemable balance' : 'Hidden by Owner'}
        />
        <Kpi label="Loyalty Members" value={String(memberBalances.length)} />
        <Kpi label="Earn Rate" value={`${rules.pointsPer100Inr} pts / ₹100`} sub={`1 pt = ${formatPaise(rules.redeemPaisePerPoint)}`} />
      </div>

      {/* Owner Rules Editor */}
      {canEditRules && (
        <HubCard title="Program Rules (Owner Controlled)">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Points Earned per ₹100 spent">
              <input
                type="number"
                min="0"
                className={inputCls}
                value={rules.pointsPer100Inr}
                onChange={(e) => updateLoyaltySettings({ pointsPer100Inr: Math.max(0, Number(e.target.value) || 0) })}
              />
            </Field>
            <Field label="Value of 1 Point (₹)">
              <input
                type="number"
                step="0.5"
                min="0"
                className={inputCls}
                value={rules.redeemPaisePerPoint / 100}
                onChange={(e) => updateLoyaltySettings({ redeemPaisePerPoint: Math.max(0, rupeesToPaise(e.target.value)) })}
              />
            </Field>
            <Field label="Minimum Points to Redeem">
              <input
                type="number"
                min="0"
                className={inputCls}
                value={rules.minRedeemPoints}
                onChange={(e) => updateLoyaltySettings({ minRedeemPoints: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
              />
            </Field>
          </div>
          <p className="text-[12px] text-[var(--sng-text-secondary)] mt-2.5">
            Points are awarded automatically on every named customer bill in Counter Billing &amp; Fashion POS, and can be redeemed right at checkout.
          </p>
        </HubCard>
      )}

      {/* Quick Earn / Redeem Form */}
      <HubCard title="Add or Redeem Customer Points">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            className={inputCls}
            value={custId}
            onChange={(e) => {
              setCustId(e.target.value);
              const c = state.customers.find((x) => x.id === e.target.value);
              if (c) {
                setCustName(c.name);
                setCustPhone(c.phone);
              }
            }}
          >
            <option value="">Select existing customer…</option>
            {state.customers
              .filter((c) => c.partyType === 'CUSTOMER')
              .map((c) => (
                <option key={c.id} value={c.id} className="text-[#111827]">
                  {c.name} {c.phone ? `(${c.phone})` : ''}
                </option>
              ))}
          </select>
          <input
            className={inputCls}
            placeholder="Or type customer name"
            value={custName}
            onChange={(e) => {
              setCustId('');
              setCustName(e.target.value);
            }}
          />
          <input
            className={inputCls}
            placeholder="Mobile number"
            value={custPhone}
            onChange={(e) => setCustPhone(e.target.value)}
          />
          <input
            type="number"
            min="1"
            className={inputCls}
            placeholder="Points"
            value={pointsInput}
            onChange={(e) => setPointsInput(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <input
            className={`${inputCls} flex-1 min-w-[200px]`}
            placeholder="Note (e.g. Birthday bonus, Festival reward)"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
          />
          <button
            type="button"
            onClick={() => handleAdjust(1)}
            className="min-h-[42px] px-4 rounded-full bg-[var(--sng-success-soft)] text-[var(--sng-success)] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} /> Add Points
          </button>
          <button
            type="button"
            onClick={() => handleAdjust(-1)}
            className="min-h-[42px] px-4 rounded-full bg-[var(--sng-warning-soft)] text-[var(--sng-warning)] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Minus size={15} /> Redeem
          </button>
        </div>
      </HubCard>

      {/* Members Leaderboard */}
      <HubCard title={`Customer Balances (${filteredMembers.length})`}>
        <div className="relative mb-3">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
          <input
            className={`${inputCls} !pl-9`}
            placeholder="Search customer name or mobile…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {filteredMembers.length === 0 ? (
          <EmptyNote text="No loyalty members yet. Create a bill with a customer or add points above." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredMembers.map((m) => (
              <Row key={m.key} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[14.5px] font-bold truncate inline-flex items-center gap-1.5">
                    <Gift size={14} className="text-[var(--sng-primary)] shrink-0" />
                    {m.name}
                  </div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    {m.phone || 'No phone'} · Earned {m.earned} · Used {m.redeemed}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[16px] font-bold text-[var(--sng-primary)] tabular-nums">{m.points} pts</div>
                  <div className="text-[11px] text-[var(--sng-text-secondary)]">
                    Worth {formatPaise(Math.max(0, m.points) * rules.redeemPaisePerPoint)}
                  </div>
                </div>
              </Row>
            ))}
          </div>
        )}
      </HubCard>

      {/* Recent Transactions */}
      <HubCard title={`Points Activity (${state.loyaltyTransactions.length})`}>
        {state.loyaltyTransactions.length === 0 ? (
          <EmptyNote text="No loyalty point activity recorded yet." />
        ) : (
          <div className="divide-y divide-[var(--sng-border)]">
            {state.loyaltyTransactions.slice(0, 30).map((t) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold truncate">{t.customerName}</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)] truncate">
                    {t.note} · {formatDateTime(t.createdAt)}
                  </div>
                </div>
                <span
                  className={`text-[14px] font-bold tabular-nums shrink-0 ${
                    t.pointsDelta >= 0 ? 'text-[var(--sng-success)]' : 'text-[var(--sng-warning)]'
                  }`}
                >
                  {t.pointsDelta >= 0 ? `+${t.pointsDelta}` : t.pointsDelta} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </HubCard>
    </div>
  );
};
