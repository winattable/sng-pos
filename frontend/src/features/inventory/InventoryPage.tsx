import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Package,
  SlidersHorizontal,
  AlertTriangle,
  ArrowRight,
  History,
  Plus,
  Minus,
  Equal,
} from 'lucide-react';
import { db } from '../../db/database';
import { adjustItemStock } from '../../db/repositories';
import {
  computeItemStockValuePaise,
  computeStockAdjustment,
  isLowStockItem,
  isOutOfStockItem,
  type StockAdjustMode,
} from '../../domain/inventory';
import { formatDateTime, formatInr } from '../../domain/money';
import type { StockMovementType } from '../../db/types';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  FilterPill,
  HighlightCard,
  Input,
  PageHeader,
  Panel,
  SearchField,
  SegmentedTabs,
  Select,
} from '../../components/ui';

function movementBadgeTone(type: StockMovementType): 'positive' | 'danger' | 'warning' | 'accent' | 'neutral' {
  if (type === 'SALE' || type === 'PURCHASE_RETURN' || type === 'ADJUST_REMOVE' || type === 'ADJUST_OUT') return 'danger';
  if (type === 'PURCHASE' || type === 'CANCEL' || type === 'SALE_RETURN' || type === 'BARCODE_PRINT' || type === 'ADJUST_ADD' || type === 'ADJUST_IN' || type === 'VOID_RESTORE') return 'positive';
  if (type === 'STOCK_COUNT' || type === 'SET_EXACT') return 'accent';
  return 'neutral';
}

function movementLabel(type: StockMovementType): string {
  const map: Record<string, string> = {
    SALE: 'Bill Sale',
    CANCEL: 'Bill Cancelled',
    SALE_RETURN: 'Sale Return',
    PURCHASE: 'Purchase',
    PURCHASE_RETURN: 'Purchase Return',
    BARCODE_PRINT: 'Barcode Print',
    ADJUST_ADD: 'Manual Add',
    ADJUST_REMOVE: 'Manual Deduct',
    STOCK_COUNT: 'Exact Count',
    ADJUST_IN: 'Manual Add',
    ADJUST_OUT: 'Manual Deduct',
    SET_EXACT: 'Exact Count',
    VOID_RESTORE: 'Bill Cancelled',
  };
  return map[type] || type;
}

