import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Barcode,
  CheckCircle2,
  Plus,
  Printer,
  RefreshCw,
  ScanLine,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import {
  BARCODE_PURPOSES,
  PAPER_LAYOUTS,
  generateBarcodeValue,
  renderLinearBarcodeSvg,
  validateBarcodeValue,
  type BarcodePurposeId,
  type BarcodeSymbology,
  type PaperLayoutId,
} from '../../utils/barcodeGenerator';
import { formatPaise, rupeesToPaise } from '../../utils/money';
import { formatMg } from '../../utils/jewellery';

const PREFS_KEY = 'sng_barcode_studio_prefs';

interface LabelConfig {
  purposeId: BarcodePurposeId;
  symbology: BarcodeSymbology;
  codeValue: string;
  title: string;
  extraLine: string;
  salePriceInr: string;
  mrpInr: string;
  skuTag: string;
  showShopName: boolean;
  showPurposeBadge: boolean;
  showCodeText: boolean;
  showSalePrice: boolean;
  showMrp: boolean;
  layoutId: PaperLayoutId;
  copies: number;
}

interface BatchQueueItem {
  id: string;
  config: Omit<LabelConfig, 'layoutId' | 'copies'>;
  normalizedCode: string;
  qty: number;
}

interface ShopPickOption {
  id: string;
  source: string;
  title: string;
  extraLine: string;
  salePriceInr: string;
  mrpInr: string;
  code: string;
  purposeId: BarcodePurposeId;
}

function loadPrefs(): Partial<LabelConfig> {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? (JSON.parse(raw) as Partial<LabelConfig>) : {};
  } catch {
    return {};
  }
}

const BarcodeGraphic: React.FC<{
  symbology: BarcodeSymbology;
  normalizedValue: string;
  compact?: boolean;
}> = ({ symbology, normalizedValue, compact }) => {
  const [qrSvg, setQrSvg] = useState('');

  useEffect(() => {
    let active = true;
    if (symbology === 'QR' && normalizedValue) {
      QRCode.toString(normalizedValue, {
        type: 'svg',
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#FFFFFF' },
      })
        .then((svg) => {
          if (active) setQrSvg(svg);
        })
        .catch(() => {
          if (active) setQrSvg('');
        });
    } else {
      setQrSvg('');
    }
    return () => {
      active = false;
    };
  }, [symbology, normalizedValue]);

  const linearSvg = useMemo(() => {
    if (symbology === 'QR' || !normalizedValue) return '';
    return renderLinearBarcodeSvg(symbology, normalizedValue, compact ? 34 : 46);
  }, [symbology, normalizedValue, compact]);

  if (symbology === 'QR') {
    return (
      <div
        className={`${compact ? 'w-[48px] h-[48px]' : 'w-[76px] h-[76px]'} mx-auto`}
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />
    );
  }
  return (
    <div
      className={`w-full ${compact ? 'h-[30px]' : 'h-[48px]'}`}
      dangerouslySetInnerHTML={{ __html: linearSvg }}
    />
  );
};

