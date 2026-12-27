/**
 * Pure TypeScript SVG Barcode Encoders (Code 128B, EAN-13 GS1, Code 39)
 * + Validation & Auto-Generation for SNG POS Barcode & Label Studio (PRD v10 §4.4).
 */

export type BarcodeSymbology = 'CODE128' | 'EAN13' | 'CODE39' | 'QR';

export type BarcodePurposeId =
  | 'PRODUCT'
  | 'BATCH'
  | 'VARIANT'
  | 'JEWELLERY'
  | 'MEMBER'
  | 'SHELF'
  | 'CUSTOM';

export type PaperLayoutId = '50x25' | '40x30' | '58mm' | '80mm' | 'A4_24';

export interface PurposePreset {
  id: BarcodePurposeId;
  label: string;
  badge: string;
  prefix: string;
  purposeDigit: string;
  defaultSymbology: BarcodeSymbology;
  hint: string;
  defaults: {
    showShopName: boolean;
    showPurposeBadge: boolean;
    showCodeText: boolean;
    showSalePrice: boolean;
    showMrp: boolean;
  };
}

export const BARCODE_PURPOSES: PurposePreset[] = [
  {
    id: 'PRODUCT',
    label: 'Product / Retail Item',
    badge: 'PRODUCT',
    prefix: 'PRD',
    purposeDigit: '1',
    defaultSymbology: 'CODE128',
    hint: 'Brand or pack size',
    defaults: { showShopName: true, showPurposeBadge: true, showCodeText: true, showSalePrice: true, showMrp: true },
  },
  {
    id: 'BATCH',
    label: 'Batch / Expiry',
    badge: 'BATCH',
    prefix: 'BTH',
    purposeDigit: '2',
    defaultSymbology: 'CODE128',
    hint: 'Exp MM/YYYY · Batch #',
    defaults: { showShopName: true, showPurposeBadge: true, showCodeText: true, showSalePrice: true, showMrp: true },
  },
  {
    id: 'VARIANT',
    label: 'Size / Colour Tag',
    badge: 'VARIANT',
    prefix: 'VAR',
    purposeDigit: '3',
    defaultSymbology: 'CODE128',
    hint: 'Size L · Col Navy',
    defaults: { showShopName: true, showPurposeBadge: true, showCodeText: true, showSalePrice: true, showMrp: true },
  },
  {
    id: 'JEWELLERY',
    label: 'Jewellery Piece',
    badge: 'JEWELLERY',
    prefix: 'JWL',
    purposeDigit: '4',
    defaultSymbology: 'CODE128',
    hint: '22K · Net 8.450 g · HUID',
    defaults: { showShopName: true, showPurposeBadge: true, showCodeText: true, showSalePrice: false, showMrp: false },
  },
  {
    id: 'MEMBER',
    label: 'Member / Pass QR',
    badge: 'PASS',
    prefix: 'MEM',
    purposeDigit: '5',
    defaultSymbology: 'QR',
    hint: 'Plan · Valid till date',
    defaults: { showShopName: true, showPurposeBadge: true, showCodeText: true, showSalePrice: false, showMrp: false },
  },
  {
    id: 'SHELF',
    label: 'Shelf / Bin Label',
    badge: 'SHELF',
    prefix: 'SHF',
    purposeDigit: '6',
    defaultSymbology: 'CODE128',
    hint: 'Aisle 3 · Rack B',
    defaults: { showShopName: true, showPurposeBadge: true, showCodeText: true, showSalePrice: true, showMrp: false },
  },
  {
    id: 'CUSTOM',
    label: 'Custom Label',
    badge: 'LABEL',
    prefix: 'LBL',
    purposeDigit: '7',
    defaultSymbology: 'CODE128',
    hint: 'Optional detail line',
    defaults: { showShopName: true, showPurposeBadge: true, showCodeText: true, showSalePrice: false, showMrp: false },
  },
];

export const PAPER_LAYOUTS: {
  id: PaperLayoutId;
  label: string;
  pageCss: string;
  widthMm: number;
  heightMm: number;
}[] = [
  { id: '50x25', label: 'Sticker Roll 50×25 mm', pageCss: '50mm 25mm', widthMm: 50, heightMm: 25 },
  { id: '40x30', label: 'Sticker Roll 40×30 mm', pageCss: '40mm 30mm', widthMm: 40, heightMm: 30 },
  { id: '58mm', label: 'Thermal Roll 58 mm', pageCss: '58mm auto', widthMm: 54, heightMm: 32 },
  { id: '80mm', label: 'Thermal Roll 80 mm', pageCss: '80mm auto', widthMm: 74, heightMm: 36 },
  { id: 'A4_24', label: 'A4 Sheet (24 labels · 3×8)', pageCss: 'A4 portrait', widthMm: 63, heightMm: 34 },
];

