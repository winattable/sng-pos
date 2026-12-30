import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import QRCode from 'qrcode';
import {
  Plus,
  Minus,
  Trash2,
  Pause,
  CheckCircle2,
  Star,
  User as UserIcon,
  Coins,
  Tag,
  Eye,
  EyeOff,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID } from '../../db/database';
import { completeBill, findOrCreateCustomerForBill } from '../../db/repositories';
import { getBusinessTypeMeta } from '../../domain/businessTypes';
import { calculateLineTax, computeRoundOff } from '../../domain/gst';
import { buildUpiUri } from '../../domain/billNumber';
import { formatInr, parseRupeesToPaise } from '../../domain/money';
import { useSubscription } from '../../domain/subscription';
import { announcePaymentVoice } from '../../domain/voice';
import type { Item, PaymentMode } from '../../db/types';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, FilterPill, Input, Modal, Panel, SearchField, Select } from '../../components/ui';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { FashionHub } from '../industries/FashionHub';

interface CartLine {
  key: string;
  itemId?: string;
  itemName: string;
  hsnCode?: string;
  sku?: string;
  quantity: number;
  unit: string;
  unitPricePaise: number;
  mrpPaise: number;
  discountPaise: number;
  gstRateBps: number;
  priceIncludesGst: boolean;
}

interface HeldCart {
  id: string;
  label: string;
  customerId: string;
  lines: CartLine[];
  billDiscountStr: string;
  createdAt: number;
}

