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
  Scissors,
  Trash2,
  Coins,
  Upload,
  Eye,
  EyeOff,
} from 'lucide-react';
import { db, baseMeta, DEFAULT_SHOP_ID } from '../../db/database';
import { completeBill, findOrCreateCustomerForBill } from '../../db/repositories';
import type { FashionVariant, PaymentMode } from '../../db/types';
import { formatInr, nowMs, parseRupeesToPaise } from '../../domain/money';
import { useSubscription } from '../../domain/subscription';
import { announcePaymentVoice } from '../../domain/voice';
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

export function FashionHub({ billingOnly = false }: { billingOnly?: boolean } = {}) {
  const navigate = useNavigate();
  const activeUserId = useUiStore((s) => s.activeUserId);
  const pushToast = useUiStore((s) => s.pushToast);
  const { entitlements } = useSubscription();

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
  const [showLastPrice, setShowLastPrice] = useState(false);
  const [cart, setCart] = useState<FashionCartLine[]>([]);
  const [customerId, setCustomerId] = useState<string>('customer_cash_sale');
  const [customerNameInput, setCustomerNameInput] = useState('');
  const [customerPhoneInput, setCustomerPhoneInput] = useState('');
  const [redeemLoyalty, setRedeemLoyalty] = useState(false);
  const [customRedeemPts, setCustomRedeemPts] = useState('');
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountMode, setDiscountMode] = useState<'FLAT' | 'PERCENT'>('PERCENT');
  const [discountInput, setDiscountInput] = useState('');
  const [customFinalAmtStr, setCustomFinalAmtStr] = useState('');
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
  const [customPhotoDataUrl, setCustomPhotoDataUrl] = useState<string>('');

  // Alteration Job Modal
  const [altOpen, setAltOpen] = useState(false);
  const [altCustName, setAltCustName] = useState('');
  const [altCustPhone, setAltCustPhone] = useState('');
  const [altGarment, setAltGarment] = useState('');
  const [altNotes, setAltNotes] = useState('');
  const [altChargeStr, setAltChargeStr] = useState('150');
  const [altDueDays, setAltDueDays] = useState('2');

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

  // Indian Garment GST: 5% up to ₹1,000 per piece, 12% above ₹1,000 + Loyalty Coin Redemption
  const priceIncludesGst = shop?.defaultTaxInclusive ?? true;
  const selectedCustomer = customers.find((c) => c.id === customerId);
  const isNamedCustomer = Boolean(selectedCustomer && selectedCustomer.id !== 'customer_cash_sale');

  const cartSummary = useMemo(() => {
    let subtotalPaise = 0;
    let gstPaise = 0;
    let grossPaise = 0;
    for (const c of cart) {
      const lineAmt = c.variant.salePaise * c.quantity;
      const bps = c.variant.salePaise <= 100000 ? 500 : 1200;
      if (priceIncludesGst) {
        const taxable = Math.round((lineAmt * 10000) / (10000 + bps));
        subtotalPaise += taxable;
        gstPaise += lineAmt - taxable;
        grossPaise += lineAmt;
      } else {
        const gst = Math.floor((lineAmt * bps) / 10000);
        subtotalPaise += lineAmt;
        gstPaise += gst;
        grossPaise += lineAmt + gst;
      }
    }

    const manualDiscountPaise =
      discountMode === 'PERCENT'
        ? Math.floor((grossPaise * Math.min(99, Math.max(0, Number(discountInput) || 0))) / 100)
        : Math.min(grossPaise, parseRupeesToPaise(discountInput));
    const afterManualDisc = Math.max(0, grossPaise - manualDiscountPaise);

    const minPts = shop?.loyaltyMinPointsToRedeem ?? 1;
    const redeemValPaise = shop?.loyaltyRedeemPaisePerPoint || 100;
    const availablePts = selectedCustomer?.loyaltyPoints ?? 0;
    const maxUsablePts = Math.min(availablePts, Math.floor(afterManualDisc / redeemValPaise));
    const requestedPts = customRedeemPts.trim()
      ? Math.max(0, Math.min(maxUsablePts, Math.floor(Number(customRedeemPts) || 0)))
      : maxUsablePts;
    const loyaltyActive = shop?.loyaltyEnabled !== false;
    const redeemPointsCount =
      isNamedCustomer && entitlements.hasLoyaltyCard && loyaltyActive && redeemLoyalty && availablePts >= minPts
        ? requestedPts
        : 0;
    const loyaltyRedeemPaise = redeemPointsCount * redeemValPaise;
    const computedAfterLoyalty = Math.max(0, afterManualDisc - loyaltyRedeemPaise);

    // Optional direct final amount override (e.g. customer bargains ₹2,798 down to ₹2,500)
    const customFinalPaise = customFinalAmtStr.trim() ? parseRupeesToPaise(customFinalAmtStr) : null;
    const extraBargainDiscountPaise =
      customFinalPaise !== null && customFinalPaise < computedAfterLoyalty
        ? computedAfterLoyalty - customFinalPaise
        : 0;
    const totalPaise =
      customFinalPaise !== null && customFinalPaise >= 0
        ? Math.min(computedAfterLoyalty, customFinalPaise)
        : computedAfterLoyalty;

    const earnPaisePerPt = shop?.loyaltyEarnPaisePerPoint || 10000;
    const willEarnPts =
      isNamedCustomer &&
      loyaltyActive &&
      earnPaisePerPt > 0 &&
      totalPaise >= (shop?.loyaltyMinBillPaise ?? 0)
        ? Math.floor(totalPaise / earnPaisePerPt)
        : 0;

    return {
      subtotalPaise,
      gstPaise,
      grossPaise,
      manualDiscountPaise: manualDiscountPaise + extraBargainDiscountPaise,
      extraBargainDiscountPaise,
      redeemPointsCount,
      maxUsablePts,
      loyaltyRedeemPaise,
      willEarnPts,
      totalPaise,
    };
  }, [cart, priceIncludesGst, shop, selectedCustomer, isNamedCustomer, redeemLoyalty, customRedeemPts, discountMode, discountInput, customFinalAmtStr, entitlements.hasLoyaltyCard]);

  const handlePayNow = async () => {
    if (cart.length === 0) return;
    setPaying(true);
    try {
      const resolved = await findOrCreateCustomerForBill({
        customerId,
        name: customerNameInput,
        phone: customerPhoneInput,
      });
      const allItems = await db.items.toArray();
      const bill = await completeBill({
        customerId: resolved.customerId,
        staffId: activeUserId,
        lines: cart.map((c) => {
          const matchedItem = allItems.find(
            (it) =>
              (c.variant.barcode && it.barcode.trim() === c.variant.barcode.trim()) ||
              it.name.trim().toLowerCase() === c.variant.styleName.trim().toLowerCase()
          );
          const hsnCode =
            c.variant.category === 'Shoes' || c.variant.category === 'Sandal' ? '6404' : '6205';
          return {
            itemId: matchedItem?.id,
            itemName: `${c.variant.styleName} (${c.variant.size})`,
            sku: c.variant.sku,
            hsnCode,
            quantity: c.quantity,
            unit: 'pcs',
            unitPricePaise: c.variant.salePaise,
            mrpPaise: c.variant.mrpPaise,
            discountPaise: 0,
            gstRateBps: c.variant.salePaise <= 100000 ? 500 : 1200,
            priceIncludesGst,
          };
        }),
        billDiscountPaise: cartSummary.manualDiscountPaise + cartSummary.loyaltyRedeemPaise,
        redeemPoints: cartSummary.redeemPointsCount,
        isInterState: false,
        payments: [{ mode: payMode, amountPaise: cartSummary.totalPaise }],
        notes:
          cartSummary.redeemPointsCount > 0
            ? `Fashion Retail Counter · Redeemed ${cartSummary.redeemPointsCount} loyalty pts`
            : 'Fashion Retail Counter',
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
      setCustomerId('customer_cash_sale');
      setCustomerNameInput('');
      setCustomerPhoneInput('');
      setRedeemLoyalty(false);
      setCustomRedeemPts('');
      setDiscountInput('');
      setCustomFinalAmtStr('');
      setDiscountOpen(false);
      setLastBillId(bill.id);
      setReceiptBillId(bill.id);
      announcePaymentVoice({
        amountPaise: bill.grandTotalPaise,
        paymentMode: payMode,
        language: useUiStore.getState().language,
        rate: shop?.voiceRate || 1.0,
        enabled: shop?.voiceFeedbackEnabled !== false,
      });
      pushToast({
        message:
          resolved.created
            ? `Paid ${formatInr(bill.grandTotalPaise)} · Saved "${resolved.customerName}" to Customers`
            : cartSummary.redeemPointsCount > 0
            ? `Paid ${formatInr(bill.grandTotalPaise)} (${cartSummary.redeemPointsCount} loyalty pts used) · ${bill.billNumber}`
            : `Paid ${formatInr(bill.grandTotalPaise)} via ${payMode} · ${bill.billNumber}`,
      });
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
    const salePaise = parseRupeesToPaise(priceStr);
    const stockQty = Math.max(0, Number(stockStr) || 0);
    const hsnCode = category === 'Shoes' || category === 'Sandal' ? '6404' : '6205';
    const gstRateBps = salePaise <= 100000 ? 500 : 1200;
    const barcode = `VAR-${Date.now().toString().slice(-6)}`;
    const styleCode = `FSH-${Date.now().toString().slice(-4)}`;
    const sku = `${styleCode}-${size.replace(/\s+/g, '')}`;

    const finalPhoto = customPhotoDataUrl || imageFile;
    const style = {
      ...baseMeta(),
      styleCode,
      name: styleName.trim(),
      brand: 'SNG Studio',
      category,
      fabric: 'Cotton Blend',
      hsnCode,
      mrpPaise: salePaise,
      salePaise,
      costPaise: 0,
      imageUrl: finalPhoto,
    };

    await db.transaction(
      'rw',
      [db.fashion_styles, db.fashion_variants, db.items, db.categories, db.stock_movements],
      async () => {
        await db.fashion_styles.add(style);
        await db.fashion_variants.add({
          ...baseMeta(),
          styleId: style.id,
          styleName: style.name,
          category,
          imageUrl: finalPhoto,
          size,
          colour,
          fit,
          sku,
          barcode,
          mrpPaise: salePaise,
          salePaise,
          stockQty,
          reorderLevel: 3,
        });

        // Also sync to core db.items so /items, /inventory, /new-bill & /barcodes stay 100% consistent
        const allCats = await db.categories.toArray();
        let cat = allCats.find((c) => c.name.toLowerCase().includes(category.toLowerCase())) || allCats[0];
        if (!cat) {
          cat = { ...baseMeta(), name: category, sortOrder: 1, isActive: true };
          await db.categories.add(cat);
        }
        const newItem = {
          ...baseMeta(),
          name: `${style.name} (${size})`,
          categoryId: cat.id,
          categoryName: cat.name,
          salePricePaise: salePaise,
          mrpPaise: salePaise,
          costPricePaise: 0,
          priceIncludesGst: true,
          gstRateBps,
          hsnCode,
          sku,
          barcode,
          unit: 'pcs',
          stockQuantity: stockQty,
          lowStockAlert: 3,
          dietaryType: 'NONE' as const,
          isFavourite: false,
          isAvailable: true,
          photoDataUrl: imgSrc(finalPhoto),
        };
        await db.items.add(newItem);
        if (stockQty > 0) {
          await db.stock_movements.add({
            ...baseMeta(),
            itemId: newItem.id,
            itemName: newItem.name,
            movementType: 'ADJUST_ADD',
            quantityDelta: stockQty,
            balanceAfter: stockQty,
            reason: 'Opening stock (Fashion Style added)',
          });
        }
      }
    );
    setStyleName('');
    setCustomPhotoDataUrl('');
    setAddOpen(false);
    pushToast({ message: `Added "${style.name}" to Fashion POS & Inventory.` });
  };

  const deleteVariant = async (v: FashionVariant) => {
    await db.transaction('rw', [db.fashion_variants, db.items], async () => {
      await db.fashion_variants.delete(v.id);
      if (v.barcode) {
        const matched = await db.items.filter((i) => i.barcode === v.barcode).first();
        if (matched) await db.items.delete(matched.id);
      }
    });
    pushToast({ message: `Removed "${v.styleName}"` });
  };

  const addAlterationJob = async () => {
    if (!altCustName.trim() || !altGarment.trim()) {
      pushToast({ message: 'Enter customer name and garment details.', tone: 'warning' });
      return;
    }
    const days = Math.max(0, Number(altDueDays) || 2);
    await db.fashion_alteration_jobs.add({
      ...baseMeta(),
      customerName: altCustName.trim(),
      customerPhone: altCustPhone.trim(),
      garmentLabel: altGarment.trim(),
      instructions: altNotes.trim() || 'Standard alteration',
      chargesPaise: parseRupeesToPaise(altChargeStr),
      dueDateMillis: nowMs() + days * 86400000,
      status: 'PENDING',
    });
    setAltCustName('');
    setAltCustPhone('');
    setAltGarment('');
    setAltNotes('');
    setAltOpen(false);
    pushToast({ message: 'Alteration job created.' });
  };

  return (
    <div className="space-y-4">
      {!billingOnly && (
        <>
          <PageHeader
            title="Fashion Retail"
            subtitle="Visual garment counter, size/colour style matrix, garment GST slabs, and hang-tag barcodes."
            actions={
              <>
                {entitlements.hasBarcodeSoftware && (
                  <Button variant="secondary" onClick={() => navigate('/barcodes')}>
                    <Barcode size={15} /> Hang-Tag Barcodes
                  </Button>
                )}
                <Button variant="secondary" onClick={() => navigate('/items')}>
                  <Plus size={15} /> Add Item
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
        </>
      )}

      {/* ─── VISUAL BILLING POS (Screenshot-Inspired Architecture, Existing Sidebar Intact) ─── */}
      {(billingOnly || tab === 'POS') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Search + Visual Category Tiles + Visual Apparel Photo Grid (full width on catalogue, 8 cols on New Bill) */}
          <div className={billingOnly ? 'lg:col-span-8 space-y-4' : 'lg:col-span-12 space-y-4'}>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <SearchField
                  data-page-search="true"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && search.trim()) {
                      const q = search.trim().toLowerCase();
                      const exact = variants.find(
                        (v) => v.barcode.toLowerCase() === q || v.sku.toLowerCase() === q
                      );
                      if (exact) {
                        e.preventDefault();
                        addToCart(exact);
                        setSearch('');
                        pushToast({ message: `Added ${exact.styleName} (${exact.size})` });
                      }
                    }
                  }}
                  placeholder="Scan barcode or search Shirt, T-Shirt, Jeans, Shoes, Jacket…"
                />
              </div>
              {billingOnly && (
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
              )}
            </div>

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
              <div
                className={
                  billingOnly
                    ? 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5'
                    : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5'
                }
              >
                {filteredVariants.map((v) => {
                  const inCart = billingOnly ? cart.find((c) => c.variant.id === v.id) : undefined;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => (billingOnly ? addToCart(v) : navigate('/new-bill'))}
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
                          <span className="font-display text-[15.5px] font-bold tabular-nums text-[var(--text-primary)]">
                            {formatInr(v.salePaise)}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] font-mono-code font-semibold text-[var(--text-secondary)]">
                              {v.stockQty}
                            </span>
                            <Badge tone="accent">{v.size}</Badge>
                          </div>
                        </div>
                        {showLastPrice && (
                          <div className="mt-1.5 px-2 py-0.5 rounded-[8px] bg-[var(--warning-soft)] text-[var(--warning)] text-[11px] font-mono-code font-bold tabular-nums inline-block">
                            Last: {formatInr(Math.round(v.salePaise * 0.8))}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT 35% (4 cols): Sticky Current Bill Panel (ONLY on /new-bill) */}
          {billingOnly && (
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

            {/* Customer Name & Phone Capture (auto-matches or auto-creates in Customers) + Loyalty Wallet */}
            <div className="mt-3 space-y-2">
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
                        (c) =>
                          c.id !== 'customer_cash_sale' &&
                          c.name.toLowerCase().includes(clean)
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
                  className="h-9 px-2.5 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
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
                        (c) =>
                          c.id !== 'customer_cash_sale' &&
                          c.phone.replace(/\D/g, '').includes(digits)
                      );
                      if (hit) {
                        setCustomerId(hit.id);
                        setCustomerNameInput(hit.name);
                        setRedeemLoyalty(false);
                        setCustomRedeemPts('');
                        return;
                      }
                    }
                  }}
                  className="h-9 px-2.5 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12.5px] tabular-nums text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <UserIcon size={14} className="text-[var(--text-secondary)] shrink-0" />
                <select
                  aria-label="Select existing customer"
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
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-[10px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] text-[12.5px] font-semibold text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.id !== 'customer_cash_sale' && c.loyaltyPoints > 0 ? ` · ${c.loyaltyPoints} pts` : ''}
                    </option>
                  ))}
                </select>
              </div>
              {!isNamedCustomer && (customerNameInput.trim() || customerPhoneInput.trim()) && (
                <div className="text-[11.5px] text-[var(--primary)] font-medium">
                  New customer "{customerNameInput.trim() || customerPhoneInput.trim()}" will be saved automatically on Pay Now.
                </div>
              )}

              {isNamedCustomer && entitlements.hasLoyaltyCard && shop?.loyaltyEnabled !== false && selectedCustomer && (
                <div
                  data-testid="fashion_loyalty_card"
                  className={`p-2.5 rounded-[12px] border text-[12px] sng-transition ${
                    redeemLoyalty
                      ? 'bg-[var(--growth-green-soft)]/55 border-[var(--growth-green)]/40'
                      : 'bg-[var(--primary-soft)]/50 border-[var(--highlight-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 font-bold text-[var(--text-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="fashion_use_loyalty_checkbox"
                        disabled={
                          selectedCustomer.loyaltyPoints < (shop?.loyaltyMinPointsToRedeem ?? 1) ||
                          cartSummary.maxUsablePts <= 0
                        }
                        checked={redeemLoyalty}
                        onChange={(e) => {
                          setRedeemLoyalty(e.target.checked);
                          setCustomRedeemPts('');
                        }}
                        className="w-4 h-4 accent-[var(--growth-green)] cursor-pointer"
                      />
                      <Coins size={14} className="text-[var(--primary)] shrink-0" />
                      <span>
                        {selectedCustomer.loyaltyPoints} pts (
                        {formatInr(
                          selectedCustomer.loyaltyPoints * (shop?.loyaltyRedeemPaisePerPoint || 100)
                        )}
                        )
                      </span>
                    </label>
                    {cartSummary.willEarnPts > 0 && (
                      <span className="text-[11px] font-semibold text-[var(--primary)] tabular-nums">
                        +{cartSummary.willEarnPts} pts
                      </span>
                    )}
                  </div>
                  {redeemLoyalty && cartSummary.maxUsablePts > 0 && (
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[var(--text-secondary)]">Use:</span>
                        <input
                          type="number"
                          min={0}
                          max={cartSummary.maxUsablePts}
                          value={customRedeemPts || String(cartSummary.redeemPointsCount)}
                          onChange={(e) => setCustomRedeemPts(e.target.value)}
                          className="w-16 h-7 px-2 text-center font-mono-code font-bold rounded-[8px] border border-[var(--growth-green)]/50 bg-white text-[var(--text-primary)] tabular-nums"
                        />
                        <span className="text-[11px] text-[var(--text-secondary)]">pts</span>
                      </div>
                      <span className="font-mono-code font-bold text-[var(--growth-green)] tabular-nums">
                        −{formatInr(cartSummary.loyaltyRedeemPaise)}
                      </span>
                    </div>
                  )}
                </div>
              )}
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
                      <div className="text-[13px] font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                        {variant.styleName}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-secondary)]">
                        {variant.size} · {formatInr(variant.salePaise)}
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
              {cartSummary.manualDiscountPaise > 0 && (
                <div className="flex justify-between text-[13.5px] text-[var(--growth-green)]">
                  <span className="font-semibold">
                    Discount {discountMode === 'PERCENT' && discountInput ? `(${discountInput}%)` : ''}
                  </span>
                  <span className="font-bold tabular-nums">
                    −{formatInr(cartSummary.manualDiscountPaise)}
                  </span>
                </div>
              )}
              {cartSummary.loyaltyRedeemPaise > 0 && (
                <div className="flex justify-between text-[13.5px] text-[var(--growth-green)]">
                  <span className="font-semibold">
                    Loyalty Points ({cartSummary.redeemPointsCount} pts)
                  </span>
                  <span className="font-bold tabular-nums">
                    −{formatInr(cartSummary.loyaltyRedeemPaise)}
                  </span>
                </div>
              )}

              <HighlightCard className="px-4 py-3 flex items-center justify-between">
                <span className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Total Amount
                </span>
                <span className="font-display text-[26px] leading-none font-bold tracking-[-0.03em] tabular-nums text-[var(--text-primary)]">
                  {formatInr(cartSummary.totalPaise)}
                </span>
              </HighlightCard>

              {/* All-in-One Payment Adjuster: Edit Final Amount (₹), Discount (%/₹), & Loyalty Points */}
              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="fashion_toggle_discount_btn"
                  onClick={() => setDiscountOpen((v) => !v)}
                  className={`w-full h-9 px-3 rounded-[12px] border text-[12.5px] font-semibold flex items-center justify-between sng-transition cursor-pointer ${
                    cartSummary.manualDiscountPaise > 0
                      ? 'bg-[var(--growth-green-soft)]/50 border-[var(--growth-green)]/40 text-[var(--growth-green)]'
                      : 'bg-[var(--bg-muted)]/70 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--primary)] hover:border-[var(--highlight-border)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Tag size={13} />
                    {cartSummary.manualDiscountPaise > 0
                      ? `Discount / Adjusted (−${formatInr(cartSummary.manualDiscountPaise)})`
                      : '+ Discount % / Edit Final Amount'}
                  </span>
                  <span>{discountOpen ? 'Hide' : 'Edit'}</span>
                </button>

                {discountOpen && (
                  <div className="p-2.5 rounded-[12px] bg-[var(--bg-muted)]/60 border border-[var(--border-subtle)] space-y-2">
                    {/* Direct Edit Final Payable Amount */}
                    <div className="flex items-center gap-2">
                      <span className="text-[11.5px] font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                        Edit Final ₹
                      </span>
                      <input
                        type="number"
                        min={0}
                        placeholder={(cartSummary.totalPaise / 100).toFixed(0)}
                        value={customFinalAmtStr}
                        data-testid="fashion_edit_final_amount_input"
                        onChange={(e) => setCustomFinalAmtStr(e.target.value)}
                        className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[13px] font-mono-code font-bold tabular-nums focus:border-[var(--primary)] focus:outline-none"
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

                    {/* Discount % or Flat ₹ */}
                    <div className="flex items-center gap-1.5">
                      <div className="inline-flex rounded-[8px] border border-[var(--border-subtle)] overflow-hidden shrink-0">
                        <button
                          type="button"
                          onClick={() => setDiscountMode('PERCENT')}
                          className={`px-2.5 h-8 text-[12px] font-bold cursor-pointer ${
                            discountMode === 'PERCENT'
                              ? 'bg-[var(--primary)] text-white'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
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
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          ₹
                        </button>
                      </div>
                      <input
                        type="number"
                        min={0}
                        placeholder={discountMode === 'PERCENT' ? 'Discount % (e.g. 10)' : 'Flat ₹ (e.g. 100)'}
                        value={discountInput}
                        data-testid="fashion_discount_input"
                        onChange={(e) => setDiscountInput(e.target.value)}
                        className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[13px] font-mono-code font-bold tabular-nums focus:border-[var(--primary)] focus:outline-none"
                      />
                      {discountInput && (
                        <button
                          type="button"
                          onClick={() => setDiscountInput('')}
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
                            setDiscountInput(chip.val);
                            setCustomFinalAmtStr('');
                          }}
                          className="px-2.5 h-7 rounded-full text-[11.5px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--primary)] text-[var(--text-primary)] cursor-pointer"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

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
                  size="md"
                  disabled={cart.length === 0 && !lastBillId}
                  onClick={() => {
                    if (cart.length > 0) handlePayNow();
                    else if (lastBillId) setReceiptBillId(lastBillId);
                  }}
                >
                  <Printer size={16} /> {cart.length === 0 && lastBillId ? 'Last Receipt' : 'Print Bill'}
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  disabled={cart.length === 0 || paying}
                  onClick={handlePayNow}
                  data-testid="fashion_pay_now_btn"
                >
                  <CheckCircle2 size={16} /> {paying ? 'Saving…' : 'Pay Now'}
                </Button>
              </div>
            </div>
          </Panel>
          )}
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
                  <th className="text-right">Action</th>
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
                          loading="lazy"
                          decoding="async"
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
                    <td className="text-right">
                      <button
                        type="button"
                        aria-label={`Delete ${v.styleName}`}
                        onClick={() => deleteVariant(v)}
                        className="p-1.5 rounded hover:bg-[var(--danger-soft)] text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'TAX' && (
        <Panel className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
            <div className="font-display font-bold text-[16px]">Indian Garment GST Threshold Slabs</div>
            <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
              Applied automatically on every Fashion Retail bill based on per-piece sale value.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="sng-table">
              <thead>
                <tr>
                  <th>Price Slab (Per Piece)</th>
                  <th>Applicable GST</th>
                  <th>Split (Intra-State)</th>
                  <th>Common HSN</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="font-semibold">Up to ₹1,000</td>
                  <td><Badge tone="positive">5% GST</Badge></td>
                  <td className="tabular-nums text-[var(--text-secondary)]">CGST 2.5% + SGST 2.5%</td>
                  <td className="font-mono-code text-[12px]">6105 / 6205 / 6404</td>
                </tr>
                <tr>
                  <td className="font-semibold">Above ₹1,000</td>
                  <td><Badge tone="accent">12% GST</Badge></td>
                  <td className="tabular-nums text-[var(--text-secondary)]">CGST 6% + SGST 6%</td>
                  <td className="font-mono-code text-[12px]">6203 / 6204 / 6404</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'ALTERATIONS' && (
        <Panel className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <div>
              <div className="font-display font-bold text-[16px]">Tailoring & Alteration Jobs</div>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Track trouser hemming, sleeve adjustments, and custom fitting handovers.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={() => setAltOpen(true)} data-testid="new_alteration_btn">
              <Scissors size={14} /> New Alteration
            </Button>
          </div>
          {alterations.length === 0 ? (
            <div className="p-8 text-center text-[13.5px] text-[var(--text-secondary)]">
              No pending tailoring or alteration jobs. Click "New Alteration" to log one.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="sng-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Garment & Notes</th>
                    <th className="text-right">Charge</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {alterations.map((job) => (
                    <tr key={job.id}>
                      <td className="font-semibold">
                        <div>{job.customerName}</div>
                        {job.customerPhone && (
                          <div className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                            {job.customerPhone}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="font-medium">{job.garmentLabel}</div>
                        <div className="text-[12px] text-[var(--text-secondary)]">{job.instructions}</div>
                      </td>
                      <td className="text-right font-display font-bold tabular-nums">
                        {formatInr(job.chargesPaise)}
                      </td>
                      <td>
                        <Badge
                          tone={
                            job.status === 'DELIVERED'
                              ? 'positive'
                              : job.status === 'READY'
                              ? 'accent'
                              : 'warning'
                          }
                        >
                          {job.status}
                        </Badge>
                      </td>
                      <td className="text-right">
                        {job.status === 'PENDING' && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              db.fashion_alteration_jobs.update(job.id, { status: 'READY', updatedAt: nowMs() })
                            }
                          >
                            Mark Ready
                          </Button>
                        )}
                        {job.status === 'READY' && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              db.fashion_alteration_jobs.update(job.id, { status: 'DELIVERED', updatedAt: nowMs() })
                            }
                          >
                            Mark Delivered
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {/* New Alteration Job Modal */}
      <Modal
        open={altOpen}
        onClose={() => setAltOpen(false)}
        title="New Alteration Job"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAltOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={addAlterationJob}>
              Save Alteration
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Customer Name *"
              placeholder="e.g. Aarav Kulkarni"
              value={altCustName}
              onChange={(e) => setAltCustName(e.target.value)}
              autoFocus
            />
            <Input
              label="Phone"
              placeholder="9820..."
              value={altCustPhone}
              onChange={(e) => setAltCustPhone(e.target.value)}
            />
          </div>
          <Input
            label="Garment / Style *"
            placeholder="e.g. Slim Fit Blue Jeans (32)"
            value={altGarment}
            onChange={(e) => setAltGarment(e.target.value)}
          />
          <Input
            label="Alteration Instructions"
            placeholder="e.g. Hem length -1.5 inches"
            value={altNotes}
            onChange={(e) => setAltNotes(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Tailoring Charge (₹)"
              value={altChargeStr}
              onChange={(e) => setAltChargeStr(e.target.value)}
            />
            <Input
              label="Ready in (Days)"
              type="number"
              value={altDueDays}
              onChange={(e) => setAltDueDays(e.target.value)}
            />
          </div>
        </div>
      </Modal>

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
          {/* Upload Own Photo OR Pick Preset */}
          <div className="p-3.5 rounded-[14px] bg-[var(--bg-muted)]/60 border border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                Style Photo (Upload your own or choose preset)
              </span>
              {customPhotoDataUrl && (
                <button
                  type="button"
                  onClick={() => setCustomPhotoDataUrl('')}
                  className="text-[11.5px] font-semibold text-[var(--danger)] hover:underline cursor-pointer"
                >
                  Remove upload
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <img
                src={imgSrc(customPhotoDataUrl || imageFile)}
                alt="Style preview"
                className="w-16 h-16 rounded-[12px] object-cover border border-[var(--border-subtle)] bg-white shrink-0"
              />
              <label className="flex-1 flex items-center justify-center gap-2 h-11 px-3 rounded-[12px] bg-[var(--bg-surface)] border border-dashed border-[var(--primary)]/50 text-[13px] font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]/50 sng-transition cursor-pointer">
                <Upload size={15} />
                <span>{customPhotoDataUrl ? 'Change Uploaded Photo' : 'Upload Your Own Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  data-testid="fashion_style_photo_upload"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') setCustomPhotoDataUrl(reader.result);
                    };
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {FASHION_CATEGORIES.filter((c) => c.key !== 'ALL').map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </Select>
            <Select label="Preset Photo" value={imageFile} onChange={(e) => setImageFile(e.target.value)}>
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
