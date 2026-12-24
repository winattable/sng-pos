import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Minus, PauseCircle, Plus, Printer, Search, Tag, Trash2 } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import type {
  FashionCartLine,
  FashionDataState,
  FashionStyleEntity,
  FashionVariantEntity,
} from '../../types/industry';
import { makeDefaultFashionData, resolveGarmentGstBps } from '../../types/fashionSeed';
import { autoMatchClothingImage } from '../../data/clothingLibrary';
import { ClothingImagePicker } from '../../components/ClothingImagePicker';
import { computeGrossTax, formatPaise, newUuid, rupeesToPaise } from '../../utils/money';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  AddButton,
  EmptyNote,
  Field,
  HubCard,
  Modal,
  Row,
  inputCls,
  useToast,
} from '../industry/hubKit';
import { FashionSuiteOps } from './FashionSuiteOps';

const FASHION_SECTIONS = [
  { key: 'catalogue', label: 'Catalogue', path: '/fashion/catalogue' },
  { key: 'billing', label: 'POS Billing', path: '/fashion/billing' },
  { key: 'tax-slabs', label: 'Tax Slabs', path: '/fashion/tax-slabs' },
  { key: 'returns', label: 'Returns', path: '/fashion/returns' },
  { key: 'stock-count', label: 'Stock Count', path: '/fashion/stock-count' },
  { key: 'schemes', label: 'Schemes', path: '/fashion/schemes' },
  { key: 'loyalty', label: 'Loyalty', path: '/fashion/loyalty' },
  { key: 'credit', label: 'Store Credit', path: '/fashion/credit' },
  { key: 'alterations', label: 'Alterations', path: '/fashion/alterations' },
  { key: 'online-store', label: 'Online Store', path: '/fashion/online-store' },
  { key: 'reports', label: 'Reports', path: '/fashion/reports' },
  { key: 'analytics', label: 'Analytics', path: '/fashion/analytics' },
  { key: 'settings', label: 'Settings', path: '/fashion/settings' },
];

