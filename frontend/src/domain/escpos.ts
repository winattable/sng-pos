/**
 * Pure TypeScript RAW ESC/POS Thermal Receipt Builder & Local Print Bridge Client.
 * Sends raw ESC/POS bytes directly to Windows POS-58 / POS-80 printers via
 * `http://127.0.0.1:9101/print-raw`, completely bypassing Chrome & Windows GDI
 * 3276mm blank-paper feed bugs.
 */
import type { Bill, BillLine, Shop } from '../db/types';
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
