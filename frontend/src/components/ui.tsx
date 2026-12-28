import React, { useEffect } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { useUiStore } from '../store/uiStore';

// ─── BUTTON (RaseedPrimaryButton / RaseedOutlinedButton) ─────────────────────

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold sng-transition sng-press select-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap';
  const sizes = {
    sm: 'h-9 px-3.5 text-[13px] rounded-[14px]',
    md: 'h-11 px-4 text-[14px] rounded-[16px]',
    lg: 'h-[52px] px-5 text-[15px] rounded-[18px]',
  };
  const variants = {
    primary:
      'bg-[var(--primary)] text-white hover:bg-[var(--primary-deep)] border border-transparent shadow-[0_4px_14px_rgba(21,96,224,0.22)]',
    secondary:
      'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--highlight-border)] hover:bg-[var(--primary-soft)]/35 border border-[var(--border-subtle)]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] border border-transparent',
    danger:
      'bg-[var(--danger-soft)] text-[var(--danger)] hover:opacity-90 border border-transparent',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

// ─── INPUT & SELECT (16px Soft Rounded) ──────────────────────────────────────

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helper?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helper, className = '', id, ...rest }, ref) => {
    const inputId = id || (label ? `inp_${label.toLowerCase().replace(/\W+/g, '_')}` : undefined);
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-[12.5px] font-semibold text-[var(--text-secondary)]"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`h-11 px-3.5 rounded-[16px] bg-[var(--bg-surface)] text-[var(--text-primary)] border ${
            error ? 'border-[var(--danger)]' : 'border-[var(--border-subtle)]'
          } text-[14px] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none sng-transition ${className}`}
          {...rest}
        />
        {error && <span className="text-[12px] font-medium text-[var(--danger)]">{error}</span>}
        {!error && helper && (
          <span className="text-[12px] text-[var(--text-secondary)]">{helper}</span>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export function Select({ label, error, className = '', id, children, ...rest }: SelectProps) {
  const selectId = id || (label ? `sel_${label.toLowerCase().replace(/\W+/g, '_')}` : undefined);
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-[12.5px] font-semibold text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`h-11 px-3.5 rounded-[16px] bg-[var(--bg-surface)] text-[var(--text-primary)] border ${
          error ? 'border-[var(--danger)]' : 'border-[var(--border-subtle)]'
        } text-[14px] focus:border-[var(--primary)] focus:outline-none sng-transition ${className}`}
        {...rest}
      >
        {children}
      </select>
      {error && <span className="text-[12px] font-medium text-[var(--danger)]">{error}</span>}
    </div>
  );
}

// ─── SEARCH FIELD (RaseedSearchField) ────────────────────────────────────────

export const SearchField = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className = '', ...rest }, ref) => (
  <div className={`relative ${className}`}>
    <Search
      size={16}
      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] pointer-events-none"
    />
    <input
      ref={ref}
      className="w-full h-11 pl-10 pr-4 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none sng-transition"
      {...rest}
    />
  </div>
));
SearchField.displayName = 'SearchField';

// ─── STATUS PILL / BADGE (999px) ─────────────────────────────────────────────

export function Badge({
  tone = 'neutral',
  children,
  className = '',
}: {
  tone?: 'neutral' | 'accent' | 'positive' | 'warning' | 'danger';
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    neutral: 'bg-[var(--bg-muted)] text-[var(--text-secondary)]',
    accent: 'bg-[var(--primary-soft)] text-[var(--primary-chip-text)]',
    positive: 'bg-[var(--growth-green-soft)] text-[var(--success)]',
    warning: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    danger: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] leading-[1.2] font-semibold whitespace-nowrap ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

// ─── FILTER PILL (RaseedFilterPill) ──────────────────────────────────────────

export function FilterPill({
  active,
  onClick,
  children,
  className = '',
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap sng-transition sng-press cursor-pointer ${
        active
          ? 'bg-[var(--primary-soft)] border-[var(--highlight-border)] text-[var(--primary-chip-text)]'
          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--highlight-border)]'
      } ${className}`}
    >
      {children}
    </button>
  );
}

// ─── SEGMENTED TABS (RaseedSegmentedTabs) ────────────────────────────────────

export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  className = '',
}: {
  tabs: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex items-center gap-1 p-1 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--card-shadow)] overflow-x-auto max-w-full ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            className={`h-9 px-4 rounded-[12px] text-[13.5px] whitespace-nowrap sng-transition cursor-pointer border ${
              active
                ? 'bg-[var(--primary-soft)] border-[var(--highlight-border)] text-[var(--primary)] font-bold'
                : 'bg-transparent border-transparent text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── HEADER ACTION PILL ──────────────────────────────────────────────────────

export function HeaderActionPill({
  onClick,
  children,
  className = '',
}: {
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--bg-muted)] hover:bg-[var(--primary-soft)] text-[13px] font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] sng-transition sng-press cursor-pointer whitespace-nowrap ${className}`}
    >
      {children}
    </button>
  );
}

