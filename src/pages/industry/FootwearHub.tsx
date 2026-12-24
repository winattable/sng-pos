import React, { useMemo, useState } from 'react';
import { useSng } from '../../store/SngContext';
import type {
  FwExchangeEntity,
  FwOfferEntity,
  FwProductEntity,
  FwVariantEntity,
} from '../../types/industry';
import { formatDateOnly, formatPaise, newUuid, rupeesToPaise } from '../../utils/money';
import {
  AddButton,
  EmptyNote,
  Field,
  Kpi,
  Modal,
  Row,
  inputCls,
  useHubSettings,
  useQuickBill,
  useToast,
} from './hubKit';

const CATEGORIES = [
  'Sports Shoes',
  'Formal Shoes',
  'Casual Shoes',
  'Sneakers',
  'Sandals',
  'Slippers',
  'Boots',
  'School Shoes',
];
const GENDERS: FwProductEntity['gender'][] = ['Men', 'Women', 'Kids', 'Unisex'];
const SIZE_SYSTEMS: FwVariantEntity['sizeSystem'][] = ['UK', 'US', 'EU', 'IN'];
const GST_OPTIONS = [500, 1200, 1800];
const EXCHANGE_TYPES: FwExchangeEntity['exchangeType'][] = [
  'SIZE_EXCHANGE',
  'COLOUR_EXCHANGE',
  'MODEL_EXCHANGE',
  'RETURN',
];
const OFFER_TYPES: FwOfferEntity['offerType'][] = ['BOGO', 'B2G1', 'PERCENT', 'FIXED', 'COMBO'];
const OFFER_SCOPES: FwOfferEntity['targetScope'][] = ['ALL', 'BRAND', 'CATEGORY'];

