import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Receipt, Send, Users } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import type { DiningTableEntity } from '../../types/sng';
import { SngCard, SngFilterPill, SngStatusPill } from '../../components/SngComponents';
import { SngChefHatIcon, SngTablesIcon } from '../../components/SngIcons';

const STATUS_STYLE: Record<DiningTableEntity['status'], { label: string; cls: string; pill: 'muted' | 'blue' | 'amber' | 'green' }> = {
  FREE: { label: 'Available', cls: 'bg-[var(--sng-surface)] border-[var(--sng-border)]', pill: 'muted' },
  RUNNING: { label: 'Occupied', cls: 'bg-[var(--sng-highlight-start)] border-[var(--sng-highlight-border)]', pill: 'blue' },
  BILL_PRINTED: { label: 'Bill Printed', cls: 'bg-[var(--sng-warning-soft)] border-[#FCD34D]', pill: 'amber' },
  RESERVED: { label: 'Reserved', cls: 'bg-[var(--sng-success-soft)] border-[#86EFAC]', pill: 'green' },
};

export const TablesPage: React.FC = () => {
  const { state, updateTableStatus } = useSng();
  const navigate = useNavigate();
  const [area, setArea] = useState<string>('ALL');
  const [selected, setSelected] = useState<DiningTableEntity | null>(null);

  const tables = useMemo(
    () => state.tables.filter((t) => area === 'ALL' || t.diningAreaId === area),
    [state.tables, area]
  );

  const elapsedMin = (ms: number) => Math.max(1, Math.round((Date.now() - ms) / 60000));
  const active = selected ? state.tables.find((t) => t.id === selected.id) : null;

  return (
    <div className="space-y-4 sng-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SngTablesIcon size={24} />
          <h1 className="text-[22px] font-bold tracking-[-0.3px]">Tables &amp; Floor</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/kitchen')}
          className="min-h-[42px] px-4 rounded-full bg-[var(--sng-surface)] border border-[var(--sng-border)] text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <SngChefHatIcon size={18} /> Kitchen KOT
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <SngFilterPill label="All Areas" selected={area === 'ALL'} onClick={() => setArea('ALL')} />
        {state.diningAreas.map((a) => (
          <SngFilterPill key={a.id} label={a.name} selected={area === a.id} onClick={() => setArea(a.id)} />
        ))}
      </div>

      <div className="flex flex-wrap gap-2 text-[12px]">
        {Object.entries(STATUS_STYLE).map(([k, v]) => (
          <SngStatusPill key={k} text={`${v.label} (${state.tables.filter((t) => t.status === k).length})`} variant={v.pill} />
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {tables.map((t) => {
          const st = STATUS_STYLE[t.status];
          const kot = state.kots.find((k) => k.orderId === t.activeOrderId);
          const runningPaise = kot
            ? kot.items.reduce((acc, it) => {
                const item = state.items.find((i) => i.name === it.itemName);
                return acc + (item?.pricePaise || 0) * it.quantity;
              }, 0)
            : 0;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelected(t)}
              className={`rounded-[20px] border p-4 min-h-[128px] text-left flex flex-col justify-between shadow-[0_4px_16px_var(--sng-card-shadow)] cursor-pointer active:scale-[0.98] transition-transform ${st.cls}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[22px] font-bold">{t.label}</span>
                <span className="text-[12px] text-[var(--sng-text-secondary)] inline-flex items-center gap-1">
                  <Users size={13} /> {t.seats}
                </span>
              </div>
              <div className="space-y-1">
                <SngStatusPill text={st.label} variant={st.pill} />
                {t.status !== 'FREE' && t.status !== 'RESERVED' && (
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="inline-flex items-center gap-1 text-[var(--sng-text-secondary)]">
                      <Clock size={12} /> {elapsedMin(t.updatedAt)}m
                    </span>
                    <span className="font-bold tabular-nums">₹{(runningPaise / 100).toFixed(0)}</span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {active && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4" onClick={() => setSelected(null)}>
          <div className="w-full max-w-[420px] rounded-t-[24px] sm:rounded-[24px] bg-[var(--sng-surface)] p-5 space-y-3 sng-fade-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-[19px] font-bold">Table {active.label} · {STATUS_STYLE[active.status].label}</h3>
            <div className="grid grid-cols-1 gap-2">
              <button type="button" onClick={() => navigate(`/billing/new?tableId=${active.id}`)} className="sng-primary-btn w-full inline-flex items-center justify-center gap-2 cursor-pointer">
                <Send size={17} /> Open Order / Add Items &amp; KOT
              </button>
              {active.status === 'RUNNING' && (
                <button type="button" onClick={() => { updateTableStatus(active.id, 'BILL_PRINTED'); setSelected(null); }} className="min-h-[46px] rounded-full border border-[var(--sng-border)] font-semibold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer">
                  <Receipt size={16} /> Mark Bill Printed
                </button>
              )}
              {active.status !== 'FREE' && (
                <button type="button" onClick={() => { updateTableStatus(active.id, 'FREE'); setSelected(null); }} className="min-h-[46px] rounded-full bg-[var(--sng-surface-muted)] font-semibold text-[14px] cursor-pointer">
                  Free Table
                </button>
              )}
              {active.status === 'FREE' && (
                <button type="button" onClick={() => { updateTableStatus(active.id, 'RESERVED'); setSelected(null); }} className="min-h-[46px] rounded-full bg-[var(--sng-surface-muted)] font-semibold text-[14px] cursor-pointer">
                  Mark Reserved
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {tables.length === 0 && <SngCard>No tables in this area.</SngCard>}
    </div>
  );
};