// ─── CARDS (RaseedCard, RaseedHighlightCard, RaseedPillServiceCard) ──────────

export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`sng-card ${className}`}>{children}</div>;
}

export function HighlightCard({
  children,
  className = '',
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`sng-highlight-card text-left sng-transition sng-press cursor-pointer ${className}`}
      >
        {children}
      </button>
    );
  }
  return <div className={`sng-highlight-card ${className}`}>{children}</div>;
}

export function PillServiceCard({
  icon,
  iconBg = 'bg-[var(--bg-muted)] text-[var(--primary)]',
  title,
  subtitle,
  trailing,
  onClick,
  className = '',
}: {
  icon: React.ReactNode;
  iconBg?: string;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full sng-pill-service rounded-full px-4 py-3 flex items-center justify-between gap-3 text-left sng-transition ${
        onClick ? 'hover:border-[var(--highlight-border)] sng-press cursor-pointer' : ''
      } ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-[38px] h-[38px] rounded-full flex items-center justify-center shrink-0 ${iconBg}`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="font-display text-[15.5px] font-bold text-[var(--text-primary)] truncate leading-snug">
            {title}
          </div>
          {subtitle && (
            <div className="text-[13px] text-[var(--text-secondary)] truncate">{subtitle}</div>
          )}
        </div>
      </div>
      <div className="shrink-0 flex items-center gap-2">
        {trailing ?? <ChevronRight size={18} className="text-[var(--text-secondary)]" />}
      </div>
    </Tag>
  );
}

// ─── DRAWER (RIGHT SLIDE-OVER) ───────────────────────────────────────────────

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  widthClass = 'max-w-[440px]',
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full ${widthClass} h-full bg-[var(--bg-surface)] sm:rounded-l-[24px] border-l border-[var(--border-subtle)] flex flex-col overflow-hidden shadow-2xl`}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-[var(--text-primary)] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[13px] text-[var(--text-secondary)] truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close drawer"
            className="w-9 h-9 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── MODAL ───────────────────────────────────────────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  maxWidth = 'max-w-[520px]',
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/40">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full ${maxWidth} max-h-[92dvh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[24px] flex flex-col overflow-hidden shadow-2xl`}
      >
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
          <h2 className="font-display text-[16.5px] sm:text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)] truncate">
            {title}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={17} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">{children}</div>
        {footer && (
          <div className="px-4 sm:px-6 py-3.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-2 shrink-0 bg-[var(--bg-surface)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── EMPTY STATE (Raseed EmptyStateCard) ─────────────────────────────────────

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="p-4">
      <div className="rounded-[16px] bg-[var(--bg-muted)] py-10 px-6 flex flex-col items-center justify-center text-center">
        <div className="w-12 h-12 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center justify-center mb-3">
          {icon}
        </div>
        <div className="font-display text-[16px] font-bold text-[var(--text-primary)]">{title}</div>
        <div className="text-[13.5px] text-[var(--text-secondary)] mt-1 max-w-sm">
          {description}
        </div>
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}

// ─── SKELETON ROWS ───────────────────────────────────────────────────────────

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-[48px] px-4 flex items-center gap-4">
          <div className="h-3.5 w-36 rounded-full bg-[var(--bg-muted)]" />
          <div className="h-3.5 w-24 rounded-full bg-[var(--bg-muted)]" />
          <div className="h-3.5 w-20 rounded-full bg-[var(--bg-muted)] ml-auto" />
        </div>
      ))}
    </div>
  );
}

// ─── TOAST HOST ──────────────────────────────────────────────────────────────

export function ToastHost() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto bg-[var(--bg-surface)] border border-[var(--highlight-border)] rounded-[16px] px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-[13.5px] font-medium text-[var(--text-primary)]"
        >
          <span className="flex-1">{t.message}</span>
          {t.onUndo && (
            <button
              onClick={() => {
                t.onUndo?.();
                dismiss(t.id);
              }}
              className="text-[13px] font-bold text-[var(--primary)] hover:underline cursor-pointer"
            >
              {t.undoLabel || 'Undo'}
            </button>
          )}
          <button
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

// ─── PAGE HEADER ─────────────────────────────────────────────────────────────

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div>
        <h1 className="font-display text-[22px] sm:text-[24px] leading-[1.25] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13.5px] text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}