const LabelCardPreview: React.FC<{
  shopName: string;
  config: Omit<LabelConfig, 'layoutId' | 'copies'>;
  normalizedCode: string;
  compact?: boolean;
}> = ({ shopName, config, normalizedCode, compact }) => {
  const purpose = BARCODE_PURPOSES.find((p) => p.id === config.purposeId) || BARCODE_PURPOSES[0];
  const salePaise = rupeesToPaise(config.salePriceInr);
  const mrpPaise = rupeesToPaise(config.mrpInr);

  return (
    <div
      className={`bg-white text-black border border-[#D4D4D8] rounded-[4px] flex flex-col justify-between overflow-hidden ${
        compact ? 'p-1.5 text-[9px] leading-tight' : 'p-3 text-[11px] leading-snug'
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        {config.showShopName && (
          <span className="font-semibold truncate text-[#09090B]">{shopName}</span>
        )}
        {config.showPurposeBadge && (
          <span className="px-1 py-0.25 border border-black/30 rounded text-[8px] font-mono-code font-semibold shrink-0">
            {purpose.badge}
          </span>
        )}
      </div>

      <div className="my-0.5">
        <div className={`font-semibold truncate ${compact ? 'text-[10px]' : 'text-[13px]'}`}>
          {config.title || 'Untitled Label'}
        </div>
        {config.extraLine && (
          <div className="text-[#52525B] truncate text-[9.5px]">{config.extraLine}</div>
        )}
      </div>

      <div className="my-1">
        <BarcodeGraphic
          symbology={config.symbology}
          normalizedValue={normalizedCode}
          compact={compact}
        />
        {config.showCodeText && (
          <div className="text-center font-mono-code text-[9px] tracking-[0.06em] mt-0.5 truncate">
            {normalizedCode}
            {config.skuTag ? ` · ${config.skuTag}` : ''}
          </div>
        )}
      </div>

      {(config.showSalePrice || config.showMrp) && (salePaise > 0 || mrpPaise > 0) && (
        <div className="flex items-baseline justify-between gap-2 pt-0.5 border-t border-black/15 tabular-nums">
          {config.showSalePrice && salePaise > 0 && (
            <span className={`font-bold ${compact ? 'text-[10.5px]' : 'text-[13px]'}`}>
              {formatPaise(salePaise)}
            </span>
          )}
          {config.showMrp && mrpPaise > 0 && (
            <span className="text-[9.5px] text-[#52525B] line-through">
              MRP {formatPaise(mrpPaise)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export const BarcodeStudioPage: React.FC = () => {
  const { state } = useSng();
  const [searchParams] = useSearchParams();

  const saved = useMemo(() => loadPrefs(), []);
  const defaultPurpose =
    BARCODE_PURPOSES.find((p) => p.id === saved.purposeId) || BARCODE_PURPOSES[0];

  const [config, setConfig] = useState<LabelConfig>(() => ({
    purposeId: defaultPurpose.id,
    symbology: saved.symbology || defaultPurpose.defaultSymbology,
    codeValue: generateBarcodeValue(
      saved.symbology || defaultPurpose.defaultSymbology,
      defaultPurpose
    ),
    title: state.items[0]?.name || 'Sample Retail Product',
    extraLine: state.items[0]?.unit ? `Unit: ${state.items[0].unit}` : '',
    salePriceInr: state.items[0] ? String((state.items[0].pricePaise / 100).toFixed(2)) : '120.00',
    mrpInr: state.items[0]?.mrpPaise ? String((state.items[0].mrpPaise / 100).toFixed(2)) : '150.00',
    skuTag: state.items[0]?.itemCode || '',
    showShopName: saved.showShopName ?? defaultPurpose.defaults.showShopName,
    showPurposeBadge: saved.showPurposeBadge ?? defaultPurpose.defaults.showPurposeBadge,
    showCodeText: saved.showCodeText ?? defaultPurpose.defaults.showCodeText,
    showSalePrice: saved.showSalePrice ?? defaultPurpose.defaults.showSalePrice,
    showMrp: saved.showMrp ?? defaultPurpose.defaults.showMrp,
    layoutId: saved.layoutId || '50x25',
    copies: saved.copies || 1,
  }));

  const [shopQuery, setShopQuery] = useState('');
  const [simpleMode, setSimpleMode] = useState(true);
  const [batchQueue, setBatchQueue] = useState<BatchQueueItem[]>([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState<'IDLE' | 'MATCH' | 'UNKNOWN'>('IDLE');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  // Persist user preferences in localStorage (sng_barcode_studio_prefs)
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          purposeId: config.purposeId,
          symbology: config.symbology,
          layoutId: config.layoutId,
          copies: config.copies,
          showShopName: config.showShopName,
          showPurposeBadge: config.showPurposeBadge,
          showCodeText: config.showCodeText,
          showSalePrice: config.showSalePrice,
          showMrp: config.showMrp,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    config.purposeId,
    config.symbology,
    config.layoutId,
    config.copies,
    config.showShopName,
    config.showPurposeBadge,
    config.showCodeText,
    config.showSalePrice,
    config.showMrp,
  ]);

  // Build searchable shop data picker (items, batches, jewellery, footwear, gym members)
  const shopOptions = useMemo<ShopPickOption[]>(() => {
    const out: ShopPickOption[] = [];
    for (const item of state.items) {
      out.push({
        id: `item-${item.id}`,
        source: 'Item',
        title: item.name,
        extraLine: item.unit ? `Pack: ${item.unit}` : '',
        salePriceInr: (item.pricePaise / 100).toFixed(2),
        mrpInr: item.mrpPaise ? (item.mrpPaise / 100).toFixed(2) : '',
        code: item.barcode || item.itemCode || `PRD-${item.id.slice(0, 6).toUpperCase()}`,
        purposeId: 'PRODUCT',
      });
    }
    for (const b of state.industryData.gsBatches) {
      const exp = new Date(b.expiryDateMillis).toLocaleDateString('en-IN', {
        month: '2-digit',
        year: 'numeric',
      });
      const matchedItem = state.items.find((i) => i.name.toLowerCase() === b.itemName.toLowerCase());
      out.push({
        id: `batch-${b.id}`,
        source: 'Batch',
        title: b.itemName,
        extraLine: `Exp ${exp} · Batch ${b.batchNo}`,
        salePriceInr: matchedItem ? (matchedItem.pricePaise / 100).toFixed(2) : '',
        mrpInr: matchedItem?.mrpPaise ? (matchedItem.mrpPaise / 100).toFixed(2) : '',
        code: `BTH-${b.batchNo}`,
        purposeId: 'BATCH',
      });
    }
    for (const j of state.industryData.jewelItems) {
      out.push({
        id: `jwl-${j.id}`,
        source: 'Jewellery',
        title: j.name,
        extraLine: `${j.purity} · Net ${formatMg(j.netWeightMg)}${j.huidNumber ? ` · ${j.huidNumber}` : ''}`,
        salePriceInr: '',
        mrpInr: '',
        code: j.barcode || j.sku || `JWL-${j.id.slice(0, 6).toUpperCase()}`,
        purposeId: 'JEWELLERY',
      });
    }
    for (const fw of state.industryData.fwVariants) {
      const prod = state.industryData.fwProducts.find((p) => p.id === fw.productId);
      out.push({
        id: `fw-${fw.id}`,
        source: 'Footwear',
        title: prod ? `${prod.brand} ${prod.modelName}` : fw.barcode || `Size ${fw.sizeLabel}`,
        extraLine: `Size ${fw.sizeLabel} · ${fw.colour}`,
        salePriceInr: prod?.salePaise ? (prod.salePaise / 100).toFixed(2) : '',
        mrpInr: prod?.mrpPaise ? (prod.mrpPaise / 100).toFixed(2) : '',
        code: fw.barcode || `VAR-${fw.sizeLabel}-${fw.colour.slice(0, 3).toUpperCase()}`,
        purposeId: 'VARIANT',
      });
    }
    for (const m of state.industryData.gymMembers) {
      const validTill = new Date(m.endDateMillis).toLocaleDateString('en-IN');
      out.push({
        id: `mem-${m.id}`,
        source: 'Member',
        title: m.name,
        extraLine: `${m.planName} · Valid till ${validTill}`,
        salePriceInr: '',
        mrpInr: '',
        code: `MEM-${m.memberCode || m.id.slice(0, 6).toUpperCase()}`,
        purposeId: 'MEMBER',
      });
    }
    return out;
  }, [state.items, state.industryData]);

  // Pre-fill if navigated with ?item=<id>
  useEffect(() => {
    const itemId = searchParams.get('item');
    if (!itemId) return;
    const opt = shopOptions.find((o) => o.id === `item-${itemId}`);
    if (opt) applyShopOption(opt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const activePurpose =
    BARCODE_PURPOSES.find((p) => p.id === config.purposeId) || BARCODE_PURPOSES[0];
  const activeLayout =
    PAPER_LAYOUTS.find((l) => l.id === config.layoutId) || PAPER_LAYOUTS[0];

  const validation = useMemo(
    () => validateBarcodeValue(config.symbology, config.codeValue),
    [config.symbology, config.codeValue]
  );

  const selectPurpose = (purposeId: BarcodePurposeId) => {
    const preset = BARCODE_PURPOSES.find((p) => p.id === purposeId) || BARCODE_PURPOSES[0];
    setConfig((prev) => ({
      ...prev,
      purposeId,
      symbology: preset.defaultSymbology,
      codeValue: generateBarcodeValue(preset.defaultSymbology, preset),
      ...preset.defaults,
    }));
  };

  const applyShopOption = (opt: ShopPickOption) => {
    const preset = BARCODE_PURPOSES.find((p) => p.id === opt.purposeId) || BARCODE_PURPOSES[0];
    setConfig((prev) => ({
      ...prev,
      purposeId: opt.purposeId,
      symbology: preset.defaultSymbology,
      codeValue: opt.code,
      title: opt.title,
      extraLine: opt.extraLine,
      salePriceInr: opt.salePriceInr,
      mrpInr: opt.mrpInr,
      skuTag: opt.code,
      ...preset.defaults,
    }));
    setShopQuery('');
  };

  const filteredShopOptions = useMemo(() => {
    const q = shopQuery.trim().toLowerCase();
    if (!q) return shopOptions.slice(0, 5);
    return shopOptions
      .filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.code.toLowerCase().includes(q) ||
          o.source.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [shopOptions, shopQuery]);

  const addToBatchQueue = () => {
    if (!validation.valid) return;
    const { layoutId: _l, copies, ...rest } = config;
    setBatchQueue((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        config: rest,
        normalizedCode: validation.normalized,
        qty: Math.max(1, Math.min(100, copies)),
      },
    ]);
    showToast(`Added ${copies} × "${config.title || validation.normalized}" to print queue`);
  };

  const handleCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const imported: BatchQueueItem[] = [];
      for (let i = 0; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim());
        if (i === 0 && cols[0]?.toLowerCase() === 'title') continue;
        const [title, code, salePrice, mrp, qtyStr] = cols;
        if (!title) continue;
        const val = code || generateBarcodeValue('CODE128', BARCODE_PURPOSES[0]);
        const check = validateBarcodeValue('CODE128', val);
        if (!check.valid) continue;
        imported.push({
          id: `csv-${Date.now()}-${i}`,
          normalizedCode: check.normalized,
          qty: Math.max(1, Math.min(100, Number(qtyStr) || 1)),
          config: {
            purposeId: 'PRODUCT',
            symbology: 'CODE128',
            codeValue: check.normalized,
            title,
            extraLine: '',
            salePriceInr: salePrice || '',
            mrpInr: mrp || '',
            skuTag: check.normalized,
            showShopName: true,
            showPurposeBadge: true,
            showCodeText: true,
            showSalePrice: !!salePrice,
            showMrp: !!mrp,
          },
        });
      }
      if (imported.length > 0) {
        setBatchQueue((prev) => [...prev, ...imported]);
        showToast(`Imported ${imported.length} label rows from CSV`);
      } else {
        showToast('No valid rows found (expected: title,code,price,mrp,qty)');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Expand either the batch queue (if non-empty) or current label x copies for printing
  const printLabels = useMemo(() => {
    const out: { key: string; config: Omit<LabelConfig, 'layoutId' | 'copies'>; normalizedCode: string }[] = [];
    if (batchQueue.length > 0) {
      for (const item of batchQueue) {
        for (let i = 0; i < item.qty; i++) {
          out.push({
            key: `${item.id}-${i}`,
            config: item.config,
            normalizedCode: item.normalizedCode,
          });
        }
      }
    } else if (validation.valid) {
      const { layoutId: _l, copies, ...rest } = config;
      const count = Math.max(1, Math.min(100, copies));
      for (let i = 0; i < count; i++) {
        out.push({ key: `single-${i}`, config: rest, normalizedCode: validation.normalized });
      }
    }
    return out;
  }, [batchQueue, config, validation]);

  const a4Pages = useMemo(() => {
    const pages: typeof printLabels[] = [];
    for (let i = 0; i < printLabels.length; i += 24) {
      pages.push(printLabels.slice(i, i + 24));
    }
    return pages;
  }, [printLabels]);

  const handlePrintPdf = () => {
    if (printLabels.length === 0) return;
    const styleId = 'sng-barcode-dynamic-page';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@media print { @page { size: ${activeLayout.pageCss}; margin: ${
      config.layoutId === 'A4_24' ? '8mm' : '0mm'
    }; } }`;
    document.body.classList.add('sng-printing-labels');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('sng-printing-labels');
    }, 300);
  };

  const handleThermalPrint = () => {
    showToast(`Sending ${printLabels.length} label(s) to ${activeLayout.label} via thermal print...`);
    handlePrintPdf();
  };

  const handleScannerTestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanInput.trim().toLowerCase();
    if (!q) return;
    const knownCodes = new Set<string>([
      validation.normalized.toLowerCase(),
      ...batchQueue.map((b) => b.normalizedCode.toLowerCase()),
      ...state.items.map((i) => i.barcode.toLowerCase()).filter(Boolean),
      ...state.items.map((i) => i.itemCode.toLowerCase()).filter(Boolean),
    ]);
    setScanResult(knownCodes.has(q) ? 'MATCH' : 'UNKNOWN');
    setScanInput('');
  };

  return (
    <div className="space-y-5 sng-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Barcode &amp; Label Studio
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Configure, validate, preview crisp SVG barcodes, and print thermal rolls or A4 sheets
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12px] font-medium">
            <button
              type="button"
              onClick={() => setSimpleMode(true)}
              className={`px-2.5 py-1 rounded-[5px] cursor-pointer ${
                simpleMode
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]'
                  : 'text-[var(--text-secondary)] border border-transparent'
              }`}
            >
              Quick Print (1-2-3)
            </button>
            <button
              type="button"
              onClick={() => setSimpleMode(false)}
              className={`px-2.5 py-1 rounded-[5px] cursor-pointer ${
                !simpleMode
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]'
                  : 'text-[var(--text-secondary)] border border-transparent'
              }`}
            >
              Full Studio
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setScanResult('IDLE');
              setScanInput('');
              setScannerOpen(true);
            }}
            className="h-[34px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ScanLine size={14} /> Scanner Test
          </button>
          <button
            type="button"
            onClick={handleThermalPrint}
            disabled={printLabels.length === 0}
            className="h-[34px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={14} /> Thermal Print
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            disabled={printLabels.length === 0}
            className="h-[34px] px-3.5 rounded-[6px] bg-[var(--accent)] text-white disabled:opacity-50 text-[13px] font-medium hover:opacity-92 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={14} /> Print / Save PDF ({printLabels.length})
          </button>
        </div>
      </div>

      {/* 2-Column Workbench: Left Config (440px) | Right Live SVG Preview & Batch Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-5 items-start">
        {/* LEFT PANEL: Label Config (Simple 1-2-3 Mode or Full Studio) */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] divide-y divide-[var(--border-default)]">
          {/* Step 1: Purpose (Full Studio only) */}
          {!simpleMode && (
          <div className="p-4 space-y-2.5">
            <div className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
              1. What is this barcode for?
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {BARCODE_PURPOSES.map((p) => {
                const active = config.purposeId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectPurpose(p.id)}
                    className={`px-2.5 py-2 rounded-[6px] border text-left text-[12.5px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="truncate">{p.label}</div>
                    <div className="text-[10.5px] font-mono-code opacity-75">
                      {p.prefix} · {p.defaultSymbology}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          )}

          {/* Pick from Shop Data */}
          <div className="p-4 space-y-2">
            <div className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
              {simpleMode ? '1. Pick Item from Shop' : '2. Pick from Shop Data'}
            </div>
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                data-search-input="true"
                value={shopQuery}
                onChange={(e) => setShopQuery(e.target.value)}
                placeholder="Search items, batches, jewellery, footwear, members..."
                className="w-full h-[34px] pl-8 pr-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
              />
            </div>
            {filteredShopOptions.length > 0 && (
              <div className="max-h-[132px] overflow-y-auto border border-[var(--border-default)] rounded-[6px] divide-y divide-[var(--border-default)]">
                {filteredShopOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => applyShopOption(opt)}
                    className="w-full px-2.5 py-1.5 text-left hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 text-[12.5px] cursor-pointer"
                  >
                    <span className="truncate font-medium text-[var(--text-primary)]">{opt.title}</span>
                    <span className="text-[11px] font-mono-code text-[var(--text-muted)] shrink-0">
                      {opt.source}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Step 3: Symbology & Code Value (Full Studio only; Quick mode auto-generates Code 128) */}
          {!simpleMode && (
          <div className="p-4 space-y-2.5">
            <div className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
              3. Symbology &amp; Code Value
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(['CODE128', 'EAN13', 'CODE39', 'QR'] as const).map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      symbology: sym,
                      codeValue: generateBarcodeValue(sym, activePurpose),
                    }))
                  }
                  className={`h-[32px] rounded-[6px] border text-[12px] font-mono-code font-medium cursor-pointer ${
                    config.symbology === sym
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {sym === 'CODE128' ? 'Code 128' : sym === 'EAN13' ? 'EAN-13' : sym === 'CODE39' ? 'Code 39' : 'QR'}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={config.codeValue}
                onChange={(e) => setConfig((prev) => ({ ...prev, codeValue: e.target.value }))}
                placeholder="Barcode value"
                className={`flex-1 h-[36px] px-2.5 rounded-[6px] border bg-[var(--bg-surface)] text-[13px] font-mono-code outline-none ${
                  validation.valid
                    ? 'border-[var(--border-default)] focus:border-[var(--accent)]'
                    : 'border-[var(--status-danger)]'
                }`}
              />
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    codeValue: generateBarcodeValue(prev.symbology, activePurpose),
                  }))
                }
                className="h-[36px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] text-[12.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw size={13} /> New
              </button>
            </div>
            {!validation.valid && validation.error && (
              <div className="text-[12px] text-[var(--status-danger)]">{validation.error}</div>
            )}
            {validation.valid && config.symbology === 'EAN13' && config.codeValue.trim().length === 12 && (
              <div className="text-[11.5px] text-[var(--status-positive)] font-mono-code">
                Auto check digit applied → {validation.normalized}
              </div>
            )}
          </div>
          )}

          {/* Step 4: Fields & Visibility Toggles */}
          <div className="p-4 space-y-2.5">
            <div className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
              {simpleMode ? '2. Item Name, Price & Barcode' : '4. Label Fields & Visibility'}
            </div>
            <input
              value={config.title}
              onChange={(e) => setConfig((p) => ({ ...p, title: e.target.value }))}
              placeholder="Label title"
              className="w-full h-[34px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
            />
            <input
              value={config.extraLine}
              onChange={(e) => setConfig((p) => ({ ...p, extraLine: e.target.value }))}
              placeholder={activePurpose.hint}
              className="w-full h-[34px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                value={config.salePriceInr}
                onChange={(e) => setConfig((p) => ({ ...p, salePriceInr: e.target.value }))}
                placeholder="Sale ₹"
                className="h-[34px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] tabular-nums outline-none focus:border-[var(--accent)]"
              />
              <input
                value={config.mrpInr}
                onChange={(e) => setConfig((p) => ({ ...p, mrpInr: e.target.value }))}
                placeholder="MRP ₹"
                className="h-[34px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] tabular-nums outline-none focus:border-[var(--accent)]"
              />
              <input
                value={config.skuTag}
                onChange={(e) => setConfig((p) => ({ ...p, skuTag: e.target.value }))}
                placeholder="SKU / Tag"
                className="h-[34px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] font-mono-code outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-[12px] text-[var(--text-secondary)]">
              {(
                [
                  ['showShopName', 'Shop name'],
                  ['showPurposeBadge', 'Purpose badge'],
                  ['showCodeText', 'Code text'],
                  ['showSalePrice', 'Sale price'],
                  ['showMrp', 'MRP'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config[key]}
                    onChange={(e) => setConfig((p) => ({ ...p, [key]: e.target.checked }))}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          {/* Step 5: Paper Layout & Copies */}
          <div className="p-4 space-y-2.5">
            <div className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
              {simpleMode ? '3. Printer Size, Copies & Print' : '5. Paper Layout & Copies'}
            </div>
            <div className="grid grid-cols-[1fr_92px] gap-2">
              <select
                value={config.layoutId}
                onChange={(e) => setConfig((p) => ({ ...p, layoutId: e.target.value as PaperLayoutId }))}
                className="h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
              >
                {PAPER_LAYOUTS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={100}
                value={config.copies}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    copies: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                  }))
                }
                aria-label="Copies"
                className="h-[36px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] tabular-nums outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button
              type="button"
              onClick={addToBatchQueue}
              disabled={!validation.valid}
              className="w-full h-[34px] rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] disabled:opacity-50 text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Add to Batch Print Queue
            </button>
          </div>
        </div>

        {/* RIGHT PANEL: Live SVG Preview & Batch Queue */}
        <div className="space-y-5">
          {/* Live SVG Preview */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Barcode size={15} className="text-[var(--text-secondary)]" />
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                  Live SVG Preview · {activeLayout.label}
                </h2>
              </div>
              <span className="text-[11.5px] font-mono-code text-[var(--text-muted)]">
                {activeLayout.widthMm}×{activeLayout.heightMm} mm
              </span>
            </div>
            <div className="p-8 bg-[var(--bg-subtle)] flex items-center justify-center">
              {validation.valid ? (
                <div style={{ width: `${Math.min(340, activeLayout.widthMm * 5.2)}px` }}>
                  <LabelCardPreview
                    shopName={state.shop.name}
                    config={config}
                    normalizedCode={validation.normalized}
                  />
                </div>
              ) : (
                <div className="text-[13px] text-[var(--status-danger)]">
                  Fix barcode value to preview SVG.
                </div>
              )}
            </div>
          </section>

          {/* Batch Print Queue */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
                Batch Print Queue ({batchQueue.reduce((s, b) => s + b.qty, 0)} labels)
              </h2>
              <div className="flex items-center gap-2">
                <label className="h-[28px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer">
                  <Upload size={12} /> Import CSV
                  <input type="file" accept=".csv,text/csv" onChange={handleCsvImport} className="hidden" />
                </label>
                {batchQueue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBatchQueue([])}
                    className="h-[28px] px-2.5 rounded-[6px] border border-[var(--border-default)] text-[12px] text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            {batchQueue.length === 0 ? (
              <div className="p-5 text-[13px] text-[var(--text-muted)]">
                Queue is empty. Printing now will print <strong>{config.copies}</strong> copy(s) of the current label, or add multiple items to print together.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-default)]">
                {batchQueue.map((item) => (
                  <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-[13px]">
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--text-primary)] truncate">
                        {item.config.title}
                      </div>
                      <div className="text-[11.5px] font-mono-code text-[var(--text-muted)]">
                        {item.config.symbology} · {item.normalizedCode}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={item.qty}
                        onChange={(e) => {
                          const next = Math.max(1, Math.min(100, Number(e.target.value) || 1));
                          setBatchQueue((prev) =>
                            prev.map((q) => (q.id === item.id ? { ...q, qty: next } : q))
                          );
                        }}
                        className="w-[62px] h-[28px] px-2 rounded-[6px] border border-[var(--border-default)] text-[12.5px] tabular-nums"
                      />
                      <button
                        type="button"
                        aria-label="Remove from queue"
                        onClick={() => setBatchQueue((prev) => prev.filter((q) => q.id !== item.id))}
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Hidden Print Sheet (rendered cleanly under @media print) */}
      <div id="barcode-print-sheet" className="hidden print:block">
        {config.layoutId === 'A4_24' ? (
          a4Pages.map((page, pi) => (
            <div key={pi} className="barcode-label-a4-page">
              {page.map((lbl) => (
                <LabelCardPreview
                  key={lbl.key}
                  shopName={state.shop.name}
                  config={lbl.config}
                  normalizedCode={lbl.normalizedCode}
                  compact
                />
              ))}
            </div>
          ))
        ) : (
          printLabels.map((lbl) => (
            <div
              key={lbl.key}
              className="barcode-label-roll-item"
              style={{ width: `${activeLayout.widthMm}mm` }}
            >
              <LabelCardPreview
                shopName={state.shop.name}
                config={lbl.config}
                normalizedCode={lbl.normalizedCode}
                compact
              />
            </div>
          ))
        )}
      </div>

      {/* Scanner Test Mode Modal */}
      {scannerOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setScannerOpen(false)}
        >
          <form
            onSubmit={handleScannerTestSubmit}
            className="w-full max-w-[420px] rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] p-5 space-y-4 sng-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold">Scanner Test Mode</h3>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                className="p-1 rounded-[6px] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Scan a printed label with your USB HID barcode scanner (or type the code and press Enter).
            </p>
            <input
              autoFocus
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="Scan barcode here..."
              className="w-full h-[40px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] font-mono-code text-[14px] outline-none focus:border-[var(--accent)]"
            />
            {scanResult === 'MATCH' && (
              <div className="p-3 rounded-[6px] bg-[var(--status-positive-bg)] text-[var(--status-positive)] flex items-center gap-2 text-[13px] font-medium">
                <CheckCircle2 size={16} /> Matched! Label scans cleanly against shop data.
              </div>
            )}
            {scanResult === 'UNKNOWN' && (
              <div className="p-3 rounded-[6px] bg-[var(--status-danger-bg)] text-[var(--status-danger)] flex items-center gap-2 text-[13px] font-medium">
                <XCircle size={16} /> Unknown barcode — not found in current label or catalog.
              </div>
            )}
          </form>
        </div>
      )}

      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 px-3.5 py-2.5 rounded-[8px] bg-[var(--text-primary)] text-[var(--bg-surface)] text-[13px] font-medium sng-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
};
