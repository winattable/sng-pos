import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Edit3,
  Heart,
  Layers,
  Package,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { useChromeVisible } from '../../components/AppShell';
import { ClothingImagePicker } from '../../components/ClothingImagePicker';
import { BUSINESS_TYPES, type ItemEntity } from '../../types/sng';
import { formatPaise, paiseToRupeesInput, rupeesToPaise } from '../../utils/money';
import {
  DietaryDot,
  SngCard,
  SngCompactSwitch,
  SngEmptyState,
  SngFilterPill,
  SngPillServiceCard,
  SngSegmentedTabs,
  SngStatusPill,
} from '../../components/SngComponents';
import { SngCubeIcon } from '../../components/SngIcons';

export const ItemsPage: React.FC<{ initialImportOpen?: boolean }> = ({ initialImportOpen = false }) => {
  const {
    state,
    upsertItem,
    toggleItemActive,
    toggleItemFavorite,
    adjustItemStock,
    bulkUpsertItems,
    upsertCategory,
  } = useSng();
  const chromeVisible = useChromeVisible();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'ITEMS' | 'CATEGORIES'>('ITEMS');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'FAV' | 'LOW' | 'INACTIVE'>('ALL');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [editingItem, setEditingItem] = useState<Partial<ItemEntity> | null>(null);
  const [stockItem, setStockItem] = useState<ItemEntity | null>(null);
  const [stockDelta, setStockDelta] = useState('10');
  const [newCatName, setNewCatName] = useState('');
  const [newCatStation, setNewCatStation] = useState('KITCHEN');
  const [showCatModal, setShowCatModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(initialImportOpen);
  const [csvText, setCsvText] = useState(
    'name,price_rupees,unit,gst_percent,stock,hsn,barcode\nVada Pav,35,pcs,5,60,2106,8902001\nSabudana Khichdi,90,plate,5,30,2106,8902002'
  );
  const [importResult, setImportResult] = useState<string | null>(null);

  const isRestaurant = state.shop.businessType === 'RESTAURANT';
  const showDietary = BUSINESS_TYPES[state.shop.businessType].showsDietaryTags;

  const baseFilteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.items.filter((it) => {
      if (filter === 'ALL' && !it.isActive) return false;
      if (filter === 'FAV' && (!it.isActive || !it.isFavorite)) return false;
      if (filter === 'LOW' && (!it.isActive || it.stockQuantity > it.lowStockAlert)) return false;
      if (filter === 'INACTIVE' && it.isActive) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.barcode.toLowerCase().includes(q) ||
        it.itemCode.toLowerCase().includes(q)
      );
    });
  }, [state.items, filter, search]);

  const restaurantCategories = useMemo(
    () => [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [state.categories]
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of baseFilteredItems) {
      counts.set(it.categoryId, (counts.get(it.categoryId) || 0) + 1);
    }
    return counts;
  }, [baseFilteredItems]);

  const filteredItems = useMemo(() => {
    if (!isRestaurant || selectedCategoryId === 'ALL') return baseFilteredItems;
    return baseFilteredItems.filter((it) => it.categoryId === selectedCategoryId);
  }, [baseFilteredItems, isRestaurant, selectedCategoryId]);

  const activeCount = state.items.filter((i) => i.isActive).length;

  // Form state for Add/Edit Item
  const [formName, setFormName] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formCategory, setFormCategory] = useState(state.categories[0]?.id || '');
  const [formUnit, setFormUnit] = useState('pcs');
  const [formGst, setFormGst] = useState('5');
  const [formStock, setFormStock] = useState('50');
  const [formLowStock, setFormLowStock] = useState('10');
  const [formBarcode, setFormBarcode] = useState('');
  const [formHsn, setFormHsn] = useState('');
  const [formDietary, setFormDietary] = useState<'VEG' | 'NON_VEG' | 'EGG' | 'NONE'>('VEG');
  const [formPhotoUri, setFormPhotoUri] = useState('');
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);

  const openItemModal = (item?: ItemEntity) => {
    if (item) {
      setEditingItem(item);
      setFormName(item.name);
      setFormPrice(paiseToRupeesInput(item.pricePaise));
      setFormCategory(item.categoryId);
      setFormUnit(item.unit);
      setFormGst(String(item.gstRateBasisPoints / 100));
      setFormStock(String(item.stockQuantity));
      setFormLowStock(String(item.lowStockAlert));
      setFormBarcode(item.barcode);
      setFormHsn(item.hsnCode);
      setFormDietary(item.dietaryType);
      setFormPhotoUri(item.photoUri || '');
    } else {
      setEditingItem({});
      setFormName('');
      setFormPrice('');
      setFormCategory(
        isRestaurant && selectedCategoryId !== 'ALL'
          ? selectedCategoryId
          : state.categories[0]?.id || ''
      );
      setFormUnit(BUSINESS_TYPES[state.shop.businessType].defaultUnit);
      setFormGst('5');
      setFormStock('50');
      setFormLowStock('10');
      setFormBarcode('');
      setFormHsn('');
      setFormDietary(showDietary ? 'VEG' : 'NONE');
      setFormPhotoUri('');
    }
  };

  const saveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    upsertItem({
      id: editingItem?.id,
      name: formName.trim(),
      pricePaise: rupeesToPaise(formPrice),
      categoryId: formCategory,
      unit: formUnit || 'pcs',
      gstRateBasisPoints: Math.round(parseFloat(formGst || '0') * 100),
      stockQuantity: parseFloat(formStock || '0'),
      lowStockAlert: parseFloat(formLowStock || '5'),
      barcode: formBarcode.trim(),
      hsnCode: formHsn.trim(),
      dietaryType: formDietary,
      photoUri: formPhotoUri,
    });
    setEditingItem(null);
  };

  const parseCsvPreview = useMemo(() => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    return lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim());
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h] = cols[i] ?? '';
      });
      return {
        name: obj.name || obj.item_name || '',
        pricePaise: rupeesToPaise(obj.price_rupees || obj.price || '0'),
        unit: obj.unit || 'pcs',
        gstRateBasisPoints: Math.round(parseFloat(obj.gst_percent || '5') * 100),
        stockQuantity: parseFloat(obj.stock || '25'),
        hsnCode: obj.hsn || '',
        barcode: obj.barcode || '',
      };
    });
  }, [csvText]);

  const handleRunImport = () => {
    const count = bulkUpsertItems(parseCsvPreview);
    setImportResult(`Successfully imported/updated ${count} items.`);
    setTimeout(() => {
      setImportResult(null);
      setShowCsvModal(false);
    }, 1400);
  };

  return (
    <div className="space-y-4 sng-fade-in">
      {/* Segmented Tabs */}
      <SngSegmentedTabs
        tabs={[
          { id: 'ITEMS', label: `Items (${state.items.length})` },
          { id: 'CATEGORIES', label: `Categories (${state.categories.length})` },
        ]}
        activeId={tab}
        onChange={(id) => setTab(id as 'ITEMS' | 'CATEGORIES')}
      />

      {/* Store Summary Pill with Import > */}
      <SngPillServiceCard
        title={state.shop.name}
        subtitle={`${activeCount} active items · ${state.categories.length} categories`}
        icon={<Package size={19} />}
        iconCircleBg="var(--sng-soft-blue)"
        iconTint="var(--sng-primary)"
        onClick={() => setShowCsvModal(true)}
        trailing={
          <span className="text-[13.5px] font-bold text-[var(--sng-primary)] inline-flex items-center gap-1 shrink-0">
            <Upload size={15} /> Import &gt;
          </span>
        }
      />

      {tab === 'ITEMS' ? (
        <>
          {/* Search + Filter Chips */}
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item name, barcode, SKU..."
                className="w-full h-[46px] pl-11 pr-4 rounded-full bg-[var(--sng-surface)] border border-[var(--sng-border)] text-[14.5px] outline-none focus:border-[var(--sng-primary)]"
              />
            </div>
            <button
              type="button"
              onClick={() => openItemModal()}
              className="hidden lg:inline-flex sng-primary-btn px-5 items-center gap-2 text-[14.5px] cursor-pointer"
            >
              <Plus size={18} /> Add item
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <SngFilterPill label="All" selected={filter === 'ALL'} onClick={() => setFilter('ALL')} />
            <SngFilterPill label="Favourites ★" selected={filter === 'FAV'} onClick={() => setFilter('FAV')} />
            <SngFilterPill label="Low Stock" selected={filter === 'LOW'} onClick={() => setFilter('LOW')} />
            <SngFilterPill label="Show Inactive" selected={filter === 'INACTIVE'} onClick={() => setFilter('INACTIVE')} />
          </div>

          {isRestaurant ? (
            /* Ezo-Style Split Layout for Restaurant Mode: Left Category Rail + Right Items List */
            <div className="flex gap-2.5 sm:gap-4 items-start">
              {/* Left Category Rail */}
              <aside
                aria-label="Menu Categories"
                className="w-[100px] sm:w-[172px] shrink-0 sticky top-[62px] max-h-[calc(100vh-148px)] overflow-y-auto bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] divide-y divide-[var(--border-default)]"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId('ALL')}
                  className={`w-full px-2.5 sm:px-3 py-2.5 text-left transition-colors cursor-pointer border-l-[3px] ${
                    selectedCategoryId === 'ALL'
                      ? 'border-l-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'border-l-transparent text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="text-[12.5px] sm:text-[13.5px] leading-tight break-words">All Menu</div>
                  <div className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                    {baseFilteredItems.length} items
                  </div>
                </button>
                {restaurantCategories.map((cat) => {
                  const active = selectedCategoryId === cat.id;
                  const count = categoryCounts.get(cat.id) || 0;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`w-full px-2.5 sm:px-3 py-2.5 text-left transition-colors cursor-pointer border-l-[3px] ${
                        active
                          ? 'border-l-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                          : 'border-l-transparent text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <div className="text-[12.5px] sm:text-[13.5px] leading-tight break-words">{cat.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                        {count} {count === 1 ? 'item' : 'items'}
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowCatModal(true)}
                  className="w-full px-2.5 sm:px-3 py-2.5 text-left text-[12px] font-medium text-[var(--accent)] hover:bg-[var(--bg-subtle)] flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={13} /> Category
                </button>
              </aside>

              {/* Right Selected Category Items */}
              <div className="flex-1 min-w-0 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {selectedCategoryId === 'ALL'
                      ? 'All Menu Items'
                      : restaurantCategories.find((c) => c.id === selectedCategoryId)?.name || 'Category'}
                  </div>
                  <span className="text-[12px] text-[var(--text-muted)] tabular-nums shrink-0">
                    {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {filteredItems.length === 0 ? (
                  <SngCard>
                    <SngEmptyState
                      icon={<SngCubeIcon size={28} />}
                      title="No items in this category"
                      description="Tap Add item to add a dish here, or pick another category on the left."
                    />
                  </SngCard>
                ) : (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
                    {filteredItems.map((item) => {
                      const cat = state.categories.find((c) => c.id === item.categoryId);
                      const isLow = item.stockQuantity <= item.lowStockAlert;
                      return (
                        <SngCard key={item.id} className="!p-3 flex flex-col gap-2">
                          <div className="flex items-start gap-2.5">
                            {item.photoUri ? (
                              <img
                                src={item.photoUri}
                                alt={item.name}
                                className="w-10 h-10 rounded-[8px] object-cover border border-[var(--sng-border)] bg-white shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-[8px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] font-bold text-[12px] flex items-center justify-center shrink-0">
                                {item.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                {showDietary && <DietaryDot type={item.dietaryType} />}
                                <span className="text-[14px] font-bold leading-snug break-words">{item.name}</span>
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap mt-1 text-[12px] text-[var(--sng-text-secondary)]">
                                <span>{cat?.name || 'General'}</span>
                                {item.barcode && <span className="font-mono-code">· #{item.barcode}</span>}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStockItem(item);
                                    setStockDelta('10');
                                  }}
                                  className="cursor-pointer"
                                >
                                  <SngStatusPill
                                    text={`${item.stockQuantity} ${item.unit}`}
                                    variant={isLow ? 'amber' : 'muted'}
                                  />
                                </button>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[15px] font-bold tabular-nums">
                                {formatPaise(item.pricePaise)}
                              </div>
                              <div className="text-[10.5px] text-[var(--sng-text-secondary)]">
                                GST {item.gstRateBasisPoints / 100}%
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-[var(--sng-border)]/70">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleItemFavorite(item.id)}
                                aria-label="Toggle favorite"
                                className="h-8 px-2 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-semibold hover:bg-[var(--sng-surface-muted)] cursor-pointer text-[var(--sng-text-secondary)]"
                              >
                                <Heart
                                  size={14}
                                  className={item.isFavorite ? 'fill-[#F04B2D] text-[#F04B2D]' : ''}
                                />
                                <span>{item.isFavorite ? 'Fav' : 'Star'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openItemModal(item)}
                                className="h-8 px-2 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-semibold hover:bg-[var(--sng-surface-muted)] cursor-pointer text-[var(--sng-text-secondary)]"
                              >
                                <Edit3 size={14} />
                                <span>Edit</span>
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="text-[11.5px] font-semibold text-[var(--sng-text-secondary)]">
                                {item.isActive ? 'Active' : 'Hidden'}
                              </span>
                              <SngCompactSwitch
                                checked={item.isActive}
                                onChange={(next) => toggleItemActive(item.id, next)}
                                ariaLabel={`Toggle ${item.name}`}
                              />
                            </div>
                          </div>
                        </SngCard>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : filteredItems.length === 0 ? (
            <SngCard>
              <SngEmptyState
                icon={<SngCubeIcon size={32} />}
                title="No matching items"
                description="Try clearing search filters or add a new item."
              />
            </SngCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredItems.map((item) => {
                const cat = state.categories.find((c) => c.id === item.categoryId);
                const isLow = item.stockQuantity <= item.lowStockAlert;
                return (
                  <SngCard key={item.id} className="!p-3.5 flex flex-col gap-2.5">
                    <div className="flex items-start gap-3">
                      {item.photoUri ? (
                        <img
                          src={item.photoUri}
                          alt={item.name}
                          className="w-12 h-12 rounded-[14px] object-cover border border-[var(--sng-border)] bg-white shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-[14px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] font-bold text-[13px] flex items-center justify-center shrink-0">
                          {item.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          {showDietary && <DietaryDot type={item.dietaryType} />}
                          <span className="text-[15px] font-bold leading-snug break-words">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap mt-1 text-[12.5px] text-[var(--sng-text-secondary)]">
                          <span>{cat?.name || 'General'}</span>
                          {item.barcode && <span>· #{item.barcode}</span>}
                          <button
                            type="button"
                            onClick={() => {
                              setStockItem(item);
                              setStockDelta('10');
                            }}
                            className="cursor-pointer"
                          >
                            <SngStatusPill
                              text={`${item.stockQuantity} ${item.unit}`}
                              variant={isLow ? 'amber' : 'muted'}
                            />
                          </button>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[16px] font-bold tabular-nums">
                          {formatPaise(item.pricePaise)}
                        </div>
                        <div className="text-[11px] text-[var(--sng-text-secondary)]">
                          GST {item.gstRateBasisPoints / 100}%
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--sng-border)]/70">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleItemFavorite(item.id)}
                          aria-label="Toggle favorite"
                          className="h-9 px-2.5 rounded-full inline-flex items-center gap-1 text-[12.5px] font-semibold hover:bg-[var(--sng-surface-muted)] cursor-pointer text-[var(--sng-text-secondary)]"
                        >
                          <Heart
                            size={16}
                            className={item.isFavorite ? 'fill-[#F04B2D] text-[#F04B2D]' : ''}
                          />
                          <span>{item.isFavorite ? 'Fav' : 'Star'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openItemModal(item)}
                          className="h-9 px-2.5 rounded-full inline-flex items-center gap-1 text-[12.5px] font-semibold hover:bg-[var(--sng-surface-muted)] cursor-pointer text-[var(--sng-text-secondary)]"
                        >
                          <Edit3 size={15} />
                          <span>Edit</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[12px] font-semibold text-[var(--sng-text-secondary)]">
                          {item.isActive ? 'Active' : 'Hidden'}
                        </span>
                        <SngCompactSwitch
                          checked={item.isActive}
                          onChange={(next) => toggleItemActive(item.id, next)}
                          ariaLabel={`Toggle ${item.name}`}
                        />
                      </div>
                    </div>
                  </SngCard>
                );
              })}
            </div>
          )}

          {/* Mobile Floating CTA */}
          <div
            className={`lg:hidden fixed bottom-[86px] left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[440px] z-30 sng-fab-glide ${
              chromeVisible ? '' : 'sng-fab-glide-down'
            }`}
          >
            <button
              type="button"
              onClick={() => openItemModal()}
              className="sng-primary-btn w-full flex items-center justify-center gap-2 text-[15.5px] cursor-pointer"
            >
              <Plus size={20} /> Add item
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowCatModal(true)}
              className="sng-primary-btn px-5 inline-flex items-center gap-2 text-[14px] cursor-pointer"
            >
              <Plus size={18} /> Add category
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.categories.map((cat) => {
              const count = state.items.filter((i) => i.categoryId === cat.id).length;
              return (
                <SngCard key={cat.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center">
                      <Layers size={19} />
                    </div>
                    <div>
                      <div className="text-[15.5px] font-bold">{cat.name}</div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)]">
                        {count} items · KOT Station: {cat.kotStation}
                      </div>
                    </div>
                  </div>
                  <SngStatusPill text="Active" variant="green" />
                </SngCard>
              );
            })}
          </div>
        </div>
      )}

      {/* Add/Edit Item Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          onClick={() => setEditingItem(null)}
        >
          <form
            onSubmit={saveItem}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] max-h-[90dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-3.5 shadow-2xl sng-fade-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[19px] font-bold">{editingItem.id ? 'Edit Item' : 'Add New Item'}</h3>
              <button type="button" onClick={() => setEditingItem(null)} className="w-9 h-9 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--sng-bg)] border border-[var(--sng-border)]">
                {formPhotoUri ? (
                  <img src={formPhotoUri} alt="Item" className="w-14 h-14 rounded-xl object-cover border border-[var(--sng-border)] bg-white shrink-0" />
                ) : (
                  <div className="w-14 h-14 rounded-xl border border-dashed border-[var(--sng-border)] bg-[var(--sng-surface)] flex items-center justify-center text-[var(--sng-text-secondary)] shrink-0">
                    <Camera size={18} />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-[12.5px] font-bold">Product Image (Optional)</div>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    <button
                      type="button"
                      onClick={() => setPhotoPickerOpen(true)}
                      className="min-h-[32px] px-3 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Camera size={12} /> Browse Preloaded / Upload
                    </button>
                    {formPhotoUri && (
                      <button
                        type="button"
                        onClick={() => setFormPhotoUri('')}
                        className="min-h-[32px] px-2.5 rounded-full border border-[var(--sng-border)] text-[11.5px] font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">Item Name *</label>
                <input required value={formName} onChange={(e) => setFormName(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14.5px] bg-[var(--sng-surface)]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">Selling Price (₹) *</label>
                  <input required type="number" step="0.01" value={formPrice} onChange={(e) => setFormPrice(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14.5px] bg-[var(--sng-surface)]" />
                </div>
                <div>
                  <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">Category</label>
                  <select value={formCategory} onChange={(e) => setFormCategory(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--sng-border)] px-3 py-2.5 text-[14.5px] bg-[var(--sng-surface)]">
                    {state.categories.map((c) => (
                      <option key={c.id} value={c.id} className="text-[#111827]">{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">Unit</label>
                  <input value={formUnit} onChange={(e) => setFormUnit(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[14px] bg-[var(--sng-surface)]" />
                </div>
                <div>
                  <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">GST %</label>
                  <select value={formGst} onChange={(e) => setFormGst(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--sng-border)] px-2.5 py-2 text-[14px] bg-[var(--sng-surface)]">
                    {['0', '5', '12', '18', '28'].map((g) => (
                      <option key={g} value={g} className="text-[#111827]">{g}%</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">Stock</label>
                  <input type="number" value={formStock} onChange={(e) => setFormStock(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[14px] bg-[var(--sng-surface)]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">Barcode / SKU</label>
                  <input value={formBarcode} onChange={(e) => setFormBarcode(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[14px] bg-[var(--sng-surface)]" />
                </div>
                <div>
                  <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">HSN Code</label>
                  <input value={formHsn} onChange={(e) => setFormHsn(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[14px] bg-[var(--sng-surface)]" />
                </div>
              </div>
              {showDietary && (
                <div className="flex gap-2">
                  {(['VEG', 'NON_VEG', 'EGG', 'NONE'] as const).map((dt) => (
                    <button
                      key={dt}
                      type="button"
                      onClick={() => setFormDietary(dt)}
                      className={`flex-1 py-2 rounded-xl text-[12px] font-bold border cursor-pointer ${
                        formDietary === dt
                          ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-primary)] text-[var(--sng-primary)]'
                          : 'border-[var(--sng-border)] text-[var(--sng-text-secondary)]'
                      }`}
                    >
                      {dt}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="submit" className="sng-primary-btn w-full text-[15px] cursor-pointer">
              Save Item
            </button>
          </form>
        </div>
      )}

      {/* Stock Adjust Modal */}
      {stockItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[380px] rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold">Adjust Stock</h3>
              <button type="button" onClick={() => setStockItem(null)}><X size={18} /></button>
            </div>
            <div className="text-[14px] text-[var(--sng-text-secondary)]">
              <strong>{stockItem.name}</strong> · Current: {stockItem.stockQuantity} {stockItem.unit}
            </div>
            <input
              type="number"
              value={stockDelta}
              onChange={(e) => setStockDelta(e.target.value)}
              className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[16px] font-bold bg-[var(--sng-surface)]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  adjustItemStock(stockItem.id, Math.abs(parseFloat(stockDelta || '0')));
                  setStockItem(null);
                }}
                className="min-h-[46px] rounded-full bg-[#16A34A] text-white font-bold text-[14px] cursor-pointer"
              >
                + Add Stock
              </button>
              <button
                type="button"
                onClick={() => {
                  adjustItemStock(stockItem.id, -Math.abs(parseFloat(stockDelta || '0')));
                  setStockItem(null);
                }}
                className="min-h-[46px] rounded-full bg-[var(--sng-danger)] text-white font-bold text-[14px] cursor-pointer"
              >
                − Reduce Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[380px] rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold">New Category</h3>
              <button type="button" onClick={() => setShowCatModal(false)}><X size={18} /></button>
            </div>
            <input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category name (e.g. Starters)"
              className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14.5px] bg-[var(--sng-surface)]"
            />
            <select
              value={newCatStation}
              onChange={(e) => setNewCatStation(e.target.value)}
              className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14.5px] bg-[var(--sng-surface)]"
            >
              <option value="KITCHEN" className="text-[#111827]">KOT Station: KITCHEN</option>
              <option value="BEVERAGE_BAR" className="text-[#111827]">KOT Station: BEVERAGE_BAR</option>
              <option value="DESSERT" className="text-[#111827]">KOT Station: DESSERT</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (newCatName.trim()) {
                  upsertCategory(newCatName.trim(), newCatStation);
                  setNewCatName('');
                  setShowCatModal(false);
                }
              }}
              className="sng-primary-btn w-full text-[15px] cursor-pointer"
            >
              Save Category
            </button>
          </div>
        </div>
      )}

      {/* CSV Bulk Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
          <div className="w-full max-w-[620px] rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-4 shadow-2xl sng-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[19px] font-bold">CSV Bulk Catalog Import</h3>
                <p className="text-[13px] text-[var(--sng-text-secondary)]">
                  Upload or paste CSV (`name,price_rupees,unit,gst_percent,stock,hsn,barcode`)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCsvModal(false);
                  if (initialImportOpen) navigate('/items');
                }}
              >
                <X size={20} />
              </button>
            </div>

            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                file.text().then(setCsvText);
              }}
              className="block w-full text-[13px] text-[var(--sng-text-secondary)] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[var(--sng-soft-blue)] file:text-[var(--sng-primary)] file:font-semibold"
            />

            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-xl border border-[var(--sng-border)] p-3 font-receipt text-[12px] bg-[var(--sng-surface-muted)]"
            />

            <div className="rounded-xl border border-[var(--sng-border)] overflow-hidden">
              <div className="bg-[var(--sng-surface-muted)] px-3 py-2 text-[12px] font-bold">
                Live Validation Preview ({parseCsvPreview.length} rows detected)
              </div>
              <div className="max-h-36 overflow-y-auto divide-y divide-[var(--sng-border)] text-[12.5px]">
                {parseCsvPreview.map((row, idx) => (
                  <div key={idx} className="px-3 py-1.5 flex items-center justify-between">
                    <span className="font-semibold">{row.name}</span>
                    <span className="tabular-nums text-[var(--sng-text-secondary)]">
                      {formatPaise(row.pricePaise)} · {row.stockQuantity} {row.unit} · GST {row.gstRateBasisPoints / 100}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {importResult && (
              <div className="rounded-xl bg-[var(--sng-success-soft)] text-[var(--sng-success)] px-3 py-2 text-[13px] font-bold">
                {importResult}
              </div>
            )}

            <button
              type="button"
              onClick={handleRunImport}
              disabled={parseCsvPreview.length === 0}
              className="sng-primary-btn w-full text-[15px] cursor-pointer disabled:opacity-50"
            >
              Import {parseCsvPreview.length} Items Now
            </button>
          </div>
        </div>
      )}
      <ClothingImagePicker
        open={photoPickerOpen}
        value={formPhotoUri}
        onClose={() => setPhotoPickerOpen(false)}
        onSelect={(url) => setFormPhotoUri(url)}
      />
    </div>
  );
};
