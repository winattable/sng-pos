import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import Papa from 'papaparse';
import {
  Store,
  Gift,
  Sliders,
  Landmark,
  Receipt,
  Barcode,
  Languages,
  Volume2,
  Database,
  HelpCircle,
  MessageSquare,
  Download,
  Upload,
  Plus,
  Trash2,
  Check,
  ChevronRight,
  Play,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID, baseMeta } from '../../db/database';
import {
  exportFullDatabaseJson,
  importFullDatabaseJson,
  loadDemoSample,
} from '../../db/repositories';
import {
  BUSINESS_TYPE_LIST,
  getBusinessTypeMeta,
  getIndustryConfigFields,
  type BusinessTypeCode,
} from '../../domain/businessTypes';
import { SUPPORTED_LANGUAGES } from '../../i18n';
import { formatInr, nowMs, parseRupeesToPaise } from '../../domain/money';
import {
  useUiStore,
  type LanguageCode,
  type TableDensity,
  type ThemeMode,
} from '../../store/uiStore';
import {
  Badge,
  Button,
  HighlightCard,
  Input,
  PageHeader,
  Panel,
  Select,
} from '../../components/ui';

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 py-2.5 cursor-pointer">
      <div>
        <div className="text-[14px] font-semibold text-[var(--text-primary)]">{label}</div>
        {hint && <div className="text-[12.5px] text-[var(--text-secondary)]">{hint}</div>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-5 h-5 accent-[var(--primary)] cursor-pointer shrink-0"
      />
    </label>
  );
}

// ─── SETTINGS OVERVIEW (/settings — 6 Grouped Cards) ─────────────────────────

