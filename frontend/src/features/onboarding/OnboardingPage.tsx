import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Printer,
  UtensilsCrossed,
  ShoppingBasket,
  CakeSlice,
  Scissors,
  Smartphone,
  Shirt,
  Dumbbell,
  Gem,
  BookOpen,
  Footprints,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID, baseMeta, hashPin } from '../../db/database';
import { loadDemoSample } from '../../db/repositories';
import {
  BUSINESS_TYPE_LIST,
  getBusinessTypeMeta,
  getIndustryConfigFields,
  type BusinessTypeCode,
} from '../../domain/businessTypes';
import { SUPPORTED_LANGUAGES, useT } from '../../i18n';
import { useUiStore } from '../../store/uiStore';
import { Button, Input, Select } from '../../components/ui';
import { newId, nowMs } from '../../domain/money';

const BIZ_ICONS: Record<BusinessTypeCode, React.ReactNode> = {
  RESTAURANT: <UtensilsCrossed size={18} />,
  GENERAL_STORE: <ShoppingBasket size={18} />,
  BAKERY_SWEETS: <CakeSlice size={18} />,
  SALON_SPA: <Scissors size={18} />,
  ELECTRONICS_MOBILE: <Smartphone size={18} />,
  FASHION_RETAIL: <Shirt size={18} />,
  GYM_FITNESS: <Dumbbell size={18} />,
  JEWELLERY: <Gem size={18} />,
  BOOKS_STATIONERY: <BookOpen size={18} />,
  FOOTWEAR: <Footprints size={18} />,
};

