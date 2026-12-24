import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Save } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, type BusinessTypeCode } from '../../types/sng';
import { INDUSTRY_SPECS, makeDefaultIndustrySettings } from '../../types/industry';
import { Field, HubCard, Toggle, inputCls, useToast } from './hubKit';

export const IndustryConfigPage: React.FC = () => {
  const { state, updateIndustrySettings } = useSng();
  const navigate = useNavigate();
  const [toastNode, showToast] = useToast();

  const bt: BusinessTypeCode = state.shop.businessType;
  const meta = BUSINESS_TYPES[bt];
  const spec = INDUSTRY_SPECS[bt];
  const saved = makeDefaultIndustrySettings(bt, state.industrySettings[bt]);

  // Keep numeric fields as raw string drafts while typing; parse/clamp only on Save (PRD §8.2).
  const [gstEnabled, setGstEnabled] = useState(saved.gstEnabled);
  const [allowNegativeStock, setAllowNegativeStock] = useState(saved.allowNegativeStock);
  const [autoPrintReceipt, setAutoPrintReceipt] = useState(saved.autoPrintReceipt);
  const [invoiceSeries, setInvoiceSeries] = useState(saved.invoiceSeries);
  const [defaultTaxPctDraft, setDefaultTaxPctDraft] = useState(String(saved.defaultTaxRateBps / 100));
  const [toggles, setToggles] = useState<Record<string, boolean>>({ ...saved.toggles });
  const [numberDrafts, setNumberDrafts] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const n of spec.numbers) out[n.key] = String(saved.numbers[n.key] ?? n.defaultValue);
    return out;
  });
  const [strings, setStrings] = useState<Record<string, string>>({ ...saved.strings });

  useEffect(() => {
    const fresh = makeDefaultIndustrySettings(bt, state.industrySettings[bt]);
    const freshSpec = INDUSTRY_SPECS[bt];
    setGstEnabled(fresh.gstEnabled);
    setAllowNegativeStock(fresh.allowNegativeStock);
    setAutoPrintReceipt(fresh.autoPrintReceipt);
    setInvoiceSeries(fresh.invoiceSeries);
    setDefaultTaxPctDraft(String(fresh.defaultTaxRateBps / 100));
    setToggles({ ...fresh.toggles });
    const out: Record<string, string> = {};
    for (const n of freshSpec.numbers) out[n.key] = String(fresh.numbers[n.key] ?? n.defaultValue);
    setNumberDrafts(out);
    setStrings({ ...fresh.strings });
  }, [bt]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = () => {
    const parsedTaxPct = parseFloat(defaultTaxPctDraft);
    const clampedTaxPct = Number.isFinite(parsedTaxPct) ? Math.min(28, Math.max(0, parsedTaxPct)) : meta.defaultGstBps / 100;
    const defaultTaxRateBps = Math.round(clampedTaxPct * 100);

    const parsedNumbers: Record<string, number> = {};
    const normalizedDrafts: Record<string, string> = {};
    for (const n of spec.numbers) {
      const raw = parseFloat(numberDrafts[n.key] ?? '');
      const val = Number.isFinite(raw) ? Math.min(n.max, Math.max(n.min, raw)) : n.defaultValue;
      parsedNumbers[n.key] = val;
      normalizedDrafts[n.key] = String(val);
    }

    updateIndustrySettings(bt, {
      gstEnabled,
      allowNegativeStock,
      autoPrintReceipt,
      invoiceSeries: invoiceSeries.trim() || meta.invoiceSeries,
      defaultTaxRateBps,
      toggles,
      numbers: parsedNumbers,
      strings,
    });
    setDefaultTaxPctDraft(String(clampedTaxPct));
    setNumberDrafts(normalizedDrafts);
    showToast(`Saved ${meta.shortLabel} configuration`);
  };

  return (
    <div className="space-y-4 sng-fade-in">
      {toastNode}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(meta.isCustomIndustryHub ? meta.hubPath : '/dashboard')}
            aria-label="Back"
            className="w-10 h-10 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] flex items-center justify-center cursor-pointer hover:bg-[var(--sng-surface-muted)]"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-[22px] font-bold tracking-[-0.3px]">{meta.shortLabel} Config</h1>
            <p className="text-[13px] text-[var(--sng-text-secondary)]">
              Common billing settings &amp; industry-specific modules
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="sng-primary-btn px-5 inline-flex items-center gap-2 text-[14px] cursor-pointer"
        >
          <Save size={16} /> Save Settings
        </button>
      </div>

      <HubCard title="Common Billing & Tax Settings">
        <div className="flex flex-wrap gap-2 mb-4">
          <Toggle checked={gstEnabled} onChange={setGstEnabled} label="GST Billing" />
          <Toggle checked={allowNegativeStock} onChange={setAllowNegativeStock} label="Allow Negative Stock" />
          <Toggle checked={autoPrintReceipt} onChange={setAutoPrintReceipt} label="Auto-Print Receipt" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Invoice Series Prefix">
            <input
              className={inputCls}
              value={invoiceSeries}
              onChange={(e) => setInvoiceSeries(e.target.value)}
              placeholder={meta.invoiceSeries}
            />
          </Field>
          <Field label="Default GST Rate (%)">
            <input
              type="text"
              inputMode="decimal"
              className={inputCls}
              value={defaultTaxPctDraft}
              onChange={(e) => setDefaultTaxPctDraft(e.target.value)}
              placeholder="e.g. 5, 12, 18"
            />
          </Field>
        </div>
      </HubCard>

      {spec.toggles.length > 0 && (
        <HubCard title={`${meta.shortLabel} Feature Modules`}>
          <div className="flex flex-wrap gap-2">
            {spec.toggles.map((t) => (
              <Toggle
                key={t.key}
                checked={!!toggles[t.key]}
                onChange={(next) => setToggles((prev) => ({ ...prev, [t.key]: next }))}
                label={t.label}
              />
            ))}
          </div>
        </HubCard>
      )}

      {(spec.numbers.length > 0 || spec.strings.length > 0) && (
        <HubCard title="Defaults & Thresholds">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {spec.numbers.map((n) => (
              <Field key={n.key} label={`${n.label} (${n.min}–${n.max})`}>
                <input
                  type="text"
                  inputMode="decimal"
                  className={inputCls}
                  value={numberDrafts[n.key] ?? ''}
                  onChange={(e) => setNumberDrafts((prev) => ({ ...prev, [n.key]: e.target.value }))}
                  placeholder={String(n.defaultValue)}
                />
              </Field>
            ))}
            {spec.strings.map((s) => (
              <Field key={s.key} label={s.label}>
                <select
                  className={inputCls}
                  value={strings[s.key] ?? s.defaultValue}
                  onChange={(e) => setStrings((prev) => ({ ...prev, [s.key]: e.target.value }))}
                >
                  {s.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
          </div>
        </HubCard>
      )}

      {!meta.isCustomIndustryHub && (
        <HubCard title="Workspace Mode">
          <p className="text-[13.5px] text-[var(--sng-text-secondary)]">
            {meta.displayName} uses its dedicated suite ({bt === 'RESTAURANT' ? 'Tables & Kitchen KOT' : 'Fashion Retail Suite'}).
            You can switch business types anytime via the{' '}
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="text-[var(--sng-primary)] font-semibold underline cursor-pointer"
            >
              Setup Wizard
            </button>.
          </p>
        </HubCard>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          className="sng-primary-btn px-6 inline-flex items-center gap-2 cursor-pointer"
        >
          <Check size={17} /> Save &amp; Apply
        </button>
      </div>
    </div>
  );
};