export function SettingsOverviewPage() {
  const navigate = useNavigate();
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const bizMeta = getBusinessTypeMeta(shop?.businessType);

  const groups = [
    {
      title: 'My Shop',
      items: [
        { label: 'Shop Profile', sub: 'Name, logo, phone, address, GSTIN', to: '/settings/profile', icon: <Store size={17} /> },
        ...(bizMeta.code !== 'FASHION_RETAIL'
          ? [{ label: `${bizMeta.shortName} Settings`, sub: 'Active industry toggles & defaults', to: '/settings/industry-config', icon: <Sliders size={17} /> }]
          : []),
        { label: 'Setup Wizard', sub: 'Change language, business type & shop name', to: '/onboarding', icon: <Check size={17} /> },
      ],
    },
    {
      title: 'Billing',
      items: [
        { label: 'Loyalty & Discounts', sub: 'Points earn/redeem rules & auto customer discount', to: '/settings/loyalty', icon: <Gift size={17} /> },
        { label: 'Billing Options', sub: 'Negative stock, round-off, service charge & cut-off', to: '/settings/billing', icon: <Sliders size={17} /> },
        { label: 'Payments & GST', sub: 'UPI QR ID, GSTIN, state & tax slabs', to: '/settings/payments-gst', icon: <Landmark size={17} /> },
      ],
    },
    {
      title: 'Printer & Labels',
      items: [
        { label: 'Bill Design & Print Settings', sub: 'Live receipt preview, toggles & 58/80mm/A4', to: '/settings/bill-design', icon: <Receipt size={17} /> },
        { label: 'Barcode & Label Settings', sub: 'Saved barcodes, sticker rolls & A4 sheets', to: '/barcodes', icon: <Barcode size={17} /> },
      ],
    },
    {
      title: 'Voice & Language',
      items: [
        { label: 'Language & Appearance', sub: '11 languages, Light/Dark theme & row density', to: '/settings/appearance', icon: <Languages size={17} /> },
        { label: 'Voice Guidance', sub: 'Spoken checkout confirmations & speech rate', to: '/settings/voice', icon: <Volume2 size={17} /> },
      ],
    },
    {
      title: 'Data',
      items: [
        { label: 'Backup & Import', sub: 'Full 81-table JSON backup, restore & CSV export', to: '/settings/data', icon: <Database size={17} /> },
      ],
    },
    {
      title: 'Help',
      items: [
        { label: 'Help & Support', sub: 'Quick guides & keyboard shortcuts', to: '/help', icon: <HelpCircle size={17} /> },
        { label: 'Send Feedback', sub: 'Submit feature requests or issues', to: '/feedback', icon: <MessageSquare size={17} /> },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Manage your shop profile, loyalty, billing rules, GST, print design, voice, and backups."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {groups.map((g) => (
          <Panel key={g.title} className="overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] font-display text-[15px] font-bold text-[var(--text-primary)]">
              {g.title}
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {g.items.map((it) => (
                <button
                  key={it.to}
                  type="button"
                  onClick={() => navigate(it.to)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--primary-soft)]/35 sng-transition cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      {it.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                        {it.label}
                      </div>
                      <div className="text-[12.5px] text-[var(--text-secondary)] truncate">
                        {it.sub}
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-[var(--text-secondary)] shrink-0" />
                </button>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}

// ─── 1. SHOP PROFILE (/settings/profile) ─────────────────────────────────────

export function ShopProfileSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));

  const [name, setName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessTypeCode>('GENERAL_STORE');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>();
  const [err, setErr] = useState('');

  const [initializedShopId, setInitializedShopId] = useState<string | null>(null);

  useEffect(() => {
    if (!shop || initializedShopId === shop.id) return;
    setName(shop.name);
    setBusinessType(shop.businessType);
    setOwnerName(shop.ownerName);
    setPhone(shop.phone);
    setAddress(shop.address);
    setGstin(shop.gstin);
    setLogoDataUrl(shop.logoDataUrl);
    setInitializedShopId(shop.id);
  }, [shop, initializedShopId]);

  const handleLogoFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast({ message: 'Please select an image file (PNG, JPG, WebP).', tone: 'warning' });
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      // Show preview & save immediately so it works instantaneously on every device
      setLogoDataUrl(raw);
      await db.shops.update(DEFAULT_SHOP_ID, { logoDataUrl: raw, updatedAt: nowMs() });
      pushToast({ message: 'Profile logo uploaded & saved!' });

      // Optimize large images in background to max 320x320
      const img = new Image();
      img.onload = async () => {
        try {
          const maxSide = 320;
          let w = img.width;
          let h = img.height;
          if (w > maxSide || h > maxSide) {
            const ratio = Math.min(maxSide / w, maxSide / h);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, w, h);
              const resized = canvas.toDataURL('image/png', 0.9);
              setLogoDataUrl(resized);
              await db.shops.update(DEFAULT_SHOP_ID, { logoDataUrl: resized, updatedAt: nowMs() });
            }
          }
        } catch {
          // Keep raw DataURL already saved above
        }
      };
      img.src = raw;
    };
    reader.onerror = () => {
      pushToast({ message: 'Could not read that image file. Try a PNG or JPG.', tone: 'danger' });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = async () => {
    setLogoDataUrl(undefined);
    await db.shops.update(DEFAULT_SHOP_ID, { logoDataUrl: undefined, updatedAt: nowMs() });
    pushToast({ message: 'Profile logo removed.' });
  };

  const handleSave = async () => {
    if (name.trim().length < 2) {
      setErr('Enter your shop name (at least 2 characters).');
      return;
    }
    const switchedBiz = shop && shop.businessType !== businessType;
    await db.shops.update(DEFAULT_SHOP_ID, {
      name: name.trim(),
      businessType,
      ownerName: ownerName.trim() || 'Owner',
      phone: phone.trim(),
      address: address.trim(),
      gstin: gstin.trim().toUpperCase(),
      logoDataUrl,
      updatedAt: nowMs(),
    });
    if (switchedBiz && useUiStore.getState().authEmail === 'demo@sngpos.in') {
      await loadDemoSample(businessType);
      pushToast({ message: `Switched to ${getBusinessTypeMeta(businessType).shortName} & loaded its demo catalog.` });
    } else {
      pushToast({ message: 'Saved shop profile.' });
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Shop Profile" subtitle="Business identity printed on bills, barcodes, and greetings." />
      <Panel className="p-6 space-y-5">
        {/* Prominent Profile Logo Uploader */}
        <div className="p-4 rounded-[18px] bg-[var(--bg-muted)]/60 border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {logoDataUrl ? (
              <img
                src={logoDataUrl}
                alt="Shop profile logo"
                className="w-[72px] h-[72px] rounded-full object-cover border-2 border-[var(--primary)]/30 bg-white shadow-sm shrink-0"
              />
            ) : (
              <div className="w-[72px] h-[72px] rounded-full bg-[var(--primary)] text-white font-brand text-[20px] flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(21,96,224,0.28)]">
                SNG
              </div>
            )}
            <div>
              <div className="font-display text-[15.5px] font-bold text-[var(--text-primary)]">
                Profile Logo
              </div>
              <div className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
                Shown in the admin sidebar header and printed on bills &amp; receipts.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label
              data-testid="upload_profile_logo_btn"
              className="h-10 px-4 rounded-[14px] bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer sng-transition sng-press"
            >
              <Upload size={15} />
              <span>{logoDataUrl ? 'Change Logo' : 'Upload Logo'}</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  handleLogoFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {logoDataUrl && (
              <Button variant="secondary" size="sm" onClick={handleRemoveLogo}>
                <Trash2 size={14} /> Remove
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Shop Name *"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErr('');
            }}
            error={err}
          />
          <Select
            label="Active Business Type"
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value as BusinessTypeCode)}
          >
            {BUSINESS_TYPE_LIST.map((bt) => (
              <option key={bt.code} value={bt.code}>
                {bt.displayName}
              </option>
            ))}
          </Select>
          <Input label="Owner Name" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
          <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input
            label="GSTIN"
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
            className="font-mono-code"
          />
          <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="secondary"
            onClick={async () => {
              await loadDemoSample(businessType);
              pushToast({ message: `Loaded ${getBusinessTypeMeta(businessType).shortName} demo catalog.` });
            }}
          >
            <Database size={15} /> Load {getBusinessTypeMeta(businessType).shortName} Demo Items
          </Button>
          <Button variant="primary" size="lg" onClick={handleSave}>
            Save Profile
          </Button>
        </div>
      </Panel>
    </div>
  );
}

