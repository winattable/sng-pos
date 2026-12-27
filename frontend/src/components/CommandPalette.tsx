import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Barcode,
  Building2,
  FileText,
  Home,
  Package,
  Plus,
  Printer,
  Receipt,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useSng } from '../store/SngContext';
import { BUSINESS_TYPES } from '../types/sng';
import { formatPaise } from '../utils/money';

interface CommandItem {
  id: string;
  group: 'Actions' | 'Items' | 'Customers' | 'Suppliers' | 'Bills';
  title: string;
  subtitle?: string;
  rightText?: string;
  shortcut?: string;
  icon: React.ReactNode;
  onSelect: () => void;
  secondaryAction?: { label: string; onClick: () => void };
}

export const CommandPalette: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { state } = useSng();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeMeta = BUSINESS_TYPES[state.shop.businessType];
  const hubPath = activeMeta.isCustomIndustryHub
    ? `${activeMeta.hubPath}?tab=0`
    : state.shop.businessType === 'FASHION_RETAIL'
    ? '/fashion/catalogue'
    : '/items';

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const results = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const go = (path: string) => {
      onClose();
      navigate(path);
    };

    const actions: CommandItem[] = [
      { id: 'act-bill', group: 'Actions', title: 'New Bill', subtitle: 'Open fast counter POS', shortcut: 'N', icon: <Plus size={15} />, onSelect: () => go('/new-bill') },
      { id: 'act-barcode', group: 'Actions', title: 'Barcode & Label Studio', subtitle: 'Generate & print Code 128, EAN-13, Code 39, QR', shortcut: 'B', icon: <Barcode size={15} />, onSelect: () => go('/barcode-studio') },
      { id: 'act-customers', group: 'Actions', title: 'Customers', subtitle: 'Receivables & buyer ledgers', shortcut: 'C', icon: <Users size={15} />, onSelect: () => go('/customers') },
      { id: 'act-suppliers', group: 'Actions', title: 'Suppliers', subtitle: 'Payables, GSTIN & vendor settlements', shortcut: 'S', icon: <Building2 size={15} />, onSelect: () => go('/suppliers') },
      { id: 'act-home', group: 'Actions', title: 'Dashboard', subtitle: "Today's sales, cash/UPI split & alerts", icon: <Home size={15} />, onSelect: () => go('/dashboard') },
      { id: 'act-hub', group: 'Actions', title: activeMeta.primaryTabLabel, subtitle: activeMeta.displayName, icon: <Package size={15} />, onSelect: () => go(hubPath) },
      { id: 'act-reports', group: 'Actions', title: 'Reports', subtitle: 'Day book, GST & stock reports', icon: <FileText size={15} />, onSelect: () => go('/reports') },
      { id: 'act-printers', group: 'Actions', title: 'Printers', subtitle: 'Thermal 58mm / 80mm setup', icon: <Printer size={15} />, onSelect: () => go('/admin/printers') },
      { id: 'act-settings', group: 'Actions', title: 'Settings', subtitle: 'Shop profile, staff & preferences', icon: <Settings size={15} />, onSelect: () => go('/admin/shop') },
    ];

    const matchedActions = q
      ? actions.filter((a) => `${a.title} ${a.subtitle || ''}`.toLowerCase().includes(q))
      : actions.slice(0, 6);

    const matchedItems: CommandItem[] = state.items
      .filter((i) =>
        !q
          ? false
          : i.name.toLowerCase().includes(q) ||
            i.barcode.toLowerCase().includes(q) ||
            i.itemCode.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((i) => ({
        id: `item-${i.id}`,
        group: 'Items',
        title: i.name,
        subtitle: `${i.barcode || i.itemCode || 'SKU'} · Stock ${i.stockQuantity} ${i.unit}`,
        rightText: formatPaise(i.pricePaise),
        icon: <Package size={15} />,
        onSelect: () => go(`/billing/new?add=${encodeURIComponent(i.id)}`),
        secondaryAction: {
          label: 'Print Barcode',
          onClick: () => go(`/barcode-studio?item=${encodeURIComponent(i.id)}`),
        },
      }));

    const matchedCustomers: CommandItem[] = state.customers
      .filter(
        (c) =>
          (c.partyType === 'CUSTOMER' || c.partyType === 'BOTH') &&
          q &&
          (c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q))
      )
      .slice(0, 4)
      .map((c) => ({
        id: `cust-${c.id}`,
        group: 'Customers',
        title: c.name,
        subtitle: c.phone || 'No phone',
        rightText: c.creditBalancePaise > 0 ? `Owes ${formatPaise(c.creditBalancePaise)}` : 'Settled',
        icon: <Users size={15} />,
        onSelect: () => go(`/customers?select=${encodeURIComponent(c.id)}`),
      }));

    const matchedSuppliers: CommandItem[] = state.customers
      .filter(
        (c) =>
          (c.partyType === 'SUPPLIER' || c.partyType === 'BOTH') &&
          c.name.toLowerCase() !== 'cash sale' &&
          q &&
          (c.name.toLowerCase().includes(q) ||
            c.phone.toLowerCase().includes(q) ||
            c.gstin.toLowerCase().includes(q))
      )
      .slice(0, 4)
      .map((s) => ({
        id: `sup-${s.id}`,
        group: 'Suppliers',
        title: s.name,
        subtitle: s.gstin || s.phone || 'Vendor',
        rightText: s.payableBalancePaise > 0 ? `Pay ${formatPaise(s.payableBalancePaise)}` : 'Settled',
        icon: <Building2 size={15} />,
        onSelect: () => go(`/suppliers?select=${encodeURIComponent(s.id)}`),
      }));

    const matchedBills: CommandItem[] = state.bills
      .filter(
        (b) =>
          q &&
          (b.billNumber.toLowerCase().includes(q) || b.customerName.toLowerCase().includes(q))
      )
      .slice(0, 4)
      .map((b) => ({
        id: `bill-${b.id}`,
        group: 'Bills',
        title: b.billNumber,
        subtitle: b.customerName || 'Walk-in',
        rightText: formatPaise(b.totalPaise),
        icon: <Receipt size={15} />,
        onSelect: () => go(`/bills/${encodeURIComponent(b.id)}`),
      }));

    return [...matchedActions, ...matchedItems, ...matchedCustomers, ...matchedSuppliers, ...matchedBills];
  }, [query, state.items, state.customers, state.bills, activeMeta, hubPath, navigate, onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [results.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (results.length ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        results[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Command Palette"
        className="w-full max-w-[560px] rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] overflow-hidden sng-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-3.5 h-[48px] border-b border-[var(--border-default)]">
          <Search size={16} className="text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to screen, item, SKU, customer, supplier, or bill..."
            className="flex-1 bg-transparent text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[var(--text-muted)]">
              No matching screens, items, or parties for &ldquo;{query}&rdquo;
            </div>
          ) : (
            results.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.onSelect}
                  className={`flex items-center justify-between gap-3 px-2.5 py-2 rounded-[6px] cursor-pointer text-[13.5px] ${
                    selected ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={selected ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}>
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="font-medium truncate">{item.title}</div>
                      {item.subtitle && (
                        <div className="text-[11.5px] text-[var(--text-secondary)] truncate">{item.subtitle}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.secondaryAction && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          item.secondaryAction?.onClick();
                        }}
                        className="px-2 py-0.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11.5px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        {item.secondaryAction.label}
                      </button>
                    )}
                    {item.rightText && (
                      <span className="text-[12px] font-medium tabular-nums text-[var(--text-secondary)]">
                        {item.rightText}
                      </span>
                    )}
                    {item.shortcut && (
                      <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[11px] font-mono-code text-[var(--text-secondary)]">
                        {item.shortcut}
                      </kbd>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-3.5 py-2 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
          <span>↑↓ Navigate · Enter Open · Esc Close</span>
          <span className="font-mono-code">N Bill · B Barcode · C Customers · S Suppliers</span>
        </div>
      </div>
    </div>
  );
};
