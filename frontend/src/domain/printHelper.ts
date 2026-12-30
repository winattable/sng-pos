/**
 * Isolated zero-SVG, classic-<table> thermal & A4 print engine (ported from the proven v1 POS-58 engine).
 *
 * Why this prevents 100cm blank thermal paper on Windows POS-58 / POS-80 drivers:
 * - Opens a brand-new clean popup window (with hidden iframe fallback) containing ZERO Tailwind CSS,
 *   ZERO flexbox, ZERO inline <svg>, and ZERO border-radius.
 * - Uses classic <table> layout at exact thermal head widths: 48mm (58mm roll) and 72mm (80mm roll).
 * - Converts UPI QR to a monochrome PNG <img>.
 * - Measures exact `#receipt` height in mm inside the isolated document and injects a concrete
 *   `@page { size: 58mm <exactHeight>mm; margin: 0mm; }` rule right before printing.
 */
import QRCode from 'qrcode';

const PX_TO_MM = 25.4 / 96;

export function measurePrintSurfaceHeightMm(widthMm: number, extraBottomMm = 8): number {
  const surface = document.getElementById('print-surface');
  if (!surface) return 90;

  const prevCssText = surface.style.cssText;
  surface.style.cssText = [
    'display: block !important',
    'position: fixed !important',
    'left: -99999px !important',
    'top: 0 !important',
    `width: ${widthMm}mm !important`,
    'height: auto !important',
    'visibility: hidden !important',
    'pointer-events: none !important',
    'margin: 0 !important',
    'padding: 0 !important',
  ].join('; ');

  const rect = surface.getBoundingClientRect();
  const measuredPx = Math.max(rect.height, surface.scrollHeight);
  surface.style.cssText = prevCssText;

  const measuredMm = Math.ceil(measuredPx * PX_TO_MM) + extraBottomMm;
  return Math.max(35, Math.min(2000, measuredMm));
}