// ─── 2. LOYALTY & DISCOUNTS (/settings/loyalty) ──────────────────────────────

export function LoyaltyDiscountsSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));

  const [loyaltyEnabled, setLoyaltyEnabled] = useState(false);
  const [ptsPer100, setPtsPer100] = useState('1');
  const [rupeePerPt, setRupeePerPt] = useState('1');
  const [minBillRupees, setMinBillRupees] = useState('100');
  const [minPtsRedeem, setMinPtsRedeem] = useState('10');

  const [autoDiscountEnabled, setAutoDiscountEnabled] = useState(false);
  const [autoDiscountPct, setAutoDiscountPct] = useState('5');
  const [autoDiscountMinRupees, setAutoDiscountMinRupees] = useState('500');
  const [simBillRupees, setSimBillRupees] = useState(1000);

  useEffect(() => {
    if (!shop) return;
    setLoyaltyEnabled(Boolean(shop.loyaltyEnabled));
    const earnPaise = shop.loyaltyEarnPaisePerPoint || 10000;
    setPtsPer100(String(Math.max(1, Math.round(10000 / earnPaise))));
    setRupeePerPt(((shop.loyaltyRedeemPaisePerPoint || 100) / 100).toString());
    setMinBillRupees(((shop.loyaltyMinBillPaise ?? 10000) / 100).toString());
    setMinPtsRedeem(String(shop.loyaltyMinPointsToRedeem ?? 10));
    setAutoDiscountEnabled(Boolean(shop.autoDiscountEnabled));
    setAutoDiscountPct(String(shop.autoDiscountPercent ?? 5));
    setAutoDiscountMinRupees(((shop.autoDiscountMinBillPaise ?? 50000) / 100).toString());
  }, [shop?.id]);

  const simBillPaise = simBillRupees * 100;
  const previewEarnedPts = loyaltyEnabled
    ? Math.max(0, Math.round(((Number(ptsPer100) || 0) * simBillRupees) / 100))
    : 0;
  const previewEarnedValuePaise = previewEarnedPts * Math.max(10, parseRupeesToPaise(rupeePerPt) || 100);
  const previewAutoDiscPaise =
    autoDiscountEnabled && simBillPaise >= parseRupeesToPaise(autoDiscountMinRupees)
      ? Math.floor((simBillPaise * Math.min(50, Math.max(0, Number(autoDiscountPct) || 0))) / 100)
      : 0;

  const handleSave = async () => {
    const pts = Math.max(1, Number(ptsPer100) || 1);
    const earnPaisePerPoint = Math.max(100, Math.round(10000 / pts));
    await db.shops.update(DEFAULT_SHOP_ID, {
      loyaltyEnabled,
      loyaltyEarnPaisePerPoint: earnPaisePerPoint,
      loyaltyRedeemPaisePerPoint: Math.max(10, parseRupeesToPaise(rupeePerPt) || 100),
      loyaltyMinBillPaise: Math.max(0, parseRupeesToPaise(minBillRupees)),
      loyaltyMinPointsToRedeem: Math.max(1, Math.round(Number(minPtsRedeem) || 10)),
      autoDiscountEnabled,
      autoDiscountPercent: Math.min(50, Math.max(0, Number(autoDiscountPct) || 0)),
      autoDiscountMinBillPaise: Math.max(0, parseRupeesToPaise(autoDiscountMinRupees)),
      updatedAt: nowMs(),
    });
    pushToast({ message: 'Saved Loyalty & Discounts settings.' });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader
        title="Loyalty & Discounts"
        subtitle="Reward repeat customers with points and automatic discounts at POS checkout."
      />

      {/* Live Interactive Checkout Simulator + Loyalty Card Preview */}
      <HighlightCard className="p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-[12px] bg-[#FEF3C7] dark:bg-[#451A03] text-[#D97706] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
              <Gift size={20} />
            </span>
            <div>
              <div className="text-[12px] font-bold uppercase tracking-wide text-[var(--primary)]">
                Live Loyalty &amp; Cashback Simulator
              </div>
              <div className="font-display text-[17px] font-bold text-[var(--text-primary)]">
                On a ₹{simBillRupees.toLocaleString('en-IN')} bill → earns{' '}
                <span className="text-[var(--primary)]">{previewEarnedPts} pts</span>{' '}
                <span className="text-[13px] text-[var(--text-secondary)]">
                  ({formatInr(previewEarnedValuePaise)} value)
                </span>{' '}
                · auto discount{' '}
                <span className="text-[var(--growth-green)]">{formatInr(previewAutoDiscPaise)}</span>
              </div>
            </div>
          </div>
          <Badge tone={loyaltyEnabled || autoDiscountEnabled ? 'positive' : 'neutral'}>
            {loyaltyEnabled || autoDiscountEnabled ? 'Active on POS' : 'Paused'}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[12px] font-semibold text-[var(--text-secondary)] mr-1">Test bill:</span>
          {[500, 1000, 2500, 5000].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setSimBillRupees(amt)}
              className={`h-7 px-3 rounded-full text-[12px] font-mono-code font-bold border cursor-pointer sng-transition ${
                simBillRupees === amt
                  ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                  : 'bg-[var(--bg-surface)] border-[var(--highlight-border)] text-[var(--text-primary)] hover:border-[var(--primary)]'
              }`}
            >
              ₹{amt.toLocaleString('en-IN')}
            </button>
          ))}
        </div>
      </HighlightCard>

      {/* Loyalty Points Card */}
      <Panel className="p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-1">
          <span className="w-8 h-8 rounded-[10px] bg-[#FEF3C7] dark:bg-[#451A03] text-[#D97706] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
            <Gift size={16} />
          </span>
          <span className="font-display text-[15.5px] font-bold text-[var(--text-primary)]">
            Loyalty Cashback Points
          </span>
        </div>
        <ToggleRow
          label="Enable Loyalty Points"
          hint="Named customers earn points on every eligible bill and can spend them like UPI cashback coins at POS checkout."
          checked={loyaltyEnabled}
          onChange={setLoyaltyEnabled}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
          <Input
            label="Points Earned per ₹100 Spent"
            type="number"
            min={1}
            value={ptsPer100}
            onChange={(e) => setPtsPer100(e.target.value)}
          />
          <Input
            label="Redeem Value (₹ per 1 Point)"
            value={rupeePerPt}
            onChange={(e) => setRupeePerPt(e.target.value)}
          />
          <Input
            label="Minimum Bill to Earn (₹)"
            value={minBillRupees}
            onChange={(e) => setMinBillRupees(e.target.value)}
          />
          <Input
            label="Minimum Points to Redeem"
            type="number"
            min={1}
            value={minPtsRedeem}
            onChange={(e) => setMinPtsRedeem(e.target.value)}
          />
        </div>
      </Panel>

      {/* Automatic Customer Discount Card */}
      <Panel className="p-6 space-y-4">
        <ToggleRow
          label="Automatic Customer Discount"
          hint="Auto-applies a percentage discount on /new-bill whenever a named customer meets the threshold."
          checked={autoDiscountEnabled}
          onChange={setAutoDiscountEnabled}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
          <Input
            label="Auto Discount (%)"
            type="number"
            min={0}
            max={50}
            value={autoDiscountPct}
            onChange={(e) => setAutoDiscountPct(e.target.value)}
          />
          <Input
            label="Minimum Bill Amount (₹)"
            value={autoDiscountMinRupees}
            onChange={(e) => setAutoDiscountMinRupees(e.target.value)}
          />
        </div>
        <div className="pt-2 flex justify-end">
          <Button variant="primary" size="lg" onClick={handleSave} data-testid="save_loyalty_btn">
            Save Loyalty & Discounts
          </Button>
        </div>
      </Panel>
    </div>
  );
}

