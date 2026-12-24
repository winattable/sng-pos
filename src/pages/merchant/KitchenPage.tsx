import React, { useEffect, useState } from 'react';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import type { KotEntity } from '../../types/sng';
import { SngStatusPill } from '../../components/SngComponents';
import { SngChefHatIcon } from '../../components/SngIcons';

const COLUMNS: { status: KotEntity['status']; title: string; accent: string; next: string }[] = [
  { status: 'NEW', title: 'New', accent: 'var(--sng-danger)', next: 'Start Cooking' },
  { status: 'COOKING', title: 'Preparing', accent: 'var(--sng-warning)', next: 'Mark Ready' },
  { status: 'READY', title: 'Ready', accent: 'var(--sng-growth-green)', next: 'Served' },
];

export const KitchenPage: React.FC = () => {
  const { state, advanceKotStatus } = useSng();
  const [, setTick] = useState(0);
  const [chime, setChime] = useState(true);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, []);

  const elapsed = (ms: number) => Math.max(0, Math.round((Date.now() - ms) / 60000));

  return (
    <div className="space-y-4 sng-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SngChefHatIcon size={24} />
          <h1 className="text-[22px] font-bold tracking-[-0.3px]">Kitchen Display (KOT)</h1>
        </div>
        <button
          type="button"
          onClick={() => setChime((c) => !c)}
          className="min-h-[42px] px-4 rounded-full bg-[var(--sng-surface-muted)] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          {chime ? <Volume2 size={16} /> : <VolumeX size={16} />} Chime {chime ? 'On' : 'Off'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COLUMNS.map((col) => {
          const kots = state.kots.filter((k) => k.status === col.status);
          return (
            <div key={col.status} className="rounded-[20px] bg-[var(--sng-surface-muted)] p-3 space-y-3 min-h-[240px]">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.accent }} />
                  <span className="text-[16px] font-bold">{col.title}</span>
                </div>
                <SngStatusPill text={`${kots.length}`} variant="muted" />
              </div>
              {kots.map((k) => {
                const mins = elapsed(k.createdAt);
                return (
                  <div key={k.id} className="sng-card p-3.5 space-y-2.5" style={{ borderLeft: `4px solid ${col.accent}` }}>
                    <div className="flex items-center justify-between">
                      <span className="text-[16px] font-bold">KOT #{k.kotNumber} · {k.tableLabel}</span>
                      <SngStatusPill text={`${mins}m`} variant={mins > 15 ? 'red' : 'muted'} />
                    </div>
                    <div className="space-y-1">
                      {k.items.map((it, idx) => (
                        <div key={idx} className="text-[15px]">
                          <span className="font-bold">{it.quantity}×</span> {it.itemName}
                          {it.notes && <div className="text-[12.5px] text-[var(--sng-warning)] italic">↳ {it.notes}</div>}
                        </div>
                      ))}
                    </div>
                    <div className="text-[11.5px] text-[var(--sng-text-secondary)]">Captain: {k.captainName}</div>
                    <button
                      type="button"
                      onClick={() => advanceKotStatus(k.id)}
                      className="w-full min-h-[44px] rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {col.next} <ArrowRight size={16} />
                    </button>
                  </div>
                );
              })}
              {kots.length === 0 && (
                <div className="text-center text-[13px] text-[var(--sng-text-secondary)] py-8">No tickets</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