export function OnboardingPage() {
  const t = useT();
  const navigate = useNavigate();
  const language = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);
  const pushToast = useUiStore((s) => s.pushToast);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [businessType, setBusinessType] = useState<BusinessTypeCode>('GENERAL_STORE');
  const [shopName, setShopName] = useState('');
  const [shopNameErr, setShopNameErr] = useState('');

  // Industry module toggles for Step 3
  const [gstEnabled, setGstEnabled] = useState(true);
  const [moduleToggles, setModuleToggles] = useState<Record<string, boolean>>({});

  // Collapsed More Details
  const [moreOpen, setMoreOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [ownerName, setOwnerName] = useState('Owner');
  const [address, setAddress] = useState('');
  const [upiId, setUpiId] = useState('');
  const [gstin, setGstin] = useState('');
  const [ownerPin, setOwnerPin] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>();

  // Step 4 Printer
  const [printerName, setPrinterName] = useState('');
  const [printerWidth, setPrinterWidth] = useState<58 | 80>(80);

  const bizMeta = getBusinessTypeMeta(businessType);
  const configFields = getIndustryConfigFields(businessType);
  const boolConfigFields = configFields.filter((f) => f.type === 'boolean');

  const handleSelectBusiness = (code: BusinessTypeCode) => {
    setBusinessType(code);
    const defaults: Record<string, boolean> = {};
    for (const f of getIndustryConfigFields(code)) {
      if (f.type === 'boolean') defaults[f.key] = Boolean(f.defaultValue);
    }
    setModuleToggles(defaults);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const finishOnboarding = async (savePrinter: boolean) => {
    const trimmedName = shopName.trim() || `${bizMeta.shortName} Shop`;
    const ts = nowMs();

    await db.transaction(
      'rw',
      [db.shops, db.industry_settings, db.users, db.printers],
      async () => {
        await db.shops.update(DEFAULT_SHOP_ID, {
          name: trimmedName,
          businessType,
          ownerName: ownerName.trim() || 'Owner',
          phone: phone.trim(),
          address: address.trim(),
          upiId: upiId.trim(),
          gstin: gstin.trim().toUpperCase(),
          isGstRegistered: gstEnabled,
          logoDataUrl,
          onboardingCompleted: true,
          updatedAt: ts,
        });

        const fullConfig: Record<string, boolean | number | string> = {};
        for (const f of configFields) {
          fullConfig[f.key] =
            f.type === 'boolean' ? moduleToggles[f.key] ?? Boolean(f.defaultValue) : f.defaultValue;
        }

        const existingSettings = await db.industry_settings
          .where('[shopId+businessType]')
          .equals([DEFAULT_SHOP_ID, businessType])
          .first();

        if (existingSettings) {
          await db.industry_settings.update(existingSettings.id, {
            gstEnabled,
            defaultTaxRateBps: bizMeta.defaultGstBps,
            invoiceSeries: bizMeta.invoiceSeries,
            config: fullConfig,
            updatedAt: ts,
          });
        } else {
          await db.industry_settings.add({
            ...baseMeta(),
            businessType,
            gstEnabled,
            defaultTaxRateBps: bizMeta.defaultGstBps,
            invoiceSeries: bizMeta.invoiceSeries,
            allowNegativeStock: false,
            autoPrintReceipt: false,
            config: fullConfig,
          });
        }

        if (/^\d{6}$/.test(ownerPin.trim())) {
          const salt = newId();
          const pinHash = await hashPin(ownerPin.trim(), salt);
          await db.users.update('user_owner', {
            name: ownerName.trim() || 'Owner',
            phone: phone.trim(),
            pinSalt: salt,
            pinHash,
            updatedAt: ts,
          });
        }

        if (savePrinter && printerName.trim()) {
          await db.printers.add({
            ...baseMeta(),
            name: printerName.trim(),
            connectionType: 'USB',
            address: 'Thermal USB',
            paperWidthMm: printerWidth,
            role: 'BOTH',
            currencyPrefix: 'Rs.',
            isDefault: true,
          });
        }
      }
    );

    if (useUiStore.getState().authEmail === 'demo@sngpos.in') {
      await loadDemoSample(businessType);
      await db.shops.update(DEFAULT_SHOP_ID, { name: trimmedName, updatedAt: nowMs() });
    }

    pushToast({ message: `${trimmedName} is ready.` });
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-[860px] sng-card overflow-hidden">
        {/* Header + Progress */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="font-brand text-[22px] text-[var(--primary)]">SNG</span>
            <span className="text-[13px] font-semibold text-[var(--text-secondary)]">POS Setup</span>
          </div>
          <span className="px-3 py-1 rounded-full bg-[var(--primary-soft)] text-[var(--primary-chip-text)] text-[12px] font-bold tabular-nums">
            Step {step} of 4
          </span>
        </div>

        {/* Step Body */}
        <div className="p-6">
          {/* STEP 1: LANGUAGE */}
          {step === 1 && (
            <div>
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                {t('chooseLanguage')}
              </h1>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                You can switch languages anytime in Settings.
              </p>

              <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const selected = language === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setLanguage(lang.code)}
                      className={`h-12 px-3.5 rounded-[8px] border flex items-center justify-between text-left sng-transition cursor-pointer ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div>
                        <div className="text-[13.5px] font-medium">{lang.nativeName}</div>
                        {lang.nativeName !== lang.name && (
                          <div className="text-[11px] text-[var(--text-muted)]">{lang.name}</div>
                        )}
                      </div>
                      {selected && <Check size={16} />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: BUSINESS TYPE (10 TILES ONLY — STRICTLY NO BOTTOM PREVIEW CARD) */}
          {step === 2 && (
            <div>
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                {t('chooseBusiness')}
              </h1>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                Select your category to configure billing, GST defaults, and workspace tabs.
              </p>

              <div
                data-testid="onboarding_business_grid"
                className="mt-5 grid grid-cols-2 md:grid-cols-5 gap-3"
              >
                {BUSINESS_TYPE_LIST.map((bt) => {
                  const active = businessType === bt.code;
                  return (
                    <button
                      key={bt.code}
                      type="button"
                      data-testid={`biz_tile_${bt.code.toLowerCase()}`}
                      onClick={() => handleSelectBusiness(bt.code)}
                      className={`p-3.5 rounded-[20px] border text-left flex flex-col justify-between min-h-[116px] sng-transition sng-press cursor-pointer ${
                        active
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--highlight-border)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center ${
                            active
                              ? 'bg-[var(--bg-surface)] text-[var(--primary)]'
                              : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {BIZ_ICONS[bt.code]}
                        </span>
                        {active && (
                          <span className="w-5 h-5 rounded-full bg-[var(--primary)] text-white flex items-center justify-center">
                            <Check size={12} />
                          </span>
                        )}
                      </div>
                      <div className="mt-3">
                        <div className="font-display text-[14px] font-bold text-[var(--text-primary)] leading-tight">
                          {bt.shortName}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5 leading-snug line-clamp-2">
                          {bt.tagline}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: SHOP NAME, MODULE TOGGLES & COLLAPSED MORE DETAILS */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {t('shopDetails')}
                </h1>
                <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                  Enter your business name to get started. Everything else is optional.
                </p>
              </div>

              <Input
                label="Shop Name *"
                placeholder={bizMeta.placeholderShopName}
                value={shopName}
                onChange={(e) => {
                  setShopName(e.target.value);
                  setShopNameErr('');
                }}
                error={shopNameErr}
                autoFocus
              />

              {bizMeta.hasCustomHub && boolConfigFields.length > 0 && (
                <div className="border border-[var(--border-default)] rounded-[8px] p-4">
                  <div className="text-[12.5px] font-semibold text-[var(--text-primary)] mb-2.5">
                    Customize {bizMeta.shortName} Features
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setGstEnabled((v) => !v)}
                      className={`px-3 py-1.5 rounded-full text-[12px] font-medium border cursor-pointer sng-transition ${
                        gstEnabled
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                      }`}
                    >
                      GST Billing
                    </button>
                    {boolConfigFields.map((f) => {
                      const on = moduleToggles[f.key] ?? Boolean(f.defaultValue);
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() =>
                            setModuleToggles((prev) => ({ ...prev, [f.key]: !on }))
                          }
                          className={`px-3 py-1.5 rounded-full text-[12px] font-medium border cursor-pointer sng-transition ${
                            on
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Collapsed More Details Accordion */}
              <div className="border border-[var(--border-default)] rounded-[8px]">
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <span>More details (Phone, Address, UPI, GSTIN, Logo)</span>
                  {moreOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
                {moreOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-[var(--border-default)] grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      label="Phone"
                      placeholder="10-digit mobile"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                    <Input
                      label="Owner Name"
                      placeholder="Owner"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                    />
                    <Input
                      label="UPI ID (for invoice QR)"
                      placeholder="shopname@upi"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                    />
                    <Input
                      label="GSTIN"
                      placeholder="15-char GSTIN"
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    />
                    <div className="sm:col-span-2">
                      <Input
                        label="Address"
                        placeholder="Shop address for printed receipts"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </div>
                    <Input
                      label="Owner 6-digit PIN (optional)"
                      type="password"
                      maxLength={6}
                      placeholder="Default: 000000"
                      value={ownerPin}
                      onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                    <div className="flex flex-col gap-1">
                      <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                        Shop Logo
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="text-[12.5px] text-[var(--text-secondary)] file:mr-2 file:py-1 file:px-2.5 file:rounded-[6px] file:border file:border-[var(--border-default)] file:bg-[var(--bg-subtle)] file:text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: PRINTER SETUP (SKIPPABLE) */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {t('printerSetup')}
                </h1>
                <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                  Optional — you can also print anytime using your browser or add thermal printers later.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Thermal Printer Name (optional)"
                  placeholder="e.g. Counter 80mm Thermal"
                  value={printerName}
                  onChange={(e) => setPrinterName(e.target.value)}
                />
                <Select
                  label="Paper Width"
                  value={String(printerWidth)}
                  onChange={(e) => setPrinterWidth(Number(e.target.value) as 58 | 80)}
                >
                  <option value="80">80 mm (48 chars/line)</option>
                  <option value="58">58 mm (32 chars/line)</option>
                </Select>
              </div>

              <div className="p-3.5 rounded-[8px] bg-[var(--bg-subtle)] border border-[var(--border-default)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-[13px] text-[var(--text-secondary)]">
                  <Printer size={16} />
                  <span>Browser PDF / System printing is already configured and ready.</span>
                </div>
                <Button variant="secondary" size="sm" onClick={() => window.print()}>
                  Test Print
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] flex items-center justify-between">
          <div>
            {step > 1 && (
              <Button variant="secondary" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}>
                {t('backBtn')}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 4 ? (
              <Button
                variant="primary"
                data-testid="onboarding_continue_btn"
                onClick={() => {
                  if (step === 3 && shopName.trim().length < 2) {
                    setShopNameErr('Enter your shop name (at least 2 characters).');
                    return;
                  }
                  setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
                }}
              >
                {t('continueBtn')}
              </Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  data-testid="onboarding_skip_btn"
                  onClick={() => finishOnboarding(false)}
                >
                  {t('skipFinishBtn')}
                </Button>
                <Button
                  variant="primary"
                  data-testid="onboarding_finish_btn"
                  onClick={() => finishOnboarding(true)}
                >
                  {t('finishBtn')}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