// ─── 3. BILLING OPTIONS (/settings/billing) ──────────────────────────────────

export function BillingOptionsSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));

  const [allowNeg, setAllowNeg] = useState(false);
  const [roundOff, setRoundOff] = useState(true);
  const [taxIncl, setTaxIncl] = useState(true);
  const [autoPrint, setAutoPrint] = useState(false);
  const [autoWa, setAutoWa] = useState(false);
  const [servicePct, setServicePct] = useState('0');
  const [cutoff, setCutoff] = useState('23:59');
  const [fy, setFy] = useState('2026-27');

  useEffect(() => {
    if (!shop) return;
    setAllowNeg(shop.allowNegativeStock);
    setRoundOff(shop.roundOffEnabled);
    setTaxIncl(shop.defaultTaxInclusive);
    setAutoPrint(shop.autoPrintOnSave);
    setAutoWa(shop.autoWhatsAppShare);
    setServicePct(String((shop.serviceChargeBps || 0) / 100));
    setCutoff(shop.dayCutoffTime || '23:59');
    setFy(shop.financialYear || '2026-27');
  }, [shop?.id]);

  const handleSave = async () => {
    await db.shops.update(DEFAULT_SHOP_ID, {
      allowNegativeStock: allowNeg,
      roundOffEnabled: roundOff,
      defaultTaxInclusive: taxIncl,
      autoPrintOnSave: autoPrint,
      autoWhatsAppShare: autoWa,
      serviceChargeBps: Math.max(0, Math.round((Number(servicePct) || 0) * 100)),
      dayCutoffTime: cutoff.trim() || '23:59',
      financialYear: fy.trim() || '2026-27',
      updatedAt: nowMs(),
    });
    pushToast({ message: 'Saved Billing Options.' });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Billing Options" subtitle="Configure counter checkout behavior, rounding, and stock rules." />
      <Panel className="p-6 space-y-2 divide-y divide-[var(--border-subtle)]">
        <ToggleRow label="Allow negative stock on billing" checked={allowNeg} onChange={setAllowNeg} />
        <ToggleRow label="Auto round-off grand total to nearest ₹1" checked={roundOff} onChange={setRoundOff} />
        <ToggleRow label="Item prices include GST by default" checked={taxIncl} onChange={setTaxIncl} />
        <ToggleRow label="Auto-print receipt on bill save" checked={autoPrint} onChange={setAutoPrint} />
        <ToggleRow label="Auto-open WhatsApp share on bill save" checked={autoWa} onChange={setAutoWa} />
        <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input label="Service Charge (%)" value={servicePct} onChange={(e) => setServicePct(e.target.value)} />
          <Input label="Day Cut-Off Time" value={cutoff} onChange={(e) => setCutoff(e.target.value)} />
          <Input label="Financial Year" value={fy} onChange={(e) => setFy(e.target.value)} />
        </div>
        <div className="pt-4 flex justify-end">
          <Button variant="primary" size="lg" onClick={handleSave}>
            Save Billing Options
          </Button>
        </div>
      </Panel>
    </div>
  );
}

