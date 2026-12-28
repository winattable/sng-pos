/**
 * Pure TypeScript RAW ESC/POS Thermal Receipt Builder & Local Print Bridge Client.
 * Sends raw ESC/POS bytes directly to Windows POS-58 / POS-80 printers via
 * `http://127.0.0.1:9101/print-raw`, completely bypassing Chrome & Windows GDI
 * 3276mm blank-paper feed bugs.
 */
import type { Bill, BillLine, SavedBarcode, Shop } from '../db/types';
import { buildUpiUri } from './billNumber';
import { formatDateTime } from './money';

const BRIDGE_URL = 'http://127.0.0.1:9101';

// ESC/POS command constants
const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

function asciiBytes(str: string): number[] {
  // Replace rupee symbol and non-ASCII punctuation so 58mm thermal ROM prints cleanly
  const clean = str
    .replace(/₹/g, 'Rs.')
    .replace(/[–—]/g, '-')
    .replace(/[·•]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7e\n]/g, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    out.push(clean.charCodeAt(i));
  }
  return out;
}

function fmtRs(paise: number): string {
  const neg = paise < 0;
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const body = rem === 0 ? String(rupees) : `${rupees}.${String(rem).padStart(2, '0')}`;
  return `${neg ? '-' : ''}Rs.${body}`;
}

function padRow(left: string, right: string, width: number): string {
  const maxLeft = Math.max(4, width - right.length - 1);
  const l = left.length > maxLeft ? left.slice(0, maxLeft) : left;
  const spaces = Math.max(1, width - l.length - right.length);
  return l + ' '.repeat(spaces) + right;
}

export function buildEscPosReceiptBytes(params: {
  shop: Shop;
  bill: Bill;
  lines: BillLine[];
  paperWidthMm: 58 | 80;
  duplicate?: boolean;
}): Uint8Array {
  const { shop, bill, lines, paperWidthMm, duplicate } = params;
  const cols = paperWidthMm === 58 ? 32 : 48;
  const dash = '-'.repeat(cols);
  const buf: number[] = [];

  const push = (...bytes: number[]) => buf.push(...bytes);
  const line = (text = '') => {
    buf.push(...asciiBytes(text), LF);
  };
  const align = (mode: 0 | 1 | 2) => push(ESC, 0x61, mode); // 0=left, 1=center, 2=right
  const bold = (on: boolean) => push(ESC, 0x45, on ? 1 : 0);
  const doubleSize = (on: boolean) => push(GS, 0x21, on ? 0x11 : 0x00);

  /** Native ESC/POS QR Code (GS ( k — Model 2, sharp & scannable on 58mm/80mm thermal rolls) */
  const printQrCode = (content: string, moduleSize = 5) => {
    const enc = new TextEncoder();
    const qrData = enc.encode(content);
    const storeLen = qrData.length + 3;
    const pL = storeLen & 0xff;
    const pH = (storeLen >> 8) & 0xff;
    // 1. Select Model 2 (cn=49, fn=65)
    push(GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
    // 2. Module size (fn=67): 5 fits 58mm cleanly
    push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, moduleSize);
    // 3. Error correction level M (fn=69, 49='M')
    push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);
    // 4. Store QR data in symbol storage (fn=80)
    push(GS, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30);
    for (let i = 0; i < qrData.length; i++) buf.push(qrData[i]);
    // 5. Print stored QR code (fn=81)
    push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
    push(LF);
  };

  // Initialize printer
  push(ESC, 0x40);

  // Shop header
  align(1);
  bold(true);
  doubleSize(true);
  line(shop.name || 'SNG POS');
  doubleSize(false);
  bold(false);
  if (shop.receiptShowAddress && shop.address) line(shop.address);
  if (shop.receiptShowPhone && shop.phone) line(`Ph: ${shop.phone}`);
  if (shop.receiptShowGstin && shop.gstin) line(`GSTIN: ${shop.gstin}`);
  if (duplicate) {
    bold(true);
    line('*** DUPLICATE COPY ***');
    bold(false);
  }

  // Meta
  align(0);
  line(dash);
  line(padRow(`Bill: ${bill.billNumber}`, formatDateTime(bill.createdAt), cols));
  if (shop.receiptShowCustomer) {
    line(`Cust: ${bill.customerName}${bill.customerPhone ? ` (${bill.customerPhone})` : ''}`);
  }
  if (shop.receiptShowCashier && bill.staffName) {
    line(`Cashier: ${bill.staffName}`);
  }
  line(dash);

  // Column header
  bold(true);
  line(padRow('Item', 'Qty   Amt', cols));
  bold(false);
  line(dash);

  // Items
  for (const l of lines) {
    const qtyAmt = `${l.quantity}  ${fmtRs(l.lineTotalPaise)}`;
    if (l.itemName.length + qtyAmt.length + 1 <= cols) {
      line(padRow(l.itemName, qtyAmt, cols));
    } else {
      line(l.itemName.slice(0, cols));
      line(padRow(`  x${l.quantity}`, fmtRs(l.lineTotalPaise), cols));
    }
  }

  line(dash);

  // Totals
  const taxable = Math.max(
    0,
    bill.grandTotalPaise - bill.taxPaise - bill.roundOffPaise + bill.discountPaise
  );
  line(padRow(bill.taxPaise > 0 ? 'Taxable Value' : 'Subtotal', fmtRs(taxable), cols));
  if (bill.discountPaise > 0) {
    line(padRow('Discount', `-${fmtRs(bill.discountPaise)}`, cols));
  }
  if (shop.receiptShowTaxSplit && bill.taxPaise > 0) {
    if (bill.isInterState) {
      line(padRow('IGST', fmtRs(bill.igstPaise), cols));
    } else {
      line(padRow('CGST', fmtRs(bill.cgstPaise), cols));
      line(padRow('SGST', fmtRs(bill.sgstPaise), cols));
    }
  }
  if (bill.roundOffPaise !== 0) {
    line(padRow('Round Off', fmtRs(bill.roundOffPaise), cols));
  }

  line(dash);
  bold(true);
  line(padRow('GRAND TOTAL', fmtRs(bill.grandTotalPaise), cols));
  bold(false);
  line(padRow(`Paid (${bill.paymentSummary || 'CASH'})`, fmtRs(bill.grandTotalPaise), cols));
  line(dash);

  // UPI QR Code for exact bill amount (uses shop UPI ID or demo UPI ID)
  if (bill.status !== 'VOID' && shop.receiptShowUpiQr !== false && bill.grandTotalPaise > 0) {
    const effectiveUpiId = (shop.upiId || '').trim() || 'sngdemo@upi';
    const upiUri = buildUpiUri({
      upiId: effectiveUpiId,
      shopName: shop.name || 'SNG POS',
      amountPaise: bill.grandTotalPaise,
      invoiceNo: bill.billNumber,
    });
    if (upiUri) {
      align(1);
      bold(true);
      line(`SCAN & PAY ${fmtRs(bill.grandTotalPaise)}`);
      bold(false);
      printQrCode(upiUri, paperWidthMm === 80 ? 6 : 5);
      line(`UPI: ${effectiveUpiId}`);
      line(dash);
    }
  }

  // Footer
  align(1);
  line(shop.receiptFooter || 'Thank you for shopping with us!');

  // Exactly 3 short feed lines so tear-bar aligns cleanly with ZERO blank roll waste
  push(LF, LF, LF);
  // Partial cut (ignored gracefully by tear-bar mobile printers)
  push(GS, 0x56, 0x42, 0x00);

  return new Uint8Array(buf);
}

