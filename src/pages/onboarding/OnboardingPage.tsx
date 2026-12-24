import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CakeSlice,
  Check,
  ChevronDown,
  Dumbbell,
  Footprints,
  Gem,
  Printer,
  Scissors,
  Shirt,
  ShoppingBag,
  Smartphone,
  UtensilsCrossed,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, type BusinessTypeCode } from '../../types/sng';
import { INDUSTRY_SPECS } from '../../types/industry';
import { SngWordmark } from '../../components/SngComponents';
import { Field, Toggle, inputCls } from '../industry/hubKit';

const BUSINESS_ICONS: Record<BusinessTypeCode, React.ReactNode> = {
  RESTAURANT: <UtensilsCrossed size={22} />,
  GENERAL_STORE: <ShoppingBag size={22} />,
  BAKERY_SWEETS: <CakeSlice size={22} />,
  SALON_SPA: <Scissors size={22} />,
  ELECTRONICS_MOBILE: <Smartphone size={22} />,
  FASHION_RETAIL: <Shirt size={22} />,
  GYM_FITNESS: <Dumbbell size={22} />,
  JEWELLERY: <Gem size={22} />,
  BOOKS_STATIONERY: <BookOpen size={22} />,
  FOOTWEAR: <Footprints size={22} />,
};

const PLACEHOLDERS: Record<BusinessTypeCode, string> = {
  RESTAURANT: 'e.g. Shree Sai Cafe & Kitchen',
  GENERAL_STORE: 'e.g. Patel Kirana & Supermart',
  BAKERY_SWEETS: 'e.g. Sweet Haven Bakery',
  SALON_SPA: 'e.g. Glow Studio Salon & Spa',
  ELECTRONICS_MOBILE: 'e.g. Metro Mobile & Electronics',
  FASHION_RETAIL: 'e.g. Trendz Fashion Boutique',
  GYM_FITNESS: 'e.g. IronCore Fitness Club',
  JEWELLERY: 'e.g. Shree Laxmi Jewellers',
  BOOKS_STATIONERY: 'e.g. Vidya Book Depot',
  FOOTWEAR: 'e.g. StepUp Shoe Mart',
};

const LANG_COPY = {
  en: {
    step1Title: 'Choose your language',
    step1Sub: 'You can change this anytime in Shop Settings.',
    step2Title: 'Choose your business type',
    step2Sub: 'Pick the category that best matches your shop.',
    step3Title: 'Tell us about your shop',
    shopNameLabel: 'Shop Name *',
    customizePrefix: 'Customize',
    customizeSuffix: 'Features',
    moreDetails: 'More details (optional)',
    step4Title: 'Printer setup',
    step4Sub: 'Connect a thermal printer now or skip and configure later.',
    back: 'Back',
    next: 'Continue',
    skipFinish: 'Skip & Go to Dashboard',
    finish: 'Finish Setup',
  },
  hi: {
    step1Title: 'अपनी भाषा चुनें',
    step1Sub: 'आप इसे बाद में सेटिंग्स में कभी भी बदल सकते हैं।',
    step2Title: 'अपना व्यवसाय चुनें',
    step2Sub: 'अपनी दुकान के अनुसार सही श्रेणी चुनें।',
    step3Title: 'अपनी दुकान की जानकारी दें',
    shopNameLabel: 'दुकान का नाम *',
    customizePrefix: 'कस्टमाइज़ करें:',
    customizeSuffix: 'फीचर्स',
    moreDetails: 'अधिक जानकारी (वैकल्पिक)',
    step4Title: 'प्रिंटर सेटअप',
    step4Sub: 'अभी थर्मल प्रिंटर जोड़ें या बाद में सेट करने के लिए छोड़ें।',
    back: 'पीछे',
    next: 'आगे बढ़ें',
    skipFinish: 'छोड़ें और डैशबोर्ड खोलें',
    finish: 'सेटअप पूरा करें',
  },
  mr: {
    step1Title: 'तुमची भाषा निवडा',
    step1Sub: 'तुम्ही हे नंतर सेटिंग्जमध्ये बदलू शकता.',
    step2Title: 'तुमचा व्यवसाय निवडा',
    step2Sub: 'तुमच्या दुकानासाठी योग्य प्रकार निवडा.',
    step3Title: 'तुमच्या दुकानाची माहिती',
    shopNameLabel: 'दुकानाचे नाव *',
    customizePrefix: 'सानुकूल करा:',
    customizeSuffix: 'वैशिष्ट्ये',
    moreDetails: 'अधिक तपशील (ऐच्छिक)',
    step4Title: 'प्रिंटर सेटअप',
    step4Sub: 'आत्ता थर्मल प्रिंटर जोडा किंवा नंतर सेट करण्यासाठी वगळा.',
    back: 'मागे',
    next: 'पुढे जा',
    skipFinish: 'वगळा आणि डॅशबोर्ड उघडा',
    finish: 'सेटअप पूर्ण करा',
  },
};

