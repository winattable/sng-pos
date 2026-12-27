/**
 * Pure TypeScript inline SVG barcode encoders (Code 128B, EAN-13 GS1, Code 39)
 * + Validation, Auto-Generation, and 7 Purpose Presets (PRD v11 §4.6).
 */

export type BarcodeSymbology = 'CODE_128' | 'EAN_13' | 'CODE_39' | 'QR_CODE';

export type BarcodePurpose =
  | 'PRODUCT_ITEM'
  | 'BATCH_EXPIRY'
  | 'SIZE_COLOUR_TAG'
  | 'JEWELLERY_PIECE'
  | 'MEMBER_QR_ID'
  | 'SHELF_BIN'
  | 'CUSTOM';

export type PaperLayout =
  | 'ROLL_38X25MM'
  | 'ROLL_50X25MM'
  | 'ROLL_40X30MM'
  | 'THERMAL_58MM'
  | 'THERMAL_80MM'
  | 'A4_GRID_3X8'
  | 'CUSTOM_MM';

export interface PurposeMeta {
  code: BarcodePurpose;
  id: BarcodePurpose;
  label: string;
  shortLabel: string;
  badge: string;
  prefix: string;
  purposeDigit: string;
  defaultSymbology: BarcodeSymbology;
  defaultShowPrice: boolean;
  defaultShowMrp: boolean;
  extraHint: string;
}

export const BARCODE_PURPOSES: PurposeMeta[] = [
  {
    code: 'PRODUCT_ITEM',
    id: 'PRODUCT_ITEM',
    label: 'Product / Retail Item',
    shortLabel: 'Product',
    badge: 'ITEM',
    prefix: 'PRD',
    purposeDigit: '1',
    defaultSymbology: 'CODE_128',
    defaultShowPrice: true,
    defaultShowMrp: true,
    extraHint: 'Brand or pack size (e.g. 500 g)',
  },
  {
    code: 'BATCH_EXPIRY',
    id: 'BATCH_EXPIRY',
    label: 'Batch / Expiry',
    shortLabel: 'Batch / Expiry',
    badge: 'BATCH',
    prefix: 'BTH',
    purposeDigit: '2',
    defaultSymbology: 'CODE_128',
    defaultShowPrice: true,
    defaultShowMrp: true,
    extraHint: 'Exp: MM/YYYY · Batch #',
  },
  {
    code: 'SIZE_COLOUR_TAG',
    id: 'SIZE_COLOUR_TAG',
    label: 'Size / Colour Tag',
    shortLabel: 'Size / Colour',
    badge: 'TAG',
    prefix: 'VAR',
    purposeDigit: '3',
    defaultSymbology: 'CODE_128',
    defaultShowPrice: true,
    defaultShowMrp: true,
    extraHint: 'Size: L · Colour: Navy',
  },
  {
    code: 'JEWELLERY_PIECE',
    id: 'JEWELLERY_PIECE',
    label: 'Jewellery Piece',
    shortLabel: 'Jewellery',
    badge: 'JEWEL',
    prefix: 'JWL',
    purposeDigit: '4',
    defaultSymbology: 'CODE_128',
    defaultShowPrice: false,
    defaultShowMrp: false,
    extraHint: '22K · Net 8.450 g · HUID',
  },
  {
    code: 'MEMBER_QR_ID',
    id: 'MEMBER_QR_ID',
    label: 'Member / Pass QR',
    shortLabel: 'Member QR',
    badge: 'MEMBER',
    prefix: 'MEM',
    purposeDigit: '5',
    defaultSymbology: 'QR_CODE',
    defaultShowPrice: false,
    defaultShowMrp: false,
    extraHint: 'Plan & Valid till date',
  },
  {
    code: 'SHELF_BIN',
    id: 'SHELF_BIN',
    label: 'Shelf / Bin Label',
    shortLabel: 'Shelf / Bin',
    badge: 'SHELF',
    prefix: 'SHF',
    purposeDigit: '6',
    defaultSymbology: 'CODE_128',
    defaultShowPrice: true,
    defaultShowMrp: false,
    extraHint: 'Aisle 3 · Rack B',
  },
  {
    code: 'CUSTOM',
    id: 'CUSTOM',
    label: 'Custom Label',
    shortLabel: 'Custom',
    badge: 'CUSTOM',
    prefix: 'LBL',
    purposeDigit: '7',
    defaultSymbology: 'CODE_128',
    defaultShowPrice: false,
    defaultShowMrp: false,
    extraHint: 'Optional detail line',
  },
];