/** GS1 Mod-10 check digit for a 12-digit EAN-13 payload. */
export function computeEan13CheckDigit(digits12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(digits12[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  return (10 - (sum % 10)) % 10;
}

export function generateBarcodeValue(
  symbology: BarcodeSymbology,
  purpose: PurposePreset
): string {
  const rand = (len: number) =>
    Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('');
  if (symbology === 'EAN13') {
    const base12 = `200${purpose.purposeDigit}${rand(8)}`;
    return `${base12}${computeEan13CheckDigit(base12)}`;
  }
  if (symbology === 'CODE39') {
    return `${purpose.prefix}-${rand(6)}`;
  }
  if (symbology === 'QR') {
    return `${purpose.prefix}:${rand(8)}`;
  }
  return `${purpose.prefix}-${rand(7)}`;
}

export interface BarcodeValidation {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateBarcodeValue(
  symbology: BarcodeSymbology,
  raw: string
): BarcodeValidation {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Enter a barcode value or click New.' };
  }
  if (symbology === 'CODE128') {
    if (trimmed.length > 48) {
      return { valid: false, normalized: trimmed, error: 'Code 128 supports at most 48 characters.' };
    }
    for (let i = 0; i < trimmed.length; i++) {
      const code = trimmed.charCodeAt(i);
      if (code < 32 || code > 126) {
        return { valid: false, normalized: trimmed, error: 'Code 128 accepts printable ASCII characters only.' };
      }
    }
    return { valid: true, normalized: trimmed };
  }
  if (symbology === 'EAN13') {
    if (!/^\d+$/.test(trimmed)) {
      return { valid: false, normalized: trimmed, error: 'EAN-13 accepts digits (0–9) only.' };
    }
    if (trimmed.length === 12) {
      const check = computeEan13CheckDigit(trimmed);
      return { valid: true, normalized: `${trimmed}${check}` };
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
  if (symbology === 'CODE39') {
    const upper = trimmed.toUpperCase();
    if (upper.length > 32) {
      return { valid: false, normalized: upper, error: 'Code 39 supports at most 32 characters.' };
    }
    if (!/^[A-Z0-9\-. $/+%]+$/.test(upper)) {
      return {
        valid: false,
        normalized: upper,
        error: 'Code 39 allows A–Z, 0–9, and - . space $ / + % only.',
      };
    }
    return { valid: true, normalized: upper };
  }
  // QR
  if (trimmed.length > 240) {
    return { valid: false, normalized: trimmed, error: 'QR Code supports at most 240 characters.' };
  }
  return { valid: true, normalized: trimmed };
}

// =============================================================================
// CODE 128B ENCODER (exact 11-module patterns + Stop 13-module pattern)
// =============================================================================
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

function encodeCode128B(value: string): string {
  const codes: number[] = [104]; // Start B
  let checksum = 104;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i) - 32;
    codes.push(c);
    checksum += c * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  let bits = '';
  for (const code of codes) {
    const pat = CODE128_PATTERNS[code];
    for (let i = 0; i < pat.length; i++) {
      const w = Number(pat[i]);
      bits += (i % 2 === 0 ? '1' : '0').repeat(w);
    }
  }
  return bits;
}

// =============================================================================
// EAN-13 ENCODER (GS1 L / G / R tables)
// =============================================================================
const EAN_L = [
  '0001101','0011001','0010011','0111101','0100011',
  '0110001','0101111','0111011','0110111','0001011',
];
const EAN_G = [
  '0100111','0110011','0011011','0100001','0011101',
  '0111001','0000101','0010001','0001001','0010111',
];
const EAN_R = [
  '1110010','1100110','1101100','1000010','1011100',
  '1001110','1010000','1000100','1001000','1110100',
];
const EAN_PARITY = [
  'LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG',
  'LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL',
];

function encodeEan13(digits13: string): string {
  const first = Number(digits13[0]);
  const parity = EAN_PARITY[first];
  let bits = '101'; // Left guard
  for (let i = 1; i <= 6; i++) {
    const d = Number(digits13[i]);
    bits += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d];
  }
  bits += '01010'; // Center guard
  for (let i = 7; i <= 12; i++) {
    bits += EAN_R[Number(digits13[i])];
  }
  bits += '101'; // Right guard
  return bits;
}

// =============================================================================
// CODE 39 ENCODER
// =============================================================================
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

function encodeCode39(value: string): string {
  const full = `*${value.toUpperCase()}*`;
  let bits = '';
  for (let i = 0; i < full.length; i++) {
    const pat = CODE39_MAP[full[i]];
    if (!pat) continue;
    for (let j = 0; j < pat.length; j++) {
      const w = pat[j] === 'w' ? 3 : 1;
      bits += (j % 2 === 0 ? '1' : '0').repeat(w);
    }
    if (i < full.length - 1) bits += '0';
  }
  return bits;
}

/** Render crisp 1D linear barcode SVG string (Code 128, EAN-13, Code 39). */
export function renderLinearBarcodeSvg(
  symbology: Exclude<BarcodeSymbology, 'QR'>,
  normalizedValue: string,
  barHeight = 44
): string {
  const bits =
    symbology === 'EAN13'
      ? encodeEan13(normalizedValue)
      : symbology === 'CODE39'
      ? encodeCode39(normalizedValue)
      : encodeCode128B(normalizedValue);

  const quiet = 8;
  const totalWidth = bits.length + quiet * 2;
  const rects: string[] = [];
  let x = 0;
  while (x < bits.length) {
    if (bits[x] === '1') {
      let run = 1;
      while (x + run < bits.length && bits[x + run] === '1') run++;
      rects.push(`<rect x="${x + quiet}" y="0" width="${run}" height="${barHeight}" fill="#000000"/>`);
      x += run;
    } else {
      x++;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${barHeight}" preserveAspectRatio="none" style="width:100%;height:100%;display:block;shape-rendering:crispEdges">${rects.join('')}</svg>`;
}
