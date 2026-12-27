import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus,
  Barcode,
  ShoppingCart,
  Minus,
  X,
  Printer,
  CheckCircle2,
  Banknote,
  Smartphone,
  CreditCard,
  Shirt,
  Footprints,
  Layers,
  Tag,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { db, baseMeta, DEFAULT_SHOP_ID } from '../../db/database';
import { completeBill } from '../../db/repositories';
import type { FashionVariant, PaymentMode } from '../../db/types';
import { formatInr, nowMs, parseRupeesToPaise } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  HighlightCard,
  Input,
  Modal,
  PageHeader,
  Panel,
  SearchField,
  SegmentedTabs,
  Select,
} from '../../components/ui';
import { ReceiptPreviewModal } from '../billing/ReceiptPreviewModal';

const FASHION_CATEGORIES = [
  { key: 'ALL', label: 'All' },
  { key: 'Shirt', label: 'Shirt' },
  { key: 'T-Shirt', label: 'T-Shirt' },
  { key: 'Jeans', label: 'Jeans' },
  { key: 'Shoes', label: 'Shoes' },
  { key: 'Sandal', label: 'Sandal' },
  { key: 'Jacket', label: 'Jacket' },
  { key: 'Sweatshirt', label: 'Sweatshirt' },
  { key: 'Polo', label: 'Polo' },
  { key: 'Tracksuit', label: 'Tracksuit' },
] as const;

const STARTER_APPAREL: Array<{
  name: string;
  category: string;
  size: string;
  colour: string;
  fit: string;
  pricePaise: number;
  imageFile: string;
  stockQty: number;
}> = [
  { name: 'Checked Casual Shirt', category: 'Shirt', size: 'M', colour: 'Cobalt Check', fit: 'Regular', pricePaise: 79900, imageFile: 'shirt-plaid.jpg', stockQty: 18 },
  { name: 'Essential Crew T-Shirt', category: 'T-Shirt', size: 'L', colour: 'White', fit: 'Regular', pricePaise: 49900, imageFile: 'tshirt-white.jpg', stockQty: 26 },
  { name: 'Slim Tapered Jeans', category: 'Jeans', size: '32', colour: 'Indigo', fit: 'Slim', pricePaise: 149900, imageFile: 'jeans-blue.jpg', stockQty: 14 },
  { name: 'Classic Court Shoes', category: 'Shoes', size: 'UK 8', colour: 'White', fit: 'Standard', pricePaise: 249900, imageFile: 'shoes-casual.jpg', stockQty: 10 },
  { name: 'Leather Strap Sandal', category: 'Sandal', size: 'UK 9', colour: 'Tan Brown', fit: 'Standard', pricePaise: 69900, imageFile: 'sandals.jpg', stockQty: 15 },
  { name: 'Biker Leather Jacket', category: 'Jacket', size: 'L', colour: 'Jet Black', fit: 'Regular', pricePaise: 199900, imageFile: 'jacket-leather.jpg', stockQty: 7 },
  { name: 'Winter Long Overcoat', category: 'Jacket', size: 'XL', colour: 'Beige', fit: 'Tailored', pricePaise: 249900, imageFile: 'overcoat.jpg', stockQty: 6 },
  { name: 'Athletic Track Suit', category: 'Tracksuit', size: 'L', colour: 'Heather Grey', fit: 'Athletic', pricePaise: 179900, imageFile: 'tracksuit.jpg', stockQty: 11 },
  { name: 'Pique Polo T-Shirt', category: 'Polo', size: 'M', colour: 'Sky Blue', fit: 'Slim', pricePaise: 89900, imageFile: 'polo.jpg', stockQty: 20 },
  { name: 'Executive Formal Shirt', category: 'Shirt', size: 'L', colour: 'Charcoal', fit: 'Tailored', pricePaise: 109900, imageFile: 'shirt-formal.jpg', stockQty: 16 },
  { name: 'Fleece Crew Sweatshirt', category: 'Sweatshirt', size: 'M', colour: 'Navy', fit: 'Relaxed', pricePaise: 119900, imageFile: 'sweatshirt.jpg', stockQty: 13 },
  { name: 'Graphic Street T-Shirt', category: 'T-Shirt', size: 'M', colour: 'Black', fit: 'Oversized', pricePaise: 59900, imageFile: 'printed-tshirt.jpg', stockQty: 22 },
];