export const PAPER_LAYOUTS: {
  code: PaperLayout;
  id: PaperLayout;
  label: string;
  pageSize: string;
  margin: string;
  pageCss: string;
  widthMm: number;
  heightMm: number;
  printableWidthMm: number;
  barcodeHeightMm: number;
  printerHint: string;
}[] = [
  {
    code: 'ROLL_38X25MM',
    id: 'ROLL_38X25MM',
    label: '38×25 mm Compact Sticker',
    pageSize: '38mm 25mm',
    margin: '0',
    pageCss: '@page { size: 38mm 25mm; margin: 0; }',
    widthMm: 38,
    heightMm: 25,
    printableWidthMm: 34,
    barcodeHeightMm: 9,
    printerHint: 'Compact 2-up / jewellery / garment sticker (203 DPI)',
  },
  {
    code: 'ROLL_50X25MM',
    id: 'ROLL_50X25MM',
    label: '50×25 mm Sticker Roll',
    pageSize: '50mm 25mm',
    margin: '0',
    pageCss: '@page { size: 50mm 25mm; margin: 0; }',
    widthMm: 50,
    heightMm: 25,
    printableWidthMm: 44,
    barcodeHeightMm: 10,
    printerHint: '2-inch thermal label printer (203 DPI)',
  },
  {
    code: 'ROLL_40X30MM',
    id: 'ROLL_40X30MM',
    label: '40×30 mm Sticker Roll',
    pageSize: '40mm 30mm',
    margin: '0',
    pageCss: '@page { size: 40mm 30mm; margin: 0; }',
    widthMm: 40,
    heightMm: 30,
    printableWidthMm: 35,
    barcodeHeightMm: 11,
    printerHint: 'Garment hang-tag sticker roll (203 DPI)',
  },
  {
    code: 'THERMAL_58MM',
    id: 'THERMAL_58MM',
    label: '58 mm Thermal Roll',
    pageSize: '58mm auto',
    margin: '0',
    pageCss: '@page { size: 58mm auto; margin: 0; }',
    widthMm: 54,
    heightMm: 30,
    printableWidthMm: 48,
    barcodeHeightMm: 13,
    printerHint: '58 mm POS thermal printer (48 mm print width)',
  },
  {
    code: 'THERMAL_80MM',
    id: 'THERMAL_80MM',
    label: '80 mm Thermal Roll',
    pageSize: '80mm auto',
    margin: '0',
    pageCss: '@page { size: 80mm auto; margin: 0; }',
    widthMm: 74,
    heightMm: 34,
    printableWidthMm: 68,
    barcodeHeightMm: 15,
    printerHint: '80 mm POS thermal printer (72 mm print width)',
  },
  {
    code: 'A4_GRID_3X8',
    id: 'A4_GRID_3X8',
    label: 'A4 3×8 Sheet (24 labels)',
    pageSize: 'A4 portrait',
    margin: '8mm',
    pageCss: '@page { size: A4 portrait; margin: 8mm; }',
    widthMm: 62,
    heightMm: 33,
    printableWidthMm: 56,
    barcodeHeightMm: 12,
    printerHint: 'Standard A4 laser / inkjet sticker sheet',
  },
  {
    code: 'CUSTOM_MM',
    id: 'CUSTOM_MM',
    label: 'Custom Size (mm)',
    pageSize: '50mm 30mm',
    margin: '0',
    pageCss: '@page { size: 50mm 30mm; margin: 0; }',
    widthMm: 50,
    heightMm: 30,
    printableWidthMm: 44,
    barcodeHeightMm: 12,
    printerHint: 'Custom thermal sticker width × height in mm',
  },
];

export interface ThermalScannability {
  status: 'OPTIMAL' | 'TIGHT' | 'TOO_DENSE';
  xDimensionMm: number;
  dotsAt203Dpi: number;
  printableWidthMm: number;
  message: string;
}

