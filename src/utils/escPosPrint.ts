/**
 * Pure TypeScript ESC/POS Thermal Printer Engine for 58mm (32 chars/line) & 80mm (48 chars/line).
 * Sends raw ESC/POS bytes directly over Web Bluetooth or Web Serial (USB/COM)
 * — completely bypassing broken Windows GDI / Generic-Text-Only drivers that feed blank paper!
 */

export interface EscPosReceiptPayload {
  shopName: string;
  address: string;
  phone: string;
  gstin?: string;
  fssai?: string;
  billNumber: string;
  orderType: string;
  dateText: string;
  tableLabel?: string;
  customerName: string;
  lines: { name: string; qty: number; total: string }[];
  subtotal: string;
  discount?: string | null;
  cgst: string;
  sgst: string;
  grandTotal: string;
  paymentMode: string;
  statusNote: string;
  footer: string;
  upiId?: string;
  paperWidthMm: 58 | 80;
}

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

/** Strip non-ASCII symbols like ₹ (which many 58mm ROMs print as garbage) -> Rs. */
function asciiSafe(input: string): string {
  return input
    .replace(/₹/g, 'Rs.')
    .replace(/[·•]/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

function padRight(text: string, width: number): string {
  const clean = asciiSafe(text);
  return clean.length >= width ? clean.slice(0, width) : clean + ' '.repeat(width - clean.length);
}

function padLeft(text: string, width: number): string {
  const clean = asciiSafe(text);
  return clean.length >= width ? clean.slice(clean.length - width) : ' '.repeat(width - clean.length) + clean;
}

function twoCol(left: string, right: string, totalCols: number): string {
  const r = asciiSafe(right);
  const maxLeft = Math.max(1, totalCols - r.length - 1);
  const l = asciiSafe(left).slice(0, maxLeft);
  const gap = Math.max(1, totalCols - l.length - r.length);
  return l + ' '.repeat(gap) + r;
}

function wrapLines(text: string, maxCols: number): string[] {
  const clean = asciiSafe(text);
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    if (!line) {
      line = w;
    } else if (line.length + 1 + w.length <= maxCols) {
      line += ' ' + w;
    } else {
      out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  return out;
}

export function encodeEscPosReceipt(data: EscPosReceiptPayload): Uint8Array {
  const cols = data.paperWidthMm === 80 ? 48 : 32;
  const bytes: number[] = [];
  const enc = new TextEncoder();

  const push = (...vals: number[]) => bytes.push(...vals);
  const textLine = (str: string) => {
    bytes.push(...enc.encode(str));
    push(LF);
  };
  const sep = (ch = '-') => textLine(ch.repeat(cols));
  const align = (mode: 0 | 1 | 2) => push(ESC, 0x61, mode); // 0=left,1=center,2=right
  const bold = (on: boolean) => push(ESC, 0x45, on ? 1 : 0);
  // 0x00=normal, 0x01=double-height, 0x10=double-width, 0x11=double-both
  const textSize = (mode: 0x00 | 0x01 | 0x10 | 0x11) => push(GS, 0x21, mode);

  /** Native ESC/POS QR Code (GS ( k — Model 2, sharp vector-like thermal dots, scannable in 1 tap!) */
  const printQrCode = (content: string, moduleSize = 5) => {
    const qrData = enc.encode(content);
    const storeLen = qrData.length + 3;
    const pL = storeLen & 0xff;
    const pH = (storeLen >> 8) & 0xff;

    // 1. Select Model 2 (cn=49, fn=65)
    push(GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
    // 2. Module size (fn=67): 4..6 works best on 58mm thermal rolls
    push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, moduleSize);
    // 3. Error correction level M (fn=69, 49='M')
    push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);
    // 4. Store QR data in symbol storage (fn=80)
    push(GS, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30);
    bytes.push(...qrData);
    // 5. Print stored QR code (fn=81)
    push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
    push(LF);
  };

  // Initialize printer + tight line spacing for crisp compact bills
  push(ESC, 0x40);
  push(ESC, 0x33, 24);

  // Header (Bold Double-Height Shop Name)
  align(1);
  bold(true);
  textSize(0x01);
  for (const l of wrapLines(data.shopName.toUpperCase(), cols)) textLine(l);
  textSize(0x00);
  bold(false);
  if (data.address) for (const l of wrapLines(data.address, cols)) textLine(l);
  if (data.phone) textLine(`Ph: ${asciiSafe(data.phone)}`);
  if (data.gstin) {
    bold(true);
    textLine(`GSTIN: ${asciiSafe(data.gstin)}`);
    bold(false);
  }
  if (data.fssai) textLine(`FSSAI: ${asciiSafe(data.fssai)}`);
  sep('=');

  // Bill meta
  align(0);
  textLine(twoCol(`Bill: ${data.billNumber}`, data.orderType, cols));
  textLine(twoCol(data.dateText, data.tableLabel ? `Tbl: ${data.tableLabel}` : '', cols));
  textLine(`Party: ${asciiSafe(data.customerName).slice(0, cols - 7)}`);
  sep('-');

  // Items header (exact 32-col fit: 18 item + 4 qty + 10 amt)
  const qtyW = 4;
  const amtW = 10;
  const itemW = cols - qtyW - amtW;
  bold(true);
  textLine(padRight('Item', itemW) + padLeft('Qty', qtyW) + padLeft('Amt', amtW));
  bold(false);
  sep('-');

  for (const l of data.lines) {
    const qtyStr = padLeft(String(l.qty), qtyW);
    const amtStr = padLeft(l.total.replace('₹', ''), amtW);
    const nameLines = wrapLines(l.name, itemW);
    if (nameLines.length === 0) continue;
    textLine(padRight(nameLines[0], itemW) + qtyStr + amtStr);
    for (let i = 1; i < nameLines.length; i++) {
      textLine(nameLines[i]);
    }
  }
  sep('-');

  // Totals
  textLine(twoCol('Subtotal', data.subtotal, cols));
  if (data.discount) textLine(twoCol('Discount', `-${data.discount}`, cols));
  textLine(twoCol('CGST', data.cgst, cols));
  textLine(twoCol('SGST', data.sgst, cols));
  sep('=');
  bold(true);
  textSize(0x01);
  textLine(twoCol('TOTAL', data.grandTotal, cols));
  textSize(0x00);
  bold(false);
  sep('=');
  textLine(twoCol(`Mode: ${data.paymentMode}`, data.statusNote, cols));

  // Real Scannable Dynamic UPI QR Code (exact bill amount!)
  if (data.upiId && data.statusNote !== 'CANCELLED') {
    const amountNum = asciiSafe(data.grandTotal).replace(/[^0-9.]/g, '') || '0.00';
    const upiUri = `upi://pay?pa=${encodeURIComponent(data.upiId.trim())}&pn=${encodeURIComponent(
      asciiSafe(data.shopName)
    )}&am=${amountNum}&cu=INR&tn=${encodeURIComponent(asciiSafe(data.billNumber))}`;
    sep('-');
    align(1);
    bold(true);
    textLine('SCAN & PAY VIA UPI');
    bold(false);
    printQrCode(upiUri, data.paperWidthMm === 80 ? 6 : 5);
    textLine(asciiSafe(data.upiId));
  }

  sep('-');
  align(1);
  for (const l of wrapLines(data.footer || 'Thank you! Visit again.', cols)) textLine(l);
  textLine('Powered by SNG POS');

  // Reset line spacing & feed ONLY 3 lines for clean tear-off (zero wasted paper!) + partial cut
  push(ESC, 0x32);
  push(ESC, 0x64, 3);
  push(GS, 0x56, 0x42, 0x00);

  return new Uint8Array(bytes);
}

/** Plain-text preview / fallback download */
export function encodePlainTextReceipt(data: EscPosReceiptPayload): string {
  const cols = data.paperWidthMm === 80 ? 48 : 32;
  const qtyW = 4;
  const amtW = 10;
  const itemW = cols - qtyW - amtW;
  const out: string[] = [];
  const line = '-'.repeat(cols);

  out.push(...wrapLines(data.shopName.toUpperCase(), cols));
  if (data.address) out.push(...wrapLines(data.address, cols));
  if (data.phone) out.push(`Ph: ${asciiSafe(data.phone)}`);
  if (data.gstin) out.push(`GSTIN: ${asciiSafe(data.gstin)}`);
  out.push(line);
  out.push(twoCol(`Bill: ${data.billNumber}`, data.orderType, cols));
  out.push(twoCol(data.dateText, data.tableLabel ? `Tbl:${data.tableLabel}` : '', cols));
  out.push(`Party: ${asciiSafe(data.customerName).slice(0, cols - 7)}`);
  out.push(line);
  out.push(padRight('Item', itemW) + padLeft('Qty', qtyW) + padLeft('Amt', amtW));
  for (const l of data.lines) {
    const nameLines = wrapLines(l.name, itemW);
    out.push(padRight(nameLines[0] || '', itemW) + padLeft(String(l.qty), qtyW) + padLeft(l.total.replace('₹', ''), amtW));
    for (let i = 1; i < nameLines.length; i++) out.push(nameLines[i]);
  }
  out.push(line);
  out.push(twoCol('Subtotal', data.subtotal, cols));
  if (data.discount) out.push(twoCol('Discount', `-${data.discount}`, cols));
  out.push(twoCol('CGST', data.cgst, cols));
  out.push(twoCol('SGST', data.sgst, cols));
  out.push(line);
  out.push(twoCol('TOTAL', data.grandTotal, cols));
  out.push(twoCol(`Mode: ${data.paymentMode}`, data.statusNote, cols));
  out.push(line);
  out.push(...wrapLines(data.footer || 'Thank you! Visit again.', cols));
  return out.join('\n');
}

// Common BLE GATT thermal printer service UUIDs
const BLE_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
];

type NavigatorWithHardware = Navigator & {
  bluetooth?: {
    requestDevice: (opts: { acceptAllDevices?: boolean; optionalServices?: string[] }) => Promise<{
      gatt?: {
        connect: () => Promise<{
          getPrimaryServices: () => Promise<
            {
              getCharacteristics: () => Promise<
                {
                  properties: { write?: boolean; writeWithoutResponse?: boolean };
                  writeValue: (v: BufferSource) => Promise<void>;
                  writeValueWithoutResponse?: (v: BufferSource) => Promise<void>;
                }[]
              >;
            }[]
          >;
          disconnect: () => void;
        }>;
      };
    }>;
  };
  serial?: {
    requestPort: () => Promise<{
      open: (opts: { baudRate: number }) => Promise<void>;
      close: () => Promise<void>;
      writable: WritableStream<Uint8Array> | null;
    }>;
  };
};

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as NavigatorWithHardware).bluetooth);
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as NavigatorWithHardware).serial);
}