export function BillingPage() {
  const { orderId } = useParams();
  const activeUserId = useUiStore((s) => s.activeUserId);
  const pushToast = useUiStore((s) => s.pushToast);

  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const items = useLiveQuery(() => db.items.where('isAvailable').equals(1 as unknown as number).toArray()) || [];
  const allItems = useLiveQuery(() => db.items.toArray()) || [];
  const activeItems = items.length > 0 ? items : allItems.filter((i) => i.isAvailable);
  const categories = useLiveQuery(() => db.categories.orderBy('sortOrder').toArray()) || [];
  // STRICT: Customers ONLY (CUSTOMER or BOTH — NEVER SUPPLIER-only)
  const customers =
    useLiveQuery(() =>
      db.customers
        .filter((c) => c.partyType === 'CUSTOMER' || c.partyType === 'BOTH')
        .toArray()
    ) || [];
  const activeUser = useLiveQuery(() => db.users.get(activeUserId), [activeUserId]);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showLastPrice, setShowLastPrice] = useState(false);
  const [dietaryFilter, setDietaryFilter] = useState<string>('ALL');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedLineKey, setSelectedLineKey] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState<string>('customer_cash_sale');
  const [customerNameInput, setCustomerNameInput] = useState('');
  const [customerPhoneInput, setCustomerPhoneInput] = useState('');
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountMode, setDiscountMode] = useState<'FLAT' | 'PERCENT'>('PERCENT');
  const [billDiscountStr, setBillDiscountStr] = useState('');
  const [customFinalAmtStr, setCustomFinalAmtStr] = useState('');
  const [redeemLoyalty, setRedeemLoyalty] = useState(false);
  const [customRedeemPts, setCustomRedeemPts] = useState('');
  const [isInterState, setIsInterState] = useState(false);
  const [billNotes, setBillNotes] = useState('');
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [heldModalOpen, setHeldModalOpen] = useState(false);

  // Payment modal state
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payMode, setPayMode] = useState<PaymentMode>('CASH');
  const [paidAmountStr, setPaidAmountStr] = useState('');
  const [splitSecondMode, setSplitSecondMode] = useState<PaymentMode | 'NONE'>('NONE');
  const [splitSecondStr, setSplitSecondStr] = useState('');
  const [upiQrSvg, setUpiQrSvg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completedBillId, setCompletedBillId] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const qtyInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const bizMeta = getBusinessTypeMeta(shop?.businessType);
  const { entitlements } = useSubscription();

  // Load restaurant order if /new-bill/:orderId
  useEffect(() => {
    if (!orderId) return;
    db.order_items
      .where('orderId')
      .equals(orderId)
      .toArray()
      .then((orderLines) => {
        if (orderLines.length === 0) return;
        setCart(
          orderLines.map((ol) => ({
            key: ol.id,
            itemId: ol.itemId,
            itemName: ol.itemName,
            quantity: ol.quantity,
            unit: 'plate',
            unitPricePaise: ol.unitPricePaise,
            mrpPaise: ol.unitPricePaise,
            discountPaise: 0,
            gstRateBps: ol.gstRateBps,
            priceIncludesGst: shop?.defaultTaxInclusive ?? true,
          }))
        );
      });
  }, [orderId, shop?.defaultTaxInclusive]);

  // Auto-focus scan input on mount
  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  // Keyboard shortcuts: F2 focus qty, F9 open payment
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        const key = selectedLineKey || cart[cart.length - 1]?.key;
        if (key && qtyInputRefs.current[key]) {
          qtyInputRefs.current[key]?.focus();
          qtyInputRefs.current[key]?.select();
        }
      } else if (e.key === 'F9') {
        e.preventDefault();
        if (cart.length > 0) openPaymentModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const addItemToCart = (item: Item) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.itemId === item.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        setSelectedLineKey(next[idx].key);
        return next;
      }
      const key = `${item.id}_${Date.now()}`;
      setSelectedLineKey(key);
      return [
        ...prev,
        {
          key,
          itemId: item.id,
          itemName: item.name,
          hsnCode: item.hsnCode,
          sku: item.sku,
          quantity: 1,
          unit: item.unit,
          unitPricePaise: item.salePricePaise,
          mrpPaise: item.mrpPaise,
          discountPaise: 0,
          gstRateBps: item.gstRateBps,
          priceIncludesGst: item.priceIncludesGst,
        },
      ];
    });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    // Exact barcode or SKU match for USB HID scanner speed
    const exact = activeItems.find(
      (i) => i.barcode.toLowerCase() === q || i.sku.toLowerCase() === q
    );
    if (exact) {
      e.preventDefault();
      addItemToCart(exact);
      setSearch('');
      pushToast({ message: `Added ${exact.name}` });
    } else if (filteredItems.length === 1) {
      e.preventDefault();
      addItemToCart(filteredItems[0]);
      setSearch('');
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeItems.filter((it) => {
      if (selectedCategory === 'FAV' && !it.isFavourite) return false;
      if (selectedCategory !== 'ALL' && selectedCategory !== 'FAV' && it.categoryId !== selectedCategory)
        return false;
      if (dietaryFilter !== 'ALL' && it.dietaryType !== dietaryFilter) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.barcode.toLowerCase().includes(q) ||
        it.sku.toLowerCase().includes(q) ||
        it.hsnCode.toLowerCase().includes(q)
      );
    });
  }, [activeItems, selectedCategory, dietaryFilter, search]);

  // Exact integer totals
  const totals = useMemo(() => {
    let subtotal = 0;
    let taxable = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    let tax = 0;
    let linesGross = 0;

    for (const l of cart) {
      const lineBase = Math.round(l.unitPricePaise * l.quantity);
      subtotal += lineBase;
      const gross = Math.max(0, lineBase - l.discountPaise);
      const effGst = shop?.isGstRegistered ? l.gstRateBps : 0;
      const calc = calculateLineTax(gross, effGst, l.priceIncludesGst, isInterState);
      taxable += calc.taxablePaise;
      cgst += calc.cgstPaise;
      sgst += calc.sgstPaise;
      igst += calc.igstPaise;
      tax += calc.taxPaise;
      linesGross += calc.totalPaise;
    }

    const selectedCustomer = customers.find((c) => c.id === customerId);
    const isNamedCustomer = Boolean(selectedCustomer && selectedCustomer.id !== 'customer_cash_sale');

    const autoDiscountPaise =
      isNamedCustomer &&
      shop?.autoDiscountEnabled &&
      (shop.autoDiscountPercent ?? 0) > 0 &&
      linesGross >= (shop.autoDiscountMinBillPaise ?? 0)
        ? Math.floor((linesGross * (shop.autoDiscountPercent ?? 0)) / 100)
        : 0;

    const manualDiscountPaise =
      discountMode === 'PERCENT'
        ? Math.floor((linesGross * Math.min(99, Math.max(0, Number(billDiscountStr) || 0))) / 100)
        : Math.min(linesGross, parseRupeesToPaise(billDiscountStr));

    const minPts = shop?.loyaltyMinPointsToRedeem ?? 1;
    const redeemValPaise = shop?.loyaltyRedeemPaisePerPoint || 100;
    const availablePts = selectedCustomer?.loyaltyPoints ?? 0;
    const afterAutoDisc = Math.max(0, linesGross - autoDiscountPaise - manualDiscountPaise);
    const maxUsablePts = Math.min(availablePts, Math.floor(afterAutoDisc / redeemValPaise));
    const requestedPts = customRedeemPts.trim()
      ? Math.max(0, Math.min(maxUsablePts, Math.floor(Number(customRedeemPts) || 0)))
      : maxUsablePts;
    const loyaltyActive = shop?.loyaltyEnabled !== false;
    const redeemPointsCount =
      isNamedCustomer &&
      entitlements.hasLoyaltyCard &&
      loyaltyActive &&
      redeemLoyalty &&
      availablePts >= minPts
        ? requestedPts
        : 0;
    const loyaltyRedeemPaise = redeemPointsCount * redeemValPaise;

    const baseAfterDiscounts = Math.max(0, linesGross - manualDiscountPaise - autoDiscountPaise - loyaltyRedeemPaise);
    const customFinalPaise = customFinalAmtStr.trim() ? parseRupeesToPaise(customFinalAmtStr) : null;
    const extraBargainPaise =
      customFinalPaise !== null && customFinalPaise < baseAfterDiscounts
        ? baseAfterDiscounts - customFinalPaise
        : 0;

    const discountPaise = Math.min(
      linesGross,
      manualDiscountPaise + extraBargainPaise + autoDiscountPaise + loyaltyRedeemPaise
    );
    const afterDisc = Math.max(0, linesGross - discountPaise);
    const serviceCharge =
      shop && shop.serviceChargeBps > 0
        ? Math.floor((afterDisc * shop.serviceChargeBps) / 10000)
        : 0;
    const preRound = afterDisc + serviceCharge;
    const { roundOffPaise, roundedPaise } = computeRoundOff(
      preRound,
      shop?.roundOffEnabled ?? true
    );
    const earnPaisePerPt = shop?.loyaltyEarnPaisePerPoint || 10000;
    const willEarnPts =
      isNamedCustomer &&
      shop?.loyaltyEnabled &&
      earnPaisePerPt > 0 &&
      roundedPaise >= (shop?.loyaltyMinBillPaise ?? 0)
        ? Math.floor(roundedPaise / earnPaisePerPt)
        : 0;

    return {
      subtotal,
      discountPaise,
      manualDiscountPaise: manualDiscountPaise + extraBargainPaise,
      autoDiscountPaise,
      redeemPointsCount,
      maxUsablePts,
      loyaltyRedeemPaise,
      willEarnPts,
      serviceCharge,
      taxable,
      cgst,
      sgst,
      igst,
      tax,
      roundOffPaise,
      grandTotal: roundedPaise,
    };
  }, [cart, billDiscountStr, discountMode, customFinalAmtStr, isInterState, shop, activeUser, customers, customerId, redeemLoyalty, customRedeemPts, entitlements.hasLoyaltyCard]);

  const openPaymentModal = () => {
    setPayMode('CASH');
    setPaidAmountStr((totals.grandTotal / 100).toFixed(2));
    setSplitSecondMode('NONE');
    setSplitSecondStr('');
    setPayModalOpen(true);
  };

  // Generate live UPI QR when UPI selected in payment modal
  useEffect(() => {
    if (!payModalOpen || (payMode !== 'UPI' && splitSecondMode !== 'UPI') || !shop?.upiId) {
      setUpiQrSvg('');
      return;
    }
    const amt =
      payMode === 'UPI' ? parseRupeesToPaise(paidAmountStr) : parseRupeesToPaise(splitSecondStr);
    const uri = buildUpiUri({
      upiId: shop.upiId,
      shopName: shop.name || 'SNG POS',
      amountPaise: amt || totals.grandTotal,
      invoiceNo: 'POS-BILL',
    });
    if (!uri) return;
    QRCode.toString(uri, { type: 'svg', margin: 1, width: 132 })
      .then(setUpiQrSvg)
      .catch(() => setUpiQrSvg(''));
  }, [payModalOpen, payMode, splitSecondMode, paidAmountStr, splitSecondStr, shop, totals.grandTotal]);

  const handleCompleteBill = async () => {
    setSubmitting(true);
    try {
      const resolved = await findOrCreateCustomerForBill({
        customerId,
        name: customerNameInput,
        phone: customerPhoneInput,
      });
      const payments: Array<{ mode: PaymentMode; amountPaise: number }> = [];
      const firstAmt = parseRupeesToPaise(paidAmountStr);
      if (payMode !== 'CREDIT' && firstAmt > 0) {
        payments.push({ mode: payMode, amountPaise: firstAmt });
      }
      if (splitSecondMode !== 'NONE' && splitSecondMode !== 'CREDIT') {
        const secondAmt = parseRupeesToPaise(splitSecondStr);
        if (secondAmt > 0) payments.push({ mode: splitSecondMode, amountPaise: secondAmt });
      }

      const bill = await completeBill({
        customerId: resolved.customerId,
        staffId: activeUserId,
        lines: cart,
        billDiscountPaise: totals.discountPaise,
        isInterState,
        payments,
        notes: billNotes.trim() || undefined,
        orderId,
        redeemPoints: totals.redeemPointsCount,
      });

      announcePaymentVoice({
        amountPaise: bill.grandTotalPaise,
        paymentMode: payMode,
        language: useUiStore.getState().language,
        rate: shop?.voiceRate || 1.0,
        enabled: shop?.voiceFeedbackEnabled !== false,
      });

      setPayModalOpen(false);
      setCart([]);
      setBillDiscountStr('');
      setCustomFinalAmtStr('');
      setDiscountOpen(false);
      setRedeemLoyalty(false);
      setCustomRedeemPts('');
      setBillNotes('');
      setCustomerId('customer_cash_sale');
      setCustomerNameInput('');
      setCustomerPhoneInput('');
      setCompletedBillId(bill.id);
      pushToast({
        message: resolved.created
          ? `Bill ${bill.billNumber} saved · Added "${resolved.customerName}" to Customers`
          : `Bill ${bill.billNumber} saved (${formatInr(bill.grandTotalPaise)})`,
      });
    } catch (err) {
      pushToast({
        message: err instanceof Error ? err.message : 'Failed to complete bill.',
        tone: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleHoldCart = () => {
    if (cart.length === 0) return;
    const custName = customers.find((c) => c.id === customerId)?.name || 'Cash Sale';
    setHeldCarts((prev) => [
      {
        id: `hold_${Date.now()}`,
        label: `${custName} · ${cart.length} items`,
        customerId,
        lines: cart,
        billDiscountStr,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    setCart([]);
    setBillDiscountStr('');
    pushToast({ message: 'Bill placed on hold.' });
  };

  const paidNowPaise =
    (payMode === 'CREDIT' ? 0 : parseRupeesToPaise(paidAmountStr)) +
    (splitSecondMode !== 'NONE' && splitSecondMode !== 'CREDIT'
      ? parseRupeesToPaise(splitSecondStr)
      : 0);
  const changeDuePaise = Math.max(0, paidNowPaise - totals.grandTotal);
  const balanceToUdhaarPaise = Math.max(0, totals.grandTotal - paidNowPaise);

  // In Fashion Retail, /new-bill uses the exact same Visual Fashion POS (pure billing mode)
  if (!orderId && shop?.businessType === 'FASHION_RETAIL') {
    return <FashionHub billingOnly />;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* LEFT 62% (7 cols): Scan/Search + Category Pills + Soft Rounded Item Grid */}
      <div className="lg:col-span-7 space-y-3.5">
        <div className="sticky top-[64px] z-20 bg-[var(--bg-canvas)] pt-1 pb-2 space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <SearchField
                ref={searchRef}
                data-page-search="true"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Scan barcode or search item by name / SKU… (Enter adds exact match)"
              />
            </div>
            <button
              type="button"
              data-testid="toggle_last_price_btn"
              onClick={() => setShowLastPrice((v) => !v)}
              title="Show or hide product Last Final Price (hidden from customers by default)"
              className={`h-11 px-3.5 rounded-[16px] border text-[12.5px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer sng-transition ${
                showLastPrice
                  ? 'bg-[var(--warning-soft)] border-[var(--warning)]/40 text-[var(--warning)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]'
              }`}
            >
              {showLastPrice ? <EyeOff size={15} /> : <Eye size={15} />}
              <span className="hidden sm:inline">
                {showLastPrice ? 'Hide Last Price' : 'Last Price'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <FilterPill
              active={selectedCategory === 'ALL'}
              onClick={() => setSelectedCategory('ALL')}
            >
              All ({activeItems.length})
            </FilterPill>
            <FilterPill
              active={selectedCategory === 'FAV'}
              onClick={() => setSelectedCategory('FAV')}
            >
              <Star size={13} /> Favourites
            </FilterPill>
            {categories.map((cat) => (
              <FilterPill
                key={cat.id}
                active={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.name}
              </FilterPill>
            ))}

            {bizMeta.usesDietaryTags && (
              <div className="ml-auto flex items-center gap-1.5 pl-2">
                {(['ALL', 'VEG', 'NON_VEG', 'EGG'] as const).map((d) => (
                  <FilterPill
                    key={d}
                    active={dietaryFilter === d}
                    onClick={() => setDietaryFilter(d)}
                  >
                    {d === 'NON_VEG' ? 'Non-Veg' : d === 'ALL' ? 'Any' : d}
                  </FilterPill>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Item Grid (3-4 cols) */}
        {filteredItems.length === 0 ? (
          <Panel className="p-8 text-center text-[14px] text-[var(--text-secondary)]">
            No items match. Add items in the Catalog screen or clear your search filter.
          </Panel>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredItems.map((it) => {
              const outOfStock = it.stockQuantity <= 0;
              const lowStock = it.stockQuantity > 0 && it.stockQuantity <= it.lowStockAlert;
              return (
                <button
                  key={it.id}
                  onClick={() => addItemToCart(it)}
                  className="sng-card p-3.5 hover:border-[var(--primary)] text-left flex flex-col justify-between min-h-[104px] sng-transition sng-press cursor-pointer"
                >
                  <div>
                    {it.photoDataUrl && (
                      <div className="w-full aspect-[4/3] rounded-[12px] bg-[#F8FAFC] overflow-hidden mb-2 border border-[var(--border-subtle)]/60">
                        <img
                          src={
                            it.photoDataUrl.startsWith('http') ||
                            it.photoDataUrl.startsWith('data:') ||
                            it.photoDataUrl.startsWith('/')
                              ? it.photoDataUrl
                              : `${import.meta.env.BASE_URL || '/'}images/clothes/${it.photoDataUrl}`
                          }
                          alt={it.name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="text-[14px] font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug">
                      {it.name}
                    </div>
                    {it.sku && (
                      <div className="text-[11.5px] font-mono-code text-[var(--text-secondary)] mt-0.5">
                        {it.sku}
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-1">
                    <span className="font-display text-[16px] font-bold tabular-nums text-[var(--growth-green)]">
                      {formatInr(it.salePricePaise)}
                    </span>
                    <Badge tone={outOfStock ? 'danger' : lowStock ? 'warning' : 'neutral'}>
                      {it.stockQuantity} {it.unit}
                    </Badge>
                  </div>
                  {showLastPrice && (
                    <div className="mt-1.5 px-2 py-0.5 rounded-[8px] bg-[var(--warning-soft)] text-[var(--warning)] text-[11px] font-mono-code font-bold tabular-nums inline-block w-fit">
                      Last: {formatInr(it.costPricePaise > 0 ? it.costPricePaise : Math.round(it.salePricePaise * 0.85))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* RIGHT 38% (5 cols): Sticky Cart Ledger + Totals + Complete & Print */}
      <Panel className="lg:col-span-5 lg:sticky lg:top-[64px] flex flex-col max-h-[calc(100vh-84px)] overflow-hidden">
        {/* Cart Header: Customer Selector (CUSTOMERS ONLY) + Hold */}
        <div className="p-3.5 border-b border-[var(--border-default)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
              Current Bill ({cart.reduce((s, l) => s + l.quantity, 0)} items)
            </span>
            <div className="flex items-center gap-1.5">
              {heldCarts.length > 0 && (
                <Button variant="secondary" size="sm" onClick={() => setHeldModalOpen(true)}>
                  Held ({heldCarts.length})
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={handleHoldCart} disabled={cart.length === 0}>
                <Pause size={13} /> Hold
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCart([])}
                disabled={cart.length === 0}
              >
                Clear
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                placeholder="Customer Name"
                value={customerNameInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomerNameInput(val);
                  const clean = val.trim().toLowerCase();
                  if (clean.length >= 2) {
                    const hit = customers.find(
                      (c) => c.id !== 'customer_cash_sale' && c.name.toLowerCase().includes(clean)
                    );
                    if (hit) {
                      setCustomerId(hit.id);
                      if (hit.phone) setCustomerPhoneInput(hit.phone);
                      setRedeemLoyalty(false);
                      setCustomRedeemPts('');
                      return;
                    }
                  }
                  setCustomerId('customer_cash_sale');
                }}
                className="h-8 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
              />
              <input
                type="tel"
                placeholder="Phone Number"
                value={customerPhoneInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomerPhoneInput(val);
                  const digits = val.replace(/\D/g, '');
                  if (digits.length >= 6) {
                    const hit = customers.find(
                      (c) => c.id !== 'customer_cash_sale' && c.phone.replace(/\D/g, '').includes(digits)
                    );
                    if (hit) {
                      setCustomerId(hit.id);
                      setCustomerNameInput(hit.name);
                      setRedeemLoyalty(false);
                      setCustomRedeemPts('');
                    }
                  }
                }}
                className="h-8 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12.5px] tabular-nums text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <UserIcon size={15} className="text-[var(--text-muted)] shrink-0" />
              <select
                aria-label="Select customer"
                value={customerId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setCustomerId(nextId);
                  const picked = customers.find((c) => c.id === nextId);
                  if (picked && picked.id !== 'customer_cash_sale') {
                    setCustomerNameInput(picked.name);
                    setCustomerPhoneInput(picked.phone || '');
                  } else {
                    setCustomerNameInput('');
                    setCustomerPhoneInput('');
                  }
                  setRedeemLoyalty(false);
                  setCustomRedeemPts('');
                }}
                className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[13px] font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.id !== 'customer_cash_sale' && c.loyaltyPoints > 0 ? ` · ${c.loyaltyPoints} pts` : ''}
                    {c.phone ? ` (${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </div>
            {customerId === 'customer_cash_sale' && (customerNameInput.trim() || customerPhoneInput.trim()) && (
              <div className="text-[11.5px] text-[var(--primary)] font-medium">
                New customer "{customerNameInput.trim() || customerPhoneInput.trim()}" will be added to Customers on checkout.
              </div>
            )}

            {(() => {
              const sel = customers.find((c) => c.id === customerId);
              if (!sel || sel.id === 'customer_cash_sale') return null;
              const minPts = shop?.loyaltyMinPointsToRedeem ?? 1;
              const ptVal = shop?.loyaltyRedeemPaisePerPoint || 100;
              const walletValue = sel.loyaltyPoints * ptVal;
              return (
                <div className="space-y-1.5 pt-1">
                  {entitlements.hasLoyaltyCard && shop?.loyaltyEnabled !== false && (
                    <div
                      data-testid="billing_loyalty_card"
                      className={`p-2.5 rounded-[12px] border text-[12px] sng-transition ${
                        redeemLoyalty
                          ? 'bg-[var(--growth-green-soft)]/55 border-[var(--growth-green)]/40'
                          : 'bg-[var(--primary-soft)]/50 border-[var(--highlight-border)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 font-bold text-[var(--text-primary)] cursor-pointer">
                          <input
                            type="checkbox"
                            data-testid="billing_use_loyalty_checkbox"
                            disabled={sel.loyaltyPoints < minPts || totals.maxUsablePts <= 0}
                            checked={redeemLoyalty}
                            onChange={(e) => {
                              setRedeemLoyalty(e.target.checked);
                              setCustomRedeemPts('');
                            }}
                            className="w-4 h-4 accent-[var(--growth-green)] cursor-pointer"
                          />
                          <Coins size={14} className="text-[var(--primary)] shrink-0" />
                          <span>
                            Use Loyalty Points ({sel.loyaltyPoints} pts = {formatInr(walletValue)})
                          </span>
                        </label>
                        {totals.willEarnPts > 0 && (
                          <span className="text-[11px] font-semibold text-[var(--primary)] tabular-nums shrink-0">
                            +{totals.willEarnPts} pts earned
                          </span>
                        )}
                      </div>
                      {redeemLoyalty && totals.maxUsablePts > 0 && (
                        <div className="mt-2 flex items-center justify-between gap-2 text-[12px]">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[var(--text-secondary)]">Spend pts:</span>
                            <input
                              type="number"
                              min={0}
                              max={totals.maxUsablePts}
                              value={customRedeemPts || String(totals.redeemPointsCount)}
                              onChange={(e) => setCustomRedeemPts(e.target.value)}
                              className="w-16 h-7 px-2 text-center font-mono-code font-bold rounded-[8px] border border-[var(--growth-green)]/50 bg-white text-[var(--text-primary)] tabular-nums"
                            />
                            <span className="text-[var(--text-secondary)]">/ {totals.maxUsablePts} max</span>
                          </div>
                          <span className="font-mono-code font-bold text-[var(--growth-green)] tabular-nums">
                            −{formatInr(totals.loyaltyRedeemPaise)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  {totals.autoDiscountPaise > 0 && (
                    <Badge tone="positive">
                      Auto -{shop?.autoDiscountPercent}% ({formatInr(totals.autoDiscountPaise)})
                    </Badge>
                  )}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Cart Lines */}
        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-default)]">
          {cart.length === 0 ? (
            <div className="py-12 px-4 text-center text-[13px] text-[var(--text-muted)]">
              Tap items or scan a barcode to build a bill.
              <div className="mt-1 text-[11.5px]">Shortcuts: F2 edit qty · F9 checkout</div>
            </div>
          ) : (
            cart.map((l) => (
              <div
                key={l.key}
                onClick={() => setSelectedLineKey(l.key)}
                className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                  selectedLineKey === l.key ? 'bg-[var(--accent-soft)]/50' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                    {l.itemName}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                    {formatInr(l.unitPricePaise)} · GST {l.gstRateBps / 100}%
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() =>
                      setCart((prev) =>
                        prev
                          .map((x) => (x.key === l.key ? { ...x, quantity: x.quantity - 1 } : x))
                          .filter((x) => x.quantity > 0)
                      )
                    }
                    className="w-7 h-7 rounded-[6px] border border-[var(--border-default)] flex items-center justify-center hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Minus size={12} />
                  </button>
                  <input
                    ref={(el) => {
                      qtyInputRefs.current[l.key] = el;
                    }}
                    type="number"
                    min={1}
                    value={l.quantity}
                    onChange={(e) => {
                      const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                      setCart((prev) =>
                        prev.map((x) => (x.key === l.key ? { ...x, quantity: val } : x))
                      );
                    }}
                    className="w-11 h-7 text-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() =>
                      setCart((prev) =>
                        prev.map((x) => (x.key === l.key ? { ...x, quantity: x.quantity + 1 } : x))
                      )
                    }
                    className="w-7 h-7 rounded-[6px] border border-[var(--border-default)] flex items-center justify-center hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Plus size={12} />
                  </button>
                </div>

                <div className="w-20 text-right font-medium text-[13px] tabular-nums">
                  {formatInr(l.unitPricePaise * l.quantity - l.discountPaise)}
                </div>

                <button
                  type="button"
                  aria-label="Remove line"
                  onClick={() => setCart((prev) => prev.filter((x) => x.key !== l.key))}
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--danger-fg)] cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Totals & Checkout Footer */}
        <div className="p-3.5 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] space-y-2.5">
          <div className="flex items-center justify-end">
            <label className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={isInterState}
                onChange={(e) => setIsInterState(e.target.checked)}
              />
              Inter-state (IGST)
            </label>
          </div>

          <div className="space-y-1 text-[12.5px]">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatInr(totals.subtotal)}</span>
            </div>
            {totals.discountPaise > 0 && (
              <div className="flex justify-between text-[var(--positive-fg)]">
                <span>Discount</span>
                <span className="tabular-nums">-{formatInr(totals.discountPaise)}</span>
              </div>
            )}
            {totals.tax > 0 && (
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>{isInterState ? 'IGST' : 'CGST + SGST'}</span>
                <span className="tabular-nums">{formatInr(totals.tax)}</span>
              </div>
            )}
            {totals.roundOffPaise !== 0 && (
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Round off</span>
                <span className="tabular-nums">
                  {totals.roundOffPaise > 0 ? '+' : ''}
                  {formatInr(totals.roundOffPaise)}
                </span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2 border-t border-[var(--border-subtle)]">
              <span className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Grand Total
              </span>
              <span className="font-display text-[28px] leading-[1.15] font-bold tracking-[-0.03em] tabular-nums text-[var(--growth-green)]">
                {formatInr(totals.grandTotal)}
              </span>
            </div>
          </div>

          {/* All-in-One Payment Adjuster: Edit Final Amount (₹), Discount (%/₹), & Loyalty Points */}
          <div className="space-y-2">
            <button
              type="button"
              data-testid="billing_toggle_discount_btn"
              onClick={() => setDiscountOpen((v) => !v)}
              className={`w-full h-9 px-3 rounded-[10px] border text-[12.5px] font-semibold flex items-center justify-between sng-transition cursor-pointer ${
                totals.manualDiscountPaise > 0
                  ? 'bg-[var(--growth-green-soft)]/50 border-[var(--growth-green)]/40 text-[var(--growth-green)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--primary)] hover:border-[var(--highlight-border)]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Tag size={13} />
                {totals.manualDiscountPaise > 0
                  ? `Discount / Adjusted (−${formatInr(totals.manualDiscountPaise)})`
                  : '+ Discount % / Edit Final Amount'}
              </span>
              <span>{discountOpen ? 'Hide' : 'Edit'}</span>
            </button>

            {discountOpen && (
              <div className="p-2.5 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px] font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                    Edit Final ₹
                  </span>
                  <input
                    type="number"
                    min={0}
                    placeholder={(totals.grandTotal / 100).toFixed(0)}
                    value={customFinalAmtStr}
                    data-testid="billing_edit_final_amount_input"
                    onChange={(e) => setCustomFinalAmtStr(e.target.value)}
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] text-[13px] font-mono-code font-bold tabular-nums focus:border-[var(--primary)] focus:outline-none"
                  />
                  {customFinalAmtStr && (
                    <button
                      type="button"
                      onClick={() => setCustomFinalAmtStr('')}
                      className="text-[11.5px] font-semibold text-[var(--danger)] px-1 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="inline-flex rounded-[8px] border border-[var(--border-subtle)] overflow-hidden shrink-0">
                    <button
                      type="button"
                      onClick={() => setDiscountMode('PERCENT')}
                      className={`px-2.5 h-8 text-[12px] font-bold cursor-pointer ${
                        discountMode === 'PERCENT'
                          ? 'bg-[var(--primary)] text-white'
                          : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                      }`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountMode('FLAT')}
                      className={`px-2.5 h-8 text-[12px] font-bold cursor-pointer ${
                        discountMode === 'FLAT'
                          ? 'bg-[var(--primary)] text-white'
                          : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                      }`}
                    >
                      ₹
                    </button>
                  </div>
                  <input
                    type="number"
                    min={0}
                    placeholder={discountMode === 'PERCENT' ? 'Discount % (e.g. 10)' : 'Flat ₹ (e.g. 100)'}
                    value={billDiscountStr}
                    data-testid="billing_discount_input"
                    onChange={(e) => setBillDiscountStr(e.target.value)}
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] text-[13px] font-mono-code font-bold tabular-nums focus:border-[var(--primary)] focus:outline-none"
                  />
                  {billDiscountStr && (
                    <button
                      type="button"
                      onClick={() => setBillDiscountStr('')}
                      className="text-[11.5px] font-semibold text-[var(--danger)] px-1.5 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { label: '5%', mode: 'PERCENT' as const, val: '5' },
                    { label: '10%', mode: 'PERCENT' as const, val: '10' },
                    { label: '₹50', mode: 'FLAT' as const, val: '50' },
                    { label: '₹100', mode: 'FLAT' as const, val: '100' },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setDiscountMode(chip.mode);
                        setBillDiscountStr(chip.val);
                        setCustomFinalAmtStr('');
                      }}
                      className="px-2.5 h-7 rounded-full text-[11.5px] font-semibold bg-[var(--bg-muted)] border border-[var(--border-subtle)] hover:border-[var(--primary)] text-[var(--text-primary)] cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <Button
            variant="primary"
            size="lg"
            className="w-full"
            disabled={cart.length === 0}
            onClick={openPaymentModal}
            data-testid="billing_checkout_btn"
          >
            <CheckCircle2 size={16} />
            <span>Complete & Print (F9)</span>
          </Button>
        </div>
      </Panel>

      {/* Payment & Split Modal (F9) */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title={`Collect Payment · ${formatInr(totals.grandTotal)}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={submitting}
              onClick={handleCompleteBill}
              data-testid="confirm_payment_btn"
            >
              {submitting ? 'Saving…' : 'Confirm & Save Bill'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <div className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
              Payment Mode
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['CASH', 'UPI', 'CARD', 'CREDIT'] as PaymentMode[]).map((m) => {
                const disabled = m === 'CREDIT' && customerId === 'customer_cash_sale';
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setPayMode(m);
                      if (m === 'CREDIT') setPaidAmountStr('0');
                      else setPaidAmountStr((totals.grandTotal / 100).toFixed(2));
                    }}
                    className={`h-10 rounded-[6px] border text-[13px] font-medium sng-transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      payMode === m
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-default)] text-[var(--text-primary)]'
                    }`}
                  >
                    {m === 'CREDIT' ? 'Credit' : m}
                  </button>
                );
              })}
            </div>
            {customerId === 'customer_cash_sale' && (
              <div className="text-[11.5px] text-[var(--text-muted)] mt-1">
                Select a named customer to enable Credit (Udhaar).
              </div>
            )}
          </div>

          {payMode !== 'CREDIT' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={`Amount Received (${payMode}) ₹`}
                value={paidAmountStr}
                onChange={(e) => setPaidAmountStr(e.target.value)}
                autoFocus
              />
              <Select
                label="Split Second Mode (optional)"
                value={splitSecondMode}
                onChange={(e) => setSplitSecondMode(e.target.value as PaymentMode | 'NONE')}
              >
                <option value="NONE">No split</option>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
              </Select>
            </div>
          )}

          {splitSecondMode !== 'NONE' && (
            <Input
              label={`Second Amount (${splitSecondMode}) ₹`}
              value={splitSecondStr}
              onChange={(e) => setSplitSecondStr(e.target.value)}
            />
          )}

          {upiQrSvg && (
            <div className="p-3 rounded-[8px] border border-[var(--border-default)] bg-white flex flex-col items-center">
              <div className="text-[12px] font-medium text-zinc-700 mb-1">
                UPI QR · {shop?.upiId}
              </div>
              <div className="w-[132px] h-[132px]" dangerouslySetInnerHTML={{ __html: upiQrSvg }} />
            </div>
          )}

          <div className="p-3 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-default)] space-y-1 text-[13px]">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Bill Total</span>
              <span className="font-medium tabular-nums">{formatInr(totals.grandTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Paid Now</span>
              <span className="font-medium tabular-nums">{formatInr(paidNowPaise)}</span>
            </div>
            {changeDuePaise > 0 && (
              <div className="flex justify-between text-[var(--positive-fg)] font-semibold">
                <span>Change to Return</span>
                <span className="tabular-nums">{formatInr(changeDuePaise)}</span>
              </div>
            )}
            {balanceToUdhaarPaise > 0 && (
              <div className="flex justify-between text-[var(--warning-fg)] font-semibold">
                <span>Balance to Udhaar</span>
                <span className="tabular-nums">{formatInr(balanceToUdhaarPaise)}</span>
              </div>
            )}
          </div>

          <Input
            label="Bill Note (optional)"
            placeholder="e.g. Home delivery, special request"
            value={billNotes}
            onChange={(e) => setBillNotes(e.target.value)}
          />
        </div>
      </Modal>

      {/* Held Carts Modal */}
      <Modal
        open={heldModalOpen}
        onClose={() => setHeldModalOpen(false)}
        title="Held Bills"
      >
        <div className="space-y-2">
          {heldCarts.map((h) => (
            <div
              key={h.id}
              className="p-3 rounded-[8px] border border-[var(--border-default)] flex items-center justify-between"
            >
              <div>
                <div className="text-[13.5px] font-medium">{h.label}</div>
                <div className="text-[11.5px] text-[var(--text-secondary)]">
                  {new Date(h.createdAt).toLocaleTimeString()}
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setCart(h.lines);
                  setCustomerId(h.customerId);
                  setBillDiscountStr(h.billDiscountStr);
                  setHeldCarts((prev) => prev.filter((x) => x.id !== h.id));
                  setHeldModalOpen(false);
                }}
              >
                Resume
              </Button>
            </div>
          ))}
        </div>
      </Modal>

      {completedBillId && (
        <ReceiptPreviewModal
          billId={completedBillId}
          onClose={() => setCompletedBillId(null)}
        />
      )}
    </div>
  );
}