export function evaluateThermalScannability(
  symbology: BarcodeSymbology,
  normalizedValue: string,
  layoutCode: PaperLayout,
  overridePrintableWidthMm?: number
): ThermalScannability {
  const layout = PAPER_LAYOUTS.find((l) => l.code === layoutCode) || PAPER_LAYOUTS[0];
  const printableWidthMm = overridePrintableWidthMm
    ? Math.max(18, overridePrintableWidthMm)
    : layout.printableWidthMm;
  if (symbology === 'QR_CODE') {
    return {
      status: 'OPTIMAL',
      xDimensionMm: 0.5,
      dotsAt203Dpi: 4,
      printableWidthMm,
      message: `203 DPI Ready · QR fits ${printableWidthMm.toFixed(0)} mm printable width`,
    };
  }
  const bits =
    symbology === 'EAN_13'
      ? encodeEan13(normalizedValue)
      : symbology === 'CODE_39'
      ? encodeCode39(normalizedValue)
      : encodeCode128B(normalizedValue);
  const quietLeft = symbology === 'EAN_13' ? 11 : 10;
  const quietRight = 10;
  const totalModules = bits.length + quietLeft + quietRight;
  const xDimensionMm = printableWidthMm / Math.max(1, totalModules);
  const dotsAt203Dpi = xDimensionMm * 8; // 203 DPI ≈ 8 dots/mm

  if (dotsAt203Dpi >= 2.0) {
    return {
      status: 'OPTIMAL',
      xDimensionMm,
      dotsAt203Dpi,
      printableWidthMm,
      message: `203 DPI Optimal · ${xDimensionMm.toFixed(2)} mm/bar (${dotsAt203Dpi.toFixed(1)} dots) · ${printableWidthMm.toFixed(0)} mm print width`,
    };
  }
  if (dotsAt203Dpi >= 1.5) {
    return {
      status: 'TIGHT',
      xDimensionMm,
      dotsAt203Dpi,
      printableWidthMm,
      message: `Tight at 203 DPI (${dotsAt203Dpi.toFixed(1)} dots/bar) · Increase width or use wider roll`,
    };
  }
  return {
    status: 'TOO_DENSE',
    xDimensionMm,
    dotsAt203Dpi,
    printableWidthMm,
    message: `Too dense (${dotsAt203Dpi.toFixed(1)} dots/bar < 2 dots min) · Increase barcode width or use 58/80 mm roll`,
  };
}

export function getPurposeMeta(id: BarcodePurpose): PurposeMeta {
  return BARCODE_PURPOSES.find((p) => p.id === id) || BARCODE_PURPOSES[0];
}

export function computeEan13CheckDigit(digits12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(digits12[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  return (10 - (sum % 10)) % 10;
}

export function generateBarcodeCode(symbology: BarcodeSymbology, purposeId: BarcodePurpose): string {
  const meta = getPurposeMeta(purposeId);
  const rand = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
  if (symbology === 'EAN_13') {
    const base12 = `200${meta.purposeDigit}${rand(8)}`;
    return `${base12}${computeEan13CheckDigit(base12)}`;
  }
  if (symbology === 'CODE_39') {
    return `${meta.prefix}-${rand(6)}`;
  }
  return `${meta.prefix}-${rand(8)}`;
}

export const getPurposePreset = getPurposeMeta;
export function generateCodeForPurpose(purposeId: BarcodePurpose, symbology: BarcodeSymbology): string {
  return generateBarcodeCode(symbology, purposeId);
}

export interface BarcodeValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateBarcodeCode(
  symbology: BarcodeSymbology,
  raw: string
): BarcodeValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Enter a barcode value or click New.' };
  }
  if (symbology === 'EAN_13') {
    if (!/^\d+$/.test(trimmed)) {
      return { valid: false, normalized: trimmed, error: 'EAN-13 accepts digits only.' };
    }
    if (trimmed.length === 12) {
      return { valid: true, normalized: `${trimmed}${computeEan13CheckDigit(trimmed)}` };
    }
    if (trimmed.length !== 13) {
      return { valid: false, normalized: trimmed, error: 'Enter 12 digits (auto check digit) or 13 digits.' };
    }
    const expected = computeEan13CheckDigit(trimmed.slice(0, 12));
    const actual = Number(trimmed[12]);
    if (expected !== actual) {
      return {
        valid: false,
        normalized: trimmed,
        error: `Check digit should be ${expected} (not ${actual}).`,
      };
    }
    return { valid: true, normalized: trimmed };
  }
  if (symbology === 'CODE_39') {
    const upper = trimmed.toUpperCase();
    if (upper.length > 32) {
      return { valid: false, normalized: upper, error: 'Code 39 allows max 32 characters.' };
    }
    if (!/^[A-Z0-9\-. $/+%]+$/.test(upper)) {
      return { valid: false, normalized: upper, error: 'Code 39 allows A–Z, 0–9, and - . space $ / + % only.' };
    }
    return { valid: true, normalized: upper };
  }
  if (symbology === 'CODE_128') {
    if (trimmed.length > 48) {
      return { valid: false, normalized: trimmed, error: 'Code 128 allows max 48 characters.' };
    }
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed.charCodeAt(i);
      if (ch < 32 || ch > 126) {
        return { valid: false, normalized: trimmed, error: 'Code 128 requires printable ASCII characters.' };
      }
    }
    return { valid: true, normalized: trimmed };
  }
  // QR
  if (trimmed.length > 240) {
    return { valid: false, normalized: trimmed, error: 'QR Code allows max 240 characters.' };
  }
  return { valid: true, normalized: trimmed };
}