/** Direct ESC/POS print over Bluetooth (works in Chrome on Windows, Android, macOS). */
export async function printEscPosViaBluetooth(payload: EscPosReceiptPayload): Promise<{ ok: boolean; error?: string }> {
  const nav = navigator as NavigatorWithHardware;
  if (!nav.bluetooth) {
    return { ok: false, error: 'Web Bluetooth is not supported in this browser. Use Chrome or Edge.' };
  }
  try {
    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_SERVICE_UUIDS,
    });
    const server = await device.gatt?.connect();
    if (!server) return { ok: false, error: 'Could not connect to Bluetooth printer.' };

    const services = await server.getPrimaryServices();
    let writableChar: {
      properties: { write?: boolean; writeWithoutResponse?: boolean };
      writeValue: (v: BufferSource) => Promise<void>;
      writeValueWithoutResponse?: (v: BufferSource) => Promise<void>;
    } | null = null;

    for (const svc of services) {
      const chars = await svc.getCharacteristics();
      const hit = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
      if (hit) {
        writableChar = hit;
        break;
      }
    }

    if (!writableChar) {
      server.disconnect();
      return { ok: false, error: 'No writable print characteristic found on this Bluetooth device.' };
    }

    const bytes = encodeEscPosReceipt(payload);
    // Send in safe 100-byte BLE chunks
    const chunkSize = 100;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.slice(i, i + chunkSize);
      if (writableChar.properties.writeWithoutResponse && writableChar.writeValueWithoutResponse) {
        await writableChar.writeValueWithoutResponse(chunk);
      } else {
        await writableChar.writeValue(chunk);
      }
    }
    setTimeout(() => {
      try {
        server.disconnect();
      } catch {
        // ignore
      }
    }, 500);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Bluetooth print cancelled.';
    return { ok: false, error: msg };
  }
}

