import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, Upload, Database, Sliders, MessageSquare } from 'lucide-react';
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
import { nowMs } from '../../domain/money';
import { useUiStore, type LanguageCode, type TableDensity, type ThemeMode } from '../../store/uiStore';
import { Badge, Button, Input, PageHeader, Panel, Select } from '../../components/ui';

export function SettingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const density = useUiStore((s) => s.density);
  const setDensity = useUiStore((s) => s.setDensity);
  const language = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);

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

  const [tab, setTab] = useState<'PROFILE' | 'BILLING' | 'INDUSTRY' | 'APPEARANCE' | 'BACKUP' | 'FEEDBACK'>('PROFILE');

  // Raw string drafts for numeric industry settings (PRD Rule: parse/clamp only on Save!)
  const [configDrafts, setConfigDrafts] = useState<Record<string, string | boolean>>({});
  const [tableCounts, setTableCounts] = useState<Array<{ name: string; count: number }>>([]);
  const [feedbackSubject, setFeedbackSubject] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');

  useEffect(() => {
    if (!shop) return;
    const fields = getIndustryConfigFields(shop.businessType);
    const next: Record<string, string | boolean> = {};
    for (const f of fields) {
      const val = industrySettings?.config?.[f.key] ?? f.defaultValue;
      next[f.key] = f.type === 'boolean' ? Boolean(val) : String(val);
    }
    setConfigDrafts(next);
  }, [shop?.businessType, industrySettings]);

  useEffect(() => {
    if (tab !== 'BACKUP') return;
    Promise.all(db.tables.map(async (t) => ({ name: t.name, count: await t.count() }))).then(
      setTableCounts
    );
  }, [tab]);

  if (!shop) return null;

  const updateShop = async (patch: Record<string, unknown>) => {
    await db.shops.update(DEFAULT_SHOP_ID, { ...patch, updatedAt: nowMs() });
  };

  const saveIndustryConfig = async () => {
    const fields = getIndustryConfigFields(shop.businessType);
    const parsed: Record<string, boolean | number | string> = {};
    for (const f of fields) {
      const raw = configDrafts[f.key];
      if (f.type === 'boolean') {
        parsed[f.key] = Boolean(raw);
      } else if (f.type === 'number') {
        let num = Number(raw);
        if (!Number.isFinite(num)) num = Number(f.defaultValue);
        if (f.min != null) num = Math.max(f.min, num);
        if (f.max != null) num = Math.min(f.max, num);
        parsed[f.key] = num;
      } else {
        parsed[f.key] = String(raw ?? f.defaultValue);
      }
    }

    const meta = getBusinessTypeMeta(shop.businessType);
    if (industrySettings) {
      await db.industry_settings.update(industrySettings.id, {
        config: parsed,
        updatedAt: nowMs(),
      });
    } else {
      await db.industry_settings.add({
        ...baseMeta(),
        businessType: shop.businessType,
        gstEnabled: shop.isGstRegistered,
        defaultTaxRateBps: meta.defaultGstBps,
        invoiceSeries: meta.invoiceSeries,
        allowNegativeStock: shop.allowNegativeStock,
        autoPrintReceipt: shop.autoPrintOnSave,
        config: parsed,
      });
    }
    pushToast({ message: `${meta.shortName} configuration saved.` });
  };

  const handleExportJson = async () => {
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

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importFullDatabaseJson(text);
      pushToast({ message: `Restored ${res.rowsRestored} rows across ${res.tablesRestored} tables.` });
    } catch (err) {
      pushToast({
        message: err instanceof Error ? err.message : 'Restore failed.',
        tone: 'danger',
      });
    }
  };

  const submitFeedback = async () => {
    if (!feedbackSubject.trim() || !feedbackMessage.trim()) return;
    await db.feedback_tickets.add({
      ...baseMeta(),
      subject: feedbackSubject.trim(),
      message: feedbackMessage.trim(),
      contactPhone: shop.phone,
      status: 'SAVED_LOCALLY',
    });
    setFeedbackSubject('');
    setFeedbackMessage('');
    pushToast({ message: 'Feedback ticket saved locally.' });
  };

  const bizMeta = getBusinessTypeMeta(shop.businessType);
  const configFields = getIndustryConfigFields(shop.businessType);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Shop profile, billing rules, industry modules, appearance, and local backups."
      />

      <div className="flex items-center gap-2 border-b border-[var(--border-default)] overflow-x-auto">
        {(
          [
            ['PROFILE', 'Shop Profile'],
            ['BILLING', 'Billing & GST'],
            ['INDUSTRY', `${bizMeta.shortName} Config`],
            ['APPEARANCE', 'Appearance & Language'],
            ['BACKUP', 'Backup & Diagnostics'],
            ['FEEDBACK', 'Help & Feedback'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-2 text-[13.5px] font-medium border-b-2 -mb-px whitespace-nowrap cursor-pointer ${
              tab === k
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'PROFILE' && (
        <Panel className="p-5 max-w-2xl space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Shop Name"
              value={shop.name}
              onChange={(e) => updateShop({ name: e.target.value })}
            />
            <Select
              label="Active Business Type"
              value={shop.businessType}
              onChange={(e) =>
                updateShop({ businessType: e.target.value as BusinessTypeCode })
              }
            >
              {BUSINESS_TYPE_LIST.map((bt) => (
                <option key={bt.code} value={bt.code}>
                  {bt.displayName}
                </option>
              ))}
            </Select>
            <Input
              label="Owner Name"
              value={shop.ownerName}
              onChange={(e) => updateShop({ ownerName: e.target.value })}
            />
            <Input
              label="Phone"
              value={shop.phone}
              onChange={(e) => updateShop({ phone: e.target.value })}
            />
            <Input
              label="UPI ID (for Invoice QR)"
              placeholder="shop@upi"
              value={shop.upiId}
              onChange={(e) => updateShop({ upiId: e.target.value })}
            />
            <Input
              label="GSTIN"
              value={shop.gstin}
              onChange={(e) => updateShop({ gstin: e.target.value.toUpperCase() })}
              className="font-mono-code"
            />
            <div className="sm:col-span-2">
              <Input
                label="Address"
                value={shop.address}
                onChange={(e) => updateShop({ address: e.target.value })}
              />
            </div>
          </div>
        </Panel>
      )}

      {tab === 'BILLING' && (
        <Panel className="p-5 max-w-2xl space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shop.isGstRegistered}
                onChange={(e) => updateShop({ isGstRegistered: e.target.checked })}
              />
              GST Registered
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shop.defaultTaxInclusive}
                onChange={(e) => updateShop({ defaultTaxInclusive: e.target.checked })}
              />
              Prices include GST by default
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shop.allowNegativeStock}
                onChange={(e) => updateShop({ allowNegativeStock: e.target.checked })}
              />
              Allow negative stock on billing
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shop.roundOffEnabled}
                onChange={(e) => updateShop({ roundOffEnabled: e.target.checked })}
              />
              Auto round-off to nearest ₹1
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shop.autoPrintOnSave}
                onChange={(e) => updateShop({ autoPrintOnSave: e.target.checked })}
              />
              Auto-print receipt on bill save
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shop.loyaltyEnabled}
                onChange={(e) => updateShop({ loyaltyEnabled: e.target.checked })}
              />
              Enable loyalty points
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Financial Year"
              value={shop.financialYear}
              onChange={(e) => updateShop({ financialYear: e.target.value })}
            />
            <Input
              label="Day Cut-Off Time"
              value={shop.dayCutoffTime}
              onChange={(e) => updateShop({ dayCutoffTime: e.target.value })}
            />
          </div>
        </Panel>
      )}

      {tab === 'INDUSTRY' && (
        <Panel className="p-5 max-w-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[14px] font-semibold">{bizMeta.displayName} Settings</div>
              <div className="text-[12px] text-[var(--text-secondary)]">
                Invoice series: <code className="font-mono-code">{bizMeta.invoiceSeries}</code> · Default GST: {bizMeta.defaultGstBps / 100}%
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={saveIndustryConfig}>
              <Sliders size={13} /> Save Config
            </Button>
          </div>

          {configFields.length === 0 ? (
            <div className="text-[13px] text-[var(--text-muted)]">
              This business type uses the core POS and Floor/Catalogue settings directly.
            </div>
          ) : (
            <div className="space-y-3">
              {configFields.map((f) =>
                f.type === 'boolean' ? (
                  <label key={f.key} className="flex items-center gap-2 text-[13px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(configDrafts[f.key])}
                      onChange={(e) =>
                        setConfigDrafts((prev) => ({ ...prev, [f.key]: e.target.checked }))
                      }
                    />
                    {f.label}
                  </label>
                ) : f.type === 'select' ? (
                  <Select
                    key={f.key}
                    label={f.label}
                    value={String(configDrafts[f.key] ?? f.defaultValue)}
                    onChange={(e) =>
                      setConfigDrafts((prev) => ({ ...prev, [f.key]: e.target.value }))
                    }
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
                    value={String(configDrafts[f.key] ?? '')}
                    onChange={(e) =>
                      setConfigDrafts((prev) => ({ ...prev, [f.key]: e.target.value }))
                    }
                    helper={
                      f.min != null && f.max != null ? `Range: ${f.min}–${f.max}` : undefined
                    }
                  />
                )
              )}
            </div>
          )}
        </Panel>
      )}

      {tab === 'APPEARANCE' && (
        <Panel className="p-5 max-w-2xl space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Theme"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
            >
              <option value="light">Light (Default)</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </Select>
            <Select
              label="Table Row Density"
              value={density}
              onChange={(e) => setDensity(e.target.value as TableDensity)}
            >
              <option value="comfortable">Comfortable (44px)</option>
              <option value="compact">Compact (36px)</option>
            </Select>
            <Select
              label="Language (11 Supported)"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.name})
                </option>
              ))}
            </Select>
          </div>
          <label className="flex items-center gap-2 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={shop.voiceFeedbackEnabled}
              onChange={(e) => updateShop({ voiceFeedbackEnabled: e.target.checked })}
            />
            Enable browser speech confirmation on checkout (off by default)
          </label>
        </Panel>
      )}

      {tab === 'BACKUP' && (
        <div className="space-y-4 max-w-3xl">
          <Panel className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[14px] font-semibold">Full Local Database Backup</div>
                <div className="text-[12.5px] text-[var(--text-secondary)]">
                  IndexedDB schema <code className="font-mono-code">sng_pos_v11</code> · {db.tables.length} tables stored locally.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="primary" size="sm" onClick={handleExportJson}>
                  <Download size={14} /> Export JSON Backup
                </Button>
                <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12.5px] font-medium cursor-pointer">
                  <Upload size={14} /> Restore JSON
                  <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-default)] flex items-center justify-between">
              <div>
                <div className="text-[13px] font-medium">Optional Demo Sample Data</div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  Load sample items, 1 customer, 1 supplier, 1 barcode, and 3 restaurant tables for testing.
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await loadDemoSample();
                  pushToast({ message: 'Demo sample data loaded.' });
                }}
              >
                <Database size={14} /> Load demo sample
              </Button>
            </div>
          </Panel>

          <Panel className="p-4">
            <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] mb-3">
              Diagnostics — Active Table Row Counts ({tableCounts.length} tables)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tableCounts
                .filter((t) => t.count > 0)
                .map((t) => (
                  <Badge key={t.name}>
                    {t.name}: {t.count}
                  </Badge>
                ))}
            </div>
          </Panel>
        </div>
      )}

      {tab === 'FEEDBACK' && (
        <Panel className="p-5 max-w-xl space-y-3">
          <div className="text-[14px] font-semibold flex items-center gap-2">
            <MessageSquare size={16} /> Submit Feedback Ticket
          </div>
          <Input
            label="Subject"
            placeholder="Feature request or issue"
            value={feedbackSubject}
            onChange={(e) => setFeedbackSubject(e.target.value)}
          />
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-medium text-[var(--text-secondary)]">Message</label>
            <textarea
              rows={4}
              value={feedbackMessage}
              onChange={(e) => setFeedbackMessage(e.target.value)}
              className="p-2.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[13.5px] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <Button variant="primary" onClick={submitFeedback}>
            Save Ticket
          </Button>
        </Panel>
      )}
    </div>
  );
}