const CODE128_PATTERNS = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112',
];

const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
const EAN_PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

const CODE39_MAP: Record<string, string> = {
  '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw',
  '5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn',
  A:'wnnnnwnnw',B:'nnwnnwnnw',C:'wnwnnwnnn',D:'nnnnwwnnw',E:'wnnnwwnnn',
  F:'nnwnwwnnn',G:'nnnnnwwnw',H:'wnnnnwwnn',I:'nnwnnwwnn',J:'nnnnwwwnn',
  K:'wnnnnnnww',L:'nnwnnnnww',M:'wnwnnnnwn',N:'nnnnwnnww',O:'wnnnwnnwn',
  P:'nnwnwnnwn',Q:'nnnnnnwww',R:'wnnnnnwwn',S:'nnwnnnwwn',T:'nnnnwnwwn',
  U:'wwnnnnnnw',V:'nwwnnnnnw',W:'wwwnnnnnn',X:'nwnnwnnnw',Y:'wwnnwnnnn',
  Z:'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','$':'nwnwnwnnn',
  '/':'nwnwnnnwn','+':'nwnnnwnwn','%':'nnnwnwnwn','*':'nwnnwnwnn',
};

function encodeCode128B(value: string): string {
  const codes = [104];
  let checksum = 104;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i) - 32;
    codes.push(c);
    checksum += c * (i + 1);
  }
  codes.push(checksum % 103, 106);
  let bits = '';
  for (const code of codes) {
    const pat = CODE128_PATTERNS[code];
    for (let i = 0; i < pat.length; i++) {
      bits += (i % 2 === 0 ? '1' : '0').repeat(Number(pat[i]));
    }
  }
  return bits;
}

function encodeEan13(digits13: string): string {
  const parity = EAN_PARITY[Number(digits13[0])];
  let bits = '101';
  for (let i = 1; i <= 6; i++) {
    const d = Number(digits13[i]);
    bits += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d];
  }
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += EAN_R[Number(digits13[i])];
  return `${bits}101`;
}

function encodeCode39(value: string): string {
  const full = `*${value.toUpperCase()}*`;
  let bits = '';
  for (let i = 0; i < full.length; i++) {
    const pat = CODE39_MAP[full[i]];
    if (!pat) continue;
    for (let j = 0; j < pat.length; j++) {
      bits += (j % 2 === 0 ? '1' : '0').repeat(pat[j] === 'w' ? 3 : 1);
    }
    if (i < full.length - 1) bits += '0';
  }
  return bits;
}

export const validateBarcodeValue = validateBarcodeCode;

export function renderLinearBarcodeSvg(
  symbology: Exclude<BarcodeSymbology, 'QR_CODE'>,
  normalizedValue: string,
  height = 44,
  physicalSizeMm?: { widthMm: number; heightMm: number }
): string {
  const bits =
    symbology === 'EAN_13'
      ? encodeEan13(normalizedValue)
      : symbology === 'CODE_39'
      ? encodeCode39(normalizedValue)
      : encodeCode128B(normalizedValue);
  // GS1 / ISO quiet zones: 11X left for EAN-13, 10X for Code 128 & Code 39
  const quietLeft = symbology === 'EAN_13' ? 11 : 10;
  const quietRight = 10;
  const totalWidth = bits.length + quietLeft + quietRight;
  const rects: string[] = [];
  let x = 0;
  while (x < bits.length) {
    if (bits[x] === '1') {
      let run = 1;
      while (x + run < bits.length && bits[x + run] === '1') run++;
      rects.push(`<rect x="${x + quietLeft}" y="0" width="${run}" height="${height}" fill="#000000"/>`);
      x += run;
    } else {
      x++;
    }
  }
  const sizeStyle = physicalSizeMm
    ? `width:${physicalSizeMm.widthMm}mm;height:${physicalSizeMm.heightMm}mm;`
    : `width:100%;height:${height}px;`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${height}" preserveAspectRatio="none" style="${sizeStyle}display:block;shape-rendering:crispEdges">${rects.join('')}</svg>`;
}

export const render1DBarcodeSvg = renderLinearBarcodeSvg;
