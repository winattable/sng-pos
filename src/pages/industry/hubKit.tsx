import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, type BusinessTypeCode } from '../../types/sng';
import type { IndustrySettings } from '../../types/industry';
import { computeGrossTax, newUuid } from '../../utils/money';
import { formatPaise } from '../../utils/money';

export function useHubSettings(type: BusinessTypeCode) {
  const { state, updateIndustrySettings } = useSng();
  const settings: IndustrySettings | undefined = state.industrySettings[type];
  return {
    settings,
    update: (patch: Partial<IndustrySettings>) => updateIndustrySettings(type, patch),
    toggles: settings?.toggles ?? {},
    numbers: settings?.numbers ?? {},
    strings: settings?.strings ?? {},
  };
}

export interface QuickBillInput {
  itemId?: string;
  itemName: string;
  unitPricePaise: number;
  quantity?: number;
  gstRateBps?: number;
  discountPaise?: number;
  customerId?: string | null;
  customerName?: string;
  paymentMethod?: 'CASH' | 'UPI' | 'CARD' | 'CREDIT';
  referenceNote?: string;
}

/** Shared billing entry point for all industry hubs (PRD section 9). */
export function useQuickBill() {
  const { state, createBill } = useSng();
  return (input: QuickBillInput) => {
    const meta = BUSINESS_TYPES[state.shop.businessType];
    const series = state.industrySettings[state.shop.businessType]?.invoiceSeries || meta.invoiceSeries;
    const qty = input.quantity ?? 1;
    const gstBps = state.shop.isGstRegistered ? input.gstRateBps ?? 0 : 0;
    const gross = Math.round(input.unitPricePaise * qty);
    const discountPaise = Math.min(gross, Math.max(0, Math.round(input.discountPaise ?? 0)));
    const calc = computeGrossTax(gross - discountPaise, gstBps, false);
    const paymentMethod = input.paymentMethod ?? 'CASH';
    const customer = input.customerId ? state.customers.find((c) => c.id === input.customerId) : undefined;
    const customerName =
      input.customerName?.trim() || customer?.name || (paymentMethod === 'CREDIT' ? 'Credit Customer' : 'Cash Sale');
    const cgstPaise = Math.floor(calc.taxPaise / 2);
    return createBill({
      customerId: customer?.id ?? null,
      customerName,
      orderType: 'COUNTER',
      lines: [
        {
          itemId: input.itemId || `hub-${newUuid()}`,
          itemName: input.itemName,
          quantity: qty,
          unitPricePaise: input.unitPricePaise,
          gstRateBasisPoints: gstBps,
          taxPaise: calc.taxPaise,
          lineTotalPaise: calc.lineTotalPaise,
        },
      ],
      subtotalPaise: calc.basePaise,
      discountPaise,
      cgstPaise,
      sgstPaise: calc.taxPaise - cgstPaise,
      roundOffPaise: 0,
      totalPaise: calc.lineTotalPaise,
      paymentMethod,
      tenderedPaise: calc.lineTotalPaise,
      referenceNote: input.referenceNote || `${meta.shortLabel} sale`,
      invoiceSeries: series,
    });
  };
}

export const HubTabs: React.FC<{
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (key: string) => void;
}> = ({ tabs, active, onChange }) => (
  <div className="flex gap-2 overflow-x-auto pb-1 sng-no-scrollbar">
    {tabs.map((t) => (
      <button
        key={t.key}
        type="button"
        onClick={() => onChange(t.key)}
        className={`shrink-0 min-h-[40px] px-4 rounded-full text-[13px] font-semibold cursor-pointer border ${
          active === t.key
            ? 'bg-[var(--sng-primary)] text-white border-[var(--sng-primary)]'
            : 'bg-[var(--sng-surface)] text-[var(--sng-text-primary)] border-[var(--sng-border)]'
        }`}
      >
        {t.label}
      </button>
    ))}
  </div>
);