function imgSrc(file?: string): string {
  const base = import.meta.env.BASE_URL || '/';
  if (!file) return `${base}images/clothes/shirt-plaid.jpg`;
  if (file.startsWith('http') || file.startsWith('data:') || file.startsWith('/')) return file;
  return `${base}images/clothes/${file}`;
}

function CategoryGlyph({ cat }: { cat: string }) {
  if (cat === 'Shoes' || cat === 'Sandal') return <Footprints size={18} strokeWidth={1.85} />;
  if (cat === 'Jeans' || cat === 'Tracksuit') return <Layers size={18} strokeWidth={1.85} />;
  if (cat === 'ALL') return <Sparkles size={18} strokeWidth={1.85} />;
  if (cat === 'Jacket' || cat === 'Sweatshirt') return <Tag size={18} strokeWidth={1.85} />;
  return <Shirt size={18} strokeWidth={1.85} />;
}

interface FashionCartLine {
  variant: FashionVariant;
  quantity: number;
}

export function FashionHub() {
  const navigate = useNavigate();
  const activeUserId = useUiStore((s) => s.activeUserId);
  const pushToast = useUiStore((s) => s.pushToast);

  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const variants = useLiveQuery(() => db.fashion_variants.toArray()) || [];
  const taxRules = useLiveQuery(() => db.garment_tax_rules.toArray()) || [];
  const alterations = useLiveQuery(() => db.fashion_alteration_jobs.toArray()) || [];
  const customers =
    useLiveQuery(() =>
      db.customers.filter((c) => c.partyType === 'CUSTOMER' || c.partyType === 'BOTH').toArray()
    ) || [];

  const [tab, setTab] = useState<'POS' | 'CATALOGUE' | 'TAX' | 'ALTERATIONS'>('POS');
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [cart, setCart] = useState<FashionCartLine[]>([]);
  const [customerId, setCustomerId] = useState<string>('customer_cash_sale');
  const [payMode, setPayMode] = useState<PaymentMode>('CASH');
  const [paying, setPaying] = useState(false);
  const [receiptBillId, setReceiptBillId] = useState<string | null>(null);
  const [lastBillId, setLastBillId] = useState<string | null>(null);

  // Add Variant Modal
  const [addOpen, setAddOpen] = useState(false);
  const [styleName, setStyleName] = useState('');
  const [category, setCategory] = useState('Shirt');
  const [size, setSize] = useState('L');
  const [colour, setColour] = useState('Navy');
  const [fit, setFit] = useState('Regular');
  const [priceStr, setPriceStr] = useState('999');
  const [stockStr, setStockStr] = useState('12');
  const [imageFile, setImageFile] = useState('shirt-plaid.jpg');

  // Seed clean starter apparel catalog once if Fashion Retail has 0 variants
  useEffect(() => {
    let active = true;
    db.fashion_variants.count().then(async (cnt) => {
      if (!active || cnt > 0) return;
      await db.transaction('rw', [db.fashion_styles, db.fashion_variants], async () => {
        for (let i = 0; i < STARTER_APPAREL.length; i++) {
          const item = STARTER_APPAREL[i];
          const style = {
            ...baseMeta(),
            styleCode: `FSH-${String(i + 101)}`,
            name: item.name,
            brand: 'SNG Studio',
            category: item.category,
            fabric: 'Cotton Blend',
            hsnCode: '6205',
            mrpPaise: item.pricePaise,
            salePaise: item.pricePaise,
            costPaise: Math.round(item.pricePaise * 0.68),
            imageUrl: item.imageFile,
          };
          await db.fashion_styles.add(style);
          await db.fashion_variants.add({
            ...baseMeta(),
            styleId: style.id,
            styleName: item.name,
            category: item.category,
            imageUrl: item.imageFile,
            size: item.size,
            colour: item.colour,
            fit: item.fit,
            sku: `${style.styleCode}-${item.size.replace(/\s+/g, '')}`,
            barcode: `VAR-${String(202600 + i + 1)}`,
            mrpPaise: item.pricePaise,
            salePaise: item.pricePaise,
            stockQty: item.stockQty,
            reorderLevel: 3,
          });
        }
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredVariants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return variants.filter((v) => {
      if (selectedCat !== 'ALL' && (v.category || 'Shirt') !== selectedCat) return false;
      if (!q) return true;
      return (
        v.styleName.toLowerCase().includes(q) ||
        v.size.toLowerCase().includes(q) ||
        v.colour.toLowerCase().includes(q) ||
        v.sku.toLowerCase().includes(q) ||
        v.barcode.toLowerCase().includes(q)
      );
    });
  }, [variants, selectedCat, search]);

  const addToCart = (variant: FashionVariant) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.variant.id === variant.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { variant, quantity: 1 }];
    });
  };

  const updateCartQty = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.variant.id === variantId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  // Indian Garment GST: 5% up to ₹1,000 per piece, 12% above ₹1,000
  const priceIncludesGst = shop?.defaultTaxInclusive ?? true;
  const cartSummary = useMemo(() => {
    let subtotalPaise = 0;
    let gstPaise = 0;
    let totalPaise = 0;
    for (const c of cart) {
      const lineAmt = c.variant.salePaise * c.quantity;
      const bps = c.variant.salePaise <= 100000 ? 500 : 1200;
      if (priceIncludesGst) {
        const taxable = Math.round((lineAmt * 10000) / (10000 + bps));
        subtotalPaise += taxable;
        gstPaise += lineAmt - taxable;
        totalPaise += lineAmt;
      } else {
        const gst = Math.floor((lineAmt * bps) / 10000);
        subtotalPaise += lineAmt;
        gstPaise += gst;
        totalPaise += lineAmt + gst;
      }
    }
    return { subtotalPaise, gstPaise, totalPaise };
  }, [cart, priceIncludesGst]);

  const handlePayNow = async () => {
    if (cart.length === 0) return;
    setPaying(true);
    try {
      const allItems = await db.items.toArray();
      const bill = await completeBill({
        customerId,
        staffId: activeUserId,
        lines: cart.map((c) => {
          const matchedItem = allItems.find(
            (it) =>
              (c.variant.barcode && it.barcode.trim() === c.variant.barcode.trim()) ||
              it.name.trim().toLowerCase() === c.variant.styleName.trim().toLowerCase()
          );
          return {
            itemId: matchedItem?.id,
            itemName: `${c.variant.styleName} (${c.variant.size})`,
            sku: c.variant.sku,
            hsnCode: '6205',
            quantity: c.quantity,
            unit: 'pcs',
            unitPricePaise: c.variant.salePaise,
            mrpPaise: c.variant.mrpPaise,
            discountPaise: 0,
            gstRateBps: c.variant.salePaise <= 100000 ? 500 : 1200,
            priceIncludesGst,
          };
        }),
        billDiscountPaise: 0,
        isInterState: false,
        payments: [{ mode: payMode, amountPaise: cartSummary.totalPaise }],
        notes: 'Fashion Retail Counter',
      });

      // Decrement fashion variant stock atomically
      const ts = nowMs();
      await db.transaction('rw', [db.fashion_variants], async () => {
        for (const c of cart) {
          const fresh = await db.fashion_variants.get(c.variant.id);
          if (fresh) {
            await db.fashion_variants.update(fresh.id, {
              stockQty: Math.max(0, fresh.stockQty - c.quantity),
              updatedAt: ts,
            });
          }
        }
      });

      setCart([]);
      setLastBillId(bill.id);
      setReceiptBillId(bill.id);
      pushToast({ message: `Paid ${formatInr(bill.grandTotalPaise)} via ${payMode} · ${bill.billNumber}` });
    } catch (err) {
      pushToast({
        message: err instanceof Error ? err.message : 'Checkout failed.',
        tone: 'danger',
      });
    } finally {
      setPaying(false);
    }
  };

  const addVariant = async () => {
    if (!styleName.trim()) return;
    const style = {
      ...baseMeta(),
      styleCode: `FSH-${Date.now().toString().slice(-4)}`,
      name: styleName.trim(),
      brand: '',
      category,
      fabric: 'Cotton',
      hsnCode: '6205',
      mrpPaise: parseRupeesToPaise(priceStr),
      salePaise: parseRupeesToPaise(priceStr),
      costPaise: 0,
      imageUrl: imageFile,
    };
    await db.transaction('rw', [db.fashion_styles, db.fashion_variants], async () => {
      await db.fashion_styles.add(style);
      await db.fashion_variants.add({
        ...baseMeta(),
        styleId: style.id,
        styleName: style.name,
        category,
        imageUrl: imageFile,
        size,
        colour,
        fit,
        sku: `${style.styleCode}-${size}`,
        barcode: `VAR-${Date.now().toString().slice(-6)}`,
        mrpPaise: style.mrpPaise,
        salePaise: style.salePaise,
        stockQty: Number(stockStr) || 0,
        reorderLevel: 3,
      });
    });
    setStyleName('');
    setAddOpen(false);
    pushToast({ message: 'Fashion style & variant added.' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Fashion Retail"
        subtitle="Visual garment counter, size/colour style matrix, garment GST slabs, and hang-tag barcodes."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/barcodes')}>
              <Barcode size={15} /> Hang-Tag Barcodes
            </Button>
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus size={16} /> Add Style
            </Button>
          </>
        }
      />

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'POS', label: 'Visual Billing POS' },
          { value: 'CATALOGUE', label: `Style Matrix (${variants.length})` },
          { value: 'TAX', label: `Garment GST Slabs (${taxRules.length || 2})` },
          { value: 'ALTERATIONS', label: `Alterations (${alterations.length})` },
        ]}
      />

      {/* ─── VISUAL BILLING POS (Screenshot-Inspired Architecture, Existing Sidebar Intact) ─── */}
      {tab === 'POS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT 65% (8 cols): Search + Visual Category Tiles + 4-Col Apparel Photo Grid */}
          <div className="lg:col-span-8 space-y-4">
            <SearchField
              data-page-search="true"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Product (Shirt, T-Shirt, Jeans, Shoes, Jacket, SKU, Barcode)…"
            />

            {/* Visual Category Tile Strip */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {FASHION_CATEGORIES.map((c) => {
                const active = selectedCat === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setSelectedCat(c.key)}
                    className={`min-w-[74px] px-3 py-2.5 rounded-[16px] border flex flex-col items-center justify-center gap-1.5 sng-transition sng-press cursor-pointer shrink-0 ${
                      active
                        ? 'bg-[var(--primary)] border-[var(--primary)] text-white shadow-[0_6px_16px_rgba(21,96,224,0.28)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--highlight-border)]'
                    }`}
                  >
                    <CategoryGlyph cat={c.key} />
                    <span className="text-[12px] font-semibold whitespace-nowrap">{c.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 4-Column Visual Apparel Grid */}
            {filteredVariants.length === 0 ? (
              <Panel className="p-10 text-center text-[14px] text-[var(--text-secondary)]">
                No garments match this filter. Try selecting "All" or click "+ Add Style".
              </Panel>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {filteredVariants.map((v) => {
                  const inCart = cart.find((c) => c.variant.id === v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => addToCart(v)}
                      className={`sng-card p-3 text-left flex flex-col justify-between group hover:border-[var(--primary)] sng-transition sng-press cursor-pointer relative ${
                        inCart ? 'border-[var(--primary)] ring-1 ring-[var(--primary)]/20' : ''
                      }`}
                    >
                      {inCart && (
                        <span className="absolute top-2.5 right-2.5 z-10 min-w-[24px] h-6 px-1.5 rounded-full bg-[var(--primary)] text-white text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                          {inCart.quantity}
                        </span>
                      )}

                      <div className="w-full aspect-[4/3] rounded-[14px] bg-[#F8FAFC] overflow-hidden flex items-center justify-center mb-2.5 border border-[var(--border-subtle)]/60">
                        <img
                          src={imgSrc(v.imageUrl)}
                          alt={v.styleName}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                      </div>

                      <div>
                        <div className="font-display text-[14px] font-bold text-[var(--text-primary)] line-clamp-1">
                          {v.styleName}
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <span className="font-display text-[16px] font-bold tabular-nums text-[var(--text-primary)]">
                            {formatInr(v.salePaise)}
                          </span>
                          <Badge tone="accent">{v.size}</Badge>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT 35% (4 cols): Sticky Current Bill Panel */}
          <Panel className="lg:col-span-4 lg:sticky lg:top-[72px] p-5 flex flex-col max-h-[calc(100vh-96px)]">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                  <ShoppingCart size={16} strokeWidth={2.1} />
                </span>
                <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
                  Current Bill
                </h2>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-[12.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Customer Selector */}
            <div className="mt-3 flex items-center gap-2">
              <UserIcon size={15} className="text-[var(--text-secondary)] shrink-0" />
              <select
                aria-label="Select customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="flex-1 h-9 px-3 rounded-[12px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] text-[13px] font-semibold text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Cart Items with Thumbnails */}
            <div className="flex-1 overflow-y-auto my-3 divide-y divide-[var(--border-subtle)] min-h-[160px]">
              {cart.length === 0 ? (
                <div className="py-10 text-center text-[13.5px] text-[var(--text-secondary)]">
                  Tap any garment card on the left to add it to the bill.
                </div>
              ) : (
                cart.map(({ variant, quantity }) => (
                  <div key={variant.id} className="py-3 flex items-center gap-2.5">
                    <img
                      src={imgSrc(variant.imageUrl)}
                      alt={variant.styleName}
                      className="w-11 h-11 rounded-[10px] object-cover border border-[var(--border-subtle)] shrink-0 bg-[#F8FAFC]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-bold text-[var(--text-primary)] truncate">
                        {variant.styleName}
                      </div>
                      <div className="text-[12px] text-[var(--text-secondary)]">
                        {variant.size} · {variant.colour}
                      </div>
                    </div>

                    {/* Pill Stepper */}
                    <div className="inline-flex items-center gap-1 px-1.5 h-8 rounded-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] shrink-0">
                      <button
                        type="button"
                        aria-label="Decrease"
                        onClick={() => updateCartQty(variant.id, -1)}
                        className="w-5 h-5 rounded-full hover:bg-[var(--bg-surface)] text-[var(--primary)] flex items-center justify-center cursor-pointer"
                      >
                        <Minus size={12} strokeWidth={2.4} />
                      </button>
                      <span className="w-5 text-center text-[13px] font-bold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase"
                        onClick={() => updateCartQty(variant.id, 1)}
                        className="w-5 h-5 rounded-full hover:bg-[var(--bg-surface)] text-[var(--primary)] flex items-center justify-center cursor-pointer"
                      >
                        <Plus size={12} strokeWidth={2.4} />
                      </button>
                    </div>

                    <div className="text-right font-display font-bold text-[14px] tabular-nums min-w-[62px]">
                      {formatInr(variant.salePaise * quantity)}
                    </div>

                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => setCart((prev) => prev.filter((x) => x.variant.id !== variant.id))}
                      className="text-[var(--danger)] hover:opacity-75 p-0.5 cursor-pointer"
                    >
                      <X size={15} strokeWidth={2.2} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Totals + Highlight Total Amount */}
            <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
              <div className="flex justify-between text-[13.5px] text-[var(--text-secondary)]">
                <span className="font-semibold">Subtotal</span>
                <span className="font-bold tabular-nums text-[var(--text-primary)]">
                  {formatInr(cartSummary.subtotalPaise)}
                </span>
              </div>
              <div className="flex justify-between text-[13.5px] text-[var(--text-secondary)]">
                <span className="font-semibold">GST (5% / 12%)</span>
                <span className="font-bold tabular-nums text-[var(--text-primary)]">
                  {formatInr(cartSummary.gstPaise)}
                </span>
              </div>

              <HighlightCard className="px-4 py-3 flex items-center justify-between">
                <span className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Total Amount
                </span>
                <span className="font-display text-[26px] leading-none font-bold tracking-[-0.03em] tabular-nums text-[var(--text-primary)]">
                  {formatInr(cartSummary.totalPaise)}
                </span>
              </HighlightCard>

              {/* 3 Large Visual Payment Mode Tiles: Cash, UPI, Card */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                {(
                  [
                    { mode: 'CASH' as PaymentMode, label: 'Cash', icon: <Banknote size={20} />, activeCls: 'bg-[var(--growth-green-soft)] border-[var(--growth-green)] text-[var(--success)]' },
                    { mode: 'UPI' as PaymentMode, label: 'UPI', icon: <Smartphone size={20} />, activeCls: 'bg-[var(--primary-soft)] border-[var(--primary)] text-[var(--primary)]' },
                    { mode: 'CARD' as PaymentMode, label: 'Card', icon: <CreditCard size={20} />, activeCls: 'bg-[#E0F2FE] border-[#0284C7] text-[#0369A1]' },
                  ] as const
                ).map((pm) => {
                  const active = payMode === pm.mode;
                  return (
                    <button
                      key={pm.mode}
                      type="button"
                      onClick={() => setPayMode(pm.mode)}
                      className={`py-2.5 px-2 rounded-[16px] border flex flex-col items-center justify-center gap-1 text-[13px] font-bold sng-transition sng-press cursor-pointer ${
                        active
                          ? pm.activeCls
                          : 'bg-[var(--bg-muted)] border-transparent text-[var(--text-secondary)] hover:border-[var(--border-subtle)]'
                      }`}
                    >
                      {pm.icon}
                      <span>{pm.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Print Bill + Pay Now */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={!lastBillId && cart.length === 0}
                  onClick={() => {
                    if (lastBillId) setReceiptBillId(lastBillId);
                    else handlePayNow();
                  }}
                >
                  <Printer size={17} /> Print Bill
                </Button>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={cart.length === 0 || paying}
                  onClick={handlePayNow}
                  data-testid="fashion_pay_now_btn"
                >
                  <CheckCircle2 size={17} /> {paying ? 'Saving…' : 'Pay Now'}
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* ─── STYLE MATRIX TABLE TAB ─── */}
      {tab === 'CATALOGUE' && (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="sng-table">
              <thead>
                <tr>
                  <th>Style</th>
                  <th>Category</th>
                  <th>Size · Colour · Fit</th>
                  <th>Barcode</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">Stock</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => (
                  <tr key={v.id}>
                    <td className="font-semibold">
                      <span className="inline-flex items-center gap-2.5">
                        <img
                          src={imgSrc(v.imageUrl)}
                          alt={v.styleName}
                          className="w-9 h-9 rounded-[8px] object-cover border border-[var(--border-subtle)]"
                        />
                        {v.styleName}
                      </span>
                    </td>
                    <td>{v.category || 'Apparel'}</td>
                    <td className="text-[var(--text-secondary)]">
                      {v.size} · {v.colour} · {v.fit}
                    </td>
                    <td className="font-mono-code text-[12px] whitespace-nowrap">{v.barcode}</td>
                    <td className="text-right font-display font-bold tabular-nums">
                      {formatInr(v.salePaise)}
                    </td>
                    <td className="text-right">
                      <Badge tone={v.stockQty <= v.reorderLevel ? 'warning' : 'positive'}>
                        {v.stockQty}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'TAX' && (
        <Panel className="p-5 space-y-2 text-[14px]">
          <div className="font-display font-bold text-[16px]">Indian Garment GST Threshold Slabs</div>
          <p className="text-[var(--text-secondary)]">
            Automatically applied on every Fashion Retail bill: <strong>5% GST</strong> for garments priced up to ₹1,000 per piece, and <strong>12% GST</strong> for garments priced above ₹1,000.
          </p>
        </Panel>
      )}

      {tab === 'ALTERATIONS' && (
        <Panel className="p-5 text-[14px] text-[var(--text-secondary)]">
          No pending tailoring or alteration jobs.
        </Panel>
      )}

      {/* Add Fashion Style Variant Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Fashion Style Variant"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={addVariant}>
              Save Style
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Input
            label="Style Name *"
            placeholder="e.g. Linen Slim Shirt"
            value={styleName}
            onChange={(e) => setStyleName(e.target.value)}
            autoFocus
          />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {FASHION_CATEGORIES.filter((c) => c.key !== 'ALL').map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </Select>
            <Select label="Product Photo" value={imageFile} onChange={(e) => setImageFile(e.target.value)}>
              <option value="shirt-plaid.jpg">Checked Shirt</option>
              <option value="shirt-formal.jpg">Formal Shirt</option>
              <option value="tshirt-white.jpg">White T-Shirt</option>
              <option value="printed-tshirt.jpg">Printed T-Shirt</option>
              <option value="polo.jpg">Polo T-Shirt</option>
              <option value="jeans-blue.jpg">Blue Jeans</option>
              <option value="shoes-casual.jpg">Casual Shoes</option>
              <option value="sandals.jpg">Leather Sandal</option>
              <option value="jacket-leather.jpg">Leather Jacket</option>
              <option value="overcoat.jpg">Winter Coat</option>
              <option value="sweatshirt.jpg">Sweatshirt</option>
              <option value="tracksuit.jpg">Track Suit</option>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Size" value={size} onChange={(e) => setSize(e.target.value)} />
            <Input label="Colour" value={colour} onChange={(e) => setColour(e.target.value)} />
            <Input label="Fit" value={fit} onChange={(e) => setFit(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Sale Price (₹)" value={priceStr} onChange={(e) => setPriceStr(e.target.value)} />
            <Input label="Stock Qty" type="number" value={stockStr} onChange={(e) => setStockStr(e.target.value)} />
          </div>
        </div>
      </Modal>

      {receiptBillId && (
        <ReceiptPreviewModal billId={receiptBillId} onClose={() => setReceiptBillId(null)} />
      )}
    </div>
  );
}