export function InventoryPage() {
  const location = useLocation();
  const pushToast = useUiStore((s) => s.pushToast);
  const isLowStockRoute = location.pathname.includes('low-stock');

  const items = useLiveQuery(() => db.items.orderBy('name').toArray()) || [];
  const categories = useLiveQuery(() => db.categories.orderBy('sortOrder').toArray()) || [];
  const movements =
    useLiveQuery(() => db.stock_movements.orderBy('createdAt').reverse().limit(300).toArray()) || [];

  const [tab, setTab] = useState<'LEVELS' | 'ACTIVITY'>('LEVELS');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'OUT'>(
    isLowStockRoute ? 'LOW' : 'ALL'
  );
  const [catFilter, setCatFilter] = useState('ALL');

  useEffect(() => {
    if (isLowStockRoute) {
      setTab('LEVELS');
      setStockFilter('LOW');
    }
  }, [isLowStockRoute]);

  // Activity filters
  const [activityItemFilter, setActivityItemFilter] = useState('ALL');
  const [activityReasonFilter, setActivityReasonFilter] = useState('ALL');

  // Quick Update Stock Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [adjustMode, setAdjustMode] = useState<StockAdjustMode>('ADD');
  const [qtyStr, setQtyStr] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStockFilter(isLowStockRoute ? 'LOW' : 'ALL');
    if (isLowStockRoute) setTab('LEVELS');
  }, [isLowStockRoute]);

  const kpis = useMemo(() => {
    const active = items.filter((i) => i.isAvailable);
    const totalValuePaise = active.reduce((s, i) => s + computeItemStockValuePaise(i), 0);
    const lowCount = active.filter((i) => isLowStockItem(i)).length;
    const outCount = active.filter((i) => isOutOfStockItem(i)).length;
    return { totalValuePaise, trackedCount: active.length, lowCount, outCount };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (stockFilter === 'LOW' && !isLowStockItem(it)) return false;
      if (stockFilter === 'OUT' && !isOutOfStockItem(it)) return false;
      if (catFilter !== 'ALL' && it.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.barcode.toLowerCase().includes(q) ||
        it.sku.toLowerCase().includes(q)
      );
    });
  }, [items, stockFilter, catFilter, search]);

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      if (activityItemFilter !== 'ALL' && m.itemId !== activityItemFilter) return false;
      if (activityReasonFilter !== 'ALL' && m.movementType !== activityReasonFilter) return false;
      return true;
    });
  }, [movements, activityItemFilter, activityReasonFilter]);

  const selectedItem = items.find((i) => i.id === selectedItemId) || items[0] || null;
  const itemRecentHistory = useMemo(
    () => (selectedItem ? movements.filter((m) => m.itemId === selectedItem.id).slice(0, 8) : []),
    [movements, selectedItem]
  );

  const preview = useMemo(() => {
    if (!selectedItem) return null;
    const parsed = Number.parseFloat(qtyStr);
    const validNum = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    return computeStockAdjustment(selectedItem.stockQuantity, adjustMode, validNum, note);
  }, [selectedItem, adjustMode, qtyStr, note]);

  const openAdjustDrawer = (itemId?: string) => {
    setSelectedItemId(itemId || items[0]?.id || '');
    setAdjustMode('ADD');
    setQtyStr('');
    setNote('');
    setDrawerOpen(true);
  };

  const handleSaveAdjustment = async () => {
    if (!selectedItem) return;
    const parsed = Number.parseFloat(qtyStr);
    if (!Number.isFinite(parsed) || parsed < 0) {
      pushToast({ message: 'Enter a valid quantity (0 or greater).', tone: 'warning' });
      return;
    }
    setSaving(true);
    try {
      const res = await adjustItemStock({
        itemId: selectedItem.id,
        mode: adjustMode,
        quantity: parsed,
        note: note.trim() || undefined,
      });
      const verb =
        adjustMode === 'ADD'
          ? `Added +${res.delta} ${res.unit} to`
          : adjustMode === 'DEDUCT'
          ? `Deducted ${Math.abs(res.delta)} ${res.unit} from`
          : `Stock set to ${res.nextQty} ${res.unit} for`;
      pushToast({
        message: `${verb} ${res.itemName} (Now: ${res.nextQty} ${res.unit})`,
        tone: 'positive',
      });
      setQtyStr('');
      setNote('');
      setDrawerOpen(false);
    } catch (err) {
      pushToast({
        message: err instanceof Error ? err.message : 'Failed to update stock.',
        tone: 'danger',
      });
    } finally {
      setSaving(false);
    }
  };

  const ctaLabel =
    adjustMode === 'ADD'
      ? 'Add to Stock'
      : adjustMode === 'DEDUCT'
      ? 'Deduct from Stock'
      : 'Save Exact Stock';

  return (
    <div className="space-y-5">
      <PageHeader
        title={isLowStockRoute ? 'Low Stock Alerts' : 'Inventory & Stock'}
        subtitle="Real-time stock levels, automatic bill deductions, and full movement ledger."
        actions={
          <Button
            variant="primary"
            onClick={() => openAdjustDrawer()}
            disabled={items.length === 0}
            data-testid="open_update_stock_btn"
          >
            <SlidersHorizontal size={15} /> Update Stock
          </Button>
        }
      />

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <HighlightCard className="p-4 flex flex-col justify-between">
          <div className="text-[13px] font-semibold text-[var(--text-secondary)]">Stock Value</div>
          <div className="mt-1.5 font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] tabular-nums text-[var(--growth-green)]">
            {formatInr(kpis.totalValuePaise)}
          </div>
          <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">
            Cost valuation (sale fallback)
          </div>
        </HighlightCard>

        <Panel className="p-4 flex flex-col justify-between">
          <div className="text-[13px] font-semibold text-[var(--text-secondary)]">Tracked Items</div>
          <div className="mt-1.5 font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] tabular-nums">
            {kpis.trackedCount}
          </div>
          <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">Active catalog items</div>
        </Panel>

        <button
          type="button"
          onClick={() => {
            setTab('LEVELS');
            setStockFilter('LOW');
          }}
          className="sng-card p-4 text-left flex flex-col justify-between hover:border-[var(--warning)] sng-transition sng-press cursor-pointer"
        >
          <div className="text-[13px] font-semibold text-[var(--text-secondary)]">Low Stock Alerts</div>
          <div className="mt-1.5 font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] tabular-nums text-[var(--warning)]">
            {kpis.lowCount}
          </div>
          <div>
            <Badge tone="warning">Tap to view low stock</Badge>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab('LEVELS');
            setStockFilter('OUT');
          }}
          className="sng-card p-4 text-left flex flex-col justify-between hover:border-[var(--danger)] sng-transition sng-press cursor-pointer"
        >
          <div className="text-[13px] font-semibold text-[var(--text-secondary)]">Out of Stock</div>
          <div className="mt-1.5 font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] tabular-nums text-[var(--danger)]">
            {kpis.outCount}
          </div>
          <div>
            <Badge tone="danger">Needs restock</Badge>
          </div>
        </button>
      </div>

      {/* Floating SegmentedTabs */}
      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'LEVELS', label: `Stock Levels (${items.length})` },
          { value: 'ACTIVITY', label: `Stock Activity (${movements.length})` },
        ]}
      />

      {tab === 'LEVELS' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchField
              data-page-search="true"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item by name, barcode, or SKU…"
              className="flex-1 min-w-[220px]"
            />
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="h-11 px-3.5 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[13.5px] font-medium"
            >
              <option value="ALL">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <FilterPill active={stockFilter === 'ALL'} onClick={() => setStockFilter('ALL')}>
              All ({items.length})
            </FilterPill>
            <FilterPill active={stockFilter === 'LOW'} onClick={() => setStockFilter('LOW')}>
              <AlertTriangle size={13} /> Low Stock ({kpis.lowCount})
            </FilterPill>
            <FilterPill active={stockFilter === 'OUT'} onClick={() => setStockFilter('OUT')}>
              Out of Stock ({kpis.outCount})
            </FilterPill>
          </div>

          <Panel className="overflow-hidden">
            {filteredItems.length === 0 ? (
              <EmptyState
                icon={<Package size={22} />}
                title="No matching stock items"
                description="All items are well stocked or clear your search filter."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="sng-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Category</th>
                      <th className="text-right">Current Stock</th>
                      <th className="text-right">Alert Level</th>
                      <th className="text-right">Stock Value</th>
                      <th>Status</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((it) => {
                      const out = isOutOfStockItem(it);
                      const low = !out && isLowStockItem(it);
                      return (
                        <tr key={it.id}>
                          <td className="font-semibold">
                            <div>{it.name}</div>
                            {(it.sku || it.barcode) && (
                              <div className="font-mono-code text-[11.5px] text-[var(--text-secondary)]">
                                {it.sku || it.barcode}
                              </div>
                            )}
                          </td>
                          <td className="text-[var(--text-secondary)]">{it.categoryName}</td>
                          <td className="text-right font-display font-bold tabular-nums whitespace-nowrap">
                            {it.stockQuantity} {it.unit}
                          </td>
                          <td className="text-right tabular-nums text-[var(--text-secondary)]">
                            {it.lowStockAlert > 0 ? `${it.lowStockAlert} ${it.unit}` : '—'}
                          </td>
                          <td className="text-right font-display font-bold tabular-nums text-[var(--growth-green)] whitespace-nowrap">
                            {formatInr(computeItemStockValuePaise(it))}
                          </td>
                          <td>
                            <Badge tone={out ? 'danger' : low ? 'warning' : 'positive'}>
                              {out ? 'Out' : low ? 'Low' : 'In Stock'}
                            </Badge>
                          </td>
                          <td className="text-right whitespace-nowrap">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openAdjustDrawer(it.id)}
                            >
                              <SlidersHorizontal size={13} /> Update Stock
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select
              value={activityItemFilter}
              onChange={(e) => setActivityItemFilter(e.target.value)}
              className="min-w-[220px]"
            >
              <option value="ALL">All Items</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </Select>
            <Select
              value={activityReasonFilter}
              onChange={(e) => setActivityReasonFilter(e.target.value)}
              className="min-w-[180px]"
            >
              <option value="ALL">All Reasons</option>
              <option value="SALE">Bill Sale</option>
              <option value="CANCEL">Bill Cancelled</option>
              <option value="PURCHASE">Purchase</option>
              <option value="SALE_RETURN">Sale Return</option>
              <option value="PURCHASE_RETURN">Purchase Return</option>
              <option value="BARCODE_PRINT">Barcode Print</option>
              <option value="ADJUST_ADD">Manual Add</option>
              <option value="ADJUST_REMOVE">Manual Deduct</option>
              <option value="STOCK_COUNT">Exact Count</option>
            </Select>
          </div>

          <Panel className="overflow-hidden">
            {filteredMovements.length === 0 ? (
              <EmptyState
                icon={<History size={22} />}
                title="No stock movements yet"
                description="Sales, purchases, returns, and manual stock adjustments will appear here automatically."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="sng-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Item</th>
                      <th>Reason</th>
                      <th>Note / Ref</th>
                      <th className="text-right">Delta</th>
                      <th className="text-right">Balance After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMovements.map((m) => {
                      const pos = m.quantityDelta > 0;
                      return (
                        <tr key={m.id}>
                          <td className="tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                            {formatDateTime(m.createdAt)}
                          </td>
                          <td className="font-semibold">{m.itemName}</td>
                          <td>
                            <Badge tone={movementBadgeTone(m.movementType)}>
                              {movementLabel(m.movementType)}
                            </Badge>
                          </td>
                          <td className="text-[var(--text-secondary)]">
                            {m.reason || m.referenceId || '—'}
                          </td>
                          <td
                            className={`text-right font-display font-bold tabular-nums whitespace-nowrap ${
                              pos ? 'text-[var(--growth-green)]' : 'text-[var(--danger)]'
                            }`}
                          >
                            {pos ? `+${m.quantityDelta}` : m.quantityDelta}
                          </td>
                          <td className="text-right tabular-nums font-semibold">
                            {m.balanceAfter}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* Quick Update Stock Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Update Stock"
        subtitle="Adjust stock counts atomically with full audit history."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Close
            </Button>
            <Button
              variant="primary"
              disabled={!selectedItem || saving || qtyStr.trim() === ''}
              onClick={handleSaveAdjustment}
              data-testid="confirm_update_stock_btn"
            >
              {saving ? 'Saving…' : ctaLabel}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Select Item"
            value={selectedItem?.id || ''}
            onChange={(e) => setSelectedItemId(e.target.value)}
          >
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.name} ({it.stockQuantity} {it.unit})
              </option>
            ))}
          </Select>

          {/* 3 Mode Chips */}
          <div>
            <div className="text-[12.5px] font-semibold text-[var(--text-secondary)] mb-1.5">
              Adjustment Mode
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { mode: 'ADD' as StockAdjustMode, label: '+ Add', icon: <Plus size={14} /> },
                  { mode: 'DEDUCT' as StockAdjustMode, label: '- Deduct', icon: <Minus size={14} /> },
                  { mode: 'SET' as StockAdjustMode, label: '= Set Exact', icon: <Equal size={14} /> },
                ] as const
              ).map((m) => (
                <button
                  key={m.mode}
                  type="button"
                  onClick={() => setAdjustMode(m.mode)}
                  className={`h-11 rounded-[14px] border text-[13px] font-bold inline-flex items-center justify-center gap-1 sng-transition sng-press cursor-pointer ${
                    adjustMode === m.mode
                      ? 'bg-[var(--primary-soft)] border-[var(--primary)] text-[var(--primary)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Preview Banner */}
          {selectedItem && preview && (
            <div className="px-4 py-3 rounded-[16px] bg-[var(--primary-soft)] border border-[var(--highlight-border)] flex items-center justify-between text-[13.5px] font-bold text-[var(--primary)]">
              <span className="tabular-nums">
                Current: {selectedItem.stockQuantity} {selectedItem.unit}
              </span>
              <ArrowRight size={16} />
              <span className="tabular-nums">
                New: {preview.nextQty} {selectedItem.unit}
              </span>
            </div>
          )}

          <Input
            label={
              adjustMode === 'SET'
                ? `Exact Quantity on Hand (${selectedItem?.unit || 'pcs'})`
                : `Quantity (${selectedItem?.unit || 'pcs'})`
            }
            type="number"
            step="any"
            min="0"
            placeholder="0"
            value={qtyStr}
            onChange={(e) => setQtyStr(e.target.value)}
            autoFocus
            data-testid="update_stock_qty_input"
          />

          <Input
            label="Reason / Supplier Note (optional)"
            placeholder={
              adjustMode === 'ADD'
                ? 'e.g. Morning delivery from supplier'
                : adjustMode === 'DEDUCT'
                ? 'e.g. Damaged / expired'
                : 'e.g. Physical shelf count'
            }
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          {/* Last 8 Stock Activity Entries for This Item */}
          {selectedItem && (
            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <div className="text-[12.5px] font-bold uppercase tracking-wide text-[var(--text-secondary)] mb-2">
                Recent Activity · {selectedItem.name}
              </div>
              {itemRecentHistory.length === 0 ? (
                <div className="text-[13px] text-[var(--text-secondary)] py-3">
                  No stock movements recorded for this item yet.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-[14px] overflow-hidden">
                  {itemRecentHistory.map((m) => (
                    <div
                      key={m.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12.5px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{movementLabel(m.movementType)}</div>
                        <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
                          {m.reason || formatDateTime(m.createdAt)}
                        </div>
                      </div>
                      <span
                        className={`font-display font-bold tabular-nums shrink-0 ${
                          m.quantityDelta > 0 ? 'text-[var(--growth-green)]' : 'text-[var(--danger)]'
                        }`}
                      >
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}{' '}
                        {selectedItem.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
}
