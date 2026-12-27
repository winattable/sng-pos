import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  Utensils,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, hasPerm, type ItemEntity } from '../../types/sng';
import { computeGrossTax, computeLineTax, formatPaise, formatPaiseExact, rupeesToPaise } from '../../utils/money';
import { DietaryDot, SngFilterPill, SngStatusPill } from '../../components/SngComponents';
import { QrCodeSvg } from '../../components/QrCodeSvg';
import { ReceiptModal } from '../../components/ReceiptModal';

interface CartEntry {
  item: ItemEntity;
  quantity: number;
  note?: string;
}

export const BillingPage: React.FC = () => {
  const { state, currentUser, createBill, createKotForTable, getCustomerLoyaltyPoints } = useSng();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const canDiscount = hasPerm(currentUser, 'applyDiscounts');
  const canLoyalty = hasPerm(currentUser, 'manageLoyalty');
  const [redeemLoyalty, setRedeemLoyalty] = useState(false);

  const initialTableId = searchParams.get('tableId');
  const initialTable = state.tables.find((t) => t.id === initialTableId);

  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [customerId, setCustomerId] = useState<string>(state.customers[0]?.id || 'cust-cash');
  const [orderType, setOrderType] = useState<'COUNTER' | 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY'>(
    initialTable ? 'DINE_IN' : 'COUNTER'
  );
  const [tableId, setTableId] = useState<string>(initialTable?.id || '');
  const [discountRupees, setDiscountRupees] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'CREDIT' | 'SPLIT'>('UPI');
  const [cashTenderedRupees, setCashTenderedRupees] = useState('');
  const [referenceNote, setReferenceNote] = useState('');
  const [createdBillId, setCreatedBillId] = useState<string | null>(null);
  const [kotSuccessMsg, setKotSuccessMsg] = useState<string | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const isRestaurant = BUSINESS_TYPES[state.shop.businessType].usesTablesAndKot;
  const showDietary = BUSINESS_TYPES[state.shop.businessType].showsDietaryTags;

  const activeItems = useMemo(
    () => state.items.filter((i) => i.isActive && i.isAvailable),
    [state.items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeItems.filter((item) => {
      if (selectedCat === 'FAV' && !item.isFavorite) return false;
      if (selectedCat !== 'ALL' && selectedCat !== 'FAV' && item.categoryId !== selectedCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.barcode.toLowerCase().includes(q) ||
        item.itemCode.toLowerCase().includes(q)
      );
    });
  }, [activeItems, selectedCat, search]);

  const cartLines = Object.values(cart);
  const totalQty = cartLines.reduce((acc, c) => acc + c.quantity, 0);

  const totals = useMemo(() => {
    const priced = cartLines.map((entry) => ({
      entry,
      gstBp: state.shop.isGstRegistered ? entry.item.gstRateBasisPoints : 0,
      calc: computeLineTax(
        entry.item.pricePaise,
        entry.quantity,
        state.shop.isGstRegistered ? entry.item.gstRateBasisPoints : 0,
        entry.item.priceIncludesGst
      ),
    }));

    const grossSum = priced.reduce((sum, p) => sum + p.calc.lineTotalPaise, 0);
    const manualMaxPaise = canDiscount ? Math.round((grossSum * Math.max(0, currentUser.maxDiscountPercent)) / 100) : 0;
    const manualDiscountPaise = Math.min(manualMaxPaise, Math.max(0, rupeesToPaise(discountRupees)));
    const selCustomer = state.customers.find((c) => c.id === customerId);
    const isNamedCust = !!selCustomer && selCustomer.name.toLowerCase() !== 'cash sale';
    const availPts = isNamedCust ? getCustomerLoyaltyPoints(selCustomer?.id, selCustomer?.phone, selCustomer?.name) : 0;
    const loyaltyEligible =
      redeemLoyalty &&
      canLoyalty &&
      state.loyaltySettings.enabled &&
      availPts >= state.loyaltySettings.minRedeemPoints &&
      state.loyaltySettings.redeemPaisePerPoint > 0;
    const remainingAfterManual = Math.max(0, grossSum - manualDiscountPaise);
    const loyaltyPtsUsed = loyaltyEligible
      ? Math.min(availPts, Math.floor(remainingAfterManual / state.loyaltySettings.redeemPaisePerPoint))
      : 0;
    const loyaltyDiscountPaise = loyaltyPtsUsed * state.loyaltySettings.redeemPaisePerPoint;
    const discountPaise = Math.min(grossSum, manualDiscountPaise + loyaltyDiscountPaise);

    // Share the discount across lines by value. Then compute tax on the discounted amount.
    let cumGross = 0;
    let prevAllocated = 0;
    let baseSum = 0;
    let taxSum = 0;
    let grandTotalPaise = 0;
    const computedLines = priced.map((p) => {
      const lineGross = p.calc.lineTotalPaise;
      cumGross += lineGross;
      const exactAllocated = grossSum > 0 ? (discountPaise * cumGross) / grossSum : 0;
      const allocated = Math.round(exactAllocated);
      const lineDiscount = Math.max(0, Math.min(lineGross, allocated - prevAllocated));
      prevAllocated = allocated;

      const discountedGross = Math.max(0, lineGross - lineDiscount);
      const calc = computeGrossTax(discountedGross, p.gstBp, p.entry.item.priceIncludesGst);
      baseSum += calc.basePaise;
      taxSum += calc.taxPaise;
      grandTotalPaise += calc.lineTotalPaise;
      return {
        itemId: p.entry.item.id,
        itemName: p.entry.item.name,
        quantity: p.entry.quantity,
        unitPricePaise: p.entry.item.pricePaise,
        gstRateBasisPoints: p.entry.item.gstRateBasisPoints,
        taxPaise: calc.taxPaise,
        lineTotalPaise: calc.lineTotalPaise,
      };
    });

    const cgstPaise = Math.floor(taxSum / 2);
    const sgstPaise = taxSum - cgstPaise;

    return {
      computedLines,
      subtotalPaise: baseSum,
      discountPaise,
      cgstPaise,
      sgstPaise,
      grandTotalPaise,
      loyaltyPtsUsed,
      loyaltyDiscountPaise,
      availPts,
      earnedPts:
        state.loyaltySettings.enabled && isNamedCust && grandTotalPaise >= 10000
          ? Math.floor((grandTotalPaise / 10000) * state.loyaltySettings.pointsPer100Inr)
          : 0,
    };
  }, [cartLines, discountRupees, state.shop.isGstRegistered, canDiscount, currentUser.maxDiscountPercent, state.customers, customerId, getCustomerLoyaltyPoints, redeemLoyalty, canLoyalty, state.loyaltySettings]);

  const addOne = (item: ItemEntity) => {
    setCart((prev) => {
      const ex = prev[item.id];
      return {
        ...prev,
        [item.id]: { item, quantity: ex ? ex.quantity + 1 : 1 },
      };
    });
  };

  // Add an item that came from the barcode scanner route (/billing/new?add=<itemId>).
  const addItemId = searchParams.get('add');
  const addedFromQueryRef = useRef<string | null>(null);
  useEffect(() => {
    if (!addItemId || addedFromQueryRef.current === addItemId) return;
    addedFromQueryRef.current = addItemId;
    const item = state.items.find((i) => i.id === addItemId);
    if (item) addOne(item);
  }, [addItemId, state.items]);

  const removeOne = (itemId: string) => {
    setCart((prev) => {
      const ex = prev[itemId];
      if (!ex) return prev;
      if (ex.quantity <= 1) {
        const next = { ...prev };
        delete next[itemId];
        return next;
      }
      return { ...prev, [itemId]: { ...ex, quantity: ex.quantity - 1 } };
    });
  };

  // Barcode Enter instant add
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      const exact = activeItems.find(
        (i) => i.barcode === search.trim() || i.itemCode.toLowerCase() === search.trim().toLowerCase()
      );
      if (exact) {
        addOne(exact);
        setSearch('');
      }
    }
  };

  const handleCheckout = () => {
    if (cartLines.length === 0) return;
    const customer = state.customers.find((c) => c.id === customerId);
    const selectedTable = state.tables.find((t) => t.id === tableId);
    const tendered = cashTenderedRupees
      ? rupeesToPaise(cashTenderedRupees)
      : totals.grandTotalPaise;

    const bill = createBill({
      customerId: customer?.id || null,
      customerName: customer?.name || 'Cash Sale',
      orderType,
      tableLabel: orderType === 'DINE_IN' ? selectedTable?.label || '' : '',
      tableId: orderType === 'DINE_IN' ? selectedTable?.id || null : null,
      lines: totals.computedLines,
      subtotalPaise: totals.subtotalPaise,
      discountPaise: totals.discountPaise,
      cgstPaise: totals.cgstPaise,
      sgstPaise: totals.sgstPaise,
      roundOffPaise: 0,
      totalPaise: totals.grandTotalPaise,
      paymentMethod,
      tenderedPaise: tendered,
      referenceNote,
      loyaltyRedeemedPoints: totals.loyaltyPtsUsed,
    });

    setCart({});
    setDiscountRupees('');
    setRedeemLoyalty(false);
    setCashTenderedRupees('');
    setMobileCartOpen(false);
    setCreatedBillId(bill.id);
  };

  const handleSendKot = () => {
    if (cartLines.length === 0) return;
    const targetTable = state.tables.find((t) => t.id === tableId) || state.tables[0];
    if (!targetTable) return;
    createKotForTable(
      targetTable.id,
      cartLines.map((c) => ({ itemName: c.item.name, quantity: c.quantity, notes: c.note }))
    );
    setKotSuccessMsg(`KOT sent to Kitchen for Table ${targetTable.label}`);
    setTimeout(() => setKotSuccessMsg(null), 3500);
  };

  // Keep latest checkout handler in a ref so Ctrl+Enter listener mounts ONCE (zero re-register lag)
  const checkoutRef = useRef(handleCheckout);
  checkoutRef.current = handleCheckout;
  const cartHasItemsRef = useRef(false);
  cartHasItemsRef.current = cartLines.length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((((e.ctrlKey || e.metaKey) && e.key === 'Enter') || e.key === 'F9') && cartHasItemsRef.current) {
        e.preventDefault();
        checkoutRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const upiUri = `upi://pay?pa=${encodeURIComponent(state.shop.upiId || 'sngpos@upi')}&pn=${encodeURIComponent(
    state.shop.name
  )}&am=${(totals.grandTotalPaise / 100).toFixed(2)}&cu=INR`;

  const renderCartPanel = () => (
    <div className="sng-card p-4 flex flex-col gap-3.5 lg:sticky lg:top-[74px]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBag size={19} className="text-[var(--sng-primary)]" />
          <h2 className="text-[17px] font-bold">Current Bill ({totalQty})</h2>
        </div>
        {cartLines.length > 0 && (
          <button
            type="button"
            onClick={() => setCart({})}
            className="text-[12.5px] font-semibold text-[var(--sng-danger)] inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 size={14} /> Clear
          </button>
        )}
      </div>

      {/* Customer Selector */}
      <div className="flex items-center gap-2 bg-[var(--sng-surface-muted)] rounded-[14px] px-3 py-2">
        <UserCheck size={16} className="text-[var(--sng-primary)] shrink-0" />
        <select
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
          className="flex-1 bg-transparent text-[13.5px] font-semibold outline-none text-[var(--sng-text-primary)]"
        >
          {state.customers
            .filter((c) => c.partyType === 'CUSTOMER' || c.partyType === 'BOTH')
            .map((c) => (
              <option key={c.id} value={c.id} className="text-[#111827]">
                {c.name} {c.phone ? `(${c.phone})` : ''}
              </option>
            ))}
        </select>
      </div>

      {/* Order Type Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {(['COUNTER', 'DINE_IN', 'TAKEAWAY', 'DELIVERY'] as const).map((ot) => (
          <button
            key={ot}
            type="button"
            onClick={() => setOrderType(ot)}
            className={`py-1.5 px-1 rounded-xl text-[11.5px] font-bold border transition-colors cursor-pointer ${
              orderType === ot
                ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-highlight-border)] text-[var(--sng-primary)]'
                : 'bg-[var(--sng-surface)] border-[var(--sng-border)] text-[var(--sng-text-secondary)]'
            }`}
          >
            {ot === 'DINE_IN' ? 'Dine-In' : ot.charAt(0) + ot.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {orderType === 'DINE_IN' && isRestaurant && (
        <div className="flex items-center gap-2 bg-[var(--sng-soft-blue)]/60 border border-[var(--sng-highlight-border)] rounded-[12px] px-3 py-2">
          <Utensils size={15} className="text-[var(--sng-primary)]" />
          <select
            value={tableId}
            onChange={(e) => setTableId(e.target.value)}
            className="flex-1 bg-transparent text-[13px] font-semibold outline-none"
          >
            <option value="">Select Table…</option>
            {state.tables.map((t) => (
              <option key={t.id} value={t.id} className="text-[#111827]">
                Table {t.label} ({t.seats} seats · {t.status})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Cart Lines */}
      <div className="max-h-[240px] overflow-y-auto divide-y divide-[var(--sng-border)]">
        {cartLines.length === 0 ? (
          <div className="py-8 text-center text-[13.5px] text-[var(--sng-text-secondary)]">
            Tap items on the left for 3-tap fast billing
          </div>
        ) : (
          cartLines.map(({ item, quantity }) => (
            <div key={item.id} className="py-2 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold truncate">{item.name}</div>
                <div className="text-[12px] text-[var(--sng-text-secondary)] tabular-nums">
                  {formatPaise(item.pricePaise)} × {quantity}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => removeOne(item.id)}
                  className="w-7 h-7 rounded-full bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer"
                >
                  <Minus size={14} />
                </button>
                <span className="w-5 text-center text-[13.5px] font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => addOne(item)}
                  className="w-7 h-7 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center cursor-pointer"
                >
                  <Plus size={14} />
                </button>
              </div>
              <div className="w-16 text-right text-[13.5px] font-bold tabular-nums">
                {formatPaise(item.pricePaise * quantity)}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Discount & GST Summary */}
      <div className="pt-2 border-t border-[var(--sng-border)] space-y-1.5 text-[13px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[var(--sng-text-secondary)]">
            Discount (₹) {canDiscount ? `(max ${currentUser.maxDiscountPercent}%)` : '(Restricted)'}
          </span>
          <input
            type="number"
            min="0"
            disabled={!canDiscount}
            value={discountRupees}
            onChange={(e) => {
              const v = e.target.value;
              setDiscountRupees(v === '' ? '' : String(Math.max(0, Number(v) || 0)));
            }}
            placeholder={canDiscount ? '0' : 'Hidden'}
            className="w-24 text-right rounded-lg border border-[var(--sng-border)] px-2 py-1 text-[13px] tabular-nums bg-[var(--sng-surface)] disabled:opacity-50"
          />
        </div>
        {state.loyaltySettings.enabled && canLoyalty && totals.availPts > 0 && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--sng-soft-blue)]/70 px-2.5 py-1.5">
            <span className="text-[12px] font-semibold text-[var(--sng-primary)]">
              Loyalty: {totals.availPts} pts ({formatPaise(totals.availPts * state.loyaltySettings.redeemPaisePerPoint)})
            </span>
            {totals.availPts >= state.loyaltySettings.minRedeemPoints && (
              <button
                type="button"
                onClick={() => setRedeemLoyalty((v) => !v)}
                className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-bold cursor-pointer ${
                  redeemLoyalty ? 'bg-[var(--sng-primary)] text-white' : 'bg-white text-[var(--sng-primary)] border border-[var(--sng-primary)]/40'
                }`}
              >
                {redeemLoyalty ? `−${totals.loyaltyPtsUsed} pts` : 'Redeem'}
              </button>
            )}
          </div>
        )}
        {state.loyaltySettings.enabled && totals.earnedPts > 0 && (
          <div className="text-[11.5px] text-[var(--sng-success)] font-semibold text-right">
            Customer will earn +{totals.earnedPts} loyalty pts
          </div>
        )}
        <div className="flex justify-between text-[var(--sng-text-secondary)]">
          <span>Taxable Value</span>
          <span className="tabular-nums">{formatPaiseExact(totals.subtotalPaise)}</span>
        </div>
        {state.shop.isGstRegistered && (
          <div className="flex justify-between text-[var(--sng-text-secondary)]">
            <span>GST (CGST + SGST)</span>
            <span className="tabular-nums">
              {formatPaiseExact(totals.cgstPaise + totals.sgstPaise)}
            </span>
          </div>
        )}
        <div className="flex justify-between items-baseline pt-1.5 border-t border-[var(--sng-border)]">
          <span className="text-[15.5px] font-bold">Grand Total</span>
          <span className="text-[24px] font-bold text-[var(--sng-growth-green)] tabular-nums">
            {formatPaiseExact(totals.grandTotalPaise)}
          </span>
        </div>
      </div>

      {/* Payment Mode Pills */}
      <div className="space-y-2">
        <div className="text-[12px] font-semibold text-[var(--sng-text-secondary)] uppercase tracking-wide">
          Payment Mode
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['UPI', 'CASH', 'CARD', 'CREDIT', 'SPLIT'] as const).map((pm) => (
            <button
              key={pm}
              type="button"
              onClick={() => setPaymentMethod(pm)}
              className={`px-3 py-1.5 rounded-full text-[12.5px] font-bold border cursor-pointer ${
                paymentMethod === pm
                  ? 'bg-[var(--sng-primary)] border-[var(--sng-primary)] text-white'
                  : 'bg-[var(--sng-surface)] border-[var(--sng-border)] text-[var(--sng-text-secondary)]'
              }`}
            >
              {pm === 'UPI' ? 'UPI QR' : pm === 'CREDIT' ? 'Credit (Udhaar)' : pm}
            </button>
          ))}
        </div>

        {paymentMethod === 'UPI' && totals.grandTotalPaise > 0 && (
          <div className="p-3 rounded-[16px] bg-[var(--sng-highlight-end)] border border-[var(--sng-highlight-border)] flex flex-wrap items-center gap-3">
            <QrCodeSvg value={upiUri} size={84} className="!p-1 shrink-0" />
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-[var(--sng-deep-hero)]">Dynamic UPI QR</div>
              <div className="text-[12px] text-[var(--sng-text-secondary)] truncate">
                {state.shop.upiId || 'Configure UPI ID in Admin'}
              </div>
              <div className="text-[14px] font-bold text-[var(--sng-growth-green)] mt-1 tabular-nums">
                {formatPaiseExact(totals.grandTotalPaise)}
              </div>
            </div>
          </div>
        )}

        {paymentMethod === 'CASH' && totals.grandTotalPaise > 0 && (
          <div className="flex items-center justify-between gap-2 bg-[var(--sng-surface-muted)] rounded-xl px-3 py-2">
            <span className="text-[12.5px] font-semibold">Cash Tendered (₹)</span>
            <input
              type="number"
              value={cashTenderedRupees}
              onChange={(e) => setCashTenderedRupees(e.target.value)}
              placeholder={(totals.grandTotalPaise / 100).toFixed(0)}
              className="w-24 text-right rounded-lg border border-[var(--sng-border)] bg-white text-[#111827] px-2 py-1 text-[13px] font-bold"
            />
          </div>
        )}

        <input
          type="text"
          value={referenceNote}
          onChange={(e) => setReferenceNote(e.target.value)}
          placeholder="Optional payment / order note..."
          className="w-full rounded-xl border border-[var(--sng-border)] px-3 py-2 text-[13px] bg-[var(--sng-surface)]"
        />
      </div>

      {kotSuccessMsg && (
        <div className="rounded-xl bg-[var(--sng-success-soft)] text-[var(--sng-success)] px-3 py-2 text-[12.5px] font-semibold flex items-center gap-1.5">
          <Check size={15} /> {kotSuccessMsg}
        </div>
      )}

      {/* Checkout Buttons */}
      <div className="space-y-2 pt-1">
        <button
          type="button"
          disabled={cartLines.length === 0}
          onClick={handleCheckout}
          className="sng-primary-btn w-full flex items-center justify-center gap-2 text-[15px] disabled:opacity-45 cursor-pointer"
        >
          <span>Complete &amp; Print Bill</span>
          <kbd className="hidden sm:inline px-1.5 py-0.5 rounded bg-white/20 text-[10.5px]">Ctrl+Enter</kbd>
        </button>
        {isRestaurant && (
          <button
            type="button"
            disabled={cartLines.length === 0}
            onClick={handleSendKot}
            className="w-full min-h-[46px] rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[var(--sng-primary)] font-semibold text-[14px] hover:bg-[var(--sng-soft-blue)]/40 disabled:opacity-45 cursor-pointer"
          >
            Save Draft / Send KOT to Kitchen
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 sng-fade-in">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="min-h-[44px] inline-flex items-center gap-1.5 text-[15px] font-semibold text-[var(--sng-text-primary)] hover:text-[var(--sng-primary)] cursor-pointer"
        >
          <ArrowLeft size={20} /> Back to Dashboard
        </button>
        <div className="flex items-center gap-2">
          <SngStatusPill text={`Invoice #${state.shop.invoicePrefix}-${state.shop.nextInvoiceSeq}`} variant="blue" />
        </div>
      </div>

      {/* Desktop 70/30 Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Catalog Pane (70%) */}
        <div className="lg:col-span-8 space-y-3.5">
          {/* Search Bar + Scan Hint */}
          <div className="flex items-center gap-2">
            <div className="flex-1 relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search item name, SKU, or scan barcode + Enter..."
                className="w-full h-[46px] pl-11 pr-4 rounded-full bg-[var(--sng-surface)] border border-[var(--sng-border)] text-[14.5px] outline-none focus:border-[var(--sng-primary)]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const first = filteredItems[0];
                if (first) addOne(first);
              }}
              title="Simulate Barcode Scan"
              className="h-[46px] px-4 rounded-full bg-[var(--sng-surface-muted)] text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--sng-soft-blue)]"
            >
              <QrCode size={17} /> <span className="hidden sm:inline">Quick Scan</span>
            </button>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <SngFilterPill label="All Items" selected={selectedCat === 'ALL'} onClick={() => setSelectedCat('ALL')} />
            <SngFilterPill label="Favourites ★" selected={selectedCat === 'FAV'} onClick={() => setSelectedCat('FAV')} />
            {state.categories.map((cat) => (
              <SngFilterPill
                key={cat.id}
                label={cat.name}
                selected={selectedCat === cat.id}
                onClick={() => setSelectedCat(cat.id)}
              />
            ))}
          </div>

          {/* 3-to-4 Column Item Grid */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredItems.map((item) => {
              const inCart = cart[item.id]?.quantity || 0;
              const isLow = item.stockQuantity <= item.lowStockAlert;
              return (
                <div
                  key={item.id}
                  onClick={() => addOne(item)}
                  className={`rounded-[18px] bg-[var(--sng-surface)] border p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer transition-all select-none ${
                    inCart > 0
                      ? 'border-[var(--sng-primary)] ring-2 ring-[var(--sng-primary)]/15'
                      : 'border-[var(--sng-border)] hover:border-[var(--sng-highlight-border)]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      {item.photoUri ? (
                        <img
                          src={item.photoUri}
                          alt={item.name}
                          className="w-10 h-10 rounded-[12px] object-cover border border-[var(--sng-border)] bg-white shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-[10px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] font-bold text-[12px] flex items-center justify-center">
                          {item.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="flex items-center gap-1.5">
                        {showDietary && <DietaryDot type={item.dietaryType} />}
                        {isLow && <SngStatusPill text={`Low (${item.stockQuantity})`} variant="amber" />}
                      </div>
                    </div>
                    <div className="text-[14px] font-bold leading-snug text-[var(--sng-text-primary)] line-clamp-2">
                      {item.name}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[15.5px] font-bold text-[var(--sng-text-primary)] tabular-nums">
                      {formatPaise(item.pricePaise)}
                    </span>
                    {inCart > 0 ? (
                      <div
                        className="inline-flex items-center gap-1.5 bg-[var(--sng-primary)] text-white rounded-full px-1.5 py-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => removeOne(item.id)}
                          className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="text-[13px] font-bold min-w-[16px] text-center tabular-nums">
                          {inCart}
                        </span>
                        <button
                          type="button"
                          onClick={() => addOne(item)}
                          className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center font-bold">
                        <Plus size={17} />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Sticky Cart Pane (30% on Desktop) */}
        <div className="hidden lg:block lg:col-span-4">{renderCartPanel()}</div>
      </div>

      {/* Mobile Anchored Bottom Cart Bar */}
      {totalQty > 0 && (
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-40">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="sng-primary-btn w-full px-5 flex items-center justify-between text-[15px] cursor-pointer"
          >
            <span>
              {totalQty} item{totalQty === 1 ? '' : 's'} · {formatPaiseExact(totals.grandTotalPaise)}
            </span>
            <span className="underline">Review &amp; Pay &gt;</span>
          </button>
        </div>
      )}

      {/* Mobile Expandable Checkout Sheet */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex items-end bg-black/45">
          <div className="w-full max-h-[90vh] overflow-y-auto rounded-t-[24px] bg-[var(--sng-surface)] p-4">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="text-[13.5px] font-bold text-[var(--sng-primary)] px-3 py-1"
              >
                Close
              </button>
            </div>
            {renderCartPanel()}
          </div>
        </div>
      )}

      {/* Thermal Receipt Modal on Bill Completion */}
      {createdBillId && (
        <ReceiptModal billId={createdBillId} onClose={() => setCreatedBillId(null)} />
      )}
    </div>
  );
};
