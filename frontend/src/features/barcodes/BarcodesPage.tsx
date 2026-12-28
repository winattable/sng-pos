import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import QRCode from 'qrcode';
import {
  Barcode as BarcodeIcon,
  Plus,
  Printer,
  Edit3,
  Trash2,
  ScanLine,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Layers,
  PackagePlus,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID, baseMeta } from '../../db/database';
import { addStockFromBarcodePrint, ensureItemForBarcode } from '../../db/repositories';
import type { SavedBarcode } from '../../db/types';
import { isStockableBarcodePurpose } from '../../domain/inventory';
import {
  BARCODE_PURPOSES,
  PAPER_LAYOUTS,
  evaluateThermalScannability,
  generateCodeForPurpose,
  getPurposePreset,
  render1DBarcodeSvg,
  validateBarcodeValue,
  type BarcodePurpose,
  type BarcodeSymbology,
  type PaperLayout,
} from '../../domain/barcode';
import { formatInr, nowMs, parseRupeesToPaise } from '../../domain/money';
import {
  buildEscPosBarcodeLabelsBytes,
  checkLocalPrintBridge,
  sendRawToLocalBridge,
} from '../../domain/escpos';
import { triggerSurfacePrint, triggerThermalRollPrint } from '../../domain/printHelper';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  FilterPill,
  HeaderActionPill,
  Input,
  Modal,
  PageHeader,
  Panel,
  SearchField,
  Select,
} from '../../components/ui';

function computeLabelDiscount(mrpPaise: number, pricePaise: number): {
  savingsPaise: number;
  percent: number;
} | null {
  if (mrpPaise > 0 && pricePaise > 0 && mrpPaise > pricePaise) {
    const savingsPaise = mrpPaise - pricePaise;
    const percent = Math.round((savingsPaise / mrpPaise) * 100);
    return { savingsPaise, percent };
  }
  return null;
}

const BARCODE_SIZE_PREFS_KEY = 'sng_barcode_size_prefs';

interface BarcodeSizePrefs {
  barcodeWidthPct: number;
  barcodeHeightPx: number;
  customWidthMm: number;
  customHeightMm: number;
  paperLayout?: PaperLayout;
}

function loadSizePrefs(): BarcodeSizePrefs {
  try {
    const raw = localStorage.getItem(BARCODE_SIZE_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<BarcodeSizePrefs>;
      return {
        barcodeWidthPct: Math.min(140, Math.max(50, Number(p.barcodeWidthPct) || 100)),
        barcodeHeightPx: Math.min(90, Math.max(22, Number(p.barcodeHeightPx) || 44)),
        customWidthMm: Math.min(100, Math.max(25, Number(p.customWidthMm) || 50)),
        customHeightMm: Math.min(80, Math.max(15, Number(p.customHeightMm) || 30)),
        paperLayout: p.paperLayout,
      };
    }
  } catch {
    // ignore
  }
  return {
    barcodeWidthPct: 100,
    barcodeHeightPx: 44,
    customWidthMm: 50,
    customHeightMm: 30,
  };
}