export const Kpi: React.FC<{ label: string; value: string; alert?: boolean; sub?: string }> = ({
  label,
  value,
  alert,
  sub,
}) => (
  <div className={`sng-card p-3.5 min-w-0 ${alert ? '!border-[var(--sng-warning)]/40' : ''}`}>
    <div className="text-[12px] font-semibold text-[var(--sng-text-secondary)] leading-tight">{label}</div>
    <div
      className={`mt-1 text-[19px] font-bold tabular-nums truncate ${
        alert ? 'text-[var(--sng-warning)]' : 'text-[var(--sng-text-primary)]'
      }`}
    >
      {value}
    </div>
    {sub && <div className="text-[11.5px] text-[var(--sng-text-secondary)] truncate">{sub}</div>}
  </div>
);

export const HubCard: React.FC<{ title?: string; children: React.ReactNode; className?: string }> = ({
  title,
  children,
  className = '',
}) => (
  <div className={`sng-card p-4 min-w-0 ${className}`}>
    {title && <div className="text-[15px] font-bold mb-3">{title}</div>}
    {children}
  </div>
);

export const inputCls =
  'w-full min-h-[42px] rounded-xl border border-[var(--sng-border)] bg-[var(--sng-surface)] px-3 text-[13.5px] outline-none focus:border-[var(--sng-primary)]';

export const Field: React.FC<{ label: string; children: React.ReactNode; className?: string }> = ({
  label,
  children,
  className = '',
}) => (
  <label className={`block min-w-0 ${className}`}>
    <span className="block text-[12px] font-semibold text-[var(--sng-text-secondary)] mb-1">{label}</span>
    {children}
  </label>
);

export const Toggle: React.FC<{ checked: boolean; onChange: (next: boolean) => void; label: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    aria-pressed={checked}
    className={`min-h-[42px] px-3.5 rounded-full border text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-2 ${
      checked
        ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-primary)] text-[var(--sng-primary)]'
        : 'bg-[var(--sng-surface)] border-[var(--sng-border)] text-[var(--sng-text-secondary)]'
    }`}
  >
    <span className={`w-2 h-2 rounded-full ${checked ? 'bg-[var(--sng-primary)]' : 'bg-[var(--sng-text-secondary)]/50'}`} />
    {label}
  </button>
);

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-[560px] max-h-[92vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[17px] font-bold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const AddButton: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="min-h-[42px] px-4 rounded-full bg-[var(--sng-primary)] text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
  >
    <Plus size={16} /> {label}
  </button>
);

export const Row: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`rounded-[16px] border border-[var(--sng-border)] bg-[var(--sng-surface)] p-3.5 min-w-0 ${className}`}>
    {children}
  </div>
);

export const EmptyNote: React.FC<{ text: string }> = ({ text }) => (
  <div className="rounded-[16px] border border-dashed border-[var(--sng-border)] p-6 text-center text-[13px] text-[var(--sng-text-secondary)]">
    {text}
  </div>
);

/** Simple inline notice. kind = 'error' shows red, else green. */
export const Toast: React.FC<{ message: string | null; kind?: 'info' | 'error' }> = ({ message, kind = 'info' }) => {
  if (!message) return null;
  return (
    <div
      role="status"
      className={`rounded-xl px-3.5 py-2.5 text-[13px] font-semibold ${
        kind === 'error'
          ? 'bg-[var(--sng-danger-soft)] text-[var(--sng-danger)]'
          : 'bg-[var(--sng-success-soft)] text-[var(--sng-success)]'
      }`}
    >
      {message}
    </div>
  );
};

export function useToast(): [React.ReactNode, (msg: string, kind?: 'info' | 'error', ms?: number) => void] {
  const [toast, setToast] = useState<{ msg: string; kind: 'info' | 'error' } | null>(null);
  const show = (msg: string, kind: 'info' | 'error' = 'info', ms = 3000) => {
    setToast({ msg, kind });
    window.setTimeout(() => setToast((cur) => (cur && cur.msg === msg ? null : cur)), ms);
  };
  const node = <Toast message={toast?.msg ?? null} kind={toast?.kind} />;
  return [node, show];
}

export function dateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateInput(value: string, fallbackMs = Date.now()): number {
  if (!value) return fallbackMs;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : fallbackMs;
}

export function todayInput(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function moneyText(paise: number): string {
  return formatPaise(paise);
}