export function buildEscPosTestBytes(shopName: string, printerName: string, paperWidthMm: 58 | 80): Uint8Array {
  const cols = paperWidthMm === 58 ? 32 : 48;
  const dash = '-'.repeat(cols);
  const buf: number[] = [ESC, 0x40, ESC, 0x61, 1, ESC, 0x45, 1];
  const line = (s: string) => buf.push(...asciiBytes(s), LF);
  line(shopName || 'SNG POS');
  buf.push(ESC, 0x45, 0);
  line(dash);
  line('THERMAL PRINTER OK');
  line(`${printerName} (${paperWidthMm}mm RAW)`);
  line('ZERO BLANK PAPER MODE');
  line(dash);
  buf.push(LF, LF, LF);
  return new Uint8Array(buf);
}

/**
 * Native ESC/POS Barcode & QR Label Encoder for 58mm (384 dots) & 80mm (576 dots) thermal printers.
 * Uses hardware-native GS w (module width), GS h (dot height), GS k (Code 128 / EAN-13 / Code 39),
 * and GS ( k (Model 2 QR) commands — zero blank roll feed, razor-sharp 203 DPI scannability!
 */
export function buildEscPosBarcodeLabelsBytes(params: {
  entries: Array<{ barcode: SavedBarcode; copies: number }>;
  shopName?: string;
  paperWidthMm: 58 | 80;
  widthPct?: number;
  heightPx?: number;
}): Uint8Array {
  const { entries, shopName, paperWidthMm, widthPct, heightPx } = params;
  const cols = paperWidthMm === 58 ? 32 : 48;
  const dash = '-'.repeat(cols);
  const buf: number[] = [];
  const enc = new TextEncoder();

  const push = (...bytes: number[]) => buf.push(...bytes);
  const line = (text = '') => {
    buf.push(...asciiBytes(text), LF);
  };
  const align = (mode: 0 | 1 | 2) => push(ESC, 0x61, mode);
  const bold = (on: boolean) => push(ESC, 0x45, on ? 1 : 0);

  // Initialize printer + compact line spacing (24 dots)
  push(ESC, 0x40);
  push(ESC, 0x33, 24);

  let totalPrinted = 0;
  for (const entry of entries) {
    const b = entry.barcode;
    const count = Math.min(500, Math.max(1, Math.floor(entry.copies) || 1));
    const wPct = Math.min(140, Math.max(50, widthPct ?? b.barcodeWidthPct ?? 100));
    const hPx = Math.min(90, Math.max(22, heightPx ?? b.barcodeHeightPx ?? 44));

    // Calibrate GS w (module width) for 58mm (384 dots) vs 80mm (576 dots)
    const moduleW =
      paperWidthMm === 58
        ? wPct < 75
          ? 1
          : wPct > 120 && b.codeValue.length <= 10
          ? 3
          : 2
        : wPct < 75
        ? 2
        : wPct > 115
        ? 3
        : 2;

    // Calibrate GS h (height in 203-DPI dots: 48..120 dots -> 6mm..15mm)
    const dotHeight = Math.min(120, Math.max(44, Math.round(hPx * 1.45)));

    for (let i = 0; i < count; i++) {
      if (totalPrinted > 0) {
        align(1);
        line(dash);
      }
      totalPrinted++;

      align(1);
      if (b.showShopName && shopName) {
        line(shopName.slice(0, cols));
      }
      bold(true);
      line(b.title.slice(0, cols));
      bold(false);
      if (b.extraLine) {
        line(b.extraLine.slice(0, cols));
      }

      const rawVal = b.codeValue.trim();
      if (b.symbology === 'QR_CODE') {
        const qrData = enc.encode(rawVal);
        const storeLen = qrData.length + 3;
        const modSize = Math.min(7, Math.max(3, Math.round(5 * (wPct / 100))));
        push(GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
        push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, modSize);
        push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);
        push(GS, 0x28, 0x6b, storeLen & 0xff, (storeLen >> 8) & 0xff, 0x31, 0x50, 0x30);
        for (let k = 0; k < qrData.length; k++) buf.push(qrData[k]);
        push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
        push(LF);
      } else {
        // Set width (GS w), height (GS h), HRI off (GS H 0 — we print crisp centered text below)
        push(GS, 0x77, moduleW);
        push(GS, 0x68, dotHeight);
        push(GS, 0x48, 0x00);

        if (b.symbology === 'EAN_13') {
          const digits = rawVal.replace(/\D/g, '').slice(0, 13);
          const payload = enc.encode(digits);
          push(GS, 0x6b, 67, payload.length);
          for (let k = 0; k < payload.length; k++) buf.push(payload[k]);
        } else if (b.symbology === 'CODE_39') {
          const payload = enc.encode(rawVal.toUpperCase());
          push(GS, 0x6b, 69, payload.length);
          for (let k = 0; k < payload.length; k++) buf.push(payload[k]);
        } else {
          // Code 128B: prefix "{B" (0x7B 0x42)
          const payload = enc.encode(`{B${rawVal}`);
          push(GS, 0x6b, 73, payload.length);
          for (let k = 0; k < payload.length; k++) buf.push(payload[k]);
        }
        push(LF);
      }

      if (b.showCodeText) {
        line(rawVal);
      }

      // MRP, Shop Price & Discount line
      const parts: string[] = [];
      if (b.showMrp && b.mrpPaise > 0) parts.push(`MRP ${fmtRs(b.mrpPaise)}`);
      if (b.showPrice && b.pricePaise > 0) parts.push(`Shop ${fmtRs(b.pricePaise)}`);
      if (b.showDiscount !== false && b.mrpPaise > 0 && b.pricePaise > 0 && b.mrpPaise > b.pricePaise) {
        const pct = Math.round(((b.mrpPaise - b.pricePaise) / b.mrpPaise) * 100);
        parts.push(`${pct}% OFF`);
      }
      if (parts.length > 0) {
        bold(true);
        const joined = parts.join('  ');
        if (joined.length <= cols) {
          line(joined);
        } else {
          for (const p of parts) line(p);
        }
        bold(false);
      }

      // Small tear gap after each label
      push(LF);
    }
  }

  // Final tear-bar feed (2 short lines) + partial cut
  push(LF, LF);
  push(GS, 0x56, 0x42, 0x00);

  return new Uint8Array(buf);
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export async function checkLocalPrintBridge(): Promise<{
  available: boolean;
  printer?: string;
  printers?: string[];
}> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 900);
    const res = await fetch(`${BRIDGE_URL}/health`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return { available: false };
    const data = await res.json();
    return {
      available: Boolean(data?.ok),
      printer: data?.printer,
      printers: data?.printers,
    };
  } catch {
    return { available: false };
  }
}

export async function sendRawToLocalBridge(
  bytes: Uint8Array,
  docName = 'SNG POS Receipt',
  printer?: string
): Promise<{ ok: boolean; printer?: string; error?: string }> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(`${BRIDGE_URL}/print-raw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        printer: printer || '',
        docName,
        dataBase64: bytesToBase64(bytes),
      }),
      signal: ctrl.signal,
    });
    clearTimeout(t);
    const data = await res.json();
    if (res.ok && data?.ok) {
      return { ok: true, printer: data.printer };
    }
    return { ok: false, error: data?.error || 'Bridge print failed' };
  } catch {
    return { ok: false, error: 'Local print bridge not running' };
  }
}
