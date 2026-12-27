import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useUiStore } from '../store/uiStore';

// ─── BUTTON ──────────────────────────────────────────────────────────────────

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
    'inline-flex items-center justify-center gap-1.5 font-medium rounded-[6px] sng-transition select-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const sizes = {
    sm: 'h-8 px-2.5 text-[12.5px]',
    md: 'h-9 px-3.5 text-[13.5px]',
    lg: 'h-11 px-4 text-[14px]',
  };
  const variants = {
    primary:
      'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] border border-transparent',
    secondary:
      'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-[var(--border-default)]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] border border-transparent',
    danger:
      'bg-[var(--danger-bg)] text-[var(--danger-fg)] hover:opacity-90 border border-[var(--border-default)]',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

// ─── INPUT & SELECT ──────────────────────────────────────────────────────────

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helper?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helper, className = '', id, ...rest }, ref) => {
    const inputId = id || (label ? `inp_${label.toLowerCase().replace(/\W+/g, '_')}` : undefined);
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label
            htmlFor={inputId}
            className="text-[12px] font-medium text-[var(--text-secondary)]"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`h-9 px-3 rounded-[6px] bg-[var(--bg-surface)] text-[var(--text-primary)] border ${
            error ? 'border-[var(--danger-fg)]' : 'border-[var(--border-default)]'
          } text-[13.5px] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none sng-transition ${className}`}
          {...rest}
        />
        {error && <span className="text-[11.5px] text-[var(--danger-fg)]">{error}</span>}
        {!error && helper && (
          <span className="text-[11.5px] text-[var(--text-muted)]">{helper}</span>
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
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={selectId} className="text-[12px] font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`h-9 px-2.5 rounded-[6px] bg-[var(--bg-surface)] text-[var(--text-primary)] border ${
          error ? 'border-[var(--danger-fg)]' : 'border-[var(--border-default)]'
        } text-[13.5px] focus:border-[var(--accent)] focus:outline-none sng-transition ${className}`}
        {...rest}
      >
        {children}
      </select>
      {error && <span className="text-[11.5px] text-[var(--danger-fg)]">{error}</span>}
    </div>
  );
}

// ─── BADGE ───────────────────────────────────────────────────────────────────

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
    neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
    accent: 'bg-[var(--accent-soft)] text-[var(--accent)]',
    positive: 'bg-[var(--positive-bg)] text-[var(--positive-fg)]',
    warning: 'bg-[var(--warning-bg)] text-[var(--warning-fg)]',
    danger: 'bg-[var(--danger-bg)] text-[var(--danger-fg)]',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11.5px] font-medium whitespace-nowrap ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

// ─── FLAT PANEL (MAX 1 BORDER BOUNDARY) ──────────────────────────────────────

export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] ${className}`}
    >
      {children}
    </div>
  );
}

// ─── DRAWER (420px RIGHT SLIDE-OVER) ─────────────────────────────────────────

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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/35">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full ${widthClass} h-full bg-[var(--bg-surface)] border-l border-[var(--border-default)] flex flex-col`}
      >
        <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[12px] text-[var(--text-secondary)] truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="px-5 py-3 border-t border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center justify-end gap-2">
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full ${maxWidth} max-h-[90vh] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[12px] flex flex-col overflow-hidden`}
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
          <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="px-5 py-3 border-t border-[var(--border-default)] flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── EMPTY STATE ─────────────────────────────────────────────────────────────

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
    <div className="py-12 px-6 flex flex-col items-center justify-center text-center">
      <div className="w-10 h-10 rounded-[8px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center mb-3">
        {icon}
      </div>
      <div className="text-[14px] font-medium text-[var(--text-primary)]">{title}</div>
      <div className="text-[13px] text-[var(--text-secondary)] mt-1 max-w-sm">{description}</div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ─── SKELETON ROWS ───────────────────────────────────────────────────────────

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[var(--border-default)]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-[44px] px-4 flex items-center gap-4">
          <div className="h-3 w-36 rounded bg-[var(--bg-subtle)]" />
          <div className="h-3 w-24 rounded bg-[var(--bg-subtle)]" />
          <div className="h-3 w-20 rounded bg-[var(--bg-subtle)] ml-auto" />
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
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[8px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-[13px] text-[var(--text-primary)]"
        >
          <span className="flex-1">{t.message}</span>
          {t.onUndo && (
            <button
              onClick={() => {
                t.onUndo?.();
                dismiss(t.id);
              }}
              className="text-[12px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              {t.undoLabel || 'Undo'}
            </button>
          )}
          <button
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X size={14} />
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
        <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}