export const FootwearHub: React.FC<{ tab: string }> = ({ tab }) => {
  const { state, updateIndustryData } = useSng();
  const data = state.industryData;
  const { numbers, strings } = useHubSettings('FOOTWEAR');
  const quickBill = useQuickBill();
  const [toastNode, showToast] = useToast();

  const defaultSizeSystem = (strings.defaultSizeSystem as FwVariantEntity['sizeSystem']) || 'UK';
  const exchangeWindowDays = numbers.footwearExchangeWindowDays ?? 7;

  const [search, setSearch] = useState('');
  const [productModal, setProductModal] = useState(false);
  const [variantProductId, setVariantProductId] = useState<string | null>(null);
  const [sellVariantId, setSellVariantId] = useState<string | null>(null);
  const [exchangeModal, setExchangeModal] = useState(false);
  const [offerModal, setOfferModal] = useState(false);

  const [productForm, setProductForm] = useState({
    brand: '',
    modelName: '',
    sku: '',
    category: 'Sneakers',
    gender: 'Men' as FwProductEntity['gender'],
    collection: '',
    material: '',
    description: '',
    purchase: '',
    mrp: '',
    sale: '',
    gstRateBps: '1200',
  });
  const [variantForm, setVariantForm] = useState({
    sizeSystem: defaultSizeSystem,
    sizeLabel: '8',
    colour: 'Black',
    materialVariant: '',
    barcode: '',
    stockQty: '5',
    lowStockAlert: '2',
  });
  const [sellForm, setSellForm] = useState({
    qty: '1',
    discount: '',
    customerName: '',
    paymentMethod: 'CASH' as 'CASH' | 'UPI' | 'CARD' | 'CREDIT',
  });
  const [exchangeForm, setExchangeForm] = useState({
    originalBillNo: '',
    customerName: '',
    customerPhone: '',
    exchangeType: 'SIZE_EXCHANGE' as FwExchangeEntity['exchangeType'],
    restockVariantId: '',
    deductVariantId: '',
    priceDiff: '0',
    reason: '',
  });
  const [offerForm, setOfferForm] = useState({
    title: '',
    offerType: 'PERCENT' as FwOfferEntity['offerType'],
    targetScope: 'ALL' as FwOfferEntity['targetScope'],
    targetValue: '',
    discountValue: '10',
  });

  const variantLabel = (v: FwVariantEntity) => {
    const p = data.fwProducts.find((x) => x.id === v.productId);
    return `${p ? `${p.brand} ${p.modelName}` : 'Model'} · ${v.sizeSystem} ${v.sizeLabel} · ${v.colour}`;
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.fwProducts;
    return data.fwProducts.filter((p) => {
      if (
        p.brand.toLowerCase().includes(q) ||
        p.modelName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      ) {
        return true;
      }
      return data.fwVariants.some(
        (v) =>
          v.productId === p.id &&
          (v.barcode.toLowerCase().includes(q) ||
            v.colour.toLowerCase().includes(q) ||
            v.sizeLabel.toLowerCase().includes(q))
      );
    });
  }, [data.fwProducts, data.fwVariants, search]);

  const totalPairs = data.fwVariants.reduce((s, v) => s + v.stockQty, 0);
  const lowStockSizes = data.fwVariants.filter((v) => v.isActive && v.stockQty <= v.lowStockAlert).length;
  const activeOffers = data.fwOffers.filter((o) => o.isActive).length;

  const submitProduct = () => {
    if (!productForm.brand.trim() || !productForm.modelName.trim()) {
      showToast('Enter brand and model name.', 'error');
      return;
    }
    const now = Date.now();
    const created: FwProductEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      brand: productForm.brand.trim(),
      modelName: productForm.modelName.trim(),
      sku: productForm.sku.trim() || `FW-${String(data.fwProducts.length + 1).padStart(3, '0')}`,
      category: productForm.category,
      gender: productForm.gender,
      collection: productForm.collection.trim(),
      material: productForm.material.trim(),
      description: productForm.description.trim(),
      purchasePaise: rupeesToPaise(productForm.purchase),
      mrpPaise: rupeesToPaise(productForm.mrp || productForm.sale),
      salePaise: rupeesToPaise(productForm.sale || productForm.mrp),
      gstRateBps: Math.max(0, Number(productForm.gstRateBps) || 1200),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, fwProducts: [created, ...d.fwProducts] }));
    setProductModal(false);
    setProductForm((f) => ({ ...f, brand: '', modelName: '', sku: '', purchase: '', mrp: '', sale: '' }));
    showToast(`Added ${created.brand} ${created.modelName}`);
  };

  const submitVariant = () => {
    if (!variantProductId || !variantForm.sizeLabel.trim()) {
      showToast('Enter a size label (e.g. 7.5, 8, 9).', 'error');
      return;
    }
    const now = Date.now();
    const created: FwVariantEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      productId: variantProductId,
      sizeSystem: variantForm.sizeSystem,
      sizeLabel: variantForm.sizeLabel.trim(),
      colour: variantForm.colour.trim() || 'Black',
      materialVariant: variantForm.materialVariant.trim(),
      barcode: variantForm.barcode.trim(),
      stockQty: Math.max(0, Math.round(Number(variantForm.stockQty) || 0)),
      lowStockAlert: Math.max(0, Math.round(Number(variantForm.lowStockAlert) || 0)),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, fwVariants: [created, ...d.fwVariants] }));
    setVariantProductId(null);
    setVariantForm((f) => ({ ...f, barcode: '' }));
    showToast(`Added size ${created.sizeSystem} ${created.sizeLabel} (${created.colour})`);
  };

  const sellVariant = data.fwVariants.find((v) => v.id === sellVariantId);
  const sellProduct = sellVariant ? data.fwProducts.find((p) => p.id === sellVariant.productId) : undefined;
  const confirmSellPair = () => {
    if (!sellVariant || !sellProduct) return;
    const qty = Math.max(1, Math.round(Number(sellForm.qty) || 1));
    if (qty > sellVariant.stockQty) {
      showToast(`Only ${sellVariant.stockQty} pair(s) in stock.`, 'error');
      return;
    }
    const discountPaise = rupeesToPaise(sellForm.discount);
    quickBill({
      itemId: sellVariant.id,
      itemName: `${sellProduct.brand} ${sellProduct.modelName} (${sellVariant.sizeSystem} ${sellVariant.sizeLabel} ${sellVariant.colour})`,
      unitPricePaise: sellProduct.salePaise,
      quantity: qty,
      discountPaise,
      gstRateBps: sellProduct.gstRateBps,
      customerName: sellForm.customerName,
      paymentMethod: sellForm.paymentMethod,
      referenceNote: sellVariant.barcode ? `Barcode ${sellVariant.barcode}` : 'Footwear sale',
    });
    updateIndustryData((d) => ({
      ...d,
      fwVariants: d.fwVariants.map((v) =>
        v.id === sellVariant.id ? { ...v, stockQty: Math.max(0, v.stockQty - qty), updatedAt: Date.now() } : v
      ),
    }));
    setSellVariantId(null);
    setSellForm({ qty: '1', discount: '', customerName: '', paymentMethod: 'CASH' });
    showToast(`Sold ${qty} pair(s) of ${sellProduct.brand} ${sellProduct.modelName}`);
  };

  const submitExchange = () => {
    if (!exchangeForm.customerName.trim()) {
      showToast('Enter customer name.', 'error');
      return;
    }
    if (
      exchangeForm.exchangeType !== 'RETURN' &&
      exchangeForm.restockVariantId &&
      exchangeForm.restockVariantId === exchangeForm.deductVariantId
    ) {
      showToast('Returned and replacement variant cannot be the same.', 'error');
      return;
    }
    const now = Date.now();
    const restockV = data.fwVariants.find((v) => v.id === exchangeForm.restockVariantId);
    const deductV =
      exchangeForm.exchangeType !== 'RETURN'
        ? data.fwVariants.find((v) => v.id === exchangeForm.deductVariantId)
        : undefined;

    const created: FwExchangeEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      originalBillNo: exchangeForm.originalBillNo.trim(),
      customerName: exchangeForm.customerName.trim(),
      customerPhone: exchangeForm.customerPhone.trim(),
      exchangeType: exchangeForm.exchangeType,
      oldVariantLabel: restockV ? variantLabel(restockV) : 'Not selected',
      newVariantLabel: deductV ? variantLabel(deductV) : exchangeForm.exchangeType === 'RETURN' ? 'Returned' : 'Not selected',
      priceDiffPaise: rupeesToPaise(exchangeForm.priceDiff),
      reason: exchangeForm.reason.trim(),
      restockVariantId: exchangeForm.restockVariantId,
      deductVariantId: exchangeForm.exchangeType !== 'RETURN' ? exchangeForm.deductVariantId : '',
      createdAt: now,
    };

    // Atomic stock adjustment: restock returned (+1) and deduct replacement (-1, clamped >= 0).
    updateIndustryData((d) => ({
      ...d,
      fwExchanges: [created, ...d.fwExchanges],
      fwVariants: d.fwVariants.map((v) => {
        let delta = 0;
        if (created.restockVariantId && v.id === created.restockVariantId) delta += 1;
        if (created.exchangeType !== 'RETURN' && created.deductVariantId && v.id === created.deductVariantId) delta -= 1;
        if (delta === 0) return v;
        return { ...v, stockQty: Math.max(0, v.stockQty + delta), updatedAt: now };
      }),
    }));
    setExchangeModal(false);
    setExchangeForm({
      originalBillNo: '',
      customerName: '',
      customerPhone: '',
      exchangeType: 'SIZE_EXCHANGE',
      restockVariantId: '',
      deductVariantId: '',
      priceDiff: '0',
      reason: '',
    });
    showToast(`Logged ${created.exchangeType.replace(/_/g, ' ')} & updated stock`);
  };

  const submitOffer = () => {
    if (!offerForm.title.trim()) {
      showToast('Enter offer title.', 'error');
      return;
    }
    const now = Date.now();
    const created: FwOfferEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      title: offerForm.title.trim(),
      offerType: offerForm.offerType,
      targetScope: offerForm.targetScope,
      targetValue: offerForm.targetValue.trim(),
      discountValue: Math.max(0, Number(offerForm.discountValue) || 0),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, fwOffers: [created, ...d.fwOffers] }));
    setOfferModal(false);
    setOfferForm({ title: '', offerType: 'PERCENT', targetScope: 'ALL', targetValue: '', discountValue: '10' });
    showToast(`Created offer "${created.title}"`);
  };

  return (
    <div className="space-y-4">
      {toastNode}

      {tab === 'catalog' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brand, model, SKU, barcode, colour or size (e.g. 7.5)…"
              className={`${inputCls} flex-1 min-w-[220px]`}
            />
            <AddButton label="Add Model" onClick={() => setProductModal(true)} />
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyNote text="No footwear models yet. Click Add Model and then add size-colour variants." />
          ) : (
            <div className="space-y-3">
              {filteredProducts.map((p) => {
                const variants = data.fwVariants.filter((v) => v.productId === p.id);
                return (
                  <Row key={p.id} className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[15.5px] font-bold">
                          {p.brand} {p.modelName}
                        </div>
                        <div className="text-[12px] text-[var(--sng-text-secondary)]">
                          {[p.category, p.gender, p.sku, `GST ${p.gstRateBps / 100}%`].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-[15px] font-bold text-[var(--sng-primary)] tabular-nums">
                            {formatPaise(p.salePaise)}
                          </div>
                          {p.mrpPaise > p.salePaise && (
                            <div className="text-[11px] text-[var(--sng-text-secondary)] line-through tabular-nums">
                              MRP {formatPaise(p.mrpPaise)}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setVariantProductId(p.id)}
                          className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-bold cursor-pointer hover:bg-[var(--sng-surface-muted)]"
                        >
                          + Size
                        </button>
                      </div>
                    </div>

                    {variants.length === 0 ? (
                      <div className="text-[12px] text-[var(--sng-text-secondary)] italic">
                        No sizes added yet. Click &ldquo;+ Size&rdquo; to add UK/US/EU/IN sizes (supports half sizes like 7.5).
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {variants.map((v) => {
                          const low = v.stockQty <= v.lowStockAlert;
                          return (
                            <div
                              key={v.id}
                              className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                                low ? 'border-[var(--sng-warning)]/50 bg-[var(--sng-warning-soft)]/30' : 'border-[var(--sng-border)]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-[13px] font-bold">
                                  {v.sizeSystem} {v.sizeLabel} · {v.colour}
                                </div>
                                <div className="text-[11.5px] text-[var(--sng-text-secondary)]">
                                  Stock: {v.stockQty} {low ? '(Low)' : ''} {v.barcode ? `· ${v.barcode}` : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={v.stockQty <= 0}
                                onClick={() => {
                                  setSellVariantId(v.id);
                                  setSellForm({ qty: '1', discount: '', customerName: '', paymentMethod: 'CASH' });
                                }}
                                className="min-h-[36px] px-3 rounded-full bg-[var(--sng-primary)] text-white text-[12px] font-bold cursor-pointer disabled:opacity-40 shrink-0"
                              >
                                Sell Pair
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Row>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'exchanges' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center gap-2">
            <div className="text-[14px] text-[var(--sng-text-secondary)]">
              Exchange window: <strong>{exchangeWindowDays} days</strong> · atomic stock restock/deduct
            </div>
            <AddButton label="Log Exchange / Return" onClick={() => setExchangeModal(true)} />
          </div>
          {data.fwExchanges.length === 0 ? (
            <EmptyNote text="No exchanges or returns logged yet." />
          ) : (
            <div className="space-y-2.5">
              {data.fwExchanges.map((ex) => (
                <Row key={ex.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14.5px] font-bold">{ex.customerName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[11px] font-bold">
                        {ex.exchangeType.replace(/_/g, ' ')}
                      </span>
                      {ex.originalBillNo && (
                        <span className="text-[12px] text-[var(--sng-text-secondary)]">Bill #{ex.originalBillNo}</span>
                      )}
                    </div>
                    <span
                      className={`text-[13.5px] font-bold tabular-nums ${
                        ex.priceDiffPaise >= 0 ? 'text-[var(--sng-success)]' : 'text-[var(--sng-danger)]'
                      }`}
                    >
                      {ex.priceDiffPaise >= 0 ? `Collect ${formatPaise(ex.priceDiffPaise)}` : `Refund ${formatPaise(Math.abs(ex.priceDiffPaise))}`}
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    Restock (+1): {ex.oldVariantLabel} · Deduct: {ex.newVariantLabel} · {formatDateOnly(ex.createdAt)}
                  </div>
                  {ex.reason && <div className="text-[12px]">Reason: {ex.reason}</div>}
                </Row>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'offers' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center gap-2">
            <div className="text-[14px] text-[var(--sng-text-secondary)]">Promotional combos &amp; seasonal offers</div>
            <AddButton label="Add Offer" onClick={() => setOfferModal(true)} />
          </div>
          {data.fwOffers.length === 0 ? (
            <EmptyNote text="No offers configured yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.fwOffers.map((o) => (
                <Row key={o.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-bold truncate">{o.title}</div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)]">
                      {o.offerType} · Scope: {o.targetScope} {o.targetValue ? `(${o.targetValue})` : ''} · Value: {o.discountValue}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateIndustryData((d) => ({
                        ...d,
                        fwOffers: d.fwOffers.map((x) =>
                          x.id === o.id ? { ...x, isActive: !x.isActive, updatedAt: Date.now() } : x
                        ),
                      }))
                    }
                    className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-bold cursor-pointer shrink-0 ${
                      o.isActive
                        ? 'bg-[var(--sng-success-soft)] text-[var(--sng-success)]'
                        : 'bg-[var(--sng-surface-muted)] text-[var(--sng-text-secondary)]'
                    }`}
                  >
                    {o.isActive ? 'Active' : 'Paused'}
                  </button>
                </Row>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <Kpi label="Models" value={String(data.fwProducts.length)} />
          <Kpi label="Total Pairs" value={String(totalPairs)} />
          <Kpi label="Low Stock Sizes" value={String(lowStockSizes)} alert={lowStockSizes > 0} />
          <Kpi label="Exchanges" value={String(data.fwExchanges.length)} />
          <Kpi label="Active Offers" value={String(activeOffers)} />
          <Kpi label="Exchange Window" value={`${exchangeWindowDays}d`} />
        </div>
      )}

      <Modal open={productModal} title="Add Footwear Model" onClose={() => setProductModal(false)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Brand *">
            <input className={inputCls} value={productForm.brand} onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })} />
          </Field>
          <Field label="Model Name *">
            <input className={inputCls} value={productForm.modelName} onChange={(e) => setProductForm({ ...productForm, modelName: e.target.value })} />
          </Field>
          <Field label="Category">
            <select className={inputCls} value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Gender">
            <select className={inputCls} value={productForm.gender} onChange={(e) => setProductForm({ ...productForm, gender: e.target.value as FwProductEntity['gender'] })}>
              {GENDERS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </Field>
          <Field label="Sale Price (₹) *">
            <input type="number" step="0.01" className={inputCls} value={productForm.sale} onChange={(e) => setProductForm({ ...productForm, sale: e.target.value })} />
          </Field>
          <Field label="MRP (₹)">
            <input type="number" step="0.01" className={inputCls} value={productForm.mrp} onChange={(e) => setProductForm({ ...productForm, mrp: e.target.value })} />
          </Field>
          <Field label="GST Rate">
            <select className={inputCls} value={productForm.gstRateBps} onChange={(e) => setProductForm({ ...productForm, gstRateBps: e.target.value })}>
              {GST_OPTIONS.map((b) => (
                <option key={b} value={b}>{b / 100}%</option>
              ))}
            </select>
          </Field>
          <Field label="SKU">
            <input className={inputCls} value={productForm.sku} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })} />
          </Field>
        </div>
        <button type="button" onClick={submitProduct} className="mt-4 sng-primary-btn w-full cursor-pointer">
          Save Model
        </button>
      </Modal>

      <Modal open={!!variantProductId} title="Add Size-Colour Variant" onClose={() => setVariantProductId(null)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Size System">
            <select className={inputCls} value={variantForm.sizeSystem} onChange={(e) => setVariantForm({ ...variantForm, sizeSystem: e.target.value as FwVariantEntity['sizeSystem'] })}>
              {SIZE_SYSTEMS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Size Label (e.g. 7.5, 8, 9)">
            <input className={inputCls} value={variantForm.sizeLabel} onChange={(e) => setVariantForm({ ...variantForm, sizeLabel: e.target.value })} />
          </Field>
          <Field label="Colour">
            <input className={inputCls} value={variantForm.colour} onChange={(e) => setVariantForm({ ...variantForm, colour: e.target.value })} />
          </Field>
          <Field label="Barcode">
            <input className={inputCls} value={variantForm.barcode} onChange={(e) => setVariantForm({ ...variantForm, barcode: e.target.value })} />
          </Field>
          <Field label="Stock Qty (Pairs)">
            <input type="number" className={inputCls} value={variantForm.stockQty} onChange={(e) => setVariantForm({ ...variantForm, stockQty: e.target.value })} />
          </Field>
          <Field label="Low Stock Alert">
            <input type="number" className={inputCls} value={variantForm.lowStockAlert} onChange={(e) => setVariantForm({ ...variantForm, lowStockAlert: e.target.value })} />
          </Field>
        </div>
        <button type="button" onClick={submitVariant} className="mt-4 sng-primary-btn w-full cursor-pointer">
          Save Variant
        </button>
      </Modal>

      <Modal open={!!sellVariant && !!sellProduct} title="Sell Pair" onClose={() => setSellVariantId(null)}>
        {sellVariant && sellProduct && (
          <div className="space-y-3">
            <div className="rounded-xl bg-[var(--sng-soft-blue)] p-3 text-[13px] font-semibold text-[var(--sng-primary)]">
              {sellProduct.brand} {sellProduct.modelName} · {sellVariant.sizeSystem} {sellVariant.sizeLabel} · {sellVariant.colour} · {formatPaise(sellProduct.salePaise)}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Quantity">
                <input type="number" min="1" className={inputCls} value={sellForm.qty} onChange={(e) => setSellForm({ ...sellForm, qty: e.target.value })} />
              </Field>
              <Field label="Discount (₹)">
                <input type="number" step="0.01" className={inputCls} value={sellForm.discount} onChange={(e) => setSellForm({ ...sellForm, discount: e.target.value })} />
              </Field>
              <Field label="Payment">
                <select className={inputCls} value={sellForm.paymentMethod} onChange={(e) => setSellForm({ ...sellForm, paymentMethod: e.target.value as 'CASH' | 'UPI' | 'CARD' | 'CREDIT' })}>
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="CREDIT">Credit</option>
                </select>
              </Field>
              <Field label="Customer Name">
                <input className={inputCls} value={sellForm.customerName} onChange={(e) => setSellForm({ ...sellForm, customerName: e.target.value })} />
              </Field>
            </div>
            <button type="button" onClick={confirmSellPair} className="sng-primary-btn w-full cursor-pointer">
              Confirm Sale &amp; Deduct Stock
            </button>
          </div>
        )}
      </Modal>

      <Modal open={exchangeModal} title="Log Exchange / Return" onClose={() => setExchangeModal(false)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Customer Name *">
            <input className={inputCls} value={exchangeForm.customerName} onChange={(e) => setExchangeForm({ ...exchangeForm, customerName: e.target.value })} />
          </Field>
          <Field label="Type">
            <select className={inputCls} value={exchangeForm.exchangeType} onChange={(e) => setExchangeForm({ ...exchangeForm, exchangeType: e.target.value as FwExchangeEntity['exchangeType'] })}>
              {EXCHANGE_TYPES.map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </Field>
          <Field label="Original Bill #">
            <input className={inputCls} value={exchangeForm.originalBillNo} onChange={(e) => setExchangeForm({ ...exchangeForm, originalBillNo: e.target.value })} />
          </Field>
          <Field label="Price Diff (₹, - for refund)">
            <input type="number" step="0.01" className={inputCls} value={exchangeForm.priceDiff} onChange={(e) => setExchangeForm({ ...exchangeForm, priceDiff: e.target.value })} />
          </Field>
          <Field label="Returned Variant (Restock +1)" className="sm:col-span-2">
            <select className={inputCls} value={exchangeForm.restockVariantId} onChange={(e) => setExchangeForm({ ...exchangeForm, restockVariantId: e.target.value })}>
              <option value="">— None —</option>
              {data.fwVariants.map((v) => (
                <option key={v.id} value={v.id}>{variantLabel(v)} (stock {v.stockQty})</option>
              ))}
            </select>
          </Field>
          {exchangeForm.exchangeType !== 'RETURN' && (
            <Field label="Replacement Variant (Deduct -1)" className="sm:col-span-2">
              <select className={inputCls} value={exchangeForm.deductVariantId} onChange={(e) => setExchangeForm({ ...exchangeForm, deductVariantId: e.target.value })}>
                <option value="">— None —</option>
                {data.fwVariants.map((v) => (
                  <option key={v.id} value={v.id}>{variantLabel(v)} (stock {v.stockQty})</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Reason" className="sm:col-span-2">
            <input className={inputCls} value={exchangeForm.reason} onChange={(e) => setExchangeForm({ ...exchangeForm, reason: e.target.value })} />
          </Field>
        </div>
        <button type="button" onClick={submitExchange} className="mt-4 sng-primary-btn w-full cursor-pointer">
          Save Exchange &amp; Adjust Stock
        </button>
      </Modal>

      <Modal open={offerModal} title="Add Footwear Offer" onClose={() => setOfferModal(false)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Offer Title *" className="sm:col-span-2">
            <input className={inputCls} value={offerForm.title} onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })} />
          </Field>
          <Field label="Offer Type">
            <select className={inputCls} value={offerForm.offerType} onChange={(e) => setOfferForm({ ...offerForm, offerType: e.target.value as FwOfferEntity['offerType'] })}>
              {OFFER_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Scope">
            <select className={inputCls} value={offerForm.targetScope} onChange={(e) => setOfferForm({ ...offerForm, targetScope: e.target.value as FwOfferEntity['targetScope'] })}>
              {OFFER_SCOPES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Brand / Category Target">
            <input className={inputCls} value={offerForm.targetValue} onChange={(e) => setOfferForm({ ...offerForm, targetValue: e.target.value })} />
          </Field>
          <Field label="Discount Value (% or ₹)">
            <input type="number" className={inputCls} value={offerForm.discountValue} onChange={(e) => setOfferForm({ ...offerForm, discountValue: e.target.value })} />
          </Field>
        </div>
        <button type="button" onClick={submitOffer} className="mt-4 sng-primary-btn w-full cursor-pointer">
          Save Offer
        </button>
      </Modal>
    </div>
  );
};