function saveSizePrefs(prefs: BarcodeSizePrefs) {
  try {
    localStorage.setItem(BARCODE_SIZE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

const SIZE_PRESETS: Array<{
  label: string;
  widthPct: number;
  heightPx: number;
  layout: PaperLayout;
  customW: number;
  customH: number;
}> = [
  { label: 'Small', widthPct: 75, heightPx: 30, layout: 'ROLL_38X25MM', customW: 38, customH: 25 },
  { label: 'Medium', widthPct: 100, heightPx: 44, layout: 'ROLL_50X25MM', customW: 50, customH: 25 },
  { label: 'Large', widthPct: 115, heightPx: 60, layout: 'THERMAL_58MM', customW: 58, customH: 35 },
  { label: 'XL', widthPct: 130, heightPx: 76, layout: 'THERMAL_80MM', customW: 80, customH: 40 },
];

function BarcodeGraphic({
  symbology,
  value,
  height = 46,
  widthPct = 100,
}: {
  symbology: BarcodeSymbology;
  value: string;
  height?: number;
  widthPct?: number;
}) {
  const [qrSvg, setQrSvg] = useState('');
  const clampedWidthPct = Math.min(140, Math.max(50, widthPct));
  const scaledQrSize = Math.round((height + 16) * (clampedWidthPct / 100));

  useEffect(() => {
    if (symbology !== 'QR_CODE' || !value) {
      setQrSvg('');
      return;
    }
    QRCode.toString(value, { type: 'svg', margin: 0, width: scaledQrSize + 8 })
      .then(setQrSvg)
      .catch(() => setQrSvg(''));
  }, [symbology, value, scaledQrSize]);

  if (symbology === 'QR_CODE') {
    return (
      <div
        className="inline-block"
        style={{ width: scaledQrSize, height: scaledQrSize }}
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />
    );
  }

  const svg = render1DBarcodeSvg(symbology, value, height);
  const pixelWidth = Math.round(210 * (clampedWidthPct / 100));
  return (
    <div
      className="max-w-full overflow-hidden mx-auto"
      style={{ width: `${pixelWidth}px`, maxWidth: '100%' }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function BarcodesPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const savedBarcodes =
    useLiveQuery(() => db.saved_barcodes.orderBy('createdAt').reverse().toArray()) || [];
  const items = useLiveQuery(() => db.items.orderBy('name').toArray()) || [];

  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState<BarcodePurpose | 'ALL'>('ALL');

  // Create / Edit Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<SavedBarcode | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  const [purpose, setPurpose] = useState<BarcodePurpose>('PRODUCT_ITEM');
  const [symbology, setSymbology] = useState<BarcodeSymbology>('CODE_128');
  const [codeValue, setCodeValue] = useState('');
  const [title, setTitle] = useState('');
  const [titleErr, setTitleErr] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [mrpStr, setMrpStr] = useState('');
  const [skuOrTag, setSkuOrTag] = useState('');
  const [extraLine, setExtraLine] = useState('');
  const [paperLayout, setPaperLayout] = useState<PaperLayout>('ROLL_50X25MM');
  const [linkedItemId, setLinkedItemId] = useState<string>('');
  const [saveBackToItem, setSaveBackToItem] = useState(true);
  const [showShopName, setShowShopName] = useState(true);
  const [showPurposeBadge, setShowPurposeBadge] = useState(true);
  const [showCodeText, setShowCodeText] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showMrp, setShowMrp] = useState(true);
  const [showDiscount, setShowDiscount] = useState(true);

  // Adjustable Barcode Size state (persisted in SavedBarcode + localStorage)
  const initialSize = useMemo(() => loadSizePrefs(), []);
  const [barcodeWidthPct, setBarcodeWidthPct] = useState<number>(initialSize.barcodeWidthPct);
  const [barcodeHeightPx, setBarcodeHeightPx] = useState<number>(initialSize.barcodeHeightPx);
  const [customWidthMm, setCustomWidthMm] = useState<number>(initialSize.customWidthMm);
  const [customHeightMm, setCustomHeightMm] = useState<number>(initialSize.customHeightMm);
  const [initialPrintCopies, setInitialPrintCopies] = useState<number>(1);

  // Quick Print Modal
  const [printTarget, setPrintTarget] = useState<SavedBarcode | null>(null);
  const [printLayout, setPrintLayout] = useState<PaperLayout>('ROLL_50X25MM');
  const [printWidthPct, setPrintWidthPct] = useState<number>(100);
  const [printHeightPx, setPrintHeightPx] = useState<number>(44);
  const [printCustomW, setPrintCustomW] = useState<number>(50);
  const [printCustomH, setPrintCustomH] = useState<number>(30);
  const [copies, setCopies] = useState(1);
  const [addToInventoryOnPrint, setAddToInventoryOnPrint] = useState(true);
  const [printing, setPrinting] = useState(false);
  const [bridgePrinter, setBridgePrinter] = useState<string | null>(null);

  useEffect(() => {
    checkLocalPrintBridge().then((res) => {
      if (res.available && res.printer) setBridgePrinter(res.printer);
    });
  }, []);

  const findMatchedItemForBarcode = (b: SavedBarcode | null) => {
    if (!b) return undefined;
    if (b.linkedItemId) {
      const byId = items.find((it) => it.id === b.linkedItemId);
      if (byId) return byId;
    }
    const trimmed = b.codeValue.trim();
    if (!trimmed) return undefined;
    return items.find((it) => it.isAvailable !== false && it.barcode.trim() === trimmed);
  };

  const openQuickPrint = (b: SavedBarcode, presetCopies = 1) => {
    const matched = findMatchedItemForBarcode(b);
    const prefs = loadSizePrefs();
    setPrintTarget(b);
    setPrintLayout(b.paperLayout);
    setPrintWidthPct(b.barcodeWidthPct ?? prefs.barcodeWidthPct);
    setPrintHeightPx(b.barcodeHeightPx ?? prefs.barcodeHeightPx);
    setPrintCustomW(b.customWidthMm ?? prefs.customWidthMm);
    setPrintCustomH(b.customHeightMm ?? prefs.customHeightMm);
    setCopies(Math.min(500, Math.max(1, presetCopies)));
    setAddToInventoryOnPrint(isStockableBarcodePurpose(b.purpose) || Boolean(matched));
  };

  // Batch Print Queue Drawer
  const [queueOpen, setQueueOpen] = useState(false);
  const [batchAddToInventory, setBatchAddToInventory] = useState(true);
  const [batchQueue, setBatchQueue] = useState<Array<{ barcode: SavedBarcode; copies: number }>>([]);

  // Scanner Test Modal
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState<{ matched: boolean; label: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedBarcodes.filter((b) => {
      if (purposeFilter !== 'ALL' && b.purpose !== purposeFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.codeValue.toLowerCase().includes(q) ||
        b.skuOrTag.toLowerCase().includes(q)
      );
    });
  }, [savedBarcodes, purposeFilter, search]);

  const codeValidation = useMemo(
    () => validateBarcodeValue(symbology, codeValue),
    [symbology, codeValue]
  );

  const applyPurposeDefaults = (nextPurpose: BarcodePurpose, regenerate = true) => {
    const preset = getPurposePreset(nextPurpose);
    setPurpose(nextPurpose);
    setSymbology(preset.defaultSymbology);
    setShowPrice(preset.defaultShowPrice);
    setShowMrp(preset.defaultShowMrp);
    if (regenerate) {
      setCodeValue(generateCodeForPurpose(nextPurpose, preset.defaultSymbology));
    }
  };

  const openCreate = () => {
    const prefs = loadSizePrefs();
    setEditing(null);
    setTitle('');
    setTitleErr('');
    setPriceStr('');
    setMrpStr('');
    setSkuOrTag('');
    setExtraLine('');
    setLinkedItemId('');
    setSaveBackToItem(true);
    const defaultPrinterLayout: PaperLayout =
      prefs.paperLayout ||
      (shop?.receiptPaperSize === '58MM'
        ? 'THERMAL_58MM'
        : shop?.receiptPaperSize === '80MM'
        ? 'THERMAL_80MM'
        : 'ROLL_50X25MM');
    setPaperLayout(defaultPrinterLayout);
    setBarcodeWidthPct(prefs.barcodeWidthPct);
    setBarcodeHeightPx(prefs.barcodeHeightPx);
    setCustomWidthMm(prefs.customWidthMm);
    setCustomHeightMm(prefs.customHeightMm);
    setInitialPrintCopies(1);
    setShowShopName(true);
    setShowPurposeBadge(true);
    setShowCodeText(true);
    setShowDiscount(true);
    setMoreOpen(false);
    applyPurposeDefaults('PRODUCT_ITEM', true);
    setDrawerOpen(true);
  };

  const openEdit = (b: SavedBarcode) => {
    const prefs = loadSizePrefs();
    setEditing(b);
    setPurpose(b.purpose);
    setSymbology(b.symbology);
    setCodeValue(b.codeValue);
    setTitle(b.title);
    setTitleErr('');
    setPriceStr(b.pricePaise ? (b.pricePaise / 100).toString() : '');
    setMrpStr(b.mrpPaise ? (b.mrpPaise / 100).toString() : '');
    setSkuOrTag(b.skuOrTag);
    setExtraLine(b.extraLine);
    setPaperLayout(b.paperLayout);
    setBarcodeWidthPct(b.barcodeWidthPct ?? prefs.barcodeWidthPct);
    setBarcodeHeightPx(b.barcodeHeightPx ?? prefs.barcodeHeightPx);
    setCustomWidthMm(b.customWidthMm ?? prefs.customWidthMm);
    setCustomHeightMm(b.customHeightMm ?? prefs.customHeightMm);
    setInitialPrintCopies(1);
    setLinkedItemId(b.linkedItemId || '');
    setSaveBackToItem(Boolean(b.linkedItemId));
    setShowShopName(b.showShopName);
    setShowPurposeBadge(b.showPurposeBadge);
    setShowCodeText(b.showCodeText);
    setShowPrice(b.showPrice);
    setShowMrp(b.showMrp);
    setShowDiscount(b.showDiscount !== false);
    setMoreOpen(false);
    setDrawerOpen(true);
  };

  const handlePickExistingItem = (itemId: string) => {
    setLinkedItemId(itemId);
    const it = items.find((i) => i.id === itemId);
    if (!it) return;
    setTitle(it.name);
    setTitleErr('');
    setPriceStr((it.salePricePaise / 100).toString());
    setMrpStr(it.mrpPaise ? (it.mrpPaise / 100).toString() : '');
    setSkuOrTag(it.sku);
    setExtraLine(it.unit ? `Unit: ${it.unit}` : '');
    if (it.barcode) {
      setCodeValue(it.barcode);
    } else {
      setCodeValue(generateCodeForPurpose(purpose, symbology));
    }
    setSaveBackToItem(true);
  };

  const saveBarcode = async (andPrint: boolean) => {
    if (!title.trim()) {
      setTitleErr('Enter a name for this label.');
      return;
    }
    if (!codeValidation.valid) return;

    const finalCode = codeValidation.normalized;
    const pricePaise = parseRupeesToPaise(priceStr);
    const mrpPaise = parseRupeesToPaise(mrpStr);

    let finalLinkedItemId: string | undefined = linkedItemId || undefined;
    let createdInventoryItem = false;

    if (isStockableBarcodePurpose(purpose) || Boolean(linkedItemId)) {
      const ensured = await ensureItemForBarcode({
        linkedItemId: linkedItemId || undefined,
        name: title.trim(),
        barcode: finalCode,
        pricePaise,
        mrpPaise,
        skuOrTag: skuOrTag.trim(),
        unit: 'pcs',
      });
      finalLinkedItemId = ensured.item.id;
      createdInventoryItem = ensured.created;
    }

    saveSizePrefs({
      barcodeWidthPct,
      barcodeHeightPx,
      customWidthMm,
      customHeightMm,
      paperLayout,
    });

    const payload = {
      purpose,
      symbology,
      codeValue: finalCode,
      title: title.trim(),
      skuOrTag: skuOrTag.trim(),
      extraLine: extraLine.trim(),
      pricePaise,
      mrpPaise,
      paperLayout,
      linkedItemId: finalLinkedItemId,
      showShopName,
      showPrice,
      showMrp,
      showDiscount,
      showCodeText,
      showPurposeBadge,
      barcodeWidthPct,
      barcodeHeightPx,
      customWidthMm,
      customHeightMm,
      updatedAt: nowMs(),
    };

    let savedRecord!: SavedBarcode;
    await db.transaction('rw', [db.saved_barcodes, db.items], async () => {
      if (editing) {
        await db.saved_barcodes.update(editing.id, payload);
        savedRecord = { ...editing, ...payload };
      } else {
        savedRecord = { ...baseMeta(), ...payload };
        await db.saved_barcodes.add(savedRecord);
      }

      if (finalLinkedItemId && saveBackToItem) {
        await db.items.update(finalLinkedItemId, { barcode: finalCode, updatedAt: nowMs() });
      }
    });

    setDrawerOpen(false);
    pushToast({
      message: createdInventoryItem
        ? `Saved barcode & added "${payload.title}" to inventory.`
        : `Saved barcode "${payload.title}"`,
    });
    if (andPrint) {
      openQuickPrint(savedRecord, Math.max(1, initialPrintCopies));
    }
  };

  const deleteBarcode = async (b: SavedBarcode) => {
    await db.saved_barcodes.delete(b.id);
    setBatchQueue((prev) => prev.filter((x) => x.barcode.id !== b.id));
    pushToast({
      message: `Deleted "${b.title}"`,
      undoLabel: 'Undo',
      onUndo: async () => {
        await db.saved_barcodes.put(b);
      },
    });
  };

  const executePrintLabels = async (
    entries: Array<{ barcode: SavedBarcode; copies: number }>,
    layout: PaperLayout,
    sizeOverride?: {
      widthPct: number;
      heightPx: number;
      customWidthMm: number;
      customHeightMm: number;
    }
  ): Promise<boolean> => {
    try {
      const surface = document.getElementById('print-surface');
      if (!surface) return false;

      const layoutMeta = PAPER_LAYOUTS.find((l) => l.code === layout) || PAPER_LAYOUTS[1];
      const effectiveWidthMm =
        layout === 'CUSTOM_MM'
          ? Math.min(100, Math.max(25, sizeOverride?.customWidthMm ?? 50))
          : layoutMeta.widthMm;
      const effectiveHeightMm =
        layout === 'CUSTOM_MM'
          ? Math.min(80, Math.max(15, sizeOverride?.customHeightMm ?? 30))
          : layoutMeta.heightMm;
      const basePrintableMm =
        layout === 'CUSTOM_MM'
          ? Math.max(20, effectiveWidthMm - 6)
          : layoutMeta.printableWidthMm;

      const pageCss =
        layout === 'CUSTOM_MM'
          ? `@page { size: ${effectiveWidthMm}mm ${effectiveHeightMm}mm; margin: 0; }`
          : layoutMeta.pageCss;

      const expanded: SavedBarcode[] = [];
      for (const e of entries) {
        for (let i = 0; i < Math.min(500, Math.max(1, e.copies)); i++) {
          expanded.push(e.barcode);
        }
      }

      const labelHtmlPromises = expanded.map(async (b, idx) => {
        const preset = getPurposePreset(b.purpose);
        const wPct = Math.min(140, Math.max(50, sizeOverride?.widthPct ?? b.barcodeWidthPct ?? 100));
        const hPx = Math.min(90, Math.max(22, sizeOverride?.heightPx ?? b.barcodeHeightPx ?? 44));
        const barcodeWidthMm = Math.min(basePrintableMm, Number(((basePrintableMm * wPct) / 100).toFixed(1)));
        const barcodeHeightMm = Math.max(6, Number(((hPx / 44) * layoutMeta.barcodeHeightMm).toFixed(1)));
        const graphic =
          b.symbology === 'QR_CODE'
            ? await QRCode.toString(b.codeValue, {
                type: 'svg',
                margin: 2,
                width: Math.round(64 * (wPct / 100)),
              })
            : render1DBarcodeSvg(b.symbology, b.codeValue, hPx, {
                widthMm: barcodeWidthMm,
                heightMm: barcodeHeightMm,
              });

        const breakClass =
          layout === 'A4_GRID_3X8' && (idx + 1) % 24 === 0 && idx + 1 < expanded.length
            ? 'print-page-break'
            : layout !== 'A4_GRID_3X8' && idx + 1 < expanded.length
            ? 'print-page-break'
            : '';

        const isRoll = layout !== 'A4_GRID_3X8';
        const cellStyle = isRoll
          ? `width:${effectiveWidthMm}mm;min-height:${effectiveHeightMm}mm;padding:1.5mm;border:none;box-sizing:border-box;font-family:Inter,sans-serif;color:#000;`
          : `width:100%;min-height:${effectiveHeightMm}mm;padding:2mm;box-sizing:border-box;font-family:Inter,sans-serif;color:#000;`;

        const disc = computeLabelDiscount(b.mrpPaise, b.pricePaise);
        const priceParts: string[] = [];
        if (b.showMrp && b.mrpPaise > 0) {
          priceParts.push(
            `<span style="font-size:7.5px;font-weight:500;${
              disc ? 'text-decoration:line-through;color:#555;' : ''
            }">MRP ${formatInr(b.mrpPaise)}</span>`
          );
        }
        if (b.showPrice && b.pricePaise > 0) {
          priceParts.push(`<span style="font-size:9px;font-weight:700;">Shop ${formatInr(b.pricePaise)}</span>`);
        }
        if (b.showDiscount !== false && disc) {
          priceParts.push(
            `<span style="font-size:7.5px;font-weight:700;border:1px solid #000;padding:0 3px;border-radius:2px;">${disc.percent}% OFF</span>`
          );
        }

        return `
          <div class="print-label-cell ${breakClass}" style="${cellStyle}">
            ${b.showShopName && shop?.name ? `<div style="font-size:8px;font-weight:600;">${shop.name}</div>` : ''}
            <div style="font-size:9.5px;font-weight:600;line-height:1.2;margin-top:1px;">
              ${b.showPurposeBadge ? `<span style="font-size:7px;border:1px solid #000;padding:0 2px;margin-right:3px;">${preset.badge}</span>` : ''}
              ${b.title}
            </div>
            ${b.extraLine ? `<div style="font-size:7.5px;color:#333;">${b.extraLine}</div>` : ''}
            <div style="margin:2px 0;max-width:100%;">${graphic}</div>
            ${b.showCodeText ? `<div style="font-size:8px;font-family:'JetBrains Mono',monospace;">${b.codeValue}</div>` : ''}
            ${
              priceParts.length > 0
                ? `<div style="display:flex;align-items:center;justify-content:center;gap:5px;flex-wrap:wrap;margin-top:2px;">${priceParts.join('')}</div>`
                : ''
            }
          </div>
        `;
      });

      const cells = await Promise.all(labelHtmlPromises);
      if (layout === 'A4_GRID_3X8') {
        surface.innerHTML = `<div class="print-grid-a4-3x8">${cells.join('')}</div>`;
      } else {
        surface.innerHTML = `<div style="display:flex;flex-direction:column;gap:2mm;">${cells.join('')}</div>`;
      }

      await db.print_jobs.add({
        ...baseMeta(),
        printerName: layoutMeta.label,
        jobType: 'BARCODE',
        referenceNo: `${expanded.length} label(s)`,
        status: 'PRINTED',
        previewText: `${expanded[0]?.title || 'Labels'} × ${expanded.length}`,
      });

      if (layout === 'THERMAL_58MM') {
        triggerThermalRollPrint(58);
      } else if (layout === 'THERMAL_80MM') {
        triggerThermalRollPrint(80);
      } else {
        triggerSurfacePrint(pageCss);
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleDirectThermalPrint = async () => {
    if (!printTarget || printing) return;
    setPrinting(true);
    try {
      const safeCopies = Math.min(500, Math.max(1, Math.floor(copies) || 1));
      saveSizePrefs({
        barcodeWidthPct: printWidthPct,
        barcodeHeightPx: printHeightPx,
        customWidthMm: printCustomW,
        customHeightMm: printCustomH,
        paperLayout: printLayout,
      });
      await db.saved_barcodes.update(printTarget.id, {
        paperLayout: printLayout,
        barcodeWidthPct: printWidthPct,
        barcodeHeightPx: printHeightPx,
        customWidthMm: printCustomW,
        customHeightMm: printCustomH,
        updatedAt: nowMs(),
      });

      const rollWidthMm: 58 | 80 = printLayout === 'THERMAL_80MM' ? 80 : 58;
      const rawBytes = buildEscPosBarcodeLabelsBytes({
        entries: [{ barcode: printTarget, copies: safeCopies }],
        shopName: shop?.name,
        paperWidthMm: rollWidthMm,
        widthPct: printWidthPct,
        heightPx: printHeightPx,
      });
      const res = await sendRawToLocalBridge(
        rawBytes,
        `Barcodes ${printTarget.title} x${safeCopies}`
      );
      if (!res.ok) {
        pushToast({
          message: 'POS-58 Print Bridge not running on this PC. Start start-print-bridge.bat.',
          tone: 'warning',
        });
        return;
      }

      await db.print_jobs.add({
        ...baseMeta(),
        printerName: `${res.printer || 'POS-58'} (RAW Barcode ${rollWidthMm}mm)`,
        jobType: 'BARCODE',
        referenceNo: `${safeCopies} label(s)`,
        status: 'PRINTED',
        previewText: `${printTarget.title} × ${safeCopies}`,
      });

      if (addToInventoryOnPrint && safeCopies > 0) {
        const invRes = await addStockFromBarcodePrint({
          savedBarcodeId: printTarget.id,
          linkedItemId: printTarget.linkedItemId,
          name: printTarget.title,
          barcode: printTarget.codeValue,
          pricePaise: printTarget.pricePaise,
          mrpPaise: printTarget.mrpPaise,
          skuOrTag: printTarget.skuOrTag,
          printedCopies: safeCopies,
        });
        setPrintTarget((prev) => (prev ? { ...prev, linkedItemId: invRes.item.id } : prev));
        pushToast({
          message: `Direct printed ${safeCopies} label(s) to ${res.printer || 'POS-58'} & added +${safeCopies} stock (Total: ${invRes.item.stockQuantity}).`,
        });
      } else {
        pushToast({
          message: `Direct printed ${safeCopies} barcode label(s) to ${res.printer || 'POS-58'} (zero blank paper).`,
        });
      }
    } finally {
      setPrinting(false);
    }
  };

  const handleBatchDirectThermalPrint = async () => {
    if (batchQueue.length === 0 || printing) return;
    setPrinting(true);
    try {
      const rawBytes = buildEscPosBarcodeLabelsBytes({
        entries: batchQueue,
        shopName: shop?.name,
        paperWidthMm: 58,
      });
      const res = await sendRawToLocalBridge(rawBytes, `Batch Barcodes (${batchQueue.length} items)`);
      if (!res.ok) {
        pushToast({
          message: 'POS-58 Print Bridge not running on this PC. Start start-print-bridge.bat.',
          tone: 'warning',
        });
        return;
      }
      if (batchAddToInventory) {
        let totalAdded = 0;
        let itemsUpdated = 0;
        for (const entry of batchQueue) {
          const matched = findMatchedItemForBarcode(entry.barcode);
          if (isStockableBarcodePurpose(entry.barcode.purpose) || Boolean(matched)) {
            const safeCopies = Math.min(500, Math.max(1, Math.floor(entry.copies) || 1));
            await addStockFromBarcodePrint({
              savedBarcodeId: entry.barcode.id,
              linkedItemId: entry.barcode.linkedItemId,
              name: entry.barcode.title,
              barcode: entry.barcode.codeValue,
              pricePaise: entry.barcode.pricePaise,
              mrpPaise: entry.barcode.mrpPaise,
              skuOrTag: entry.barcode.skuOrTag,
              printedCopies: safeCopies,
            });
            totalAdded += safeCopies;
            itemsUpdated += 1;
          }
        }
        pushToast({
          message:
            totalAdded > 0
              ? `Direct printed batch to ${res.printer || 'POS-58'} & added +${totalAdded} units across ${itemsUpdated} item(s).`
              : `Direct printed batch to ${res.printer || 'POS-58'}.`,
        });
      } else {
        pushToast({ message: `Direct printed batch to ${res.printer || 'POS-58'}.` });
      }
    } finally {
      setPrinting(false);
    }
  };

  const handleQuickPrintSubmit = async () => {
    if (!printTarget || printing) return;
    setPrinting(true);
    try {
      const safeCopies = Math.min(500, Math.max(1, Math.floor(copies) || 1));
      saveSizePrefs({
        barcodeWidthPct: printWidthPct,
        barcodeHeightPx: printHeightPx,
        customWidthMm: printCustomW,
        customHeightMm: printCustomH,
        paperLayout: printLayout,
      });
      await db.saved_barcodes.update(printTarget.id, {
        paperLayout: printLayout,
        barcodeWidthPct: printWidthPct,
        barcodeHeightPx: printHeightPx,
        customWidthMm: printCustomW,
        customHeightMm: printCustomH,
        updatedAt: nowMs(),
      });
      const ok = await executePrintLabels([{ barcode: printTarget, copies: safeCopies }], printLayout, {
        widthPct: printWidthPct,
        heightPx: printHeightPx,
        customWidthMm: printCustomW,
        customHeightMm: printCustomH,
      });
      if (!ok) {
        pushToast({ message: 'Print failed. Inventory was not changed.', tone: 'danger' });
        return;
      }
      if (addToInventoryOnPrint && safeCopies > 0) {
        const res = await addStockFromBarcodePrint({
          savedBarcodeId: printTarget.id,
          linkedItemId: printTarget.linkedItemId,
          name: printTarget.title,
          barcode: printTarget.codeValue,
          pricePaise: printTarget.pricePaise,
          mrpPaise: printTarget.mrpPaise,
          skuOrTag: printTarget.skuOrTag,
          printedCopies: safeCopies,
        });
        setPrintTarget((prev) => (prev ? { ...prev, linkedItemId: res.item.id } : prev));
        pushToast({
          message: `Added +${safeCopies} to "${res.item.name}" (Stock: ${res.item.stockQuantity})`,
        });
      }
    } finally {
      setPrinting(false);
    }
  };

  const handleBatchPrintSubmit = async () => {
    if (batchQueue.length === 0 || printing) return;
    setPrinting(true);
    try {
      const ok = await executePrintLabels(batchQueue, 'A4_GRID_3X8');
      if (!ok) {
        pushToast({ message: 'Batch print failed. Inventory was not changed.', tone: 'danger' });
        return;
      }
      if (batchAddToInventory) {
        let totalAdded = 0;
        let itemsUpdated = 0;
        for (const entry of batchQueue) {
          const matched = findMatchedItemForBarcode(entry.barcode);
          if (isStockableBarcodePurpose(entry.barcode.purpose) || Boolean(matched)) {
            const safeCopies = Math.min(500, Math.max(1, Math.floor(entry.copies) || 1));
            await addStockFromBarcodePrint({
              savedBarcodeId: entry.barcode.id,
              linkedItemId: entry.barcode.linkedItemId,
              name: entry.barcode.title,
              barcode: entry.barcode.codeValue,
              pricePaise: entry.barcode.pricePaise,
              mrpPaise: entry.barcode.mrpPaise,
              skuOrTag: entry.barcode.skuOrTag,
              printedCopies: safeCopies,
            });
            totalAdded += safeCopies;
            itemsUpdated += 1;
          }
        }
        if (totalAdded > 0) {
          pushToast({
            message: `Printed & added +${totalAdded} units across ${itemsUpdated} item(s) to inventory.`,
          });
        }
      }
    } finally {
      setPrinting(false);
    }
  };

  const handleScanTest = (val: string) => {
    const q = val.trim();
    if (!q) return;
    const matchBc = savedBarcodes.find((b) => b.codeValue.toLowerCase() === q.toLowerCase());
    if (matchBc) {
      setScanResult({ matched: true, label: `${matchBc.title} (${matchBc.codeValue})` });
      return;
    }
    const matchIt = items.find((i) => i.barcode.toLowerCase() === q.toLowerCase());
    if (matchIt) {
      setScanResult({ matched: true, label: `${matchIt.name} · ${formatInr(matchIt.salePricePaise)}` });
      return;
    }
    setScanResult({ matched: false, label: `Unknown code: ${q}` });
  };

  const currentPreset = getPurposePreset(purpose);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Barcodes"
        subtitle="Create, save, and print scannable Code 128, EAN-13, Code 39, and QR labels."
        actions={
          <>
            <HeaderActionPill onClick={() => setQueueOpen(true)}>
              <Layers size={15} /> Batch Queue ({batchQueue.length})
            </HeaderActionPill>
            <HeaderActionPill
              onClick={() => {
                setScanInput('');
                setScanResult(null);
                setScannerOpen(true);
              }}
            >
              <ScanLine size={15} /> Scanner Test
            </HeaderActionPill>
            <Button variant="primary" onClick={openCreate} data-testid="create_barcode_btn">
              <Plus size={16} /> Create barcode
            </Button>
          </>
        }
      />

      {/* SearchField & Purpose FilterPills (hidden until >3 saved barcodes or active filter) */}
      <div className="space-y-3">
        <SearchField
          data-page-search="true"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search saved barcodes by name, code, or SKU…"
          className="max-w-md"
        />

        {(savedBarcodes.length > 3 || purposeFilter !== 'ALL') && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <FilterPill active={purposeFilter === 'ALL'} onClick={() => setPurposeFilter('ALL')}>
              All ({savedBarcodes.length})
            </FilterPill>
            {BARCODE_PURPOSES.map((p) => (
              <FilterPill
                key={p.code}
                active={purposeFilter === p.code}
                onClick={() => setPurposeFilter(p.code)}
              >
                {p.shortLabel}
              </FilterPill>
            ))}
          </div>
        )}
      </div>

      <Panel className="overflow-hidden">

        {filtered.length === 0 ? (
          <EmptyState
            icon={<BarcodeIcon size={18} />}
            title="No barcodes yet"
            description="Create your first barcode or QR label in seconds."
            action={
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus size={14} /> Create barcode
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="sng-table">
              <thead>
                <tr>
                  <th>Preview</th>
                  <th>Name & Purpose</th>
                  <th>Code</th>
                  <th className="text-right">Price</th>
                  <th>Paper</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => {
                  const preset = getPurposePreset(b.purpose);
                  const layoutMeta = PAPER_LAYOUTS.find((l) => l.code === b.paperLayout);
                  return (
                    <tr key={b.id}>
                      <td className="w-[140px]">
                        <div className="bg-white p-1 rounded border border-[var(--border-default)] inline-flex items-center justify-center max-w-[125px]">
                          <BarcodeGraphic symbology={b.symbology} value={b.codeValue} height={28} />
                        </div>
                      </td>
                      <td>
                        <div className="font-medium text-[13.5px]">{b.title}</div>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <Badge tone="accent">{preset.badge}</Badge>
                          <span className="text-[11.5px] text-[var(--text-secondary)]">
                            {b.symbology.replace('_', ' ')}
                          </span>
                        </div>
                      </td>
                      <td className="font-mono-code text-[12.5px] whitespace-nowrap">{b.codeValue}</td>
                      <td className="text-right tabular-nums whitespace-nowrap">
                        {b.pricePaise > 0 ? formatInr(b.pricePaise) : '—'}
                      </td>
                      <td className="text-[12.5px] text-[var(--text-secondary)] whitespace-nowrap">
                        {layoutMeta?.label || b.paperLayout}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => openQuickPrint(b)}
                          >
                            <Printer size={13} /> Print
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setBatchQueue((prev) => {
                                const ex = prev.find((x) => x.barcode.id === b.id);
                                if (ex) {
                                  return prev.map((x) =>
                                    x.barcode.id === b.id ? { ...x, copies: x.copies + 1 } : x
                                  );
                                }
                                return [...prev, { barcode: b, copies: 4 }];
                              });
                              pushToast({ message: `Added "${b.title}" to Batch Queue` });
                            }}
                          >
                            + Queue
                          </Button>
                          <button
                            onClick={() => openEdit(b)}
                            aria-label="Edit barcode"
                            className="p-1.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => deleteBarcode(b)}
                            aria-label="Delete barcode"
                            className="p-1.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--danger-fg)] cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Simple Create / Edit Barcode Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit Barcode' : 'Create Barcode'}
        subtitle="Live print preview updates as you type."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button variant="secondary" onClick={() => saveBarcode(false)} data-testid="save_barcode_btn">
              Save
            </Button>
            <Button variant="primary" onClick={() => saveBarcode(true)}>
              <Printer size={14} /> Save & Print
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Live Printable SVG Preview Pinned at Top */}
          <div className="p-3.5 rounded-[8px] bg-white text-black border border-[var(--border-strong)] flex flex-col items-center text-center">
            {showShopName && shop?.name && (
              <div className="text-[10px] font-semibold tracking-wide uppercase text-zinc-700">
                {shop.name}
              </div>
            )}
            <div className="text-[13px] font-semibold mt-0.5 flex items-center gap-1.5">
              {showPurposeBadge && (
                <span className="text-[9px] font-bold px-1 py-0.2 border border-black rounded-[2px]">
                  {currentPreset.badge}
                </span>
              )}
              <span>{title.trim() || 'Product Name'}</span>
            </div>
            {extraLine && <div className="text-[10.5px] text-zinc-600">{extraLine}</div>}
            <div className="my-2 w-full flex justify-center">
              {codeValidation.valid ? (
                <BarcodeGraphic
                  symbology={symbology}
                  value={codeValidation.normalized}
                  height={barcodeHeightPx}
                  widthPct={barcodeWidthPct}
                />
              ) : (
                <div className="text-[11.5px] text-red-600 py-3">{codeValidation.error}</div>
              )}
            </div>
            {showCodeText && codeValidation.valid && (
              <div className="font-mono-code text-[11px]">{codeValidation.normalized}</div>
            )}
            {(() => {
              const mrpP = parseRupeesToPaise(mrpStr);
              const shopP = parseRupeesToPaise(priceStr);
              const disc = computeLabelDiscount(mrpP, shopP);
              const hasAny = (showMrp && mrpP > 0) || (showPrice && shopP > 0);
              if (!hasAny) {
                return (
                  <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-zinc-400 tabular-nums">
                    <span>MRP: ₹0</span>
                    <span>·</span>
                    <span>Shop Price: ₹0</span>
                    <span>·</span>
                    <span>Discount: 0% OFF</span>
                  </div>
                );
              }
              return (
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[12px] tabular-nums">
                  {showMrp && mrpP > 0 && (
                    <span className={disc ? 'line-through text-zinc-500 font-medium' : 'font-semibold text-zinc-700'}>
                      MRP: {formatInr(mrpP)}
                    </span>
                  )}
                  {showPrice && shopP > 0 && (
                    <span className="font-bold text-black">
                      Shop Price: {formatInr(shopP)}
                    </span>
                  )}
                  {showDiscount && (
                    <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-zinc-900 text-white">
                      {disc
                        ? `Discount: ${disc.percent}% OFF (Save ${formatInr(disc.savingsPaise)})`
                        : 'Discount: 0%'}
                    </span>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Pick from existing items (optional) */}
          {items.length > 0 && (
            <Select
              label="Pick an existing item (optional)"
              value={linkedItemId}
              onChange={(e) => handlePickExistingItem(e.target.value)}
            >
              <option value="">— Enter manually —</option>
              {items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name} ({formatInr(it.salePricePaise)})
                </option>
              ))}
            </Select>
          )}

          {/* ESSENTIAL LABEL FIELDS: Product Name, Barcode, MRP, Shop Price, Discount */}
          <Input
            label="Product Name *"
            placeholder="e.g. Cotton Shirt · Size L"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleErr('');
            }}
            error={titleErr}
          />

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label="Barcode number / QR text"
                value={codeValue}
                onChange={(e) => setCodeValue(e.target.value)}
                error={!codeValidation.valid ? codeValidation.error : undefined}
                className="font-mono-code"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCodeValue(generateCodeForPurpose(purpose, symbology))}
            >
              <RefreshCw size={13} /> New
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <Input
              label="MRP (₹)"
              placeholder="999"
              value={mrpStr}
              onChange={(e) => setMrpStr(e.target.value)}
            />
            <Input
              label="Shop Price (₹)"
              placeholder="799"
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
            />
            <Input
              label="Discount (%)"
              placeholder="20"
              value={(() => {
                const disc = computeLabelDiscount(
                  parseRupeesToPaise(mrpStr),
                  parseRupeesToPaise(priceStr)
                );
                return disc ? String(disc.percent) : '';
              })()}
              onChange={(e) => {
                const pct = Math.min(99, Math.max(0, Number(e.target.value) || 0));
                const mrpP = parseRupeesToPaise(mrpStr);
                if (mrpP > 0) {
                  const nextPricePaise = Math.round(mrpP * (1 - pct / 100));
                  setPriceStr((nextPricePaise / 100).toFixed(2).replace(/\.00$/, ''));
                }
              }}
            />
          </div>

          {/* Adjustable Barcode Size Controls */}
          <div
            data-testid="barcode_size_controls"
            className="p-3.5 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-muted)]/45 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[13px] font-bold text-[var(--text-primary)]">
                Barcode Size (Adjustable)
              </div>
              <div className="flex items-center gap-1">
                {SIZE_PRESETS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => {
                      setBarcodeWidthPct(sp.widthPct);
                      setBarcodeHeightPx(sp.heightPx);
                      setPaperLayout(sp.layout);
                      setCustomWidthMm(sp.customW);
                      setCustomHeightMm(sp.customH);
                    }}
                    className={`h-7 px-2.5 rounded-full text-[11.5px] font-semibold border cursor-pointer sng-transition ${
                      barcodeWidthPct === sp.widthPct && barcodeHeightPx === sp.heightPx
                        ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--primary)]'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--text-secondary)] mb-1">
                  <span>Width</span>
                  <span className="font-mono-code text-[var(--text-primary)]">{barcodeWidthPct}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={140}
                  step={5}
                  data-testid="barcode_width_slider"
                  value={barcodeWidthPct}
                  onChange={(e) => setBarcodeWidthPct(Number(e.target.value))}
                  className="w-full accent-[var(--primary)] cursor-pointer"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--text-secondary)] mb-1">
                  <span>Height</span>
                  <span className="font-mono-code text-[var(--text-primary)]">{barcodeHeightPx}px</span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={88}
                  step={2}
                  data-testid="barcode_height_slider"
                  value={barcodeHeightPx}
                  onChange={(e) => setBarcodeHeightPx(Number(e.target.value))}
                  className="w-full accent-[var(--primary)] cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <Select
                label="Sticker / Printer Paper Size"
                value={paperLayout}
                onChange={(e) => setPaperLayout(e.target.value as PaperLayout)}
              >
                {PAPER_LAYOUTS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </Select>

              {paperLayout === 'CUSTOM_MM' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    label="Label Width (mm)"
                    type="number"
                    min={25}
                    max={100}
                    value={String(customWidthMm)}
                    onChange={(e) =>
                      setCustomWidthMm(Math.min(100, Math.max(25, Number(e.target.value) || 50)))
                    }
                  />
                  <Input
                    label="Label Height (mm)"
                    type="number"
                    min={15}
                    max={80}
                    value={String(customHeightMm)}
                    onChange={(e) =>
                      setCustomHeightMm(Math.min(80, Math.max(15, Number(e.target.value) || 30)))
                    }
                  />
                </div>
              )}
            </div>
          </div>

          {/* Stock / Barcode Print Quantity (flows into Save & Print -> Auto-Add Stock) */}
          <div className="p-3.5 rounded-[16px] border border-[var(--growth-green)]/30 bg-[var(--growth-green-soft)]/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--text-primary)]">
                <PackagePlus size={15} className="text-[var(--growth-green)]" />
                <span>Labels to Print (Auto-adds to Stock)</span>
              </div>
              <input
                type="number"
                min={1}
                max={500}
                value={initialPrintCopies}
                onChange={(e) =>
                  setInitialPrintCopies(Math.min(500, Math.max(1, parseInt(e.target.value, 10) || 1)))
                }
                className="w-20 h-8 text-center font-mono-code font-bold rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] tabular-nums"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[1, 10, 24, 50, 100].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setInitialPrintCopies(n)}
                  className={`h-7 px-2.5 rounded-full text-[11.5px] font-mono-code font-semibold border cursor-pointer sng-transition ${
                    initialPrintCopies === n
                      ? 'bg-[var(--growth-green)] border-[var(--growth-green)] text-white'
                      : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {n} pcs
                </button>
              ))}
              <span className="text-[11px] text-[var(--growth-green)] font-semibold ml-auto">
                Click "Save &amp; Print" → +{initialPrintCopies} stock
              </span>
            </div>
          </div>

          {/* EVERYTHING ELSE TUCKED INSIDE ONE COLLAPSED MORE OPTIONS ACCORDION */}
          <div className="border border-[var(--border-subtle)] rounded-[16px] overflow-hidden">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--bg-muted)] cursor-pointer"
            >
              <div>
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                  More options
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  {currentPreset.shortLabel} · {symbology.replace('_', ' ')} ·{' '}
                  {PAPER_LAYOUTS.find((l) => l.code === paperLayout)?.label.split(' ')[0]}
                </div>
              </div>
              {moreOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {moreOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-[var(--border-subtle)] space-y-3">
                <div>
                  <div className="text-[12px] font-semibold text-[var(--text-secondary)] mb-1.5">
                    What is it for?
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {BARCODE_PURPOSES.map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => applyPurposeDefaults(p.code, true)}
                        className={`px-2.5 h-7 rounded-full text-[11.5px] font-semibold border cursor-pointer sng-transition ${
                          purpose === p.code
                            ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Format / Symbology"
                    value={symbology}
                    onChange={(e) => {
                      const next = e.target.value as BarcodeSymbology;
                      setSymbology(next);
                      setCodeValue(generateCodeForPurpose(purpose, next));
                    }}
                  >
                    <option value="CODE_128">Code 128</option>
                    <option value="EAN_13">EAN-13 (GS1)</option>
                    <option value="CODE_39">Code 39</option>
                    <option value="QR_CODE">QR Code</option>
                  </Select>
                  <Select
                    label="Paper Size"
                    value={paperLayout}
                    onChange={(e) => setPaperLayout(e.target.value as PaperLayout)}
                  >
                    {PAPER_LAYOUTS.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <Input
                  label="Extra detail line"
                  placeholder={currentPreset.extraHint}
                  value={extraLine}
                  onChange={(e) => setExtraLine(e.target.value)}
                />

                <Input
                  label="SKU / Tag #"
                  placeholder="SKU-001"
                  value={skuOrTag}
                  onChange={(e) => setSkuOrTag(e.target.value)}
                />

                {linkedItemId && (
                  <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveBackToItem}
                      onChange={(e) => setSaveBackToItem(e.target.checked)}
                    />
                    Save this barcode back to linked item
                  </label>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1 text-[12.5px]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showShopName}
                      onChange={(e) => setShowShopName(e.target.checked)}
                    />
                    Show shop name
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showPurposeBadge}
                      onChange={(e) => setShowPurposeBadge(e.target.checked)}
                    />
                    Show purpose badge
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showCodeText}
                      onChange={(e) => setShowCodeText(e.target.checked)}
                    />
                    Show code text
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showPrice}
                      onChange={(e) => setShowPrice(e.target.checked)}
                    />
                    Show sale price
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showMrp}
                      onChange={(e) => setShowMrp(e.target.checked)}
                    />
                    Show MRP
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showDiscount}
                      onChange={(e) => setShowDiscount(e.target.checked)}
                    />
                    Show discount
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </Drawer>

      {/* Quick Print Modal */}
      <Modal
        open={Boolean(printTarget)}
        onClose={() => setPrintTarget(null)}
        title={`Print · ${printTarget?.title || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPrintTarget(null)}>
              Close
            </Button>
            <Button
              variant="secondary"
              disabled={printing}
              onClick={handleQuickPrintSubmit}
              data-testid="quick_print_pdf_btn"
            >
              A4 / PDF Sheet
            </Button>
            <Button
              variant="primary"
              disabled={printing}
              onClick={handleDirectThermalPrint}
              data-testid="quick_print_thermal_btn"
            >
              <Printer size={14} /> Direct Print ({bridgePrinter || 'POS-58'})
            </Button>
          </>
        }
      >
        {printTarget && (() => {
          const matchedItem = findMatchedItemForBarcode(printTarget);
          const safeCopies = Math.min(500, Math.max(1, Math.floor(copies) || 1));
          return (
            <div className="space-y-4">
              <div className="p-3.5 bg-white text-black border border-[var(--border-subtle)] rounded-[16px] flex flex-col items-center text-center">
                {printTarget.showShopName && shop?.name && (
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
                    {shop.name}
                  </div>
                )}
                <div className="font-semibold text-[13.5px] mb-1">{printTarget.title}</div>
                <BarcodeGraphic
                  symbology={printTarget.symbology}
                  value={printTarget.codeValue}
                  height={printHeightPx}
                  widthPct={printWidthPct}
                />
                <div className="font-mono-code text-[11.5px] mt-1">{printTarget.codeValue}</div>
                {(() => {
                  const disc = computeLabelDiscount(printTarget.mrpPaise, printTarget.pricePaise);
                  if (!printTarget.mrpPaise && !printTarget.pricePaise) {
                    return (
                      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-zinc-400 tabular-nums">
                        <span>MRP: ₹0</span>
                        <span>·</span>
                        <span>Shop Price: ₹0</span>
                        <span>·</span>
                        <span>Discount: 0% OFF</span>
                      </div>
                    );
                  }
                  return (
                    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-[12px] tabular-nums">
                      {printTarget.showMrp && printTarget.mrpPaise > 0 && (
                        <span className={disc ? 'line-through text-zinc-500' : 'font-semibold'}>
                          MRP: {formatInr(printTarget.mrpPaise)}
                        </span>
                      )}
                      {printTarget.showPrice && printTarget.pricePaise > 0 && (
                        <span className="font-bold">Shop Price: {formatInr(printTarget.pricePaise)}</span>
                      )}
                      {printTarget.showDiscount !== false && disc && (
                        <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-zinc-900 text-white">
                          Discount: {disc.percent}% OFF
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>

              <Select
                label="Printer Paper / Roll Size"
                value={printLayout}
                onChange={(e) => setPrintLayout(e.target.value as PaperLayout)}
              >
                {PAPER_LAYOUTS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} — {l.code === 'CUSTOM_MM' ? `${printCustomW}×${printCustomH}mm` : `${l.printableWidthMm}mm print width`}
                  </option>
                ))}
              </Select>

              {/* Adjustable Barcode Size right inside Quick Print */}
              <div className="p-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-muted)]/45 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-bold text-[var(--text-primary)]">
                    Adjust Barcode Size
                  </span>
                  <div className="flex items-center gap-1">
                    {SIZE_PRESETS.map((sp) => (
                      <button
                        key={sp.label}
                        type="button"
                        onClick={() => {
                          setPrintWidthPct(sp.widthPct);
                          setPrintHeightPx(sp.heightPx);
                          setPrintLayout(sp.layout);
                          setPrintCustomW(sp.customW);
                          setPrintCustomH(sp.customH);
                        }}
                        className={`h-6 px-2 rounded-full text-[11px] font-semibold border cursor-pointer sng-transition ${
                          printWidthPct === sp.widthPct && printHeightPx === sp.heightPx
                            ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                            : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)] mb-0.5">
                      <span>Width</span>
                      <span className="font-mono-code font-semibold text-[var(--text-primary)]">{printWidthPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={140}
                      step={5}
                      value={printWidthPct}
                      onChange={(e) => setPrintWidthPct(Number(e.target.value))}
                      className="w-full accent-[var(--primary)] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)] mb-0.5">
                      <span>Height</span>
                      <span className="font-mono-code font-semibold text-[var(--text-primary)]">{printHeightPx}px</span>
                    </div>
                    <input
                      type="range"
                      min={24}
                      max={88}
                      step={2}
                      value={printHeightPx}
                      onChange={(e) => setPrintHeightPx(Number(e.target.value))}
                      className="w-full accent-[var(--primary)] cursor-pointer"
                    />
                  </div>
                </div>
                {printLayout === 'CUSTOM_MM' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Input
                      label="Custom Width (mm)"
                      type="number"
                      min={25}
                      max={100}
                      value={String(printCustomW)}
                      onChange={(e) =>
                        setPrintCustomW(Math.min(100, Math.max(25, Number(e.target.value) || 50)))
                      }
                    />
                    <Input
                      label="Custom Height (mm)"
                      type="number"
                      min={15}
                      max={80}
                      value={String(printCustomH)}
                      onChange={(e) =>
                        setPrintCustomH(Math.min(80, Math.max(15, Number(e.target.value) || 30)))
                      }
                    />
                  </div>
                )}
              </div>

              {(() => {
                const layoutMeta = PAPER_LAYOUTS.find((l) => l.code === printLayout) || PAPER_LAYOUTS[1];
                const basePrintW =
                  printLayout === 'CUSTOM_MM'
                    ? Math.max(20, printCustomW - 6)
                    : layoutMeta.printableWidthMm;
                const effectiveBarcodeW = Math.min(basePrintW, (basePrintW * printWidthPct) / 100);
                const scanCheck = evaluateThermalScannability(
                  printTarget.symbology,
                  printTarget.codeValue,
                  printLayout,
                  effectiveBarcodeW
                );
                const cls =
                  scanCheck.status === 'OPTIMAL'
                    ? 'bg-[var(--growth-green-soft)]/50 border-[var(--growth-green)]/35 text-[var(--success)]'
                    : scanCheck.status === 'TIGHT'
                    ? 'bg-[var(--warning-soft)] border-[var(--warning)]/35 text-[var(--warning)]'
                    : 'bg-[var(--danger-soft)] border-[var(--danger)]/35 text-[var(--danger)]';
                return (
                  <div className={`px-3 py-2 rounded-[12px] border text-[12px] font-semibold ${cls}`}>
                    {scanCheck.message}
                  </div>
                );
              })()}

              {/* Direct Copies Input + Stepper + Preset Pills */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Copies (1–500)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label="Decrease copies"
                      onClick={() => setCopies((c) => Math.max(1, c - 1))}
                    >
                      −
                    </Button>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      data-testid="quick_print_copies_input"
                      value={copies}
                      onChange={(e) =>
                        setCopies(Math.min(500, Math.max(1, parseInt(e.target.value, 10) || 1)))
                      }
                      className="w-20 h-9 text-center font-mono-code font-bold rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] tabular-nums focus:border-[var(--primary)] focus:outline-none"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label="Increase copies"
                      onClick={() => setCopies((c) => Math.min(500, c + 1))}
                    >
                      +
                    </Button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {[1, 10, 24, 50, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      data-testid={`copies_preset_${preset}`}
                      onClick={() => setCopies(preset)}
                      className={`h-8 px-3 rounded-full text-[12.5px] font-mono-code font-semibold border sng-transition cursor-pointer ${
                        copies === preset
                          ? 'bg-[var(--primary-soft)] border-[var(--highlight-border)] text-[var(--primary)]'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--highlight-border)]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Inventory Sync Toggle Card */}
              <label
                data-testid="inventory_sync_toggle_card"
                className={`flex items-start justify-between gap-3 p-3.5 rounded-[16px] border cursor-pointer sng-transition ${
                  addToInventoryOnPrint
                    ? 'bg-[var(--growth-green-soft)]/50 border-[var(--growth-green)]/40'
                    : 'bg-[var(--bg-muted)]/60 border-[var(--border-subtle)]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      addToInventoryOnPrint
                        ? 'bg-[var(--growth-green-soft)] text-[var(--growth-green)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <PackagePlus size={17} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                      Add {safeCopies} to inventory
                    </div>
                    <div
                      data-testid="inventory_sync_preview"
                      className={`text-[12.5px] font-mono-code tabular-nums mt-0.5 ${
                        addToInventoryOnPrint
                          ? 'text-[var(--growth-green)] font-semibold'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {matchedItem
                        ? `Stock: ${matchedItem.stockQuantity} → ${
                            matchedItem.stockQuantity + safeCopies
                          } ${matchedItem.unit || 'pcs'} (+${safeCopies})`
                        : `Creates "${printTarget.title}" with +${safeCopies} pcs`}
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  data-testid="inventory_sync_checkbox"
                  checked={addToInventoryOnPrint}
                  onChange={(e) => setAddToInventoryOnPrint(e.target.checked)}
                  className="w-5 h-5 mt-1 accent-[var(--growth-green)] cursor-pointer shrink-0"
                />
              </label>

              {printLayout === 'A4_GRID_3X8' && (
                <div className="text-[12px] text-[var(--text-secondary)]">
                  {Math.ceil(safeCopies / 24)} A4 page(s) · 24 labels per sheet
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Batch Print Queue Drawer */}
      <Drawer
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        title="Batch Print Queue"
        subtitle="Combine multiple barcodes onto one A4 3×8 sheet or roll."
        footer={
          <>
            <Button variant="secondary" onClick={() => setBatchQueue([])}>
              Clear Queue
            </Button>
            <Button
              variant="secondary"
              disabled={batchQueue.length === 0 || printing}
              onClick={handleBatchPrintSubmit}
            >
              A4 3×8 Sheet
            </Button>
            <Button
              variant="primary"
              disabled={batchQueue.length === 0 || printing}
              onClick={handleBatchDirectThermalPrint}
            >
              <Printer size={14} /> Direct Print All ({bridgePrinter || 'POS-58'})
            </Button>
          </>
        }
      >
        {batchQueue.length === 0 ? (
          <div className="py-10 text-center text-[13px] text-[var(--text-muted)]">
            Click "+ Queue" on any saved barcode to batch print multiple items together.
          </div>
        ) : (
          <div className="space-y-3">
            <label
              className={`flex items-center justify-between gap-3 p-3 rounded-[14px] border cursor-pointer text-[13px] ${
                batchAddToInventory
                  ? 'bg-[var(--growth-green-soft)]/50 border-[var(--growth-green)]/40'
                  : 'bg-[var(--bg-muted)]/60 border-[var(--border-subtle)]'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <PackagePlus size={16} className="text-[var(--growth-green)] shrink-0" />
                <span>
                  Auto-add printed stock (+
                  {batchQueue.reduce((s, e) => s + (Math.floor(e.copies) || 0), 0)} units) to inventory
                </span>
              </div>
              <input
                type="checkbox"
                checked={batchAddToInventory}
                onChange={(e) => setBatchAddToInventory(e.target.checked)}
                className="w-4 h-4 accent-[var(--growth-green)] cursor-pointer shrink-0"
              />
            </label>
            <div className="space-y-2.5">
              {batchQueue.map((entry) => (
                <div
                  key={entry.barcode.id}
                  className="p-3 rounded-[12px] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium truncate">{entry.barcode.title}</div>
                    <div className="text-[11.5px] font-mono-code text-[var(--text-secondary)]">
                      {entry.barcode.codeValue}
                    </div>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={entry.copies}
                    onChange={(e) => {
                      const n = Math.min(500, Math.max(1, parseInt(e.target.value, 10) || 1));
                      setBatchQueue((prev) =>
                        prev.map((x) =>
                          x.barcode.id === entry.barcode.id ? { ...x, copies: n } : x
                        )
                      );
                    }}
                    className="w-16 h-8 text-center font-mono-code font-bold rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>

      {/* Scanner Test Modal */}
      <Modal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        title="Barcode Scanner Test Mode"
      >
        <div className="space-y-3">
          <p className="text-[13px] text-[var(--text-secondary)]">
            Aim your USB HID barcode scanner at a printed label or type a code and press Enter.
          </p>
          <Input
            autoFocus
            placeholder="Scan barcode here…"
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleScanTest(scanInput);
                setScanInput('');
              }
            }}
          />
          {scanResult && (
            <div
              className={`p-3 rounded-[8px] border text-[13px] font-medium ${
                scanResult.matched
                  ? 'bg-[var(--positive-bg)] text-[var(--positive-fg)] border-[var(--positive-fg)]/30'
                  : 'bg-[var(--danger-bg)] text-[var(--danger-fg)] border-[var(--danger-fg)]/30'
              }`}
            >
              {scanResult.matched ? 'Matched: ' : 'Not found: '}
              {scanResult.label}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