export const FashionSuitePage: React.FC<{ section: string }> = ({ section }) => {
  const { state, updateIndustryData, createBill, addLoyaltyPoints, getCustomerLoyaltyPoints } = useSng();
  const navigate = useNavigate();
  const [toastNode, showToast] = useToast();

  const fd: FashionDataState = useMemo(
    () => state.industryData.fashion ?? makeDefaultFashionData(state.shop.id),
    [state.industryData.fashion, state.shop.id]
  );

  const updateFashion = (fn: (f: FashionDataState) => FashionDataState) => {
    updateIndustryData((d) => ({
      ...d,
      fashion: fn(d.fashion ?? makeDefaultFashionData(state.shop.id)),
    }));
  };

  const meta = FASHION_SECTIONS.find((s) => s.key === section) ?? FASHION_SECTIONS[0];

  // Shared Receipt preview modal
  const [receiptBillId, setReceiptBillId] = useState<string | null>(null);

  // Catalogue state
  const [search, setSearch] = useState('');
  const [styleModal, setStyleModal] = useState(false);
  const [variantStyleId, setVariantStyleId] = useState<string | null>(null);
  const [tagVariant, setTagVariant] = useState<{ style: FashionStyleEntity; v: FashionVariantEntity } | null>(null);
  const [photoPickerTarget, setPhotoPickerTarget] = useState<{ mode: 'NEW_STYLE' } | { mode: 'STYLE'; styleId: string; current?: string } | null>(null);
  const [styleForm, setStyleForm] = useState({
    name: '',
    brand: '',
    sku: '',
    category: 'T-Shirts',
    gender: 'Men' as FashionStyleEntity['gender'],
    fabric: 'Cotton',
    hsnCode: '6109',
    purchase: '',
    mrp: '',
    sale: '',
    imageUrl: '',
  });
  const [varForm, setVarForm] = useState({ size: 'M', colour: 'Black', barcode: '', stockQty: '10', lowStockAlert: '3' });

  // Fashion POS Billing state
  const [billSearch, setBillSearch] = useState('');
  const [billCat, setBillCat] = useState('All');
  const [cart, setCart] = useState<FashionCartLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedSchemeId, setSelectedSchemeId] = useState('');
  const [useStoreCredit, setUseStoreCredit] = useState(false);
  const [useLoyalty, setUseLoyalty] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'CREDIT'>('CASH');

  // Tax Slab preview calculator
  const [previewPrice, setPreviewPrice] = useState('999');

  const filteredStyles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return fd.styles;
    return fd.styles.filter((st) => {
      if (
        st.name.toLowerCase().includes(q) ||
        st.brand.toLowerCase().includes(q) ||
        st.sku.toLowerCase().includes(q) ||
        st.category.toLowerCase().includes(q)
      ) {
        return true;
      }
      return fd.variants.some(
        (v) =>
          v.styleId === st.id &&
          (v.barcode.toLowerCase().includes(q) ||
            v.colour.toLowerCase().includes(q) ||
            v.size.toLowerCase().includes(q))
      );
    });
  }, [fd.styles, fd.variants, search]);

  const billCategories = useMemo(
    () => ['All', ...Array.from(new Set(fd.styles.map((s) => s.category).filter(Boolean)))],
    [fd.styles]
  );

  const billMatches = useMemo(() => {
    const q = billSearch.trim().toLowerCase();
    const list = fd.variants
      .map((v) => ({ v, st: fd.styles.find((s) => s.id === v.styleId) }))
      .filter((x): x is { v: FashionVariantEntity; st: FashionStyleEntity } => !!x.st && x.v.isActive)
      .filter(({ st }) => billCat === 'All' || st.category === billCat);
    if (!q) return list;
    return list.filter(
      ({ v, st }) =>
        st.name.toLowerCase().includes(q) ||
        st.brand.toLowerCase().includes(q) ||
        st.sku.toLowerCase().includes(q) ||
        v.barcode.toLowerCase().includes(q) ||
        v.size.toLowerCase().includes(q) ||
        v.colour.toLowerCase().includes(q)
    );
  }, [fd.variants, fd.styles, billSearch, billCat]);

  const addToCart = (st: FashionStyleEntity, v: FashionVariantEntity) => {
    const gstBps = resolveGarmentGstBps(st.salePaise, fd.taxRules);
    const existing = cart.find((l) => l.variantId === v.id);
    const nextQty = existing ? existing.qty + 1 : 1;
    if (!fd.settings.allowNegativeStock && nextQty > v.stockQty) {
      showToast(
        v.stockQty <= 0 ? `${st.name} (${v.size} / ${v.colour}) is out of stock.` : `Only ${v.stockQty} pcs in stock.`,
        'error'
      );
      return;
    }
    setCart((prev) => {
      const ex = prev.find((l) => l.variantId === v.id);
      if (ex) {
        return prev.map((l) => (l.variantId === v.id ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          variantId: v.id,
          styleId: st.id,
          styleName: st.name,
          size: v.size,
          colour: v.colour,
          barcode: v.barcode,
          qty: 1,
          unitPricePaise: st.salePaise,
          gstRateBps: gstBps,
        },
      ];
    });
  };

  // Available customer store credit & loyalty points
  const custKey = customerPhone.trim() || customerName.trim().toLowerCase();
  const availCreditPaise = useMemo(() => {
    if (!custKey) return 0;
    return fd.storeCredit
      .filter((e) => (e.customerPhone && e.customerPhone === customerPhone.trim()) || (customerName.trim() && e.customerName.toLowerCase() === customerName.trim().toLowerCase()))
      .reduce((s, e) => s + e.deltaPaise, 0);
  }, [fd.storeCredit, custKey, customerPhone, customerName]);

  const availPoints = useMemo(() => {
    if (!custKey) return 0;
    const fashionPts = fd.loyaltyLedger
      .filter((e) => (e.customerPhone && e.customerPhone === customerPhone.trim()) || (customerName.trim() && e.customerName.toLowerCase() === customerName.trim().toLowerCase()))
      .reduce((s, e) => s + e.pointsDelta, 0);
    const universalPts = getCustomerLoyaltyPoints(null, customerPhone.trim(), customerName.trim());
    return Math.max(fashionPts, universalPts);
  }, [fd.loyaltyLedger, custKey, customerPhone, customerName, getCustomerLoyaltyPoints]);

  // Cart Totals with exact integer paise math + per-piece garment GST slabs
  const totals = useMemo(() => {
    const grossPaise = cart.reduce((s, l) => s + l.unitPricePaise * l.qty, 0);
    const activeScheme = fd.schemes.find((sc) => sc.id === selectedSchemeId && sc.isActive);
    let schemeDiscountPaise = 0;
    if (activeScheme && grossPaise >= activeScheme.minBillPaise) {
      if (activeScheme.schemeType === 'PERCENT') {
        schemeDiscountPaise = Math.round((grossPaise * activeScheme.value) / 100);
      } else if (activeScheme.schemeType === 'FLAT_PAISE') {
        schemeDiscountPaise = Math.min(grossPaise, activeScheme.value);
      } else if (activeScheme.schemeType === 'BOGO' && cart.reduce((s, l) => s + l.qty, 0) >= 2) {
        const minUnit = Math.min(...cart.map((l) => l.unitPricePaise));
        schemeDiscountPaise = Math.round((minUnit * activeScheme.value) / 100);
      }
    }
    let cumGross = 0;
    let prevAlloc = 0;
    const taxCalcLines = cart.map((l) => {
      const lineGross = l.unitPricePaise * l.qty;
      cumGross += lineGross;
      const allocated = grossPaise > 0 ? Math.round((schemeDiscountPaise * cumGross) / grossPaise) : 0;
      const lineDisc = Math.max(0, Math.min(lineGross, allocated - prevAlloc));
      prevAlloc = allocated;
      const net = Math.max(0, lineGross - lineDisc);
      return computeGrossTax(net, l.gstRateBps, fd.settings.taxInclusive);
    });
    const subtotalPaise = taxCalcLines.reduce((s, x) => s + x.basePaise, 0);
    const taxPaise = taxCalcLines.reduce((s, x) => s + x.taxPaise, 0);
    const preTenderTotal = subtotalPaise + taxPaise;
    const loyaltyRedeemedPts =
      useLoyalty && fd.loyaltySettings.enabled && availPoints >= fd.loyaltySettings.minRedeemPoints
        ? Math.min(availPoints, Math.floor(preTenderTotal / Math.max(1, fd.loyaltySettings.redeemPaisePerPoint)))
        : 0;
    const loyaltyDiscountPaise = loyaltyRedeemedPts * fd.loyaltySettings.redeemPaisePerPoint;
    const afterLoyalty = Math.max(0, preTenderTotal - loyaltyDiscountPaise);
    const creditUsedPaise = useStoreCredit && availCreditPaise > 0 ? Math.min(availCreditPaise, afterLoyalty) : 0;
    const payablePaise = Math.max(0, afterLoyalty - creditUsedPaise);
    const earnedPoints = fd.loyaltySettings.enabled ? Math.floor((payablePaise / 10000) * fd.loyaltySettings.pointsPer100Inr) : 0;
    return {
      grossPaise,
      schemeDiscountPaise,
      taxCalcLines,
      subtotalPaise,
      taxPaise,
      loyaltyRedeemedPts,
      loyaltyDiscountPaise,
      creditUsedPaise,
      payablePaise,
      earnedPoints,
      activeScheme,
    };
  }, [cart, fd.schemes, fd.settings.taxInclusive, fd.loyaltySettings, selectedSchemeId, useLoyalty, useStoreCredit, availPoints, availCreditPaise]);

  const completeFashionBill = () => {
    if (cart.length === 0) {
      showToast('Add at least one garment to bill.', 'error');
      return;
    }
    const now = Date.now();
    const cgstPaise = Math.floor(totals.taxPaise / 2);
    const sgstPaise = totals.taxPaise - cgstPaise;
    const bill = createBill({
      customerId: null,
      customerName: customerName.trim() || 'Walk-in Customer',
      orderType: 'COUNTER',
      lines: cart.map((l, idx) => {
        const calc = totals.taxCalcLines[idx];
        return {
          itemId: l.variantId,
          itemName: `${l.styleName} (${l.size} / ${l.colour})`,
          quantity: l.qty,
          unitPricePaise: l.unitPricePaise,
          gstRateBasisPoints: l.gstRateBps,
          taxPaise: calc.taxPaise,
          lineTotalPaise: calc.lineTotalPaise,
        };
      }),
      subtotalPaise: totals.subtotalPaise,
      discountPaise: totals.schemeDiscountPaise + totals.loyaltyDiscountPaise + totals.creditUsedPaise,
      cgstPaise,
      sgstPaise,
      roundOffPaise: 0,
      totalPaise: totals.payablePaise,
      paymentMethod,
      tenderedPaise: totals.payablePaise,
      referenceNote: [
        totals.activeScheme ? `Scheme: ${totals.activeScheme.name}` : '',
        totals.loyaltyRedeemedPts > 0 ? `Loyalty: -${totals.loyaltyRedeemedPts} pts` : '',
        totals.creditUsedPaise > 0 ? `Store Credit: ${formatPaise(totals.creditUsedPaise)}` : '',
      ].filter(Boolean).join(' · ') || 'Fashion POS sale',
      invoiceSeries: fd.settings.invoicePrefix,
      skipAutoLoyalty: true,
    });

    // Atomic Fashion state updates: decrement variants, scheme count, loyalty & store credit
    updateFashion((f) => ({
      ...f,
      variants: f.variants.map((v) => {
        const line = cart.find((l) => l.variantId === v.id);
        if (!line) return v;
        const nextStock = f.settings.allowNegativeStock ? v.stockQty - line.qty : Math.max(0, v.stockQty - line.qty);
        return { ...v, stockQty: nextStock, updatedAt: now };
      }),
      schemes: totals.activeScheme
        ? f.schemes.map((sc) => (sc.id === totals.activeScheme!.id ? { ...sc, usedCount: sc.usedCount + 1 } : sc))
        : f.schemes,
      storeCredit:
        totals.creditUsedPaise > 0
          ? [
              {
                id: newUuid(),
                customerName: customerName.trim() || 'Customer',
                customerPhone: customerPhone.trim(),
                deltaPaise: -totals.creditUsedPaise,
                note: `Redeemed on ${bill.billNumber}`,
                createdAt: now,
              },
              ...f.storeCredit,
            ]
          : f.storeCredit,
      loyaltyLedger: [
        ...(totals.loyaltyRedeemedPts > 0
          ? [{
              id: newUuid(),
              customerName: customerName.trim() || 'Customer',
              customerPhone: customerPhone.trim(),
              pointsDelta: -totals.loyaltyRedeemedPts,
              note: `Redeemed on ${bill.billNumber}`,
              createdAt: now,
            }]
          : []),
        ...(totals.earnedPoints > 0 && customerName.trim()
          ? [{
              id: newUuid(),
              customerName: customerName.trim(),
              customerPhone: customerPhone.trim(),
              pointsDelta: totals.earnedPoints,
              note: `Earned on ${bill.billNumber}`,
              createdAt: now,
            }]
          : []),
        ...f.loyaltyLedger,
      ],
    }));

    if (totals.loyaltyRedeemedPts > 0) {
      addLoyaltyPoints({
        customerName: customerName.trim() || 'Customer',
        customerPhone: customerPhone.trim(),
        billId: bill.id,
        pointsDelta: -totals.loyaltyRedeemedPts,
        note: `Redeemed on ${bill.billNumber}`,
      });
    }
    if (totals.earnedPoints > 0 && customerName.trim()) {
      addLoyaltyPoints({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        billId: bill.id,
        pointsDelta: totals.earnedPoints,
        note: `Earned on ${bill.billNumber}`,
      });
    }

    setCart([]);
    setSelectedSchemeId('');
    setUseStoreCredit(false);
    setUseLoyalty(false);
    setReceiptBillId(bill.id);
    showToast(`Bill ${bill.billNumber} created — ready to print!`);
  };

  const holdDraft = () => {
    if (cart.length === 0) return;
    updateFashion((f) => ({
      ...f,
      draftBills: [
        {
          id: newUuid(),
          label: customerName.trim() || `Draft ${f.draftBills.length + 1}`,
          customerName,
          customerPhone,
          lines: cart,
          schemeId: selectedSchemeId,
          createdAt: Date.now(),
        },
        ...f.draftBills,
      ],
    }));
    setCart([]);
    showToast('Bill held as draft');
  };

  const submitStyle = () => {
    if (!styleForm.name.trim()) {
      showToast('Enter style name.', 'error');
      return;
    }
    const now = Date.now();
    const created: FashionStyleEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      sku: styleForm.sku.trim() || `STY-${String(fd.styles.length + 1).padStart(3, '0')}`,
      name: styleForm.name.trim(),
      brand: styleForm.brand.trim() || 'In-House',
      category: styleForm.category.trim(),
      gender: styleForm.gender,
      fabric: styleForm.fabric.trim(),
      season: 'All Season',
      hsnCode: styleForm.hsnCode.trim() || '6109',
      purchasePaise: rupeesToPaise(styleForm.purchase),
      mrpPaise: rupeesToPaise(styleForm.mrp || styleForm.sale),
      salePaise: rupeesToPaise(styleForm.sale || styleForm.mrp),
      imageUrl: styleForm.imageUrl || autoMatchClothingImage(`${styleForm.name} ${styleForm.category}`),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateFashion((f) => ({ ...f, styles: [created, ...f.styles] }));
    setStyleModal(false);
    setStyleForm({ ...styleForm, name: '', sku: '', purchase: '', mrp: '', sale: '', imageUrl: '' });
    showToast(`Added style "${created.name}"`);
  };

  const submitVariant = () => {
    if (!variantStyleId || !varForm.size.trim()) return;
    const now = Date.now();
    const barcode =
      varForm.barcode.trim() || (fd.settings.autoBarcode ? `8905${Math.floor(10000 + Math.random() * 89999)}` : '');
    const created: FashionVariantEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      styleId: variantStyleId,
      size: varForm.size.trim(),
      colour: varForm.colour.trim() || 'Black',
      barcode,
      stockQty: Math.max(0, Math.round(Number(varForm.stockQty) || 0)),
      lowStockAlert: Math.max(0, Math.round(Number(varForm.lowStockAlert) || 0)),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateFashion((f) => ({ ...f, variants: [...f.variants, created] }));
    setVariantStyleId(null);
    setVarForm({ size: 'M', colour: 'Black', barcode: '', stockQty: '10', lowStockAlert: '3' });
    showToast(`Added ${created.size} · ${created.colour} (${created.barcode})`);
  };

  const quickBillHelper = (label: string, pricePaise: number, custName?: string, gstBps = 500) => {
    const calc = computeGrossTax(pricePaise, gstBps, false);
    const cgst = Math.floor(calc.taxPaise / 2);
    const bill = createBill({
      customerId: null,
      customerName: custName || 'Online Customer',
      orderType: 'DELIVERY',
      lines: [{ itemId: `fsh-${newUuid()}`, itemName: label, quantity: 1, unitPricePaise: pricePaise, gstRateBasisPoints: gstBps, taxPaise: calc.taxPaise, lineTotalPaise: calc.lineTotalPaise }],
      subtotalPaise: calc.basePaise,
      discountPaise: 0,
      cgstPaise: cgst,
      sgstPaise: calc.taxPaise - cgst,
      roundOffPaise: 0,
      totalPaise: calc.lineTotalPaise,
      paymentMethod: 'UPI',
      tenderedPaise: calc.lineTotalPaise,
      referenceNote: label,
      invoiceSeries: fd.settings.invoicePrefix,
      skipAutoLoyalty: true,
    });
    setReceiptBillId(bill.id);
    showToast(`Generated bill ${bill.billNumber}`);
  };

  const activeTaxRule = fd.taxRules[0];
  const previewPaise = rupeesToPaise(previewPrice);
  const previewGstBps = resolveGarmentGstBps(previewPaise, fd.taxRules);
  const previewCalc = computeGrossTax(previewPaise, previewGstBps, fd.settings.taxInclusive);

  return (
    <div className="space-y-4 sng-fade-in">
      {toastNode}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.3px]">Fashion Retail — {meta.label}</h1>
          <p className="text-[13px] text-[var(--sng-text-secondary)]">
            Size-colour variants, garment GST slabs, schemes, loyalty, store credit &amp; alterations
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/fashion/billing')}
          className="sng-primary-btn px-5 text-[13.5px] cursor-pointer"
        >
          Open Fashion POS
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 sng-no-scrollbar">
        {FASHION_SECTIONS.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => navigate(s.path)}
            className={`shrink-0 min-h-[48px] px-4 rounded-full text-[12.5px] font-semibold border cursor-pointer ${
              s.key === meta.key
                ? 'bg-[var(--sng-primary)] text-white border-[var(--sng-primary)]'
                : 'bg-[var(--sng-surface)] border-[var(--sng-border)] text-[var(--sng-text-primary)]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* 1. CATALOGUE */}
      {section === 'catalogue' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
              <input
                className={`${inputCls} !pl-9`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search style, brand, SKU, barcode, size or colour…"
              />
            </div>
            <AddButton label="Add Style" onClick={() => setStyleModal(true)} />
          </div>

          {filteredStyles.length === 0 ? (
            <EmptyNote text="No matching styles. Click Add Style to create your first garment." />
          ) : (
            <div className="space-y-3">
              {filteredStyles.map((st) => {
                const vars = fd.variants.filter((v) => v.styleId === st.id);
                const gstPct = resolveGarmentGstBps(st.salePaise, fd.taxRules) / 100;
                return (
                  <Row key={st.id} className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setPhotoPickerTarget({ mode: 'STYLE', styleId: st.id, current: st.imageUrl })}
                          title="Change or upload clothing photo"
                          className="group relative w-[72px] h-[72px] rounded-2xl overflow-hidden border border-[var(--sng-border)] bg-white shrink-0 cursor-pointer"
                        >
                          <img
                            src={st.imageUrl || autoMatchClothingImage(`${st.name} ${st.category}`)}
                            alt={st.name}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Camera size={18} />
                          </span>
                        </button>
                        <div className="min-w-0">
                          <div className="text-[15.5px] font-bold">{st.name}</div>
                          <div className="text-[12px] text-[var(--sng-text-secondary)]">
                            {st.brand} · {st.category} · {st.gender} · {st.fabric} · SKU {st.sku} · HSN {st.hsnCode} · GST {gstPct}%
                          </div>
                          <button
                            type="button"
                            onClick={() => setPhotoPickerTarget({ mode: 'STYLE', styleId: st.id, current: st.imageUrl })}
                            className="mt-1 text-[11.5px] font-semibold text-[var(--sng-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Camera size={12} /> Change / Upload Photo
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-[15.5px] font-bold text-[var(--sng-primary)] tabular-nums">{formatPaise(st.salePaise)}</div>
                          {st.mrpPaise > st.salePaise && (
                            <div className="text-[11px] text-[var(--sng-text-secondary)] line-through tabular-nums">MRP {formatPaise(st.mrpPaise)}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setVariantStyleId(st.id)}
                          className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-bold cursor-pointer"
                        >
                          + Size/Colour
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {vars.map((v) => {
                        const low = v.stockQty <= v.lowStockAlert;
                        return (
                          <div key={v.id} className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${low ? 'border-[var(--sng-warning)]/60 bg-[var(--sng-warning-soft)]/25' : 'border-[var(--sng-border)]'}`}>
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold">{v.size} · {v.colour}</div>
                              <div className="text-[11px] text-[var(--sng-text-secondary)] truncate">{v.barcode || 'No barcode'}</div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button type="button" onClick={() => updateFashion((f) => ({ ...f, variants: f.variants.map((x) => (x.id === v.id ? { ...x, stockQty: Math.max(0, x.stockQty - 1) } : x)) }))} className="w-7 h-7 rounded-full border border-[var(--sng-border)] flex items-center justify-center cursor-pointer"><Minus size={12} /></button>
                              <span className={`w-7 text-center text-[12.5px] font-bold tabular-nums ${low ? 'text-[var(--sng-warning)]' : ''}`}>{v.stockQty}</span>
                              <button type="button" onClick={() => updateFashion((f) => ({ ...f, variants: f.variants.map((x) => (x.id === v.id ? { ...x, stockQty: x.stockQty + 1 } : x)) }))} className="w-7 h-7 rounded-full border border-[var(--sng-border)] flex items-center justify-center cursor-pointer"><Plus size={12} /></button>
                              <button type="button" onClick={() => setTagVariant({ style: st, v })} title="Print barcode tag" className="w-7 h-7 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center cursor-pointer"><Tag size={12} /></button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Row>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. FASHION POS BILLING */}
      {section === 'billing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-3">
            <input
              className={inputCls}
              value={billSearch}
              onChange={(e) => setBillSearch(e.target.value)}
              placeholder="Scan barcode or search style, size, colour…"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && billSearch.trim()) {
                  const exact = billMatches.find((x) => x.v.barcode === billSearch.trim());
                  if (exact) {
                    addToCart(exact.st, exact.v);
                    setBillSearch('');
                  }
                }
              }}
            />
            {/* Category Filter Pills (clean visual POS style) */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 sng-no-scrollbar">
              {billCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setBillCat(c)}
                  className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-[12.5px] font-semibold border cursor-pointer ${
                    billCat === c
                      ? 'bg-[var(--sng-primary)] text-white border-[var(--sng-primary)]'
                      : 'bg-[var(--sng-surface)] border-[var(--sng-border)] text-[var(--sng-text-secondary)]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[600px] overflow-y-auto pr-1">
              {billMatches.map(({ st, v }) => {
                const gstPct = resolveGarmentGstBps(st.salePaise, fd.taxRules) / 100;
                const imgSrc = st.imageUrl || autoMatchClothingImage(`${st.name} ${st.category}`);
                const inCart = cart.find((c) => c.variantId === v.id)?.qty ?? 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => addToCart(st, v)}
                    className={`group relative rounded-2xl border bg-[var(--sng-surface)] overflow-hidden text-left hover:border-[var(--sng-primary)] hover:shadow-md transition-all cursor-pointer flex flex-col ${
                      inCart > 0 ? 'border-[var(--sng-primary)] ring-2 ring-[var(--sng-primary)]/15' : 'border-[var(--sng-border)]'
                    }`}
                  >
                    <div className="aspect-square w-full bg-[#F8FAFC] overflow-hidden relative">
                      <img
                        src={imgSrc}
                        alt={st.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full bg-white/92 text-[#111827] text-[10.5px] font-bold shadow-xs">
                        {v.size} · {v.colour}
                      </span>
                      {inCart > 0 && (
                        <span className="absolute top-1.5 right-1.5 min-w-[24px] h-[24px] px-1.5 rounded-full bg-[var(--sng-primary)] text-white text-[11.5px] font-extrabold flex items-center justify-center shadow">
                          {inCart}
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-1">
                      <div className="text-[12.5px] font-bold leading-snug line-clamp-2">{st.name}</div>
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        <span className="text-[14px] font-extrabold text-[var(--sng-primary)] tabular-nums">{formatPaise(st.salePaise)}</span>
                        <span className="text-[10.5px] text-[var(--sng-text-secondary)]">GST {gstPct}%</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {fd.draftBills.length > 0 && (
              <HubCard title={`Held Draft Bills (${fd.draftBills.length})`}>
                <div className="flex flex-wrap gap-2">
                  {fd.draftBills.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setCart(d.lines);
                        setCustomerName(d.customerName);
                        setCustomerPhone(d.customerPhone);
                        setSelectedSchemeId(d.schemeId);
                        updateFashion((f) => ({ ...f, draftBills: f.draftBills.filter((x) => x.id !== d.id) }));
                        showToast(`Resumed draft "${d.label}"`);
                      }}
                      className="min-h-[38px] px-3.5 rounded-full bg-[var(--sng-warning-soft)] text-[var(--sng-warning)] text-[12.5px] font-bold cursor-pointer"
                    >
                      Resume: {d.label} ({d.lines.length} items)
                    </button>
                  ))}
                </div>
              </HubCard>
            )}
          </div>

          <div className="lg:col-span-5">
            <HubCard title={`Current Bill (${cart.reduce((s, l) => s + l.qty, 0)} pcs)`} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input className={inputCls} placeholder="Customer name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
                <input className={inputCls} placeholder="Phone (for points)" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
              </div>

              {cart.length === 0 ? (
                <EmptyNote text="Tap any garment on the left or scan a barcode to add to bill." />
              ) : (
                <div className="space-y-2 max-h-[240px] overflow-y-auto">
                  {cart.map((l) => {
                    const stObj = fd.styles.find((s) => s.id === l.styleId);
                    return (
                    <div key={l.variantId} className="flex items-center justify-between gap-2 py-2 border-b border-[var(--sng-border)]">
                      <img
                        src={stObj?.imageUrl || autoMatchClothingImage(l.styleName)}
                        alt={l.styleName}
                        className="w-10 h-10 rounded-lg object-cover border border-[var(--sng-border)] bg-white shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold truncate">{l.styleName}</div>
                        <div className="text-[11.5px] text-[var(--sng-text-secondary)]">{l.size} · {l.colour} · GST {l.gstRateBps / 100}%</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button type="button" onClick={() => setCart((p) => p.map((x) => (x.variantId === l.variantId ? { ...x, qty: x.qty - 1 } : x)).filter((x) => x.qty > 0))} className="w-7 h-7 rounded-full border border-[var(--sng-border)] flex items-center justify-center cursor-pointer"><Minus size={12} /></button>
                        <span className="w-6 text-center text-[13px] font-bold">{l.qty}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const vObj = fd.variants.find((v) => v.id === l.variantId);
                            if (!fd.settings.allowNegativeStock && vObj && l.qty + 1 > vObj.stockQty) {
                              showToast(`Only ${vObj.stockQty} pcs in stock.`, 'error');
                              return;
                            }
                            setCart((p) => p.map((x) => (x.variantId === l.variantId ? { ...x, qty: x.qty + 1 } : x)));
                          }}
                          className="w-7 h-7 rounded-full border border-[var(--sng-border)] flex items-center justify-center cursor-pointer"
                        ><Plus size={12} /></button>
                        <span className="w-16 text-right text-[13px] font-bold tabular-nums">{formatPaise(l.unitPricePaise * l.qty)}</span>
                        <button type="button" onClick={() => setCart((p) => p.filter((x) => x.variantId !== l.variantId))} className="text-[var(--sng-danger)] cursor-pointer"><Trash2 size={14} /></button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}

              <Field label="Apply Scheme / Offer">
                <select className={inputCls} value={selectedSchemeId} onChange={(e) => setSelectedSchemeId(e.target.value)}>
                  <option value="">— No scheme —</option>
                  {fd.schemes.filter((sc) => sc.isActive).map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name} (min {formatPaise(sc.minBillPaise)})
                    </option>
                  ))}
                </select>
              </Field>

              {(availCreditPaise > 0 || availPoints >= fd.loyaltySettings.minRedeemPoints) && (
                <div className="flex flex-wrap gap-2">
                  {availCreditPaise > 0 && (
                    <button type="button" onClick={() => setUseStoreCredit((v) => !v)} className={`px-3 py-1.5 rounded-full border text-[12px] font-bold cursor-pointer ${useStoreCredit ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-primary)] text-[var(--sng-primary)]' : 'border-[var(--sng-border)]'}`}>
                      Use Store Credit ({formatPaise(availCreditPaise)})
                    </button>
                  )}
                  {availPoints >= fd.loyaltySettings.minRedeemPoints && (
                    <button type="button" onClick={() => setUseLoyalty((v) => !v)} className={`px-3 py-1.5 rounded-full border text-[12px] font-bold cursor-pointer ${useLoyalty ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-primary)] text-[var(--sng-primary)]' : 'border-[var(--sng-border)]'}`}>
                      Redeem Loyalty ({availPoints} pts)
                    </button>
                  )}
                </div>
              )}

              <div className="rounded-xl bg-[var(--sng-bg)] p-3 space-y-1 text-[13px]">
                <div className="flex justify-between"><span>Items Total</span><span className="tabular-nums">{formatPaise(totals.grossPaise)}</span></div>
                {totals.schemeDiscountPaise > 0 && <div className="flex justify-between text-[var(--sng-success)]"><span>Scheme Discount</span><span>−{formatPaise(totals.schemeDiscountPaise)}</span></div>}
                <div className="flex justify-between"><span>Taxable Value</span><span className="tabular-nums">{formatPaise(totals.subtotalPaise)}</span></div>
                <div className="flex justify-between"><span>GST (CGST+SGST)</span><span className="tabular-nums">{formatPaise(totals.taxPaise)}</span></div>
                {totals.loyaltyDiscountPaise > 0 && <div className="flex justify-between text-[var(--sng-success)]"><span>Loyalty ({totals.loyaltyRedeemedPts} pts)</span><span>−{formatPaise(totals.loyaltyDiscountPaise)}</span></div>}
                {totals.creditUsedPaise > 0 && <div className="flex justify-between text-[var(--sng-success)]"><span>Store Credit</span><span>−{formatPaise(totals.creditUsedPaise)}</span></div>}
                <div className="flex justify-between text-[17px] font-extrabold border-t border-[var(--sng-border)] pt-2">
                  <span>Payable</span>
                  <span className="text-[var(--sng-primary)] tabular-nums">{formatPaise(totals.payablePaise)}</span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(['CASH', 'UPI', 'CARD', 'CREDIT'] as const).map((m) => (
                  <button key={m} type="button" onClick={() => setPaymentMethod(m)} className={`min-h-[38px] rounded-xl border text-[12px] font-bold cursor-pointer ${paymentMethod === m ? 'bg-[var(--sng-primary)] text-white border-[var(--sng-primary)]' : 'border-[var(--sng-border)]'}`}>
                    {m}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <button type="button" disabled={cart.length === 0} onClick={holdDraft} className="min-h-[46px] px-4 rounded-full border border-[var(--sng-border)] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40">
                  <PauseCircle size={15} /> Hold
                </button>
                <button type="button" disabled={cart.length === 0} onClick={completeFashionBill} className="sng-primary-btn flex-1 min-h-[46px] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40">
                  <Printer size={16} /> Complete &amp; Print
                </button>
              </div>
            </HubCard>
          </div>
        </div>
      )}

      {/* 3. TAX SLABS */}
      {section === 'tax-slabs' && activeTaxRule && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <HubCard title="Garment GST Per-Piece Slab Rule">
            <div className="space-y-3">
              <Field label="Threshold Price per Piece (₹)">
                <input
                  type="number"
                  className={inputCls}
                  value={activeTaxRule.thresholdPaise / 100}
                  onChange={(e) => {
                    const thresholdPaise = Math.max(0, rupeesToPaise(e.target.value));
                    updateFashion((f) => ({
                      ...f,
                      taxRules: f.taxRules.map((r) => (r.id === activeTaxRule.id ? { ...r, thresholdPaise } : r)),
                    }));
                  }}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="GST ≤ Threshold (%)">
                  <select className={inputCls} value={activeTaxRule.belowRateBps} onChange={(e) => updateFashion((f) => ({ ...f, taxRules: f.taxRules.map((r) => (r.id === activeTaxRule.id ? { ...r, belowRateBps: Number(e.target.value) } : r)) }))}>
                    <option value={0}>0%</option>
                    <option value={500}>5%</option>
                    <option value={1200}>12%</option>
                  </select>
                </Field>
                <Field label="GST > Threshold (%)">
                  <select className={inputCls} value={activeTaxRule.aboveRateBps} onChange={(e) => updateFashion((f) => ({ ...f, taxRules: f.taxRules.map((r) => (r.id === activeTaxRule.id ? { ...r, aboveRateBps: Number(e.target.value) } : r)) }))}>
                    <option value={1200}>12%</option>
                    <option value={1800}>18%</option>
                  </select>
                </Field>
              </div>
              <Field label="HSN Code">
                <input className={inputCls} value={activeTaxRule.hsnCode} onChange={(e) => updateFashion((f) => ({ ...f, taxRules: f.taxRules.map((r) => (r.id === activeTaxRule.id ? { ...r, hsnCode: e.target.value } : r)) }))} />
              </Field>
            </div>
          </HubCard>

          <HubCard title="Live Slab Calculator Preview">
            <Field label="Test Garment Unit Price (₹)">
              <input type="number" className={inputCls} value={previewPrice} onChange={(e) => setPreviewPrice(e.target.value)} />
            </Field>
            <div className="mt-4 rounded-xl bg-[var(--sng-soft-blue)] p-4 space-y-1.5 text-[13.5px]">
              <div className="flex justify-between"><span>Applied Slab Rate</span><strong>{previewGstBps / 100}% GST</strong></div>
              <div className="flex justify-between"><span>Taxable Value</span><span>{formatPaise(previewCalc.basePaise)}</span></div>
              <div className="flex justify-between"><span>CGST + SGST</span><span>{formatPaise(previewCalc.taxPaise)}</span></div>
              <div className="flex justify-between text-[16px] font-extrabold border-t border-[var(--sng-primary)]/20 pt-2">
                <span>Final Price</span>
                <span className="text-[var(--sng-primary)]">{formatPaise(previewCalc.lineTotalPaise)}</span>
              </div>
            </div>
          </HubCard>
        </div>
      )}

      {/* 4..13. Operations, Reports, Analytics & Settings */}
      {section !== 'catalogue' && section !== 'billing' && section !== 'tax-slabs' && (
        <FashionSuiteOps
          section={section}
          fd={fd}
          updateFashion={updateFashion}
          showToast={showToast}
          onQuickBill={quickBillHelper}
        />
      )}

      {/* Modals */}
      <Modal open={styleModal} title="Add Fashion Style" onClose={() => setStyleModal(false)}>
        <div className="flex items-center gap-3 mb-3 p-2.5 rounded-2xl bg-[var(--sng-bg)] border border-[var(--sng-border)]">
          <img
            src={styleForm.imageUrl || autoMatchClothingImage(`${styleForm.name} ${styleForm.category}`)}
            alt="Preview"
            className="w-16 h-16 rounded-xl object-cover border border-[var(--sng-border)] bg-white shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-bold">Product Photo</div>
            <div className="text-[11.5px] text-[var(--sng-text-secondary)]">Auto-matched from 28 Indian clothing photos — or pick/upload your own.</div>
            <button
              type="button"
              onClick={() => setPhotoPickerTarget({ mode: 'NEW_STYLE' })}
              className="mt-1.5 min-h-[32px] px-3 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Camera size={13} /> Choose / Upload Photo
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Style Name *" className="sm:col-span-2"><input className={inputCls} value={styleForm.name} onChange={(e) => setStyleForm({ ...styleForm, name: e.target.value })} /></Field>
          <Field label="Brand"><input className={inputCls} value={styleForm.brand} onChange={(e) => setStyleForm({ ...styleForm, brand: e.target.value })} /></Field>
          <Field label="SKU"><input className={inputCls} value={styleForm.sku} onChange={(e) => setStyleForm({ ...styleForm, sku: e.target.value })} /></Field>
          <Field label="Category"><input className={inputCls} value={styleForm.category} onChange={(e) => setStyleForm({ ...styleForm, category: e.target.value })} /></Field>
          <Field label="Gender">
            <select className={inputCls} value={styleForm.gender} onChange={(e) => setStyleForm({ ...styleForm, gender: e.target.value as FashionStyleEntity['gender'] })}>
              <option value="Men">Men</option>
              <option value="Women">Women</option>
              <option value="Kids">Kids</option>
              <option value="Unisex">Unisex</option>
            </select>
          </Field>
          <Field label="Fabric"><input className={inputCls} value={styleForm.fabric} onChange={(e) => setStyleForm({ ...styleForm, fabric: e.target.value })} /></Field>
          <Field label="HSN Code"><input className={inputCls} value={styleForm.hsnCode} onChange={(e) => setStyleForm({ ...styleForm, hsnCode: e.target.value })} /></Field>
          <Field label="Sale Price (₹) *"><input type="number" className={inputCls} value={styleForm.sale} onChange={(e) => setStyleForm({ ...styleForm, sale: e.target.value })} /></Field>
          <Field label="MRP (₹)"><input type="number" className={inputCls} value={styleForm.mrp} onChange={(e) => setStyleForm({ ...styleForm, mrp: e.target.value })} /></Field>
        </div>
        <button type="button" onClick={submitStyle} className="mt-4 sng-primary-btn w-full cursor-pointer">Save Style</button>
      </Modal>

      <Modal open={!!variantStyleId} title="Add Size-Colour Variant" onClose={() => setVariantStyleId(null)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Size (XS/S/M/L/XL/XXL)"><input className={inputCls} value={varForm.size} onChange={(e) => setVarForm({ ...varForm, size: e.target.value })} /></Field>
          <Field label="Colour"><input className={inputCls} value={varForm.colour} onChange={(e) => setVarForm({ ...varForm, colour: e.target.value })} /></Field>
          <Field label="Barcode (auto if blank)"><input className={inputCls} value={varForm.barcode} onChange={(e) => setVarForm({ ...varForm, barcode: e.target.value })} /></Field>
          <Field label="Opening Stock"><input type="number" className={inputCls} value={varForm.stockQty} onChange={(e) => setVarForm({ ...varForm, stockQty: e.target.value })} /></Field>
        </div>
        <button type="button" onClick={submitVariant} className="mt-4 sng-primary-btn w-full cursor-pointer">Save Variant</button>
      </Modal>

      <Modal open={!!tagVariant} title="Barcode Price Tag Preview" onClose={() => setTagVariant(null)}>
        {tagVariant && (
          <div className="space-y-4">
            <div className="mx-auto max-w-[260px] rounded-xl border-2 border-dashed border-gray-400 bg-white text-black p-4 text-center space-y-1 font-receipt">
              <div className="text-[11px] font-bold tracking-wider uppercase">{state.shop.name}</div>
              <div className="text-[13px] font-bold">{tagVariant.style.name}</div>
              <div className="text-[12px]">Size: {tagVariant.v.size} | {tagVariant.v.colour}</div>
              <div className="text-[18px] font-extrabold pt-1">{formatPaise(tagVariant.style.salePaise)}</div>
              <div className="text-[10px]">MRP {formatPaise(tagVariant.style.mrpPaise)} (Incl. Taxes)</div>
              <div className="pt-2 tracking-[3px] text-[15px] font-bold">||||| ||| ||||</div>
              <div className="text-[11px]">{tagVariant.v.barcode}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                const win = window.open('', '_blank', 'width=360,height=320');
                if (!win) {
                  window.print();
                  return;
                }
                const esc = (s: string) =>
                  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                win.document.write(`<!doctype html><html><head><title>Barcode Tag</title><style>
                  @page { size: 50mm 32mm; margin: 1mm; }
                  body { margin: 0; padding: 6px; font-family: Arial, sans-serif; text-align: center; color: #000; }
                  .shop { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
                  .name { font-size: 11px; font-weight: 700; margin-top: 2px; }
                  .meta { font-size: 9px; margin-top: 1px; }
                  .price { font-size: 16px; font-weight: 800; margin-top: 4px; }
                  .mrp { font-size: 8px; }
                  .bars { font-family: monospace; font-size: 14px; font-weight: 700; letter-spacing: 2px; margin-top: 4px; }
                  .code { font-size: 9px; font-family: monospace; }
                </style></head><body>
                  <div class="shop">${esc(state.shop.name)}</div>
                  <div class="name">${esc(tagVariant.style.name)}</div>
                  <div class="meta">Size: ${esc(tagVariant.v.size)} | ${esc(tagVariant.v.colour)}</div>
                  <div class="price">${esc(formatPaise(tagVariant.style.salePaise))}</div>
                  <div class="mrp">MRP ${esc(formatPaise(tagVariant.style.mrpPaise))} (Incl. of all taxes)</div>
                  <div class="bars">||||| ||| ||||</div>
                  <div class="code">${esc(tagVariant.v.barcode)}</div>
                  <script>window.onload=function(){window.print();setTimeout(function(){window.close();},300);};<\/script>
                </body></html>`);
                win.document.close();
              }}
              className="sng-primary-btn w-full inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer size={16} /> Print Tag
            </button>
          </div>
        )}
      </Modal>

      {receiptBillId && <ReceiptModal billId={receiptBillId} onClose={() => setReceiptBillId(null)} />}

      <ClothingImagePicker
        open={!!photoPickerTarget}
        value={
          photoPickerTarget?.mode === 'NEW_STYLE'
            ? styleForm.imageUrl
            : photoPickerTarget?.mode === 'STYLE'
            ? photoPickerTarget.current
            : ''
        }
        onClose={() => setPhotoPickerTarget(null)}
        onSelect={(url) => {
          if (photoPickerTarget?.mode === 'NEW_STYLE') {
            setStyleForm((f) => ({ ...f, imageUrl: url }));
          } else if (photoPickerTarget?.mode === 'STYLE') {
            updateFashion((f) => ({
              ...f,
              styles: f.styles.map((s) => (s.id === photoPickerTarget.styleId ? { ...s, imageUrl: url, updatedAt: Date.now() } : s)),
            }));
            showToast('Updated clothing photo');
          }
        }}
      />
    </div>
  );
};
