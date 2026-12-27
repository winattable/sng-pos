import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Ban, Bluetooth, Download, ExternalLink, Printer, Share2, Usb, X } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSng } from '../store/SngContext';
import { formatDateTime, formatPaiseExact } from '../utils/money';
import {
  checkLocalPrintBridge,
  encodePlainTextReceipt,
  isWebBluetoothSupported,
  isWebSerialSupported,
  printEscPosViaBluetooth,
  printEscPosViaLocalBridge,
  printEscPosViaSerial,
  type EscPosReceiptPayload,
} from '../utils/escPosPrint';
import { QrCodeSvg } from './QrCodeSvg';
import { SngStatusPill } from './SngComponents';

export type PaperFormat = '58' | '80' | 'A4';

/**
 * Reusable crisp thermal (58mm / 80mm) & A4 GST invoice document.
 */
export const ReceiptDocument: React.FC<{
  billId: string;
  paper: PaperFormat;
}> = ({ billId, paper }) => {
  const { state } = useSng();
  const bill = state.bills.find((b) => b.id === billId);
  if (!bill) return null;

  const lines = state.billLines.filter((l) => l.billId === bill.id);
  const payment = state.payments.find((p) => p.billId === bill.id);
  const { shop } = state;

  const upiUri = `upi://pay?pa=${encodeURIComponent(shop.upiId || 'sngpos@upi')}&pn=${encodeURIComponent(
    shop.name
  )}&am=${(bill.totalPaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(bill.billNumber)}`;

  if (paper === 'A4') {
    return (
      <div
        id="thermal-receipt-print-area"
        data-paper="A4"
        className="w-full max-w-[680px] bg-white text-[#111827] p-6 sm:p-8 rounded-xl border border-[#E6EAF2] shadow-sm space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b-2 border-[#0B4DB3]">
          <div className="flex items-start gap-3">
            {shop.receiptShowLogo && (
              <div className="w-12 h-12 rounded-full bg-[#0B4DB3] flex items-center justify-center shrink-0">
                <span className="font-wordmark text-[13px] leading-none text-white">SNG</span>
              </div>
            )}
            <div>
              <h2 className="text-[20px] font-extrabold uppercase tracking-tight">{shop.name}</h2>
              <p className="text-[12.5px] text-gray-600">{shop.address}</p>
              <p className="text-[12.5px] text-gray-600">Phone: {shop.phone} {shop.email ? `· ${shop.email}` : ''}</p>
              {shop.receiptShowGstin && shop.gstin && (
                <p className="text-[12px] font-bold mt-0.5">GSTIN: {shop.gstin}</p>
              )}
            </div>
          </div>
          <div className="sm:text-right">
            <div className="text-[12px] font-bold uppercase tracking-wider text-[#0B4DB3]">Tax Invoice</div>
            <div className="text-[18px] font-extrabold">{bill.billNumber}</div>
            <div className="text-[12px] text-gray-600">{formatDateTime(bill.createdAt)}</div>
            <div className="text-[12px] font-semibold mt-0.5">
              Status: {bill.status === 'CANCELLED' ? 'CANCELLED' : `PAID (${payment?.method || 'CASH'})`}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-[13px] bg-[#F6F8FC] rounded-xl p-3.5">
          <div>
            <div className="text-[11px] font-bold uppercase text-gray-500">Billed To</div>
            <div className="font-bold">{bill.customerName}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase text-gray-500">Order Details</div>
            <div className="font-semibold">
              {bill.orderType} {bill.tableLabel ? `· Table ${bill.tableLabel}` : ''}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className="bg-[#EEF4FF] text-left">
                <th className="py-2.5 px-3 font-bold">#</th>
                <th className="py-2.5 px-3 font-bold">Item Description</th>
                <th className="py-2.5 px-3 text-center font-bold">Qty</th>
                <th className="py-2.5 px-3 text-right font-bold">Rate</th>
                <th className="py-2.5 px-3 text-right font-bold">GST</th>
                <th className="py-2.5 px-3 text-right font-bold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {lines.map((l, idx) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-3 text-gray-500">{idx + 1}</td>
                  <td className="py-2.5 px-3 font-semibold">{l.itemName}</td>
                  <td className="py-2.5 px-3 text-center tabular-nums">{l.quantity}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{formatPaiseExact(l.unitPricePaise)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{formatPaiseExact(l.taxPaise)}</td>
                  <td className="py-2.5 px-3 text-right font-bold tabular-nums">{formatPaiseExact(l.lineTotalPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row justify-between gap-5 pt-3 border-t border-gray-200">
          <div>
            {shop.receiptShowUpiQr && shop.upiId && bill.status !== 'CANCELLED' && (
              <div className="inline-flex items-center gap-3 p-2.5 rounded-xl border border-gray-200">
                <QrCodeSvg value={upiUri} size={82} className="!p-1 !border-0" />
                <div className="text-[11.5px]">
                  <div className="font-bold">Scan &amp; Pay via UPI</div>
                  <div className="text-gray-600">{shop.upiId}</div>
                </div>
              </div>
            )}
          </div>
          <div className="w-full sm:w-[260px] space-y-1.5 text-[13px]">
            <div className="flex justify-between">
              <span className="text-gray-600">Taxable Subtotal</span>
              <span className="tabular-nums">{formatPaiseExact(bill.subtotalPaise)}</span>
            </div>
            {bill.discountPaise > 0 && (
              <div className="flex justify-between text-green-700">
                <span>Discount</span>
                <span className="tabular-nums">-{formatPaiseExact(bill.discountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-gray-600">CGST</span>
              <span className="tabular-nums">{formatPaiseExact(bill.cgstPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">SGST</span>
              <span className="tabular-nums">{formatPaiseExact(bill.sgstPaise)}</span>
            </div>
            <div className="flex justify-between font-extrabold text-[17px] pt-2 border-t-2 border-gray-800">
              <span>Grand Total</span>
              <span className="tabular-nums">{formatPaiseExact(bill.totalPaise)}</span>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-dashed border-gray-300 text-center text-[12px] text-gray-500">
          {shop.receiptFooter} · Powered by SNG POS
        </div>
      </div>
    );
  }

  const widthClass = paper === '80' ? 'max-w-[302px]' : 'max-w-[220px]';

  return (
    <div
      id="thermal-receipt-print-area"
      data-paper={paper}
      className={`w-full ${widthClass} bg-white text-[#111827] font-receipt text-[11px] leading-[1.35] px-3 py-3 rounded-xl border border-[#E6EAF2] shadow-sm`}
    >
      <div className="text-center space-y-0.5 pb-2 border-b border-dashed border-gray-300">
        {shop.receiptShowLogo && (
          <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#0B4DB3] mb-1">
            <span className="font-wordmark text-[11px] leading-none text-white">SNG</span>
          </div>
        )}
        <div className="font-bold text-[14px] uppercase tracking-tight">{shop.name}</div>
        <div className="text-[10.5px] text-gray-600">{shop.address}</div>
        <div className="text-[10.5px] text-gray-600">Ph: {shop.phone}</div>
        {shop.receiptShowGstin && shop.gstin && (
          <div className="text-[10.5px] font-semibold">GSTIN: {shop.gstin}</div>
        )}
        {shop.fssaiNumber && (
          <div className="text-[10px] text-gray-600">FSSAI: {shop.fssaiNumber}</div>
        )}
      </div>

      <div className="py-2 border-b border-dashed border-gray-300 text-[11px] space-y-0.5">
        <div className="flex justify-between">
          <span>Bill: {bill.billNumber}</span>
          <span>{bill.orderType}</span>
        </div>
        <div className="flex justify-between">
          <span>{formatDateTime(bill.createdAt)}</span>
          {bill.tableLabel && <span>Tbl: {bill.tableLabel}</span>}
        </div>
        <div>Party: {bill.customerName}</div>
      </div>

      <div className="py-2 border-b border-dashed border-gray-300">
        <div className="flex justify-between font-bold text-[11px] pb-1 border-b border-gray-200">
          <span className="flex-1">Item</span>
          <span className="w-8 text-center">Qty</span>
          <span className="w-16 text-right">Amt</span>
        </div>
        <div className="divide-y divide-gray-100">
          {lines.map((line) => (
            <div key={line.id} className="flex justify-between py-1 text-[11px] gap-1">
              <span className="flex-1 break-words">{line.itemName}</span>
              <span className="w-8 text-center shrink-0">{line.quantity}</span>
              <span className="w-16 text-right tabular-nums shrink-0">
                {(line.lineTotalPaise / 100).toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="py-2 border-b border-dashed border-gray-300 text-[11px] space-y-0.5">
        <div className="flex justify-between">
          <span>Taxable Subtotal</span>
          <span className="tabular-nums">{formatPaiseExact(bill.subtotalPaise)}</span>
        </div>
        {bill.discountPaise > 0 && (
          <div className="flex justify-between text-green-700">
            <span>Discount</span>
            <span className="tabular-nums">-{formatPaiseExact(bill.discountPaise)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>CGST</span>
          <span className="tabular-nums">{formatPaiseExact(bill.cgstPaise)}</span>
        </div>
        <div className="flex justify-between">
          <span>SGST</span>
          <span className="tabular-nums">{formatPaiseExact(bill.sgstPaise)}</span>
        </div>
        <div className="flex justify-between font-bold text-[14px] pt-1 border-t border-gray-300">
          <span>GRAND TOTAL</span>
          <span className="tabular-nums">{formatPaiseExact(bill.totalPaise)}</span>
        </div>
        {payment && (
          <div className="flex justify-between text-[10.5px] text-gray-600 pt-0.5">
            <span>Mode: {payment.method}</span>
            <span>
              {payment.changePaise > 0 ? `Change: ${formatPaiseExact(payment.changePaise)}` : bill.status}
            </span>
          </div>
        )}
      </div>

      {shop.receiptShowUpiQr && shop.upiId && bill.status !== 'CANCELLED' && (
        <div className="py-2.5 flex flex-col items-center gap-1 border-b border-dashed border-gray-300">
          <QrCodeSvg value={upiUri} size={96} className="!p-1.5" />
          <span className="text-[10px] text-gray-600 text-center">
            Scan &amp; Pay via UPI · {shop.upiId}
          </span>
        </div>
      )}

      <div className="pt-2 text-center text-[10.5px] text-gray-600">
        {shop.receiptFooter}
        <div className="text-[9.5px] text-gray-400 mt-1">Powered by SNG POS · {paper}mm</div>
      </div>
    </div>
  );
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface StandaloneReceiptData {
  shopName: string;
  address: string;
  phone: string;
  gstin: string;
  fssai: string;
  footer: string;
  showLogo: boolean;
  showGstin: boolean;
  showUpiQr: boolean;
  upiId: string;
  billNumber: string;
  orderType: string;
  dateText: string;
  tableLabel: string;
  customerName: string;
  lines: { name: string; qty: number; rate: string; tax: string; total: string }[];
  subtotal: string;
  discount: string | null;
  cgst: string;
  sgst: string;
  grandTotal: string;
  paymentMode: string;
  statusNote: string;
  qrPngDataUrl?: string;
}

/**
 * Pure standalone thermal HTML generator:
 * - Uses ONLY classic <table> layout (no flexbox, no inline <svg>, no border-radius, no alpha)
 *   so Windows GDI thermal drivers NEVER corrupt the page into 1000cm blank paper!
 * - Printable widths match real thermal heads: 48mm (2" / 58mm roll) and 72mm (3" / 80mm roll).
 * - QR code is embedded as a crisp monochrome PNG <img>.
 */
function buildStandaloneReceiptHtml(data: StandaloneReceiptData, paper: PaperFormat): string {
  const isThermal = paper !== 'A4';
  const printWidthMm = paper === '80' ? 72 : 48;
  const qrSizeMm = paper === '80' ? 24 : 20;

  if (!isThermal) {
    const rowsHtml = data.lines
      .map(
        (l, i) => `<tr>
          <td>${i + 1}</td>
          <td class="bold">${escapeHtml(l.name)}</td>
          <td class="center">${l.qty}</td>
          <td class="right">${escapeHtml(l.rate)}</td>
          <td class="right">${escapeHtml(l.tax)}</td>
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
      <div class="muted">${escapeHtml(data.address)}</div>
      <div class="muted">Ph: ${escapeHtml(data.phone)}</div>
      ${data.showGstin && data.gstin ? `<div class="bold" style="font-size:11px;margin-top:2px;">GSTIN: ${escapeHtml(data.gstin)}</div>` : ''}
    </td>
    <td class="right">
      <div class="bold" style="font-size:11px;text-transform:uppercase;">Tax Invoice</div>
      <div class="bold" style="font-size:16px;">${escapeHtml(data.billNumber)}</div>
      <div class="muted">${escapeHtml(data.dateText)}</div>
      <div style="font-size:11px;">${escapeHtml(data.statusNote)} (${escapeHtml(data.paymentMode)})</div>
    </td>
  </tr></table>
  <table class="meta"><tr>
    <td><div class="muted bold">BILLED TO</div><div class="bold">${escapeHtml(data.customerName)}</div></td>
    <td class="right"><div class="muted bold">ORDER</div><div>${escapeHtml(data.orderType)}${data.tableLabel ? ` - Table ${escapeHtml(data.tableLabel)}` : ''}</div></td>
  </tr></table>
  <table class="items">
    <thead><tr><th>#</th><th>Item</th><th class="center">Qty</th><th class="right">Rate</th><th class="right">GST</th><th class="right">Amount</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <table style="margin-top:12px;"><tr>
    <td style="vertical-align:top;width:55%;">
      ${data.showUpiQr && data.qrPngDataUrl ? `<img src="${data.qrPngDataUrl}" alt="UPI QR" style="width:92px;height:92px;display:block;" /><div class="muted" style="margin-top:4px;">Scan &amp; Pay: ${escapeHtml(data.upiId)}</div>` : ''}
    </td>
    <td style="vertical-align:top;width:45%;">
      <table class="totals">
        <tr><td>Taxable Subtotal</td><td class="right">${escapeHtml(data.subtotal)}</td></tr>
        ${data.discount ? `<tr><td>Discount</td><td class="right">-${escapeHtml(data.discount)}</td></tr>` : ''}
        <tr><td>CGST</td><td class="right">${escapeHtml(data.cgst)}</td></tr>
        <tr><td>SGST</td><td class="right">${escapeHtml(data.sgst)}</td></tr>
        <tr class="grand"><td>GRAND TOTAL</td><td class="right">${escapeHtml(data.grandTotal)}</td></tr>
      </table>
    </td>
  </tr></table>
  <div class="footer">${escapeHtml(data.footer)} - Powered by SNG POS</div>
</body></html>`;
  }

  const itemRows = data.lines
    .map(
      (l) => `<tr>
        <td class="item">${escapeHtml(l.name)}</td>
        <td class="qty">${l.qty}</td>
        <td class="amt">${escapeHtml(l.total.replace('₹', ''))}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html><head><meta charset="utf-8" /><title>${escapeHtml(data.billNumber)}</title>
<style id="sng-page-style">@page { size: ${paper === '80' ? 80 : 58}mm 120mm; margin: 0mm; }</style>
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
    font-size: ${paper === '80' ? '10.5px' : '9px'};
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
  .name { font-size: ${paper === '80' ? '13px' : '11px'}; font-weight: 700; text-transform: uppercase; }
  .sm { font-size: ${paper === '80' ? '9.5px' : '8px'}; }
  .sep { border-top: 1px dashed #000000; margin: 3px 0; height: 0; }
  th { border-bottom: 1px solid #000000; font-weight: 700; text-align: left; padding-bottom: 2px; }
  .item { width: 58%; word-wrap: break-word; padding-right: 2px; }
  .qty { width: 14%; text-align: center; }
  .amt { width: 28%; text-align: right; white-space: nowrap; }
  .grand td { border-top: 1px solid #000000; padding-top: 2px; font-size: ${paper === '80' ? '12.5px' : '11px'}; font-weight: 700; }
</style></head>
<body><div id="receipt">
  <div class="c">
    <div class="name">${escapeHtml(data.shopName)}</div>
    <div class="sm">${escapeHtml(data.address)}</div>
    <div class="sm">Ph: ${escapeHtml(data.phone)}</div>
    ${data.showGstin && data.gstin ? `<div class="sm b">GSTIN: ${escapeHtml(data.gstin)}</div>` : ''}
    ${data.fssai ? `<div class="sm">FSSAI: ${escapeHtml(data.fssai)}</div>` : ''}
  </div>
  <div class="sep"></div>
  <table class="sm">
    <tr><td>Bill: ${escapeHtml(data.billNumber)}</td><td class="r">${escapeHtml(data.orderType)}</td></tr>
    <tr><td>${escapeHtml(data.dateText)}</td><td class="r">${data.tableLabel ? `Tbl:${escapeHtml(data.tableLabel)}` : ''}</td></tr>
    <tr><td colspan="2">Party: ${escapeHtml(data.customerName)}</td></tr>
  </table>
  <div class="sep"></div>
  <table>
    <thead><tr><th class="item">Item</th><th class="qty">Qty</th><th class="amt">Amt</th></tr></thead>
    <tbody>${itemRows}</tbody>
  </table>
  <div class="sep"></div>
  <table class="sm">
    <tr><td>Subtotal</td><td class="r">${escapeHtml(data.subtotal)}</td></tr>
    ${data.discount ? `<tr><td>Discount</td><td class="r">-${escapeHtml(data.discount)}</td></tr>` : ''}
    <tr><td>CGST</td><td class="r">${escapeHtml(data.cgst)}</td></tr>
    <tr><td>SGST</td><td class="r">${escapeHtml(data.sgst)}</td></tr>
    <tr class="grand"><td>TOTAL</td><td class="r">${escapeHtml(data.grandTotal)}</td></tr>
    <tr><td>Mode: ${escapeHtml(data.paymentMode)}</td><td class="r">${escapeHtml(data.statusNote)}</td></tr>
  </table>
  ${data.showUpiQr && data.qrPngDataUrl ? `<div class="sep"></div><div class="c"><img src="${data.qrPngDataUrl}" alt="UPI" style="width:${qrSizeMm}mm;height:${qrSizeMm}mm;display:block;margin:2px auto;" /><div class="sm">Scan &amp; Pay: ${escapeHtml(data.upiId)}</div></div>` : ''}
  <div class="sep"></div>
  <div class="c sm">${escapeHtml(data.footer)}</div>
</div></body></html>`;
}

async function generateQrPng(data: StandaloneReceiptData): Promise<string> {
  if (!data.showUpiQr || !data.upiId) return '';
  try {
    const amount = data.grandTotal.replace(/[^0-9.]/g, '') || '0.00';
    const uri = `upi://pay?pa=${encodeURIComponent(data.upiId)}&pn=${encodeURIComponent(
      data.shopName
    )}&am=${amount}&cu=INR&tn=${encodeURIComponent(data.billNumber)}`;
    return await QRCode.toDataURL(uri, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    });
  } catch {
    return '';
  }
}

/**
 * Isolated zero-SVG thermal print engine:
 * - Converts UPI QR to a plain PNG bitmap (never inline <svg>!)
 * - Uses classic <table> markup with zero opacity/transform hacks
 * - Works via clean popup window (most reliable for Windows GDI drivers) with hidden iframe fallback
 */
export async function triggerReceiptPrint(paper: PaperFormat, data?: StandaloneReceiptData) {
  if (!data) {
    window.print();
    return;
  }

  const qrPngDataUrl = await generateQrPng(data);
  const html = buildStandaloneReceiptHtml({ ...data, qrPngDataUrl }, paper);

  const w = paper === 'A4' ? 820 : 320;
  const h = paper === 'A4' ? 760 : 540;
  const popup = window.open('', 'sng_print_popup', `width=${w},height=${h},menubar=no,toolbar=no,scrollbars=yes`);

  const applyExactPageHeight = (doc: Document) => {
    if (paper === 'A4') return;
    const rollWidthMm = paper === '80' ? 80 : 58;
    const receiptNode = doc.getElementById('receipt');
    const pageStyle = doc.getElementById('sng-page-style');
    if (!receiptNode || !pageStyle) return;
    const pxHeight = receiptNode.getBoundingClientRect().height;
    // Exact content height in mm + 5mm tear-off margin (overrides POS-58 ZIJIPAPER3276 327.6cm default!)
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
    // Safety fallback so print never hangs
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

  // Fallback if popup is blocked: clean iframe positioned at 0,0 behind content (no opacity:0!)
  const oldFrame = document.getElementById('sng-isolated-print-frame');
  if (oldFrame) oldFrame.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'sng-isolated-print-frame';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.top = '0';
  iframe.style.left = '0';
  iframe.style.width = paper === 'A4' ? '210mm' : `${paper === '80' ? 72 : 48}mm`;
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
      win.removeEventListener('afterprint', cleanup);
      setTimeout(() => iframe.remove(), 300);
    };
    win.addEventListener('afterprint', cleanup);
    win.focus();
    win.print();
  });
}

export const ReceiptModal: React.FC<{
  billId: string;
  onClose: () => void;
}> = ({ billId, onClose }) => {
  const { state, voidBill } = useSng();
  const navigate = useNavigate();
  const [paper, setPaper] = useState<PaperFormat>(String(state.shop.paperWidthMm) as PaperFormat);
  const [voidReason, setVoidReason] = useState('');
  const [showVoidBox, setShowVoidBox] = useState(false);
  const [printStatus, setPrintStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [bridgeInfo, setBridgeInfo] = useState<{ online: boolean; printer?: string }>({ online: false });

  useEffect(() => {
    document.body.classList.add('sng-printing-receipt');
    checkLocalPrintBridge().then(setBridgeInfo);
    return () => document.body.classList.remove('sng-printing-receipt');
  }, []);

  const bill = state.bills.find((b) => b.id === billId);
  if (!bill) return null;

  const lines = state.billLines.filter((l) => l.billId === bill.id);
  const payment = state.payments.find((p) => p.billId === bill.id);
  const { shop } = state;

  const getPrintData = (): StandaloneReceiptData => ({
    shopName: shop.name,
    address: shop.address,
    phone: shop.phone,
    gstin: shop.gstin,
    fssai: shop.fssaiNumber,
    footer: shop.receiptFooter,
    showLogo: shop.receiptShowLogo,
    showGstin: shop.receiptShowGstin,
    showUpiQr: shop.receiptShowUpiQr,
    upiId: shop.upiId,
    billNumber: bill.billNumber,
    orderType: bill.orderType,
    dateText: formatDateTime(bill.createdAt),
    tableLabel: bill.tableLabel,
    customerName: bill.customerName,
    lines: lines.map((l) => ({
      name: l.itemName,
      qty: l.quantity,
      rate: formatPaiseExact(l.unitPricePaise),
      tax: formatPaiseExact(l.taxPaise),
      total: formatPaiseExact(l.lineTotalPaise),
    })),
    subtotal: formatPaiseExact(bill.subtotalPaise),
    discount: bill.discountPaise > 0 ? formatPaiseExact(bill.discountPaise) : null,
    cgst: formatPaiseExact(bill.cgstPaise),
    sgst: formatPaiseExact(bill.sgstPaise),
    grandTotal: formatPaiseExact(bill.totalPaise),
    paymentMode: payment?.method || 'CASH',
    statusNote:
      payment && payment.changePaise > 0
        ? `Change: ${formatPaiseExact(payment.changePaise)}`
        : bill.status,
  });

  const getEscPosPayload = (): EscPosReceiptPayload => ({
    shopName: shop.name,
    address: shop.address,
    phone: shop.phone,
    gstin: shop.receiptShowGstin ? shop.gstin : undefined,
    fssai: shop.fssaiNumber || undefined,
    billNumber: bill.billNumber,
    orderType: bill.orderType,
    dateText: formatDateTime(bill.createdAt),
    tableLabel: bill.tableLabel || undefined,
    customerName: bill.customerName,
    lines: lines.map((l) => ({
      name: l.itemName,
      qty: l.quantity,
      total: formatPaiseExact(l.lineTotalPaise),
    })),
    subtotal: formatPaiseExact(bill.subtotalPaise),
    discount: bill.discountPaise > 0 ? formatPaiseExact(bill.discountPaise) : null,
    cgst: formatPaiseExact(bill.cgstPaise),
    sgst: formatPaiseExact(bill.sgstPaise),
    grandTotal: formatPaiseExact(bill.totalPaise),
    paymentMode: payment?.method || 'CASH',
    statusNote: bill.status,
    footer: shop.receiptFooter,
    upiId: shop.receiptShowUpiQr ? shop.upiId : undefined,
    paperWidthMm: paper === '80' ? 80 : 58,
  });

  const handleDirectLocalBridge = async () => {
    setPrintStatus(null);
    const res = await printEscPosViaLocalBridge(getEscPosPayload(), bridgeInfo.printer);
    setPrintStatus(
      res.ok
        ? { kind: 'ok', text: `Sent raw ESC/POS straight to ${res.printer || 'POS-58'} (0 blank space)!` }
        : { kind: 'err', text: res.error || 'Direct POS-58 print failed.' }
    );
  };

  const handleDirectBluetooth = async () => {
    setPrintStatus(null);
    const res = await printEscPosViaBluetooth(getEscPosPayload());
    setPrintStatus(
      res.ok
        ? { kind: 'ok', text: 'Printed directly via Bluetooth ESC/POS (exact length, zero waste).' }
        : { kind: 'err', text: res.error || 'Bluetooth print failed.' }
    );
  };

  const handleDirectUsb = async () => {
    setPrintStatus(null);
    const res = await printEscPosViaSerial(getEscPosPayload());
    setPrintStatus(
      res.ok
        ? { kind: 'ok', text: 'Printed directly via USB/Serial ESC/POS (exact length, zero waste).' }
        : { kind: 'err', text: res.error || 'USB / Serial print failed.' }
    );
  };

  const handleWhatsAppShare = () => {
    const itemLines = lines
      .map((l) => `• ${l.itemName} × ${l.quantity} = ${formatPaiseExact(l.lineTotalPaise)}`)
      .join('\n');
    const text = [
      `*${shop.name}*`,
      `Bill: ${bill.billNumber} | ${formatDateTime(bill.createdAt)}`,
      bill.tableLabel ? `Table: ${bill.tableLabel}` : '',
      '------------------------',
      itemLines,
      '------------------------',
      `*Total: ${formatPaiseExact(bill.totalPaise)}* (${payment?.method || 'PAID'})`,
      shop.receiptFooter,
    ]
      .filter(Boolean)
      .join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadTxt = () => {
    const content = encodePlainTextReceipt(getEscPosPayload());

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bill.billNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return createPortal(
    <div
      className="sng-print-host fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`sng-print-dialog w-full ${paper === 'A4' ? 'max-w-[760px]' : 'max-w-[540px]'} max-h-[92dvh] rounded-t-[24px] sm:rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] shadow-2xl flex flex-col overflow-hidden sng-fade-in`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="no-print shrink-0 flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--sng-border)]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[18px] font-bold text-[var(--sng-text-primary)]">{bill.billNumber}</h3>
              <SngStatusPill
                text={bill.status === 'CANCELLED' ? 'CANCELLED' : `PAID • ${payment?.method || 'CASH'}`}
                variant={bill.status === 'CANCELLED' ? 'red' : 'green'}
              />
            </div>
            <p className="text-[12.5px] text-[var(--sng-text-secondary)] truncate mt-0.5">
              {formatDateTime(bill.createdAt)} · {bill.customerName}
              {bill.tableLabel ? ` · Table ${bill.tableLabel}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(`/bills/${bill.id}`);
              }}
              title="Open full page"
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--sng-surface-muted)] cursor-pointer text-[var(--sng-text-secondary)]"
            >
              <ExternalLink size={17} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--sng-surface-muted)] cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Paper Format Switcher */}
        <div className="no-print shrink-0 px-4 sm:px-5 py-2.5 bg-[var(--sng-surface)] border-b border-[var(--sng-border)] flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">Print format:</span>
          <div className="flex items-center gap-1 bg-[var(--sng-surface-muted)] rounded-full p-0.5 overflow-x-auto max-w-full">
            {([
              ['58', '2" / 58mm'],
              ['80', '3" / 80mm'],
              ['A4', 'A4 Invoice'],
            ] as [PaperFormat, string][]).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setPaper(val)}
                className={`px-3 py-1 rounded-full text-[12px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  paper === val
                    ? 'bg-[var(--sng-surface)] text-[var(--sng-primary)] shadow-xs'
                    : 'text-[var(--sng-text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Receipt Body */}
        <div className="sng-print-scroll flex-1 min-h-0 overflow-y-auto bg-[var(--sng-surface-muted)] p-4 sm:p-5 flex justify-center items-start">
          <ReceiptDocument billId={bill.id} paper={paper} />
        </div>

        {/* Void Confirm Box */}
        {showVoidBox && bill.status !== 'CANCELLED' && (
          <div className="no-print shrink-0 px-4 py-3 bg-[var(--sng-danger-soft)] border-t border-[var(--sng-danger)]/20 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Reason for voiding bill (logged in audit)..."
              className="flex-1 rounded-xl bg-white px-3 py-2 text-[13.5px] text-[#111827] border border-red-200 outline-none"
            />
            <button
              type="button"
              onClick={() => {
                voidBill(bill.id, voidReason);
                setShowVoidBox(false);
              }}
              className="px-4 py-2 rounded-xl bg-[var(--sng-danger)] text-white text-[13.5px] font-bold cursor-pointer"
            >
              Confirm Void
            </button>
          </div>
        )}

        {/* Sticky Footer Actions */}
        <div className="no-print shrink-0 p-3.5 sm:p-4 border-t border-[var(--sng-border)] bg-[var(--sng-surface)] space-y-2">
          {printStatus && (
            <div
              className={`rounded-xl px-3 py-2 text-[12.5px] font-semibold ${
                printStatus.kind === 'ok'
                  ? 'bg-[var(--sng-success-soft)] text-[var(--sng-success)]'
                  : 'bg-[var(--sng-danger-soft)] text-[var(--sng-danger)]'
              }`}
            >
              {printStatus.text}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {bridgeInfo.online && paper !== 'A4' && (
              <button
                type="button"
                onClick={handleDirectLocalBridge}
                className="flex-1 min-w-[170px] min-h-[44px] rounded-full bg-[var(--sng-primary)] text-white font-bold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer hover:brightness-110"
              >
                <Printer size={17} /> Direct Print → {bridgeInfo.printer || 'POS-58'}
              </button>
            )}
            <button
              type="button"
              onClick={() => triggerReceiptPrint(paper, getPrintData())}
              className={`${bridgeInfo.online && paper !== 'A4' ? 'px-4 border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[var(--sng-text-primary)]' : 'flex-1 min-w-[140px] bg-[var(--sng-primary)] text-white'} min-h-[44px] rounded-full font-bold text-[13.5px] inline-flex items-center justify-center gap-2 cursor-pointer hover:brightness-105`}
            >
              <Printer size={16} /> {bridgeInfo.online && paper !== 'A4' ? 'Browser Print' : `Print (${paper === 'A4' ? 'A4' : `${paper}mm`})`}
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="flex-1 min-w-[115px] min-h-[44px] rounded-full bg-[#16A34A] text-white font-bold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer hover:brightness-110"
            >
              <Share2 size={17} /> WhatsApp
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="min-h-[44px] px-3.5 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[var(--sng-text-primary)] font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--sng-surface-muted)]"
            >
              <Download size={15} /> TXT
            </button>
            {bill.status !== 'CANCELLED' && (
              <button
                type="button"
                onClick={() => setShowVoidBox((v) => !v)}
                className="min-h-[44px] px-3.5 rounded-full border border-[var(--sng-danger)]/30 bg-[var(--sng-danger-soft)] text-[var(--sng-danger)] font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Ban size={15} /> Void
              </button>
            )}
          </div>
          {paper !== 'A4' && (
            <>
              {(isWebBluetoothSupported() || isWebSerialSupported()) && (
                <div className="flex flex-wrap gap-2">
                  {isWebBluetoothSupported() && (
                    <button
                      type="button"
                      onClick={handleDirectBluetooth}
                      className="flex-1 min-h-[40px] rounded-full border border-[var(--sng-highlight-border)] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] font-bold text-[12.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-95"
                    >
                      <Bluetooth size={15} /> Direct Bluetooth ESC/POS
                    </button>
                  )}
                  {isWebSerialSupported() && (
                    <button
                      type="button"
                      onClick={handleDirectUsb}
                      className="flex-1 min-h-[40px] rounded-full border border-[var(--sng-highlight-border)] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] font-bold text-[12.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-95"
                    >
                      <Usb size={15} /> Direct USB/COM ESC/POS
                    </button>
                  )}
                </div>
              )}
              <p className="text-[11px] text-[var(--sng-text-secondary)] text-center leading-snug">
                Blank long roll on Windows? Use <strong>Direct Bluetooth / USB ESC/POS</strong> above, or switch your Windows printer driver off <em>Generic / Text Only</em>.
              </p>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

/**
 * Full-page Bill & Print view at /bills/:billId
 */
export const BillViewPage: React.FC = () => {
  const { billId } = useParams();
  const navigate = useNavigate();
  const { state } = useSng();
  const [paper, setPaper] = useState<PaperFormat>(String(state.shop.paperWidthMm) as PaperFormat);
  const bill = state.bills.find((b) => b.id === billId);

  useEffect(() => {
    document.body.classList.add('sng-printing-bill-page');
    return () => document.body.classList.remove('sng-printing-bill-page');
  }, []);

  if (!bill) {
    return (
      <div className="sng-card p-8 text-center space-y-3">
        <div className="text-[18px] font-bold">Bill not found</div>
        <button
          type="button"
          onClick={() => navigate('/transactions/SALE')}
          className="sng-primary-btn px-6 cursor-pointer"
        >
          Back to Sales
        </button>
      </div>
    );
  }

  const lines = state.billLines.filter((l) => l.billId === bill.id);
  const payment = state.payments.find((p) => p.billId === bill.id);
  const { shop } = state;

  const pagePrintData: StandaloneReceiptData = {
    shopName: shop.name,
    address: shop.address,
    phone: shop.phone,
    gstin: shop.gstin,
    fssai: shop.fssaiNumber,
    footer: shop.receiptFooter,
    showLogo: shop.receiptShowLogo,
    showGstin: shop.receiptShowGstin,
    showUpiQr: shop.receiptShowUpiQr,
    upiId: shop.upiId,
    billNumber: bill.billNumber,
    orderType: bill.orderType,
    dateText: formatDateTime(bill.createdAt),
    tableLabel: bill.tableLabel,
    customerName: bill.customerName,
    lines: lines.map((l) => ({
      name: l.itemName,
      qty: l.quantity,
      rate: formatPaiseExact(l.unitPricePaise),
      tax: formatPaiseExact(l.taxPaise),
      total: formatPaiseExact(l.lineTotalPaise),
    })),
    subtotal: formatPaiseExact(bill.subtotalPaise),
    discount: bill.discountPaise > 0 ? formatPaiseExact(bill.discountPaise) : null,
    cgst: formatPaiseExact(bill.cgstPaise),
    sgst: formatPaiseExact(bill.sgstPaise),
    grandTotal: formatPaiseExact(bill.totalPaise),
    paymentMode: payment?.method || 'CASH',
    statusNote:
      payment && payment.changePaise > 0
        ? `Change: ${formatPaiseExact(payment.changePaise)}`
        : bill.status,
  };

  return (
    <div className="space-y-4 sng-fade-in">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold">{bill.billNumber}</h1>
          <p className="text-[13px] text-[var(--sng-text-secondary)]">
            {formatDateTime(bill.createdAt)} · {bill.customerName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-[var(--sng-surface)] border border-[var(--sng-border)] rounded-full p-1">
            {(['58', '80', 'A4'] as PaperFormat[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPaper(p)}
                className={`px-3 py-1 rounded-full text-[12.5px] font-bold cursor-pointer ${
                  paper === p ? 'bg-[var(--sng-soft-blue)] text-[var(--sng-primary)]' : 'text-[var(--sng-text-secondary)]'
                }`}
              >
                {p === 'A4' ? 'A4' : p === '58' ? '2" / 58mm' : '3" / 80mm'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => triggerReceiptPrint(paper, pagePrintData)}
            className="min-h-[42px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer size={17} /> Print Bill
          </button>
        </div>
      </div>

      <div className="sng-bill-page-wrap rounded-[20px] bg-[var(--sng-surface-muted)] p-4 sm:p-8 flex justify-center overflow-x-auto">
        <ReceiptDocument billId={bill.id} paper={paper} />
      </div>
    </div>
  );
};