export function triggerSurfacePrint(pageCss: string): void {
  let styleEl = document.getElementById('sng-dynamic-page-style');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'sng-dynamic-page-style';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@media print { ${pageCss} }`;

  document.body.classList.add('sng-printing-surface');

  const cleanup = () => {
    document.body.classList.remove('sng-printing-surface');
  };

  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1500);
}

export function triggerThermalRollPrint(rollWidthMm: 58 | 80): void {
  const printableWidthMm = rollWidthMm === 58 ? 48 : 72;
  const exactHeightMm = measurePrintSurfaceHeightMm(printableWidthMm, 6);
  triggerSurfacePrint(`@page { size: ${rollWidthMm}mm ${exactHeightMm}mm; margin: 0mm; }`);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface StandaloneReceiptData {
  shopName: string;
  address?: string;
  phone?: string;
  gstin?: string;
  footer: string;
  showGstin?: boolean;
  showAddress?: boolean;
  showPhone?: boolean;
  showCustomer?: boolean;
  showCashier?: boolean;
  showTaxSplit?: boolean;
  showUpiQr?: boolean;
  upiId?: string;
  upiUri?: string;
  duplicate?: boolean;
  billNumber: string;
  dateText: string;
  customerName: string;
  customerPhone?: string;
  cashierName?: string;
  lines: { name: string; qty: number; hsn?: string; total: string }[];
  subtotalLabel: string;
  subtotal: string;
  discount?: string | null;
  isInterState?: boolean;
  igst?: string;
  cgst?: string;
  sgst?: string;
  roundOff?: string | null;
  grandTotal: string;
  paymentSummary: string;
  mrpSavings?: string | null;
}

function buildStandaloneReceiptHtml(
  data: StandaloneReceiptData & { qrPngDataUrl?: string },
  paper: '58MM' | '80MM' | 'A4'
): string {
  const isThermal = paper !== 'A4';
  const printWidthMm = paper === '80MM' ? 72 : 48;
  const qrSizeMm = paper === '80MM' ? 24 : 20;

  if (!isThermal) {
    const rowsHtml = data.lines
      .map(
        (l, i) => `<tr>
          <td>${i + 1}</td>
          <td class="bold">${escapeHtml(l.name)}${l.hsn ? `<div class="muted">HSN: ${escapeHtml(l.hsn)}</div>` : ''}</td>
          <td class="center">${l.qty}</td>
          <td class="right bold">${escapeHtml(l.total)}</td>
        </tr>`
      )
      .join('');

    return `<!doctype html>
<html><head><meta charset="utf-8" /><title>${escapeHtml(data.billNumber)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif; font-size: 12px; line-height: 1.4; }
  table { width: 100%; border-collapse: collapse; }
  .head td { vertical-align: top; border-bottom: 2px solid #000; padding-bottom: 10px; }
  .brand { font-size: 18px; font-weight: 800; text-transform: uppercase; }
  .muted { color: #222; font-size: 11px; }
  .right { text-align: right; }
  .center { text-align: center; }
  .bold { font-weight: 700; }
  .meta { background: #f4f4f4; margin: 12px 0; }
  .meta td { padding: 8px 10px; }
  .items th, .items td { border-bottom: 1px solid #ddd; padding: 6px 8px; text-align: left; }
  .items th { background: #eee; font-weight: 700; }
  .totals td { padding: 3px 0; }
  .grand td { border-top: 2px solid #000; padding-top: 6px; font-size: 15px; font-weight: 800; }
  .footer { margin-top: 16px; border-top: 1px dashed #666; padding-top: 8px; text-align: center; font-size: 11px; }
</style></head>
<body>
  <table class="head"><tr>
    <td>
      <div class="brand">${escapeHtml(data.shopName)}</div>
      ${data.showAddress && data.address ? `<div class="muted">${escapeHtml(data.address)}</div>` : ''}
      ${data.showPhone && data.phone ? `<div class="muted">Ph: ${escapeHtml(data.phone)}</div>` : ''}
      ${data.showGstin && data.gstin ? `<div class="bold" style="font-size:11px;margin-top:2px;">GSTIN: ${escapeHtml(data.gstin)}</div>` : ''}
    </td>
    <td class="right">
      <div class="bold" style="font-size:11px;text-transform:uppercase;">Tax Invoice</div>
      <div class="bold" style="font-size:16px;">${escapeHtml(data.billNumber)}</div>
      <div class="muted">${escapeHtml(data.dateText)}</div>
      <div style="font-size:11px;">Paid (${escapeHtml(data.paymentSummary)})</div>
    </td>
  </tr></table>
  <table class="meta"><tr>
    <td><div class="muted bold">BILLED TO</div><div class="bold">${escapeHtml(data.customerName)}${data.customerPhone ? ` (${escapeHtml(data.customerPhone)})` : ''}</div></td>
    <td class="right">${data.showCashier && data.cashierName ? `<div class="muted bold">CASHIER</div><div>${escapeHtml(data.cashierName)}</div>` : ''}</td>
  </tr></table>
  <table class="items">
    <thead><tr><th>#</th><th>Item</th><th class="center">Qty</th><th class="right">Amount</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <table style="margin-top:12px;"><tr>
    <td style="vertical-align:top;width:55%;">
      ${data.showUpiQr && data.qrPngDataUrl ? `<img src="${data.qrPngDataUrl}" alt="UPI QR" style="width:92px;height:92px;display:block;" /><div class="muted" style="margin-top:4px;">Scan &amp; Pay: ${escapeHtml(data.upiId || '')}</div>` : ''}
    </td>
    <td style="vertical-align:top;width:45%;">
      <table class="totals">
        <tr><td>${escapeHtml(data.subtotalLabel)}</td><td class="right">${escapeHtml(data.subtotal)}</td></tr>
        ${data.discount ? `<tr><td>Discount</td><td class="right">-${escapeHtml(data.discount)}</td></tr>` : ''}
        ${data.showTaxSplit && data.isInterState && data.igst ? `<tr><td>IGST</td><td class="right">${escapeHtml(data.igst)}</td></tr>` : ''}
        ${data.showTaxSplit && !data.isInterState && data.cgst ? `<tr><td>CGST</td><td class="right">${escapeHtml(data.cgst)}</td></tr>` : ''}
        ${data.showTaxSplit && !data.isInterState && data.sgst ? `<tr><td>SGST</td><td class="right">${escapeHtml(data.sgst)}</td></tr>` : ''}
        ${data.roundOff ? `<tr><td>Round Off</td><td class="right">${escapeHtml(data.roundOff)}</td></tr>` : ''}
        <tr class="grand"><td>GRAND TOTAL</td><td class="right">${escapeHtml(data.grandTotal)}</td></tr>
      </table>
    </td>
  </tr></table>
  <div class="footer">
    <div>${escapeHtml(data.footer)}</div>
    <div style="margin-top:6px;font-weight:700;font-size:10.5px;">Powered by SNG POS · Smart Billing &amp; POS · +91 73856 29784</div>
  </div>
</body></html>`;
  }

  const itemRows = data.lines
    .map(
      (l) => `<tr>
        <td class="item">${escapeHtml(l.name)}</td>
        <td class="qty">${l.qty}</td>
        <td class="amt">${escapeHtml(l.total.replace(/₹/g, ''))}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html><head><meta charset="utf-8" /><title>${escapeHtml(data.billNumber)}</title>
<style id="sng-page-style">@page { size: ${paper === '80MM' ? 80 : 58}mm 100mm; margin: 0mm; }</style>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${printWidthMm}mm;
    height: auto;
    min-height: 0;
    margin: 0;
    padding: 0;
    background: #FFFFFF;
    color: #000000;
    font-family: 'Courier New', Consolas, monospace;
    font-size: ${paper === '80MM' ? '10.5px' : '9px'};
    line-height: 1.25;
  }
  #receipt {
    display: block;
    position: relative;
    top: 0;
    left: 0;
    width: ${printWidthMm}mm;
    padding: 1mm 1mm 3mm 1mm;
    color: #000000;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  td, th { padding: 1px 0; vertical-align: top; color: #000000; }
  .c { text-align: center; }
  .r { text-align: right; white-space: nowrap; }
  .b { font-weight: 700; }
  .name { font-size: ${paper === '80MM' ? '13px' : '11px'}; font-weight: 700; text-transform: uppercase; }
  .sm { font-size: ${paper === '80MM' ? '9.5px' : '8px'}; }
  .sep { border-top: 1px dashed #000000; margin: 3px 0; height: 0; }
  th { border-bottom: 1px solid #000000; font-weight: 700; text-align: left; padding-bottom: 2px; }
  .item { width: 58%; word-wrap: break-word; padding-right: 2px; }
  .qty { width: 14%; text-align: center; }
  .amt { width: 28%; text-align: right; white-space: nowrap; }
  .grand td { border-top: 1px solid #000000; padding-top: 2px; font-size: ${paper === '80MM' ? '12.5px' : '11px'}; font-weight: 700; }
</style></head>
<body><div id="receipt">
  <div class="c">
    <div class="name">${escapeHtml(data.shopName)}</div>
    ${data.showAddress && data.address ? `<div class="sm">${escapeHtml(data.address)}</div>` : ''}
    ${data.showPhone && data.phone ? `<div class="sm">Ph: ${escapeHtml(data.phone)}</div>` : ''}
    ${data.showGstin && data.gstin ? `<div class="sm b">GSTIN: ${escapeHtml(data.gstin)}</div>` : ''}
    ${data.duplicate ? `<div class="sm b">*** DUPLICATE COPY ***</div>` : ''}
  </div>
  <div class="sep"></div>
  <table class="sm">
    <tr><td>Bill: ${escapeHtml(data.billNumber)}</td><td class="r">${escapeHtml(data.dateText)}</td></tr>
    ${data.showCustomer ? `<tr><td colspan="2">Customer: ${escapeHtml(data.customerName)}${data.customerPhone ? ` (${escapeHtml(data.customerPhone)})` : ''}</td></tr>` : ''}
    ${data.showCashier && data.cashierName ? `<tr><td colspan="2">Cashier: ${escapeHtml(data.cashierName)}</td></tr>` : ''}
  </table>
  <div class="sep"></div>
  <table>
    <thead><tr><th class="item">Item</th><th class="qty">Qty</th><th class="amt">Amt</th></tr></thead>
    <tbody>${itemRows}</tbody>
  </table>
  <div class="sep"></div>
  <table class="sm">
    <tr><td>${escapeHtml(data.subtotalLabel)}</td><td class="r">${escapeHtml(data.subtotal)}</td></tr>
    ${data.discount ? `<tr><td>Discount</td><td class="r">-${escapeHtml(data.discount)}</td></tr>` : ''}
    ${data.showTaxSplit && data.isInterState && data.igst ? `<tr><td>IGST</td><td class="r">${escapeHtml(data.igst)}</td></tr>` : ''}
    ${data.showTaxSplit && !data.isInterState && data.cgst ? `<tr><td>CGST</td><td class="r">${escapeHtml(data.cgst)}</td></tr>` : ''}
    ${data.showTaxSplit && !data.isInterState && data.sgst ? `<tr><td>SGST</td><td class="r">${escapeHtml(data.sgst)}</td></tr>` : ''}
    ${data.roundOff ? `<tr><td>Round Off</td><td class="r">${escapeHtml(data.roundOff)}</td></tr>` : ''}
    <tr class="grand"><td>GRAND TOTAL</td><td class="r">${escapeHtml(data.grandTotal)}</td></tr>
    <tr><td>Paid (${escapeHtml(data.paymentSummary)})</td><td class="r">${escapeHtml(data.grandTotal)}</td></tr>
  </table>
  ${data.mrpSavings ? `<div class="c sm b" style="margin-top:2px;">You saved ${escapeHtml(data.mrpSavings)} on MRP!</div>` : ''}
  ${data.showUpiQr && data.qrPngDataUrl ? `<div class="sep"></div><div class="c"><img src="${data.qrPngDataUrl}" alt="UPI" style="width:${qrSizeMm}mm;height:${qrSizeMm}mm;display:block;margin:2px auto;" /><div class="sm">Scan &amp; Pay: ${escapeHtml(data.upiId || '')}</div></div>` : ''}
  <div class="sep"></div>
  <div class="c sm">${escapeHtml(data.footer)}</div>
</div></body></html>`;
}

export async function triggerStandaloneReceiptPrint(
  paper: '58MM' | '80MM' | 'A4',
  data: StandaloneReceiptData
): Promise<void> {
  let qrPngDataUrl = '';
  if (data.showUpiQr && data.upiUri) {
    try {
      qrPngDataUrl = await QRCode.toDataURL(data.upiUri, {
        width: 180,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#FFFFFF' },
      });
    } catch {
      qrPngDataUrl = '';
    }
  }

  const html = buildStandaloneReceiptHtml({ ...data, qrPngDataUrl }, paper);
  const w = paper === 'A4' ? 820 : 320;
  const h = paper === 'A4' ? 760 : 520;
  const popup = window.open('', 'sng_print_popup', `width=${w},height=${h},menubar=no,toolbar=no,scrollbars=yes`);

  const applyExactPageHeight = (doc: Document) => {
    if (paper === 'A4') return;
    const rollWidthMm = paper === '80MM' ? 80 : 58;
    const receiptNode = doc.getElementById('receipt');
    const pageStyle = doc.getElementById('sng-page-style');
    if (!receiptNode || !pageStyle) return;
    const pxHeight = receiptNode.getBoundingClientRect().height;
    const exactHeightMm = Math.max(45, Math.ceil((pxHeight * 25.4) / 96) + 5);
    pageStyle.textContent = `@page { size: ${rollWidthMm}mm ${exactHeightMm}mm; margin: 0mm; }`;
  };

  const waitForImagesAndPrint = (doc: Document, onReady: () => void) => {
    const imgs = Array.from(doc.querySelectorAll('img'));
    const pending = imgs.filter((img) => !img.complete);
    if (pending.length === 0) {
      setTimeout(onReady, 120);
      return;
    }
    let remaining = pending.length;
    const done = () => {
      remaining--;
      if (remaining <= 0) setTimeout(onReady, 80);
    };
    pending.forEach((img) => {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    });
    setTimeout(onReady, 900);
  };

  if (popup) {
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    waitForImagesAndPrint(popup.document, () => {
      applyExactPageHeight(popup.document);
      popup.focus();
      popup.print();
    });
    return;
  }

  // Fallback if popup is blocked: isolated iframe
  const oldFrame = document.getElementById('sng-isolated-print-frame');
  if (oldFrame) oldFrame.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'sng-isolated-print-frame';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.top = '0';
  iframe.style.left = '0';
  iframe.style.width = paper === 'A4' ? '210mm' : `${paper === '80MM' ? 72 : 48}mm`;
  iframe.style.height = '1px';
  iframe.style.border = '0';
  iframe.style.zIndex = '-1';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  waitForImagesAndPrint(doc, () => {
    applyExactPageHeight(doc);
    const cleanup = () => {
      setTimeout(() => iframe.remove(), 400);
    };
    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    setTimeout(cleanup, 3000);
  });
}