const ALL_CODES = Object.keys(BUSINESS_TYPES) as BusinessTypeCode[];

export const OnboardingPage: React.FC = () => {
  const { state, completeOnboarding, upsertPrinter } = useSng();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [lang, setLang] = useState<'en' | 'hi' | 'mr'>(state.shop.languageCode || 'en');
  const [businessType, setBusinessType] = useState<BusinessTypeCode>(state.shop.businessType || 'RESTAURANT');
  const [shopName, setShopName] = useState(state.shop.name || '');
  const [gstEnabled, setGstEnabled] = useState(state.shop.isGstRegistered);
  const [modules, setModules] = useState<Record<string, boolean>>({});
  const [showMore, setShowMore] = useState(false);

  const [ownerName, setOwnerName] = useState(state.shop.ownerName || '');
  const [phone, setPhone] = useState(state.shop.phone || '');
  const [address, setAddress] = useState(state.shop.address || '');
  const [upiId, setUpiId] = useState(state.shop.upiId || '');
  const [gstin, setGstin] = useState(state.shop.gstin || '');
  const [logoUrl, setLogoUrl] = useState(state.shop.logoUrl || '');

  const [printerType, setPrinterType] = useState<'SYSTEM' | 'BLUETOOTH' | 'USB' | 'TCP'>('SYSTEM');
  const [printerName, setPrinterName] = useState('Counter Thermal Printer');
  const [paperWidth, setPaperWidth] = useState<58 | 80>(state.shop.paperWidthMm || 58);

  const copy = LANG_COPY[lang];
  const selectedMeta = BUSINESS_TYPES[businessType];
  const spec = INDUSTRY_SPECS[businessType];

  const selectBusinessType = (code: BusinessTypeCode) => {
    setBusinessType(code);
    const nextSpec = INDUSTRY_SPECS[code];
    const nextModules: Record<string, boolean> = {};
    for (const t of nextSpec.toggles) nextModules[t.key] = t.defaultOn;
    setModules(nextModules);
  };

  const canAdvanceStep3 = shopName.trim().length >= 2;

  const handleFinish = (savePrinter: boolean) => {
    completeOnboarding({
      languageCode: lang,
      businessType,
      shopName: shopName.trim(),
      ownerName,
      phone,
      address,
      upiId,
      gstin,
      isGstRegistered: gstEnabled,
      logoUrl,
      modules,
    });
    if (savePrinter && printerType !== 'SYSTEM' && printerName.trim()) {
      upsertPrinter({
        name: printerName.trim(),
        connectionType: printerType,
        paperWidthMm: paperWidth,
        role: 'RECEIPT',
        isDefault: true,
      });
    }
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[var(--sng-bg)] text-[var(--sng-text-primary)] py-6 px-4 sm:px-6">
      <div className="max-w-[920px] mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SngWordmark size="md" className="text-[var(--sng-text-primary)]" />
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[11px] font-bold">
              Step {step} / 4
            </span>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className={`h-2 w-8 rounded-full transition-colors ${
                  s <= step ? 'bg-[var(--sng-primary)]' : 'bg-[var(--sng-border)]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step 1: Language */}
        {step === 1 && (
          <div className="sng-card p-5 sm:p-7 space-y-5 sng-fade-in">
            <div>
              <h1 className="text-[24px] font-bold tracking-[-0.3px]">{copy.step1Title}</h1>
              <p className="text-[14px] text-[var(--sng-text-secondary)] mt-1">{copy.step1Sub}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  { code: 'en', title: 'English', native: 'English (India)' },
                  { code: 'hi', title: 'हिन्दी', native: 'Hindi' },
                  { code: 'mr', title: 'मराठी', native: 'Marathi' },
                ] as const
              ).map((l) => {
                const active = lang === l.code;
                return (
                  <button
                    key={l.code}
                    type="button"
                    data-testid={`onboarding_lang_${l.code}`}
                    onClick={() => setLang(l.code)}
                    className={`min-h-[82px] p-4 rounded-[20px] border-2 text-left transition-all cursor-pointer flex items-center justify-between ${
                      active
                        ? 'border-[var(--sng-primary)] bg-[var(--sng-soft-blue)]'
                        : 'border-[var(--sng-border)] bg-[var(--sng-surface)] hover:border-[var(--sng-primary)]/50'
                    }`}
                  >
                    <div>
                      <div className="text-[18px] font-bold">{l.title}</div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)]">{l.native}</div>
                    </div>
                    {active && (
                      <span className="w-7 h-7 rounded-full bg-[var(--sng-primary)] text-white flex items-center justify-center">
                        <Check size={16} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: 10 Business Type Tiles ONLY (NO preview card below grid per PRD §4) */}
        {step === 2 && (
          <div className="sng-card p-5 sm:p-7 space-y-5 sng-fade-in">
            <div>
              <h1 className="text-[24px] font-bold tracking-[-0.3px]">{copy.step2Title}</h1>
              <p className="text-[14px] text-[var(--sng-text-secondary)] mt-1">{copy.step2Sub}</p>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              {ALL_CODES.map((code) => {
                const meta = BUSINESS_TYPES[code];
                const selected = businessType === code;
                return (
                  <button
                    key={code}
                    type="button"
                    data-testid={`business_type_${code.toLowerCase()}`}
                    onClick={() => selectBusinessType(code)}
                    className={`relative min-h-[144px] p-4 rounded-[20px] border-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                      selected
                        ? 'border-[var(--sng-primary)] bg-[var(--sng-soft-blue)]'
                        : 'border-[var(--sng-border)] bg-[var(--sng-surface)] hover:border-[var(--sng-primary)]/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          selected
                            ? 'bg-[var(--sng-primary)] text-white'
                            : 'bg-[var(--sng-surface-muted)] text-[var(--sng-text-primary)]'
                        }`}
                      >
                        {BUSINESS_ICONS[code]}
                      </span>
                      {selected && (
                        <span className="w-6 h-6 rounded-full bg-[var(--sng-primary)] text-white flex items-center justify-center shrink-0">
                          <Check size={14} />
                        </span>
                      )}
                    </div>
                    <div className="mt-3">
                      <div className="text-[13.5px] font-bold leading-snug line-clamp-2">{meta.displayName}</div>
                      <div className="text-[11.5px] text-[var(--sng-text-secondary)] leading-snug line-clamp-2 mt-1">
                        {meta.tagline}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Shop Name, Module Toggle Chips & Collapsed More Details */}
        {step === 3 && (
          <div className="sng-card p-5 sm:p-7 space-y-5 sng-fade-in">
            <div>
              <h1 className="text-[24px] font-bold tracking-[-0.3px]">{copy.step3Title}</h1>
              <p className="text-[14px] text-[var(--sng-text-secondary)] mt-1">{selectedMeta.displayName}</p>
            </div>

            <Field label={copy.shopNameLabel}>
              <input
                className={`${inputCls} !min-h-[48px] !text-[15px]`}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder={PLACEHOLDERS[businessType]}
                data-testid="onboarding_shop_name"
              />
            </Field>

            {selectedMeta.isCustomIndustryHub && (
              <div className="rounded-[20px] border border-[var(--sng-border)] bg-[var(--sng-bg)] p-4 space-y-3">
                <div className="text-[14.5px] font-bold">
                  {copy.customizePrefix} {selectedMeta.shortLabel} {copy.customizeSuffix}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Toggle checked={gstEnabled} onChange={setGstEnabled} label="GST Billing" />
                  {spec.toggles.map((t) => (
                    <Toggle
                      key={t.key}
                      checked={modules[t.key] ?? t.defaultOn}
                      onChange={(next) => setModules((prev) => ({ ...prev, [t.key]: next }))}
                      label={t.label}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-[20px] border border-[var(--sng-border)] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowMore((m) => !m)}
                className="w-full min-h-[48px] px-4 flex items-center justify-between text-[14px] font-semibold cursor-pointer hover:bg-[var(--sng-surface-muted)]/60"
              >
                <span>{copy.moreDetails}</span>
                <ChevronDown size={18} className={`transition-transform ${showMore ? 'rotate-180' : ''}`} />
              </button>
              {showMore && (
                <div className="p-4 border-t border-[var(--sng-border)] grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Owner Name">
                    <input className={inputCls} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
                  </Field>
                  <Field label="Phone">
                    <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </Field>
                  <Field label="Address" className="sm:col-span-2">
                    <input className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} />
                  </Field>
                  <Field label="UPI ID (for receipt QR)">
                    <input className={inputCls} value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="shop@upi" />
                  </Field>
                  <Field label="GSTIN">
                    <input className={inputCls} value={gstin} onChange={(e) => setGstin(e.target.value)} />
                  </Field>
                  <Field label="Logo URL (optional)" className="sm:col-span-2">
                    <input className={inputCls} value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://..." />
                  </Field>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 4: Skippable Printer Setup */}
        {step === 4 && (
          <div className="sng-card p-5 sm:p-7 space-y-5 sng-fade-in">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center shrink-0">
                <Printer size={22} />
              </div>
              <div>
                <h1 className="text-[24px] font-bold tracking-[-0.3px]">{copy.step4Title}</h1>
                <p className="text-[14px] text-[var(--sng-text-secondary)] mt-1">{copy.step4Sub}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['SYSTEM', 'BLUETOOTH', 'USB', 'TCP'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPrinterType(t)}
                  className={`min-h-[48px] px-3 rounded-2xl border-2 text-[13px] font-bold cursor-pointer ${
                    printerType === t
                      ? 'border-[var(--sng-primary)] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)]'
                      : 'border-[var(--sng-border)]'
                  }`}
                >
                  {t === 'SYSTEM' ? 'System Print' : t === 'TCP' ? 'TCP / LAN' : t}
                </button>
              ))}
            </div>

            {printerType !== 'SYSTEM' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Printer Name">
                  <input className={inputCls} value={printerName} onChange={(e) => setPrinterName(e.target.value)} />
                </Field>
                <Field label="Paper Width">
                  <select className={inputCls} value={paperWidth} onChange={(e) => setPaperWidth(Number(e.target.value) as 58 | 80)}>
                    <option value={58}>58 mm (2 inch)</option>
                    <option value={80}>80 mm (3 inch)</option>
                  </select>
                </Field>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3 | 4) : navigate('/dashboard'))}
            className="min-h-[48px] px-5 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft size={16} /> {copy.back}
          </button>

          {step < 4 ? (
            <button
              type="button"
              disabled={step === 3 && !canAdvanceStep3}
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              className="sng-primary-btn min-h-[48px] px-6 inline-flex items-center gap-2 cursor-pointer disabled:opacity-45"
            >
              {copy.next} <ArrowRight size={16} />
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleFinish(false)}
                className="min-h-[48px] px-5 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[13.5px] font-bold cursor-pointer"
              >
                {copy.skipFinish}
              </button>
              <button
                type="button"
                onClick={() => handleFinish(true)}
                className="sng-primary-btn min-h-[48px] px-6 inline-flex items-center gap-2 cursor-pointer"
              >
                <Check size={16} /> {copy.finish}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