// ─── 4. PAYMENTS & GST (/settings/payments-gst) ──────────────────────────────

export function PaymentsGstSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const taxRates = useLiveQuery(() => db.tax_rates.orderBy('rateBps').toArray()) || [];

  const [isGst, setIsGst] = useState(true);
  const [gstin, setGstin] = useState('');
  const [upiId, setUpiId] = useState('');
  const [stateCode, setStateCode] = useState('27');
  const [stateName, setStateName] = useState('Maharashtra');
  const [newSlabPct, setNewSlabPct] = useState('');

  useEffect(() => {
    if (!shop) return;
    setIsGst(shop.isGstRegistered);
    setGstin(shop.gstin);
    setUpiId(shop.upiId);
    setStateCode(shop.stateCode);
    setStateName(shop.stateName);
  }, [shop?.id]);

  const handleSave = async () => {
    await db.shops.update(DEFAULT_SHOP_ID, {
      isGstRegistered: isGst,
      gstin: gstin.trim().toUpperCase(),
      upiId: upiId.trim(),
      stateCode: stateCode.trim(),
      stateName: stateName.trim(),
      updatedAt: nowMs(),
    });
    pushToast({ message: 'Saved Payments & GST settings.' });
  };

  const addTaxSlab = async () => {
    const pct = Number(newSlabPct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return;
    const bps = Math.round(pct * 100);
    await db.tax_rates.add({
      ...baseMeta(),
      name: `GST ${pct}%`,
      rateBps: bps,
      isDefault: false,
    });
    setNewSlabPct('');
    pushToast({ message: `Added GST ${pct}% slab.` });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Payments & GST" subtitle="UPI QR handle, GSTIN registration, and tax slab management." />
      <Panel className="p-6 space-y-4">
        <ToggleRow label="GST Registered Business" checked={isGst} onChange={setIsGst} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="UPI ID (for Live Invoice QR)" placeholder="shop@upi" value={upiId} onChange={(e) => setUpiId(e.target.value)} />
          <Input label="GSTIN (15 characters)" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} className="font-mono-code" />
          <Input label="State Code" value={stateCode} onChange={(e) => setStateCode(e.target.value)} />
          <Input label="State Name" value={stateName} onChange={(e) => setStateName(e.target.value)} />
        </div>
        <div className="pt-2 flex justify-end">
          <Button variant="primary" size="lg" onClick={handleSave}>
            Save Payments & GST
          </Button>
        </div>
      </Panel>

      <Panel className="p-6 space-y-4">
        <div className="font-display text-[16px] font-bold">Tax Slabs ({taxRates.length})</div>
        <div className="flex flex-wrap gap-2">
          {taxRates.map((tr) => (
            <div
              key={tr.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-muted)] border border-[var(--border-subtle)] text-[13px] font-semibold"
            >
              <span>{tr.name}</span>
              <button
                type="button"
                onClick={() => db.tax_rates.delete(tr.id)}
                aria-label={`Delete ${tr.name}`}
                className="text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
        <div className="flex items-end gap-2 max-w-xs">
          <div className="flex-1">
            <Input label="Add Custom GST %" placeholder="e.g. 1.5" value={newSlabPct} onChange={(e) => setNewSlabPct(e.target.value)} />
          </div>
          <Button variant="secondary" onClick={addTaxSlab}>
            <Plus size={14} /> Add
          </Button>
        </div>
      </Panel>
    </div>
  );
}

// ─── 5. BILL DESIGN (/settings/bill-design) ──────────────────────────────────

export function BillDesignSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  if (!shop) return null;

  const update = async (patch: Record<string, unknown>) => {
    await db.shops.update(DEFAULT_SHOP_ID, { ...patch, updatedAt: nowMs() });
    pushToast({ message: 'Saved receipt setting.' });
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Bill Design & Print Settings" subtitle="Customize your 58mm, 80mm, and A4 invoice layout with live preview." />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-7 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                ['receiptShowLogo', 'Show Shop Logo'],
                ['receiptShowPhone', 'Show Phone'],
                ['receiptShowAddress', 'Show Address'],
                ['receiptShowGstin', 'Show GSTIN'],
                ['receiptShowTaxSplit', 'Show CGST / SGST Split'],
                ['receiptShowCustomer', 'Show Customer Details'],
                ['receiptShowHsn', 'Show HSN Code'],
                ['receiptShowMrpSavings', 'Show MRP Savings'],
                ['receiptShowUpiQr', 'Show UPI Payment QR'],
                ['receiptShowCashier', 'Show Cashier Name'],
              ] as const
            ).map(([key, label]) => (
              <ToggleRow
                key={key}
                label={label}
                checked={Boolean(shop[key])}
                onChange={(v) => update({ [key]: v })}
              />
            ))}
          </div>
          <Select
            label="Paper Size"
            value={shop.receiptPaperSize}
            onChange={(e) => update({ receiptPaperSize: e.target.value })}
          >
            <option value="58MM">58 mm Thermal Roll</option>
            <option value="80MM">80 mm Thermal Roll</option>
            <option value="A4">A4 Invoice</option>
          </Select>
          <Input
            label="Custom Footer Message"
            value={shop.receiptFooter}
            onChange={(e) => db.shops.update(DEFAULT_SHOP_ID, { receiptFooter: e.target.value })}
          />
        </Panel>

        <Panel className="lg:col-span-5 p-6">
          <div className="font-display text-[14px] font-bold text-[var(--text-secondary)] mb-3">
            Live Preview ({shop.receiptPaperSize})
          </div>
          <div className="bg-white text-black p-4 rounded-[14px] border border-[var(--border-subtle)] font-mono-code text-[11.5px] space-y-1.5">
            <div className="text-center border-b border-dashed border-zinc-400 pb-2">
              <div className="font-bold text-[13px]">{shop.name || 'SNG POS'}</div>
              {shop.receiptShowAddress && shop.address && <div>{shop.address}</div>}
              {shop.receiptShowPhone && shop.phone && <div>Ph: {shop.phone}</div>}
              {shop.receiptShowGstin && shop.gstin && <div>GSTIN: {shop.gstin}</div>}
            </div>
            <div className="flex justify-between">
              <span>Basmati Rice 1kg × 2</span>
              <span>₹290.00</span>
            </div>
            {shop.receiptShowTaxSplit && (
              <div className="flex justify-between text-[10.5px] text-zinc-600">
                <span>CGST 2.5% + SGST 2.5%</span>
                <span>₹13.80</span>
              </div>
            )}
            <div className="flex justify-between font-bold border-t border-dashed border-zinc-400 pt-1">
              <span>GRAND TOTAL</span>
              <span>₹290.00</span>
            </div>
            {shop.receiptFooter && (
              <div className="text-center pt-2 text-[10.5px] border-t border-dashed border-zinc-400">
                {shop.receiptFooter}
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

// ─── 6. ACTIVE INDUSTRY CONFIG (/settings/industry-config) ───────────────────

export function IndustryConfigSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const industrySettings = useLiveQuery(
    () =>
      shop
        ? db.industry_settings
            .where('[shopId+businessType]')
            .equals([DEFAULT_SHOP_ID, shop.businessType])
            .first()
        : undefined,
    [shop?.businessType]
  );

  const [drafts, setDrafts] = useState<Record<string, string | boolean>>({});

  useEffect(() => {
    if (!shop) return;
    const next: Record<string, string | boolean> = {};
    for (const f of getIndustryConfigFields(shop.businessType)) {
      const val = industrySettings?.config?.[f.key] ?? f.defaultValue;
      next[f.key] = f.type === 'boolean' ? Boolean(val) : String(val);
    }
    setDrafts(next);
  }, [shop?.businessType, industrySettings]);

  if (!shop) return null;
  const bizMeta = getBusinessTypeMeta(shop.businessType);
  const fields = getIndustryConfigFields(shop.businessType);

  const saveConfig = async () => {
    const parsed: Record<string, boolean | number | string> = {};
    for (const f of fields) {
      const raw = drafts[f.key];
      if (f.type === 'boolean') parsed[f.key] = Boolean(raw);
      else if (f.type === 'number') {
        let num = Number(raw);
        if (!Number.isFinite(num)) num = Number(f.defaultValue);
        if (f.min != null) num = Math.max(f.min, num);
        if (f.max != null) num = Math.min(f.max, num);
        parsed[f.key] = num;
      } else {
        parsed[f.key] = String(raw ?? f.defaultValue);
      }
    }
    if (industrySettings) {
      await db.industry_settings.update(industrySettings.id, { config: parsed, updatedAt: nowMs() });
    } else {
      await db.industry_settings.add({
        ...baseMeta(),
        businessType: shop.businessType,
        gstEnabled: shop.isGstRegistered,
        defaultTaxRateBps: bizMeta.defaultGstBps,
        invoiceSeries: bizMeta.invoiceSeries,
        allowNegativeStock: shop.allowNegativeStock,
        autoPrintReceipt: shop.autoPrintOnSave,
        config: parsed,
      });
    }
    pushToast({ message: `Saved ${bizMeta.shortName} settings.` });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader
        title={`${bizMeta.shortName} Settings`}
        subtitle={`Series ${bizMeta.invoiceSeries} · Default GST ${bizMeta.defaultGstBps / 100}%`}
      />
      <Panel className="p-6 space-y-4">
        {fields.length === 0 ? (
          <div className="text-[14px] text-[var(--text-secondary)]">
            {bizMeta.displayName} uses the core POS, Floor/Catalogue, and GST settings directly.
          </div>
        ) : (
          <>
            {fields.map((f) =>
              f.type === 'boolean' ? (
                <ToggleRow
                  key={f.key}
                  label={f.label}
                  checked={Boolean(drafts[f.key])}
                  onChange={(v) => setDrafts((p) => ({ ...p, [f.key]: v }))}
                />
              ) : f.type === 'select' ? (
                <Select
                  key={f.key}
                  label={f.label}
                  value={String(drafts[f.key] ?? f.defaultValue)}
                  onChange={(e) => setDrafts((p) => ({ ...p, [f.key]: e.target.value }))}
                >
                  {(f.options || []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  key={f.key}
                  label={f.label}
                  value={String(drafts[f.key] ?? '')}
                  onChange={(e) => setDrafts((p) => ({ ...p, [f.key]: e.target.value }))}
                  helper={f.min != null && f.max != null ? `Range: ${f.min}–${f.max}` : undefined}
                />
              )
            )}
            <div className="pt-2 flex justify-end">
              <Button variant="primary" size="lg" onClick={saveConfig}>
                Save {bizMeta.shortName} Settings
              </Button>
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}

// ─── 7. LANGUAGE & APPEARANCE (/settings/appearance) ─────────────────────────

export function AppearanceLanguageSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const density = useUiStore((s) => s.density);
  const setDensity = useUiStore((s) => s.setDensity);
  const language = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Language & Appearance" subtitle="Choose your language, Light/Dark theme, and table row density." />
      <Panel className="p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Theme"
            value={theme}
            onChange={(e) => {
              setTheme(e.target.value as ThemeMode);
              pushToast({ message: 'Theme updated.' });
            }}
          >
            <option value="light">Light (SNG Android Default)</option>
            <option value="dark">Dark</option>
            <option value="system">System</option>
          </Select>
          <Select
            label="Table Row Density"
            value={density}
            onChange={(e) => {
              setDensity(e.target.value as TableDensity);
              pushToast({ message: 'Density updated.' });
            }}
          >
            <option value="comfortable">Comfortable (48px)</option>
            <option value="compact">Compact (40px)</option>
          </Select>
        </div>

        <div>
          <div className="text-[13px] font-semibold text-[var(--text-secondary)] mb-2">
            App Language (11 Indian Languages)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {SUPPORTED_LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => {
                  setLanguage(l.code as LanguageCode);
                  pushToast({ message: `Language set to ${l.name}.` });
                }}
                className={`h-11 px-3.5 rounded-[14px] border text-left flex items-center justify-between sng-transition cursor-pointer ${
                  language === l.code
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] font-bold'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                <span className="text-[13.5px]">{l.nativeName}</span>
                {language === l.code && <Check size={15} />}
              </button>
            ))}
          </div>
        </div>
      </Panel>
    </div>
  );
}

// ─── 8. VOICE GUIDANCE (/settings/voice) ─────────────────────────────────────

export function VoiceGuidanceSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));

  const [enabled, setEnabled] = useState(false);
  const [rate, setRate] = useState(1.0);

  useEffect(() => {
    if (!shop) return;
    setEnabled(shop.voiceFeedbackEnabled);
    setRate(shop.voiceRate || 1.0);
  }, [shop?.id]);

  const speakSample = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      pushToast({ message: 'Speech synthesis is not supported in this browser.', tone: 'warning' });
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(
      `Bill saved. Received rupees four hundred fifty on ${shop?.name || 'SNG POS'}.`
    );
    u.lang = 'en-IN';
    u.rate = rate;
    window.speechSynthesis.speak(u);
  };

  const handleSave = async () => {
    await db.shops.update(DEFAULT_SHOP_ID, {
      voiceFeedbackEnabled: enabled,
      voiceRate: rate,
      updatedAt: nowMs(),
    });
    pushToast({ message: 'Saved Voice Guidance settings.' });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Voice Guidance" subtitle="Spoken bill & payment confirmations using browser speech synthesis." />
      <Panel className="p-6 space-y-5">
        <ToggleRow
          label="Enable Spoken Bill Confirmations"
          hint="Announces total amount and payment mode right after checkout."
          checked={enabled}
          onChange={setEnabled}
        />
        <div className="space-y-2">
          <div className="flex justify-between text-[13px] font-semibold">
            <span className="text-[var(--text-secondary)]">Speech Rate</span>
            <span className="tabular-nums text-[var(--primary)]">{rate.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.75}
            max={1.5}
            step={0.05}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            className="w-full accent-[var(--primary)]"
          />
        </div>
        <div className="flex items-center justify-between pt-2">
          <Button variant="secondary" onClick={speakSample}>
            <Play size={15} /> Test Voice
          </Button>
          <Button variant="primary" size="lg" onClick={handleSave}>
            Save Voice Settings
          </Button>
        </div>
      </Panel>
    </div>
  );
}

// ─── 9. BACKUP & IMPORT (/settings/data) ─────────────────────────────────────

export function BackupDataSettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);

  const exportJson = async () => {
    const json = await exportFullDatabaseJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sng_pos_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ message: 'Exported full 81-table local backup.' });
  };

  const restoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await importFullDatabaseJson(await file.text());
      pushToast({ message: `Restored ${res.rowsRestored} rows across ${res.tablesRestored} tables.` });
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Restore failed.', tone: 'danger' });
    }
  };

  const exportCsvTable = async (which: 'items' | 'customers' | 'suppliers') => {
    let rows: Record<string, unknown>[] = [];
    if (which === 'items') {
      rows = (await db.items.toArray()).map((i) => ({
        name: i.name,
        category: i.categoryName,
        price: i.salePricePaise / 100,
        mrp: i.mrpPaise / 100,
        sku: i.sku,
        barcode: i.barcode,
        stock: i.stockQuantity,
        unit: i.unit,
      }));
    } else if (which === 'customers') {
      rows = (await db.customers.filter((c) => c.partyType !== 'SUPPLIER').toArray()).map((c) => ({
        name: c.name,
        phone: c.phone,
        receivable: c.creditBalancePaise / 100,
        points: c.loyaltyPoints,
      }));
    } else {
      rows = (
        await db.customers
          .filter((c) => (c.partyType === 'SUPPLIER' || c.partyType === 'BOTH') && c.name !== 'Cash Sale')
          .toArray()
      ).map((s) => ({
        name: s.name,
        phone: s.phone,
        gstin: s.gstin,
        payable: s.payableBalancePaise / 100,
      }));
    }
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sng_${which}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ message: `Exported ${which}.csv` });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Backup & Import" subtitle="Export/restore your entire 81-table local database or CSV directories." />
      <Panel className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-display text-[15.5px] font-bold">Full JSON Database Backup</div>
            <div className="text-[13px] text-[var(--text-secondary)]">
              Includes all {db.tables.length} tables (bills, items, customers, suppliers, barcodes, industry hubs).
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="primary" onClick={exportJson}>
              <Download size={15} /> Export JSON
            </Button>
            <label className="inline-flex items-center gap-1.5 h-11 px-4 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-[14px] font-semibold cursor-pointer">
              <Upload size={15} /> Restore
              <input type="file" accept=".json" onChange={restoreJson} className="hidden" />
            </label>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
          <div className="font-display text-[15px] font-bold">CSV Exports</div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => exportCsvTable('items')}>
              Export Items CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => exportCsvTable('customers')}>
              Export Customers CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => exportCsvTable('suppliers')}>
              Export Suppliers CSV
            </Button>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-[14px]">Load Demo Sample Catalog</div>
            <div className="text-[12.5px] text-[var(--text-secondary)]">
              Seeds 12 sample products, 3 barcodes, 2 customers, and 2 suppliers.
            </div>
          </div>
          <Button
            variant="secondary"
            onClick={async () => {
              await loadDemoSample();
              pushToast({ message: 'Demo sample data loaded.' });
            }}
          >
            <Database size={15} /> Load Demo
          </Button>
        </div>
      </Panel>
    </div>
  );
}

// ─── 10. HEALTH CHECK / DIAGNOSTICS (/settings/diagnostics) ──────────────────

export function DiagnosticsSettingsPage() {
  const [counts, setCounts] = useState<Array<{ name: string; count: number }>>([]);
  const [quotaStr, setQuotaStr] = useState('Checking…');
  const printers = useLiveQuery(() => db.printers.toArray()) || [];

  useEffect(() => {
    Promise.all(db.tables.map(async (t) => ({ name: t.name, count: await t.count() }))).then(setCounts);
    if (navigator.storage?.estimate) {
      navigator.storage.estimate().then((est) => {
        const usedMb = ((est.usage || 0) / (1024 * 1024)).toFixed(2);
        const quotaMb = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
        setQuotaStr(`${usedMb} MB used of ${quotaMb} MB`);
      });
    } else {
      setQuotaStr('Local IndexedDB active');
    }
  }, []);

  const totalRows = counts.reduce((s, c) => s + c.count, 0);

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader title="Health Check & Diagnostics" subtitle="Offline database health, storage quota, and configured printers." />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Panel className="p-4">
          <div className="text-[12.5px] font-semibold text-[var(--text-secondary)]">Database Engine</div>
          <div className="mt-1 font-display text-[20px] font-bold">Dexie ({counts.length} tables)</div>
          <div className="text-[12px] text-[var(--growth-green)] font-semibold mt-0.5">{totalRows} local records</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-[12.5px] font-semibold text-[var(--text-secondary)]">Storage Quota</div>
          <div className="mt-1 font-display text-[17px] font-bold tabular-nums">{quotaStr}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-[12.5px] font-semibold text-[var(--text-secondary)]">Printers & Offline</div>
          <div className="mt-1 font-display text-[17px] font-bold">{printers.length} printer(s)</div>
          <div className="text-[12px] text-[var(--growth-green)] font-semibold mt-0.5">
            {navigator.onLine ? 'Online · Sync Ready' : 'Offline · Local Mode'}
          </div>
        </Panel>
      </div>

      <Panel className="p-5">
        <div className="font-display text-[15px] font-bold mb-3">Populated Tables</div>
        <div className="flex flex-wrap gap-2">
          {counts
            .filter((c) => c.count > 0)
            .map((c) => (
              <Badge key={c.name} tone="accent">
                {c.name}: {c.count}
              </Badge>
            ))}
        </div>
      </Panel>
    </div>
  );
}
