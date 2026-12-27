import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Search,
  Receipt,
  Users,
  Truck,
  Barcode,
  Package,
  FileBarChart,
  Settings,
  Printer,
  ArrowRight,
} from 'lucide-react';
import { db } from '../db/database';
import { useUiStore } from '../store/uiStore';
import { formatInr } from '../domain/money';

interface PaletteEntry {
  id: string;
  group: string;
  label: string;
  sublabel?: string;
  to: string;
  icon: React.ReactNode;
}

export function CommandPalette() {
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useLiveQuery(() => (open ? db.items.limit(100).toArray() : []), [open]) || [];
  const parties = useLiveQuery(() => (open ? db.customers.limit(100).toArray() : []), [open]) || [];
  const bills =
    useLiveQuery(
      () => (open ? db.bills.orderBy('createdAt').reverse().limit(30).toArray() : []),
      [open]
    ) || [];
  const barcodes =
    useLiveQuery(() => (open ? db.saved_barcodes.limit(40).toArray() : []), [open]) || [];

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const staticNav: PaletteEntry[] = [
      { id: 'nav_new_bill', group: 'Actions', label: 'New Bill (N)', sublabel: 'Fast-Bill POS Counter', to: '/new-bill', icon: <Receipt size={15} /> },
      { id: 'nav_barcodes', group: 'Actions', label: 'Barcodes (B)', sublabel: 'Create, save & print barcode labels', to: '/barcodes', icon: <Barcode size={15} /> },
      { id: 'nav_customers', group: 'People', label: 'Customers (C)', sublabel: 'Receivables & Udhaar ledger', to: '/customers', icon: <Users size={15} /> },
      { id: 'nav_suppliers', group: 'People', label: 'Suppliers (S)', sublabel: 'Payables & vendor ledger', to: '/suppliers', icon: <Truck size={15} /> },
      { id: 'nav_items', group: 'Catalog', label: 'Items & Inventory', sublabel: 'Stock, categories & CSV import', to: '/items', icon: <Package size={15} /> },
      { id: 'nav_reports', group: 'Finance', label: 'Reports (22)', sublabel: 'Day book, P&L, stock & shifts', to: '/reports', icon: <FileBarChart size={15} /> },
      { id: 'nav_printers', group: 'System', label: 'Printers & Bill Design', sublabel: 'Thermal 58/80mm & print queue', to: '/printers', icon: <Printer size={15} /> },
      { id: 'nav_settings', group: 'System', label: 'Settings & Backup', sublabel: 'Shop profile, GST, languages & backup', to: '/settings', icon: <Settings size={15} /> },
    ];

    const dyn: PaletteEntry[] = [];
    if (q.length > 0) {
      for (const it of items) {
        if (
          it.name.toLowerCase().includes(q) ||
          it.sku.toLowerCase().includes(q) ||
          it.barcode.toLowerCase().includes(q)
        ) {
          dyn.push({
            id: `item_${it.id}`,
            group: 'Items',
            label: it.name,
            sublabel: `${formatInr(it.salePricePaise)} · Stock ${it.stockQuantity}`,
            to: '/items',
            icon: <Package size={15} />,
          });
        }
      }
      for (const p of parties) {
        if (
          p.name.toLowerCase().includes(q) ||
          p.phone.includes(q) ||
          p.gstin.toLowerCase().includes(q)
        ) {
          const isSup = p.partyType === 'SUPPLIER';
          dyn.push({
            id: `party_${p.id}`,
            group: isSup ? 'Suppliers' : 'Customers',
            label: p.name,
            sublabel: p.phone || p.gstin || p.partyType,
            to: isSup ? '/suppliers' : '/customers',
            icon: isSup ? <Truck size={15} /> : <Users size={15} />,
          });
        }
      }
      for (const b of bills) {
        if (b.billNumber.toLowerCase().includes(q) || b.customerName.toLowerCase().includes(q)) {
          dyn.push({
            id: `bill_${b.id}`,
            group: 'Bills',
            label: b.billNumber,
            sublabel: `${b.customerName} · ${formatInr(b.grandTotalPaise)}`,
            to: '/transactions/sale',
            icon: <Receipt size={15} />,
          });
        }
      }
      for (const bc of barcodes) {
        if (bc.title.toLowerCase().includes(q) || bc.codeValue.toLowerCase().includes(q)) {
          dyn.push({
            id: `bc_${bc.id}`,
            group: 'Saved Barcodes',
            label: bc.title,
            sublabel: bc.codeValue,
            to: '/barcodes',
            icon: <Barcode size={15} />,
          });
        }
      }
    }

    const filteredStatic = q
      ? staticNav.filter(
          (e) =>
            e.label.toLowerCase().includes(q) ||
            (e.sublabel && e.sublabel.toLowerCase().includes(q))
        )
      : staticNav;

    return [...filteredStatic, ...dyn].slice(0, 14);
  }, [query, items, parties, bills, barcodes]);

  if (!open) return null;

  const selectEntry = (entry: PaletteEntry) => {
    setOpen(false);
    navigate(entry.to);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/40">
      <div className="fixed inset-0" onClick={() => setOpen(false)} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative z-10 w-full max-w-[540px] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[12px] overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-3.5 h-12 border-b border-[var(--border-default)]">
          <Search size={16} className="text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(entries.length - 1, i + 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              }
              if (e.key === 'Enter' && entries[activeIndex]) {
                e.preventDefault();
                selectEntry(entries[activeIndex]);
              }
            }}
            placeholder="Jump to screen, item, customer, supplier, bill, or barcode…"
            className="flex-1 bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <kbd className="text-[11px] font-mono-code px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-default)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[340px] overflow-y-auto py-1.5">
          {entries.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[var(--text-muted)]">
              No matching commands or records.
            </div>
          ) : (
            entries.map((entry, idx) => (
              <button
                key={entry.id}
                onClick={() => selectEntry(entry)}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`w-full px-3.5 py-2 flex items-center justify-between gap-3 text-left cursor-pointer ${
                  idx === activeIndex ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-[var(--text-secondary)] shrink-0">{entry.icon}</span>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium truncate">{entry.label}</div>
                    {entry.sublabel && (
                      <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
                        {entry.sublabel}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-[var(--text-muted)]">{entry.group}</span>
                  <ArrowRight size={13} className="text-[var(--text-muted)]" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
