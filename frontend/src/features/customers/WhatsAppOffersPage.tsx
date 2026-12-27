import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  MessageSquare,
  Send,
  Copy,
  RotateCcw,
  CheckCircle2,
  Users,
  CheckSquare,
  Square,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID } from '../../db/database';
import {
  OFFER_TEMPLATES,
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
  renderOfferTemplate,
} from '../../domain/whatsapp';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  EmptyState,
  FilterPill,
  PageHeader,
  Panel,
  SearchField,
} from '../../components/ui';

export function WhatsAppOffersPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));

  // STRICTLY Customers only (CUSTOMER or BOTH), exclude "Cash Sale", require valid >=10-digit phone
  const eligibleCustomers =
    useLiveQuery(() =>
      db.customers
        .filter(
          (c) =>
            (c.partyType === 'CUSTOMER' || c.partyType === 'BOTH') &&
            c.name !== 'Cash Sale' &&
            normalizeWhatsAppPhone(c.phone) !== null
        )
        .toArray()
    ) || [];

  const [message, setMessage] = useState(OFFER_TEMPLATES[0].body);
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());

  const uniqueGroups = useMemo(() => {
    const set = new Set<string>();
    for (const c of eligibleCustomers) {
      if (c.groupName.trim()) set.add(c.groupName.trim());
    }
    return Array.from(set).sort();
  }, [eligibleCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return eligibleCustomers.filter((c) => {
      if (groupFilter === 'STARRED' && !c.isStarred) return false;
      if (groupFilter !== 'ALL' && groupFilter !== 'STARRED' && c.groupName.trim() !== groupFilter)
        return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.phone.includes(q);
    });
  }, [eligibleCustomers, groupFilter, search]);

  const shopName = shop?.name || 'SNG POS';
  const previewCustomerName = filteredCustomers[0]?.name || 'Aarav';
  const livePreview = renderOfferTemplate(message, previewCustomerName, shopName);

  const selectedList = useMemo(
    () => eligibleCustomers.filter((c) => selectedIds.has(c.id)),
    [eligibleCustomers, selectedIds]
  );

  const sentCount = useMemo(
    () => selectedList.filter((c) => sentIds.has(c.id)).length,
    [selectedList, sentIds]
  );

  const nextPending = useMemo(
    () => selectedList.find((c) => !sentIds.has(c.id)) || null,
    [selectedList, sentIds]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const c of filteredCustomers) next.add(c.id);
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setSentIds(new Set());
  };

  const sendToCustomer = (c: (typeof eligibleCustomers)[number]) => {
    const phone = normalizeWhatsAppPhone(c.phone);
    if (!phone) return;
    const text = renderOfferTemplate(message, c.name, shopName);
    window.open(buildWhatsAppUrl(phone, text), '_blank', 'noopener,noreferrer');
    setSentIds((prev) => {
      const next = new Set(prev);
      next.add(c.id);
      return next;
    });
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.add(c.id);
      return next;
    });
  };

  const copySelectedNumbers = () => {
    const list = (selectedList.length > 0 ? selectedList : filteredCustomers)
      .map((c) => normalizeWhatsAppPhone(c.phone))
      .filter((p): p is string => Boolean(p));
    if (list.length === 0) {
      pushToast({ message: 'No valid customer phone numbers to copy.', tone: 'warning' });
      return;
    }
    navigator.clipboard?.writeText(list.join(', '));
    pushToast({ message: `Copied ${list.length} numbers for WhatsApp Broadcast.` });
  };

  return (
    <div className="space-y-5 pb-24">
      <PageHeader
        title="WhatsApp Bulk Offers"
        subtitle="Send festival deals, weekend promos, and new stock alerts to your customers one-by-one via WhatsApp."
      />

      {/* Step 1 — Write Offer Card */}
      <Panel className="p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="font-display text-[16px] font-bold text-[var(--text-primary)]">
            1. Write Your Offer Message
          </div>
          <span className="text-[12px] text-[var(--text-secondary)]">
            Placeholders: <code className="font-mono-code">{'{name}'}</code> ·{' '}
            <code className="font-mono-code">{'{shop}'}</code>
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {OFFER_TEMPLATES.map((tpl) => (
            <FilterPill
              key={tpl.id}
              active={message === tpl.body}
              onClick={() => setMessage(tpl.body)}
            >
              {tpl.label}
            </FilterPill>
          ))}
        </div>

        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type your offer message…"
          className="w-full p-3.5 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
        />

        {/* Soft-Green Live Preview Box */}
        <div className="p-4 rounded-[16px] bg-[var(--growth-green-soft)] border border-[var(--growth-green)]/25 space-y-1">
          <div className="text-[11.5px] font-bold uppercase tracking-wide text-[var(--success)] flex items-center gap-1.5">
            <MessageSquare size={13} /> Live WhatsApp Preview ({previewCustomerName})
          </div>
          <div className="text-[13.5px] text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
            {livePreview}
          </div>
        </div>
      </Panel>

      {/* Step 2 — Choose Customers */}
      <Panel className="overflow-hidden">
        <div className="p-5 border-b border-[var(--border-subtle)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-display text-[16px] font-bold text-[var(--text-primary)]">
              2. Choose Customers ({eligibleCustomers.length} with valid phone)
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={selectAllVisible}>
                Select All ({filteredCustomers.length})
              </Button>
              <Button variant="ghost" size="sm" onClick={clearSelection}>
                Clear
              </Button>
            </div>
          </div>

          <SearchField
            data-page-search="true"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name or phone…"
            className="max-w-md"
          />

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <FilterPill active={groupFilter === 'ALL'} onClick={() => setGroupFilter('ALL')}>
              All ({eligibleCustomers.length})
            </FilterPill>
            <FilterPill active={groupFilter === 'STARRED'} onClick={() => setGroupFilter('STARRED')}>
              Starred
            </FilterPill>
            {uniqueGroups.map((g) => (
              <FilterPill key={g} active={groupFilter === g} onClick={() => setGroupFilter(g)}>
                {g}
              </FilterPill>
            ))}
          </div>
        </div>

        {filteredCustomers.length === 0 ? (
          <EmptyState
            icon={<Users size={22} />}
            title="No eligible customers found"
            description="Add customers with a 10-digit phone number in Customers to send WhatsApp offers."
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredCustomers.map((c) => {
              const checked = selectedIds.has(c.id);
              const sent = sentIds.has(c.id);
              return (
                <div
                  key={c.id}
                  onClick={() => toggleSelect(c.id)}
                  className={`px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer sng-transition ${
                    checked ? 'bg-[var(--primary-soft)]/35' : 'hover:bg-[var(--bg-muted)]/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={checked ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'}>
                      {checked ? <CheckSquare size={19} /> : <Square size={19} />}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[14px] text-[var(--text-primary)] truncate">
                        {c.name}
                      </div>
                      <div className="text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                        {c.phone} {c.groupName ? `· ${c.groupName}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {sent && (
                      <Badge tone="positive">
                        <CheckCircle2 size={12} /> Sent
                      </Badge>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        sendToCustomer(c);
                      }}
                    >
                      <Send size={13} /> Send
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Sticky Bottom Queue Sender Bar */}
      <div className="fixed bottom-20 sm:bottom-4 left-4 right-4 sm:left-[284px] sm:right-7 z-30">
        <div className="max-w-[1400px] mx-auto sng-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-[var(--highlight-border)] shadow-xl">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-[14.5px] tabular-nums text-[var(--text-primary)]">
              {sentCount} of {selectedList.length} sent
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSentIds(new Set())}
              disabled={sentIds.size === 0}
            >
              <RotateCcw size={13} /> Reset
            </Button>
            <Button variant="secondary" size="sm" onClick={copySelectedNumbers}>
              <Copy size={13} /> Copy Numbers
            </Button>
          </div>

          <button
            type="button"
            disabled={!nextPending}
            onClick={() => nextPending && sendToCustomer(nextPending)}
            data-testid="whatsapp_queue_send_btn"
            className="h-12 px-5 rounded-[16px] bg-[var(--growth-green)] hover:opacity-95 disabled:opacity-45 text-white font-display font-bold text-[14.5px] inline-flex items-center gap-2 shadow-[0_4px_14px_rgba(20,158,75,0.28)] sng-transition sng-press cursor-pointer disabled:cursor-not-allowed"
          >
            <Send size={16} />
            <span>
              {nextPending
                ? `Send to ${nextPending.name} (${sentCount + 1}/${selectedList.length})`
                : selectedList.length > 0
                ? `All ${selectedList.length} Sent`
                : 'Select Customers Above'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
