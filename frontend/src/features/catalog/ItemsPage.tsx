import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import Papa from 'papaparse';
import {
  Plus,
  Barcode,
  Upload,
  Search,
  Package,
  SlidersHorizontal,
  Star,
  ChevronDown,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { db, baseMeta } from '../../db/database';
import type { DietaryType, Item } from '../../db/types';
import { formatInr, nowMs, parseRupeesToPaise } from '../../domain/money';
import { generateCodeForPurpose } from '../../domain/barcode';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Panel,
  Select,
} from '../../components/ui';

const UNITS = ['pcs', 'kg', 'g', 'L', 'ml', 'pkt', 'dozen', 'box', 'bag', 'bottle', 'plate'];

export function ItemsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);

  const items = useLiveQuery(() => db.items.orderBy('name').toArray()) || [];
  const categories = useLiveQuery(() => db.categories.orderBy('sortOrder').toArray()) || [];

  const [activeTab, setActiveTab] = useState<'INVENTORY' | 'CATEGORIES'>('INVENTORY');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'LOW' | 'OUT' | 'FAV' | 'INACTIVE'>(
    searchParams.get('filter') === 'low' ? 'LOW' : 'ALL'
  );
  const [catFilter, setCatFilter] = useState('ALL');

  // Add/Edit Item Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  const [name, setName] = useState('');
  const [nameErr, setNameErr] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [isAvailable, setIsAvailable] = useState(true);
  const [barcode, setBarcode] = useState('');
  const [mrp, setMrp] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [priceIncludesGst, setPriceIncludesGst] = useState(true);
  const [gstRateBps, setGstRateBps] = useState(500);
  const [hsnCode, setHsnCode] = useState('');
  const [sku, setSku] = useState('');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [lowStockAlert, setLowStockAlert] = useState('5');
  const [dietaryType, setDietaryType] = useState<DietaryType>('NONE');
  const [isFavourite, setIsFavourite] = useState(false);

  // Stock Adjustment Modal
  const [adjustItem, setAdjustItem] = useState<Item | null>(null);
  const [adjustMode, setAdjustMode] = useState<'ADD' | 'REDUCE' | 'SET'>('ADD');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  // Category Modal
  const [newCatName, setNewCatName] = useState('');

  // CSV Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvRows, setCsvRows] = useState<Array<Record<string, string>>>([]);

  const summary = useMemo(() => {
    const active = items.filter((i) => i.isAvailable);
    const low = active.filter((i) => i.stockQuantity <= i.lowStockAlert);
    const stockValue = active.reduce(
      (s, i) => s + Math.max(0, i.stockQuantity) * (i.costPricePaise || i.salePricePaise),
      0
    );
    return { activeCount: active.length, lowCount: low.length, stockValue };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (filter === 'LOW' && !(it.isAvailable && it.stockQuantity > 0 && it.stockQuantity <= it.lowStockAlert))
        return false;
      if (filter === 'OUT' && it.stockQuantity > 0) return false;
      if (filter === 'FAV' && !it.isFavourite) return false;
      if (filter === 'INACTIVE' && it.isAvailable) return false;
      if (catFilter !== 'ALL' && it.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.barcode.toLowerCase().includes(q) ||
        it.sku.toLowerCase().includes(q) ||
        it.hsnCode.toLowerCase().includes(q)
      );
    });
  }, [items, filter, catFilter, search]);

  const openAddItem = () => {
    setEditingItem(null);
    setName('');
    setNameErr('');
    setSalePrice('');
    setCategoryId(categories[0]?.id || '');
    setUnit('pcs');
    setIsAvailable(true);
    setBarcode('');
    setMrp('');
    setCostPrice('');
    setPriceIncludesGst(true);
    setGstRateBps(500);
    setHsnCode('');
    setSku('');
    setStockQuantity('0');
    setLowStockAlert('5');
    setDietaryType('NONE');
    setIsFavourite(false);
    setMoreOpen(false);
    setDrawerOpen(true);
  };

  const openEditItem = (it: Item) => {
    setEditingItem(it);
    setName(it.name);
    setNameErr('');
    setSalePrice((it.salePricePaise / 100).toString());
    setCategoryId(it.categoryId);
    setUnit(it.unit);
    setIsAvailable(it.isAvailable);
    setBarcode(it.barcode);
    setMrp(it.mrpPaise ? (it.mrpPaise / 100).toString() : '');
    setCostPrice(it.costPricePaise ? (it.costPricePaise / 100).toString() : '');
    setPriceIncludesGst(it.priceIncludesGst);
    setGstRateBps(it.gstRateBps);
    setHsnCode(it.hsnCode);
    setSku(it.sku);
    setStockQuantity(String(it.stockQuantity));
    setLowStockAlert(String(it.lowStockAlert));
    setDietaryType(it.dietaryType);
    setIsFavourite(it.isFavourite);
    setMoreOpen(false);
    setDrawerOpen(true);
  };

  const saveItem = async () => {
    if (!name.trim()) {
      setNameErr('Enter an item name.');
      return;
    }
    const salePaise = parseRupeesToPaise(salePrice);
    const cat = categories.find((c) => c.id === categoryId);
    const ts = nowMs();

    const payload = {
      name: name.trim(),
      categoryId: cat?.id || '',
      categoryName: cat?.name || 'Uncategorized',
      salePricePaise: salePaise,
      mrpPaise: parseRupeesToPaise(mrp) || salePaise,
      costPricePaise: parseRupeesToPaise(costPrice),
      priceIncludesGst,
      gstRateBps,
      hsnCode: hsnCode.trim(),
      sku: sku.trim(),
      barcode: barcode.trim(),
      unit,
      stockQuantity: Number(stockQuantity) || 0,
      lowStockAlert: Number(lowStockAlert) || 0,
      dietaryType,
      isFavourite,
      isAvailable,
      updatedAt: ts,
    };

    if (editingItem) {
      await db.items.update(editingItem.id, payload);
      pushToast({ message: `Updated ${payload.name}` });
    } else {
      await db.items.add({ ...baseMeta(), ...payload });
      pushToast({ message: `Added ${payload.name}` });
    }
    setDrawerOpen(false);
  };

  const applyStockAdjustment = async () => {
    if (!adjustItem) return;
    const qty = Number(adjustQty);
    if (!Number.isFinite(qty) || qty < 0) return;
    const nextQty =
      adjustMode === 'ADD'
        ? adjustItem.stockQuantity + qty
        : adjustMode === 'REDUCE'
        ? Math.max(0, adjustItem.stockQuantity - qty)
        : qty;
    const delta = nextQty - adjustItem.stockQuantity;
    await db.transaction('rw', [db.items, db.stock_movements], async () => {
      await db.items.update(adjustItem.id, { stockQuantity: nextQty, updatedAt: nowMs() });
      await db.stock_movements.add({
        ...baseMeta(),
        itemId: adjustItem.id,
        itemName: adjustItem.name,
        movementType:
          adjustMode === 'ADD' ? 'ADJUST_IN' : adjustMode === 'REDUCE' ? 'ADJUST_OUT' : 'SET_EXACT',
        quantityDelta: delta,
        balanceAfter: nextQty,
        reason: adjustReason.trim() || 'Manual adjustment',
      });
    });
    pushToast({ message: `Stock updated to ${nextQty} ${adjustItem.unit}` });
    setAdjustItem(null);
    setAdjustQty('');
    setAdjustReason('');
  };

  const addCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const exists = categories.some((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      pushToast({ message: 'Category already exists.', tone: 'warning' });
      return;
    }
    await db.categories.add({
      ...baseMeta(),
      name: trimmed,
      sortOrder: categories.length + 1,
      isActive: true,
    });
    setNewCatName('');
    pushToast({ message: `Category "${trimmed}" added.` });
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        setCsvRows(res.data);
      },
    });
  };

  const importCsvRows = async () => {
    let added = 0;
    await db.transaction('rw', [db.items], async () => {
      for (const r of csvRows) {
        const itemName = (r.name || r.Name || r.item || '').trim();
        if (!itemName) continue;
        const pricePaise = parseRupeesToPaise(r.price || r.Price || r.salePrice || '0');
        await db.items.add({
          ...baseMeta(),
          name: itemName,
          categoryId: '',
          categoryName: (r.category || r.Category || 'Uncategorized').trim(),
          salePricePaise: pricePaise,
          mrpPaise: parseRupeesToPaise(r.mrp || r.MRP || '') || pricePaise,
          costPricePaise: parseRupeesToPaise(r.cost || r.Cost || '0'),
          priceIncludesGst: true,
          gstRateBps: Math.round((Number(r.gst || r.GST || 5) || 0) * 100),
          hsnCode: (r.hsn || r.HSN || '').trim(),
          sku: (r.sku || r.SKU || '').trim(),
          barcode: (r.barcode || r.Barcode || '').trim(),
          unit: (r.unit || r.Unit || 'pcs').trim(),
          stockQuantity: Number(r.stock || r.Stock || 0) || 0,
          lowStockAlert: Number(r.lowStock || 5) || 5,
          dietaryType: 'NONE',
          isFavourite: false,
          isAvailable: true,
        });
        added++;
      }
    });
    pushToast({ message: `Imported ${added} items.` });
    setCsvRows([]);
    setImportOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Items & Inventory"
        subtitle="Manage your catalog, stock levels, categories, and bulk CSV imports."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/barcodes')}>
              <Barcode size={15} /> Barcodes
            </Button>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload size={15} /> Import CSV
            </Button>
            <Button variant="primary" onClick={openAddItem} data-testid="add_item_btn">
              <Plus size={15} /> Add Item
            </Button>
          </>
        }
      />

      {/* Summary Strip */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] grid grid-cols-3 divide-x divide-[var(--border-default)]">
        <div className="p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            Total Stock Value
          </div>
          <div className="mt-1 text-[20px] font-semibold tabular-nums">
            {formatInr(summary.stockValue)}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            Active Items
          </div>
          <div className="mt-1 text-[20px] font-semibold tabular-nums">{summary.activeCount}</div>
        </div>
        <div className="p-3.5">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
            Low Stock Alerts
          </div>
          <div className="mt-1 text-[20px] font-semibold tabular-nums text-[var(--warning-fg)]">
            {summary.lowCount}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-default)]">
        <button
          onClick={() => setActiveTab('INVENTORY')}
          className={`px-3 py-2 text-[13.5px] font-medium border-b-2 -mb-px cursor-pointer ${
            activeTab === 'INVENTORY'
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-secondary)]'
          }`}
        >
          Inventory ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('CATEGORIES')}
          className={`px-3 py-2 text-[13.5px] font-medium border-b-2 -mb-px cursor-pointer ${
            activeTab === 'CATEGORIES'
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-secondary)]'
          }`}
        >
          Categories ({categories.length})
        </button>
      </div>

      {activeTab === 'INVENTORY' ? (
        <Panel className="overflow-hidden">
          <div className="p-3 border-b border-[var(--border-default)] flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                data-page-search="true"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, barcode, SKU, or HSN…"
                className="w-full h-8 pl-8 pr-3 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[13px] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  ['ALL', 'All'],
                  ['LOW', 'Low Stock'],
                  ['OUT', 'Out of Stock'],
                  ['FAV', 'Favourites'],
                  ['INACTIVE', 'Inactive'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => setFilter(k)}
                  className={`px-2.5 h-8 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                    filter === k
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="h-8 px-2.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[12.5px]"
            >
              <option value="ALL">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {filteredItems.length === 0 ? (
            <EmptyState
              icon={<Package size={18} />}
              title="No items found"
              description="Add your first product or import a CSV sheet to start billing."
              action={
                <Button variant="primary" size="sm" onClick={openAddItem}>
                  <Plus size={14} /> Add Item
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="sng-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Category</th>
                    <th>Barcode / SKU</th>
                    <th className="text-right">Sale Price</th>
                    <th className="text-right">GST</th>
                    <th className="text-right">Stock</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((it) => (
                    <tr key={it.id} className="clickable" onClick={() => openEditItem(it)}>
                      <td className="font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          {it.isFavourite && (
                            <Star size={13} className="text-[var(--warning-fg)] fill-current" />
                          )}
                          {it.name}
                        </span>
                      </td>
                      <td className="text-[var(--text-secondary)]">{it.categoryName}</td>
                      <td className="font-mono-code text-[12px] text-[var(--text-secondary)]">
                        {it.barcode || it.sku || '—'}
                      </td>
                      <td className="text-right font-medium tabular-nums">
                        {formatInr(it.salePricePaise)}
                      </td>
                      <td className="text-right tabular-nums text-[var(--text-secondary)]">
                        {it.gstRateBps / 100}%
                      </td>
                      <td className="text-right">
                        <Badge
                          tone={
                            it.stockQuantity <= 0
                              ? 'danger'
                              : it.stockQuantity <= it.lowStockAlert
                              ? 'warning'
                              : 'positive'
                          }
                        >
                          {it.stockQuantity} {it.unit}
                        </Badge>
                      </td>
                      <td className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAdjustItem(it);
                          }}
                        >
                          <SlidersHorizontal size={13} /> Stock
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : (
        <Panel className="p-4 space-y-4">
          <div className="flex items-end gap-2 max-w-md">
            <div className="flex-1">
              <Input
                label="New Category Name"
                placeholder="e.g. Groceries, Beverages"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCategory()}
              />
            </div>
            <Button variant="primary" onClick={addCategory}>
              Add
            </Button>
          </div>
          <div className="divide-y divide-[var(--border-default)] border border-[var(--border-default)] rounded-[8px]">
            {categories.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-[var(--text-muted)]">
                No categories yet.
              </div>
            ) : (
              categories.map((c) => {
                const count = items.filter((i) => i.categoryId === c.id).length;
                return (
                  <div key={c.id} className="px-4 py-2.5 flex items-center justify-between">
                    <span className="font-medium text-[13.5px]">{c.name}</span>
                    <Badge>{count} items</Badge>
                  </div>
                );
              })
            )}
          </div>
        </Panel>
      )}

      {/* Add / Edit Item Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingItem ? `Edit ${editingItem.name}` : 'Add Item'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={saveItem} data-testid="save_item_btn">
              Save Item
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Item Name *"
            placeholder="e.g. Basmati Rice 1 kg"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameErr('');
            }}
            error={nameErr}
            autoFocus
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Sale Price (₹) *"
              placeholder="0.00"
              value={salePrice}
              onChange={(e) => setSalePrice(e.target.value)}
            />
            <Select label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </Select>
          </div>

          <Select
            label="Category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <label className="flex items-center gap-2 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
            />
            Available for billing
          </label>

          {/* Collapsible More Details */}
          <div className="border border-[var(--border-default)] rounded-[8px]">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <span>More details (Barcode, GST, Stock, HSN, MRP)</span>
              {moreOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>
            {moreOpen && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-[var(--border-default)] space-y-3">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label="Barcode"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      placeholder="PRD-..."
                    />
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setBarcode(generateCodeForPurpose('PRODUCT_ITEM', 'CODE_128'))}
                  >
                    <RefreshCw size={13} /> Generate
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input label="MRP (₹)" value={mrp} onChange={(e) => setMrp(e.target.value)} />
                  <Input
                    label="Purchase Cost (₹)"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                  />
                  <Select
                    label="GST Slab"
                    value={String(gstRateBps)}
                    onChange={(e) => setGstRateBps(Number(e.target.value))}
                  >
                    {[0, 300, 500, 1200, 1800, 2800].map((bps) => (
                      <option key={bps} value={bps}>
                        {bps / 100}%
                      </option>
                    ))}
                  </Select>
                  <Input
                    label="HSN Code"
                    value={hsnCode}
                    onChange={(e) => setHsnCode(e.target.value)}
                  />
                  <Input
                    label="SKU / Item Code"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                  />
                  <Select
                    label="Dietary Tag"
                    value={dietaryType}
                    onChange={(e) => setDietaryType(e.target.value as DietaryType)}
                  >
                    <option value="NONE">None</option>
                    <option value="VEG">Veg</option>
                    <option value="NON_VEG">Non-Veg</option>
                    <option value="EGG">Egg</option>
                  </Select>
                  <Input
                    label="Opening Stock"
                    type="number"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                  />
                  <Input
                    label="Low Stock Alert"
                    type="number"
                    value={lowStockAlert}
                    onChange={(e) => setLowStockAlert(e.target.value)}
                  />
                </div>

                <div className="flex items-center gap-4 pt-1">
                  <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={priceIncludesGst}
                      onChange={(e) => setPriceIncludesGst(e.target.checked)}
                    />
                    Price includes GST
                  </label>
                  <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFavourite}
                      onChange={(e) => setIsFavourite(e.target.checked)}
                    />
                    Favourite
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </Drawer>

      {/* Stock Adjustment Modal */}
      <Modal
        open={Boolean(adjustItem)}
        onClose={() => setAdjustItem(null)}
        title={`Adjust Stock · ${adjustItem?.name || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustItem(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={applyStockAdjustment}>
              Update Stock
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="text-[13px] text-[var(--text-secondary)]">
            Current stock:{' '}
            <strong className="text-[var(--text-primary)] tabular-nums">
              {adjustItem?.stockQuantity} {adjustItem?.unit}
            </strong>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['ADD', 'Receive (+)'],
                ['REDUCE', 'Reduce (-)'],
                ['SET', 'Set Exact (=)'],
              ] as const
            ).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                onClick={() => setAdjustMode(m)}
                className={`h-9 rounded-[6px] border text-[12.5px] font-medium cursor-pointer ${
                  adjustMode === m
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-default)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <Input
            label="Quantity"
            type="number"
            min={0}
            value={adjustQty}
            onChange={(e) => setAdjustQty(e.target.value)}
            autoFocus
          />
          <Input
            label="Reason / Note"
            placeholder="e.g. Stock count, damaged"
            value={adjustReason}
            onChange={(e) => setAdjustReason(e.target.value)}
          />
        </div>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Items from CSV"
        footer={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" disabled={csvRows.length === 0} onClick={importCsvRows}>
              Import {csvRows.length} Items
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-[13px] text-[var(--text-secondary)]">
            Upload a CSV with columns: <code className="font-mono-code">name, price, mrp, cost, category, unit, gst, hsn, sku, barcode, stock</code>.
          </p>
          <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} />
          {csvRows.length > 0 && (
            <div className="text-[12.5px] text-[var(--positive-fg)]">
              Ready to import {csvRows.length} rows.
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
