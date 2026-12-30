import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import QRCode from 'qrcode';
import { Printer, MessageSquare, FileText } from 'lucide-react';
import { db, DEFAULT_SHOP_ID, baseMeta } from '../../db/database';
import { formatDateTime, formatInr } from '../../domain/money';
import { buildUpiUri } from '../../domain/billNumber';
import {
  buildEscPosReceiptBytes,
  checkLocalPrintBridge,
  sendRawToLocalBridge,
} from '../../domain/escpos';
import { triggerStandaloneReceiptPrint } from '../../domain/printHelper';
import { useUiStore } from '../../store/uiStore';
import { Button, Modal } from '../../components/ui';

export function ReceiptPreviewModal({
  billId,
  duplicate = false,
  onClose,
}: {
  billId: string;
  duplicate?: boolean;
  onClose: () => void;
}) {
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const bill = useLiveQuery(() => db.bills.get(billId), [billId]);
  const lines = useLiveQuery(() => db.bill_lines.where('billId').equals(billId).toArray(), [billId]) || [];
  const [upiQrSvg, setUpiQrSvg] = useState<string>('');
  const [paperMode, setPaperMode] = useState<'58MM' | '80MM' | 'A4'>('58MM');
  const [bridgePrinter, setBridgePrinter] = useState<string | null>(null);
  const pushToast = useUiStore((s) => s.pushToast);

  useEffect(() => {
    checkLocalPrintBridge().then((res) => {
      if (res.available && res.printer) setBridgePrinter(res.printer);
    });
  }, []);

  useEffect(() => {
    if (shop?.receiptPaperSize) setPaperMode(shop.receiptPaperSize);
  }, [shop?.receiptPaperSize]);

  useEffect(() => {
    if (!shop || !bill || shop.receiptShowUpiQr === false || bill.status === 'VOID' || bill.grandTotalPaise <= 0) {
      setUpiQrSvg('');
      return;
    }
    const effectiveUpiId = (shop.upiId || '').trim() || 'sngdemo@upi';
    const uri = buildUpiUri({
      upiId: effectiveUpiId,
      shopName: shop.name || 'SNG POS',
      amountPaise: bill.grandTotalPaise,
      invoiceNo: bill.billNumber,
    });
    if (!uri) return;
    QRCode.toString(uri, { type: 'svg', margin: 1, width: 120 })
      .then(setUpiQrSvg)
      .catch(() => setUpiQrSvg(''));
  }, [shop, bill]);

  if (!bill || !shop) return null;

  const totalMrpSavings = lines.reduce(
    (s, l) => s + Math.max(0, (l.mrpPaise - l.unitPricePaise) * l.quantity),
    0
  );

  const handleRawDirectPrint = async (mode: '58MM' | '80MM') => {
    setPaperMode(mode);
    const widthMm: 58 | 80 = mode === '58MM' ? 58 : 80;
    const rawBytes = buildEscPosReceiptBytes({
      shop,
      bill,
      lines,
      paperWidthMm: widthMm,
      duplicate,
    });
    const rawRes = await sendRawToLocalBridge(rawBytes, `Bill ${bill.billNumber}`);
    if (rawRes.ok) {
      await db.print_jobs.add({
        ...baseMeta(),
        printerName: `${rawRes.printer || 'POS-58'} (RAW ESC/POS)`,
        jobType: 'RECEIPT',
        referenceNo: bill.billNumber,
        status: 'PRINTED',
        previewText: `${bill.billNumber} · ${bill.customerName} · ${formatInr(bill.grandTotalPaise)}`,
      });
      pushToast({
        message: `Printed directly to ${rawRes.printer || 'POS-58'} (zero blank paper).`,
      });
    } else {
      pushToast({
        message: 'POS-58 Print Bridge not running on this PC. Start start-print-bridge.bat.',
        tone: 'warning',
      });
    }
  };

  const handlePrintA4 = async () => {
    const taxablePaise = Math.max(
      0,
      bill.grandTotalPaise - bill.taxPaise - bill.roundOffPaise + bill.discountPaise
    );
    const effectiveUpiId = (shop.upiId || '').trim() || 'sngdemo@upi';
    const upiUri =
      shop.receiptShowUpiQr !== false && bill.status !== 'VOID' && bill.grandTotalPaise > 0
        ? buildUpiUri({
            upiId: effectiveUpiId,
            shopName: shop.name || 'SNG POS',
            amountPaise: bill.grandTotalPaise,
            invoiceNo: bill.billNumber,
          })
        : '';

    await db.print_jobs.add({
      ...baseMeta(),
      printerName: 'System PDF / A4',
      jobType: 'RECEIPT',
      referenceNo: bill.billNumber,
      status: 'PRINTED',
      previewText: `${bill.billNumber} · ${bill.customerName} · ${formatInr(bill.grandTotalPaise)}`,
    });

    await triggerStandaloneReceiptPrint('A4', {
      shopName: shop.name || 'SNG POS',
      address: shop.address,
      phone: shop.phone,
      gstin: shop.gstin,
      footer: shop.receiptFooter || 'Thank you for shopping with us!',
      showGstin: shop.receiptShowGstin,
      showAddress: shop.receiptShowAddress,
      showPhone: shop.receiptShowPhone,
      showCustomer: shop.receiptShowCustomer,
      showCashier: shop.receiptShowCashier,
      showTaxSplit: shop.receiptShowTaxSplit,
      showUpiQr: Boolean(upiUri),
      upiId: effectiveUpiId,
      upiUri,
      duplicate,
      billNumber: bill.billNumber,
      dateText: formatDateTime(bill.createdAt),
      customerName: bill.customerName,
      customerPhone: bill.customerPhone,
      cashierName: bill.staffName,
      lines: lines.map((l) => ({
        name: l.itemName,
        qty: l.quantity,
        hsn: shop.receiptShowHsn ? l.hsnCode : undefined,
        total: formatInr(l.lineTotalPaise),
      })),
      subtotalLabel: bill.taxPaise > 0 ? 'Taxable Value' : 'Subtotal',
      subtotal: formatInr(taxablePaise),
      discount: bill.discountPaise > 0 ? formatInr(bill.discountPaise) : null,
      isInterState: bill.isInterState,
      igst: bill.taxPaise > 0 && bill.isInterState ? formatInr(bill.igstPaise) : undefined,
      cgst: bill.taxPaise > 0 && !bill.isInterState ? formatInr(bill.cgstPaise) : undefined,
      sgst: bill.taxPaise > 0 && !bill.isInterState ? formatInr(bill.sgstPaise) : undefined,
      roundOff: bill.roundOffPaise !== 0 ? formatInr(bill.roundOffPaise) : null,
      grandTotal: formatInr(bill.grandTotalPaise),
      paymentSummary: bill.paymentSummary,
      mrpSavings: shop.receiptShowMrpSavings && totalMrpSavings > 0 ? formatInr(totalMrpSavings) : null,
    });
  };

  const handleWhatsApp = () => {
    const text = encodeURIComponent(
      `Receipt from ${shop.name || 'SNG POS'}\nInvoice: ${bill.billNumber}\nTotal: ${formatInr(
        bill.grandTotalPaise
      )}\nPayment: ${bill.paymentSummary}\nThank you!`
    );
    const phone = bill.customerPhone ? bill.customerPhone.replace(/\D/g, '') : '';
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={`Receipt · ${bill.billNumber}`}
      maxWidth="max-w-[460px]"
      footer={
        <div className="w-full space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-0.5">
              {(['58MM', '80MM'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPaperMode(sz)}
                  className={`h-7 px-2.5 rounded-full text-[11.5px] font-bold cursor-pointer sng-transition ${
                    (paperMode === '80MM' ? '80MM' : '58MM') === sz
                      ? 'bg-[var(--primary)] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {sz === '58MM' ? '58mm' : '80mm'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={handleWhatsApp}>
                <MessageSquare size={14} /> WhatsApp
              </Button>
              <Button variant="secondary" size="sm" onClick={handlePrintA4}>
                <FileText size={14} /> A4 PDF
              </Button>
            </div>
          </div>
          <Button
            variant="primary"
            size="md"
            className="w-full"
            onClick={() => handleRawDirectPrint(paperMode === '80MM' ? '80MM' : '58MM')}
            data-testid="receipt_direct_print_btn"
          >
            <Printer size={15} /> Direct Print ({bridgePrinter || 'POS-58'})
          </Button>
        </div>
      }
    >
      <div
        id="receipt-printable-content"
        className="bg-white text-black p-4 rounded-[6px] border border-[var(--border-default)] font-mono-code text-[12px] leading-[1.45]"
      >
        <div className="text-center border-b border-dashed border-zinc-400 pb-2.5 mb-2.5">
          {shop.receiptShowLogo && shop.logoDataUrl && (
            <img
              src={shop.logoDataUrl}
              alt="Logo"
              className="h-10 mx-auto mb-1.5 object-contain"
            />
          )}
          <div className="font-bold text-[14px]">{shop.name || 'SNG POS'}</div>
          {shop.receiptShowAddress && shop.address && (
            <div className="text-[11px]">{shop.address}</div>
          )}
          {shop.receiptShowPhone && shop.phone && (
            <div className="text-[11px]">Ph: {shop.phone}</div>
          )}
          {shop.receiptShowGstin && shop.gstin && (
            <div className="text-[11px]">GSTIN: {shop.gstin}</div>
          )}
          {duplicate && (
            <div className="mt-1 text-[10px] font-bold tracking-widest uppercase">
              *** DUPLICATE COPY ***
            </div>
          )}
        </div>

        <div className="flex justify-between text-[11px] mb-1">
          <span>Bill: {bill.billNumber}</span>
          <span>{formatDateTime(bill.createdAt)}</span>
        </div>
        {shop.receiptShowCustomer && (
          <div className="text-[11px] mb-1">
            Customer: {bill.customerName}
            {bill.customerPhone ? ` (${bill.customerPhone})` : ''}
          </div>
        )}
        {shop.receiptShowCashier && (
          <div className="text-[11px] mb-2">Cashier: {bill.staffName}</div>
        )}

        <table className="w-full border-t border-b border-dashed border-zinc-400 py-1 my-1.5 text-[11px]">
          <thead>
            <tr className="text-left border-b border-dashed border-zinc-300">
              <th className="py-1">Item</th>
              <th className="py-1 text-right">Qty</th>
              <th className="py-1 text-right">Amt</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id}>
                <td className="py-1 pr-2">
                  <div>{l.itemName}</div>
                  {shop.receiptShowHsn && l.hsnCode && (
                    <div className="text-[10px] text-zinc-600">HSN: {l.hsnCode}</div>
                  )}
                </td>
                <td className="py-1 text-right tabular-nums">{l.quantity}</td>
                <td className="py-1 text-right tabular-nums">{formatInr(l.lineTotalPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="space-y-0.5 text-[11.5px] mt-2">
          <div className="flex justify-between">
            <span>{bill.taxPaise > 0 ? 'Taxable Value' : 'Subtotal'}</span>
            <span className="tabular-nums">
              {formatInr(Math.max(0, bill.grandTotalPaise - bill.taxPaise - bill.roundOffPaise + bill.discountPaise))}
            </span>
          </div>
          {bill.discountPaise > 0 && (
            <div className="flex justify-between">
              <span>Discount</span>
              <span className="tabular-nums">-{formatInr(bill.discountPaise)}</span>
            </div>
          )}
          {shop.receiptShowTaxSplit && bill.taxPaise > 0 && (
            <>
              {bill.isInterState ? (
                <div className="flex justify-between">
                  <span>IGST</span>
                  <span className="tabular-nums">{formatInr(bill.igstPaise)}</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span>CGST</span>
                    <span className="tabular-nums">{formatInr(bill.cgstPaise)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SGST</span>
                    <span className="tabular-nums">{formatInr(bill.sgstPaise)}</span>
                  </div>
                </>
              )}
            </>
          )}
          {bill.roundOffPaise !== 0 && (
            <div className="flex justify-between">
              <span>Round Off</span>
              <span className="tabular-nums">
                {bill.roundOffPaise > 0 ? '+' : ''}
                {formatInr(bill.roundOffPaise)}
              </span>
            </div>
          )}
          <div className="flex justify-between font-bold text-[14px] border-t border-dashed border-zinc-400 pt-1.5 mt-1.5">
            <span>GRAND TOTAL</span>
            <span className="tabular-nums">{formatInr(bill.grandTotalPaise)}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span>Paid ({bill.paymentSummary})</span>
            <span className="tabular-nums">{formatInr(bill.paidPaise)}</span>
          </div>
          {bill.balancePaise > 0 && (
            <div className="flex justify-between text-[11px] font-bold">
              <span>Balance (Udhaar)</span>
              <span className="tabular-nums">{formatInr(bill.balancePaise)}</span>
            </div>
          )}
          {shop.receiptShowMrpSavings && totalMrpSavings > 0 && (
            <div className="text-center text-[11px] pt-1 font-semibold">
              You saved {formatInr(totalMrpSavings)} on MRP!
            </div>
          )}
        </div>

        {upiQrSvg && (
          <div className="mt-3 pt-2 border-t border-dashed border-zinc-400 flex flex-col items-center">
            <div className="text-[11px] font-bold mb-1">
              Scan &amp; Pay {formatInr(bill.grandTotalPaise)} via UPI
            </div>
            <div
              className="w-[116px] h-[116px]"
              dangerouslySetInnerHTML={{ __html: upiQrSvg }}
            />
            <div className="text-[10px] text-zinc-600 mt-1">
              UPI: {(shop.upiId || '').trim() || 'sngdemo@upi'}
            </div>
          </div>
        )}

        {shop.receiptFooter && (
          <div className="mt-3 pt-2 border-t border-dashed border-zinc-400 text-center text-[11px]">
            {shop.receiptFooter}
          </div>
        )}

        {/* SNG POS Organic Brand Footer */}
        <div className="mt-2.5 pt-2 border-t border-dashed border-zinc-300 flex flex-col items-center gap-0.5 text-center">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-zinc-800">
            <span className="px-1.5 py-0.5 rounded bg-[#1560E0] text-white font-brand text-[9px] leading-none">
              SNG
            </span>
            <span>Powered by SNG POS</span>
          </div>
          <div className="text-[9.5px] text-zinc-500">
            Smart Billing &amp; POS · +91 73856 29784
          </div>
        </div>
      </div>
    </Modal>
  );
}