/** Send raw ESC/POS bytes to the local Windows RAW Print Bridge (http://127.0.0.1:9101). */
const BRIDGE_URL = 'http://127.0.0.1:9101';

export async function checkLocalPrintBridge(): Promise<{ online: boolean; printer?: string }> {
  try {
    const res = await fetch(`${BRIDGE_URL}/health`, { method: 'GET' });
    if (!res.ok) return { online: false };
    const data = (await res.json()) as { ok?: boolean; printer?: string };
    return { online: Boolean(data.ok), printer: data.printer };
  } catch {
    return { online: false };
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function printEscPosViaLocalBridge(
  payload: EscPosReceiptPayload,
  printerName?: string
): Promise<{ ok: boolean; printer?: string; error?: string }> {
  try {
    const bytes = encodeEscPosReceipt(payload);
    const res = await fetch(`${BRIDGE_URL}/print-raw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        printer: printerName || 'POS-58',
        docName: `SNG ${payload.billNumber}`,
        dataBase64: uint8ToBase64(bytes),
      }),
    });
    const data = (await res.json()) as { ok?: boolean; printer?: string; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || `Bridge error HTTP ${res.status}` };
    }
    return { ok: true, printer: data.printer };
  } catch {
    return {
      ok: false,
      error: 'Local RAW Print Bridge is not running on http://127.0.0.1:9101.',
    };
  }
}

/** Direct ESC/POS print over USB/Serial COM port (works in Chrome/Edge on Windows). */
export async function printEscPosViaSerial(payload: EscPosReceiptPayload): Promise<{ ok: boolean; error?: string }> {
  const nav = navigator as NavigatorWithHardware;
  if (!nav.serial) {
    return { ok: false, error: 'Web Serial is not supported in this browser. Use Chrome or Edge.' };
  }
  try {
    const port = await nav.serial.requestPort();
    await port.open({ baudRate: 9600 });
    const writer = port.writable?.getWriter();
    if (!writer) {
      await port.close();
      return { ok: false, error: 'Selected port is not writable.' };
    }
    const bytes = encodeEscPosReceipt(payload);
    await writer.write(bytes);
    writer.releaseLock();
    await port.close();
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'USB / Serial print cancelled.';
    return { ok: false, error: msg };
  }
}
