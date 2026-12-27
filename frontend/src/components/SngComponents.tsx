import React from 'react';
import { ChevronRight } from 'lucide-react';

export const SngWordmark: React.FC<{ className?: string; size?: 'sm' | 'md' | 'lg' }> = ({
  className = '',
  size = 'md',
}) => {
  const sizeCls =
    size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[28px]' : 'text-[24px] leading-[28px]';
  return (
    <span className={`font-wordmark select-none ${sizeCls} ${className}`}>
      SNG
    </span>
  );
};

export const SngCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className = '', onClick }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`sng-card w-full min-w-0 text-left p-4 overflow-hidden transition-transform duration-150 ${
        onClick ? 'cursor-pointer hover:border-[var(--sng-highlight-border)] active:scale-[0.99]' : ''
      } ${className}`}
    >
      {children}
    </Tag>
  );
};

export const SngHighlightCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className = '', onClick }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`sng-highlight-card w-full min-w-0 text-left p-4 overflow-hidden transition-transform duration-150 ${
        onClick ? 'cursor-pointer active:scale-[0.99]' : ''
      } ${className}`}
    >
      {children}
    </Tag>
  );
};

export const SngHeaderActionPill: React.FC<{
  text: string;
  icon: React.ReactNode;
  onClick: () => void;
}> = ({ text, icon, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="min-h-[44px] inline-flex items-center px-1 cursor-pointer group"
  >
    <span className="inline-flex items-center gap-[7px] rounded-full bg-[var(--sng-surface-muted)] px-[13px] py-[7px] text-[13.5px] font-medium italic text-[var(--sng-text-primary)] transition-transform duration-150 group-active:scale-95 border border-transparent hover:border-[var(--sng-border)]">
      <span>{text}</span>
      <span className="w-[17px] h-[17px] flex items-center justify-center">{icon}</span>
    </span>
  </button>
);

export const SngPillServiceCard: React.FC<{
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconCircleBg?: string;
  iconTint?: string;
  trailing?: React.ReactNode;
  expandedContent?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}> = ({
  title,
  subtitle,
  icon,
  iconCircleBg = 'var(--sng-surface-muted)',
  iconTint = 'var(--sng-primary)',
  trailing,
  expandedContent,
  onClick,
  className = '',
}) => {
  const radiusCls = expandedContent ? 'rounded-[26px]' : 'rounded-full';
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`sng-pill-service-card ${radiusCls} w-full min-h-[62px] px-4 py-[11px] flex flex-col gap-2.5 transition-transform duration-150 ${
        onClick ? 'cursor-pointer active:scale-[0.988]' : ''
      } ${className}`}
    >
      <div className="flex items-center gap-3 w-full">
        <div
          className="w-[38px] h-[38px] rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: iconCircleBg, color: iconTint }}
        >
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[15.5px] leading-[20px] font-bold tracking-[-0.2px] text-[var(--sng-text-primary)] truncate">
            {title}
          </div>
          <div className="text-[13px] leading-[17px] text-[var(--sng-text-secondary)] truncate">
            {subtitle}
          </div>
        </div>
        {trailing ?? <ChevronRight size={20} className="text-[var(--sng-text-secondary)] shrink-0" />}
      </div>
      {expandedContent && (
        <div className="pt-2 border-t border-[var(--sng-border)]/70">{expandedContent}</div>
      )}
    </div>
  );
};

export const SngStatusPill: React.FC<{
  text: string;
  variant?: 'blue' | 'green' | 'red' | 'amber' | 'muted' | 'primary';
  icon?: React.ReactNode;
  className?: string;
}> = ({ text, variant = 'blue', icon, className = '' }) => {
  const styles: Record<string, string> = {
    blue: 'bg-[var(--sng-soft-blue)] text-[var(--sng-chip-blue-text)]',
    green: 'bg-[var(--sng-success-soft)] text-[var(--sng-success)]',
    red: 'bg-[var(--sng-danger-soft)] text-[var(--sng-danger)]',
    amber: 'bg-[var(--sng-warning-soft)] text-[var(--sng-warning)]',
    muted: 'bg-[var(--sng-surface-muted)] text-[var(--sng-text-secondary)]',
    primary: 'bg-[var(--sng-primary)] text-white',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] leading-[15px] font-semibold whitespace-nowrap max-w-full shrink-0 ${styles[variant]} ${className}`}
    >
      {icon}
      {text}
    </span>
  );
};

export const SngFilterPill: React.FC<{
  label: string;
  selected: boolean;
  onClick: () => void;
}> = ({ label, selected, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`min-h-[40px] px-3.5 py-2 rounded-full text-[13.5px] leading-[18px] whitespace-nowrap border transition-colors cursor-pointer ${
      selected
        ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-highlight-border)] text-[var(--sng-chip-blue-text)] font-bold'
        : 'bg-[var(--sng-surface)] border-[var(--sng-border)] text-[var(--sng-text-secondary)] font-medium hover:text-[var(--sng-text-primary)]'
    }`}
  >
    {label}
  </button>
);

export const SngSegmentedTabs: React.FC<{
  tabs: { id: string; label: string }[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}> = ({ tabs, activeId, onChange, className = '' }) => (
  <div
    className={`w-full rounded-[16px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-1 flex gap-1 shadow-sm ${className}`}
  >
    {tabs.map((tab) => {
      const selected = tab.id === activeId;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={`flex-1 min-w-0 min-h-[42px] px-2.5 sm:px-3 py-2 rounded-[12px] text-[13px] sm:text-[14px] transition-all cursor-pointer truncate ${
            selected
              ? 'bg-[var(--sng-soft-blue)] border border-[var(--sng-highlight-border)] text-[var(--sng-primary)] font-bold'
              : 'text-[var(--sng-text-secondary)] font-medium hover:text-[var(--sng-text-primary)]'
          }`}
        >
          {tab.label}
        </button>
      );
    })}
  </div>
);

export const SngCompactSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}> = ({ checked, onChange, disabled = false, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={(e) => {
      e.stopPropagation();
      if (!disabled) onChange(!checked);
    }}
    className="min-w-[48px] min-h-[44px] inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
  >
    <span
      className={`w-[38px] h-[22px] rounded-full relative transition-colors duration-200 flex items-center ${
        checked ? 'bg-[var(--sng-primary)]' : 'bg-[var(--sng-border)]'
      }`}
    >
      <span
        className={`w-[18px] h-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
        }`}
      />
    </span>
  </button>
);

export const SngEmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="w-full rounded-[14px] bg-[var(--sng-surface-muted)] px-5 py-6 flex flex-col items-center text-center gap-2">
    <div className="text-[var(--sng-text-secondary)]">{icon}</div>
    <div className="text-[15px] font-bold text-[var(--sng-text-primary)]">{title}</div>
    {description && (
      <div className="text-[13px] text-[var(--sng-text-secondary)] max-w-sm">{description}</div>
    )}
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export const DietaryDot: React.FC<{ type: 'VEG' | 'NON_VEG' | 'EGG' | 'NONE' }> = ({ type }) => {
  if (type === 'NONE') return null;
  const color =
    type === 'VEG' ? '#16A34A' : type === 'NON_VEG' ? '#DC2626' : '#D97706';
  return (
    <span
      title={type}
      className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border shrink-0"
      style={{ borderColor: color }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
    </span>
  );
};
