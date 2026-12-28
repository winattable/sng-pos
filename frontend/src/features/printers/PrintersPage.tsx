import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Printer, Trash2, RotateCcw } from 'lucide-react';
import { db, DEFAULT_SHOP_ID, baseMeta } from '../../db/database';
import type { PrinterConfig } from '../../db/types';
import { formatDateTime, nowMs } from '../../domain/money';
import { buildEscPosTestBytes, sendRawToLocalBridge } from '../../domain/escpos';
import { triggerThermalRollPrint } from '../../domain/printHelper';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Input, Modal, PageHeader, Panel, Select } from '../../components/ui';

export function PrintersPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const printers = useLiveQuery(() => db.printers.toArray()) || [];
  const jobs = useLiveQuery(() => db.print_jobs.orderBy('createdAt').reverse().limit(50).toArray()) || [];

  const [tab, setTab] = useState<'PRINTERS' | 'DESIGN' | 'QUEUE'>('PRINTERS');
  const [addOpen, setAddOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pConn, setPConn] = useState<PrinterConfig['connectionType']>('USB');
  const [pWidth, setPWidth] = useState<58 | 80>(80);
  const [pRole, setPRole] = useState<PrinterConfig['role']>('BOTH');

  const addPrinter = async () => {
    if (!pName.trim()) return;
    await db.printers.add({
      ...baseMeta(),
      name: pName.trim(),
      connectionType: pConn,
      address: pConn === 'SYSTEM_PRINT' ? 'window.print()' : pConn,
      paperWidthMm: pWidth,
      role: pRole,
      currencyPrefix: 'Rs.',
      isDefault: printers.length === 0,
    });
    setPName('');
    setAddOpen(false);
    pushToast({ message: 'Printer added.' });
  };

  const updateReceiptPref = async (patch: Record<string, unknown>) => {
    await db.shops.update(DEFAULT_SHOP_ID, { ...patch, updatedAt: nowMs() });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Printers & Bill Design"
        subtitle="Configure thermal 58/80 mm printers, receipt fields, and inspect the print queue."
        actions={
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus size={14} /> Add Printer
          </Button>
        }
      />

      <div className="flex items-center gap-2 border-b border-[var(--border-default)]">
        {(
          [
            ['PRINTERS', `Printers (${printers.length})`],
            ['DESIGN', 'Bill Design'],
            ['QUEUE', `Print Queue (${jobs.length})`],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-2 text-[13.5px] font-medium border-b-2 -mb-px cursor-pointer ${
              tab === k
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-secondary)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'PRINTERS' && (
        <Panel className="overflow-hidden">
          <table className="sng-table">
            <thead>
              <tr>
                <th>Printer Name</th>
                <th>Connection</th>
                <th>Width</th>
                <th>Role</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {printers.map((p) => (
                <tr key={p.id}>
                  <td className="font-medium">
                    {p.name} {p.isDefault && <Badge tone="accent" className="ml-1.5">Default</Badge>}
                  </td>
                  <td>{p.connectionType}</td>
                  <td className="tabular-nums">{p.paperWidthMm} mm</td>
                  <td>{p.role}</td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={async () => {
                          const is58 = p.paperWidthMm <= 58;
                          const rawRes = await sendRawToLocalBridge(
                            buildEscPosTestBytes(shop?.name || 'SNG POS', p.name, is58 ? 58 : 80),
                            'SNG Printer Test'
                          );
                          if (rawRes.ok) {
                            pushToast({ message: `RAW test printed to ${rawRes.printer || 'POS-58'} (zero blank paper).` });
                            return;
                          }
                          const surface = document.getElementById('print-surface');
                          if (surface) {
                            surface.innerHTML = `<div class="${is58 ? 'print-receipt-58mm' : 'print-receipt-80mm'}" style="text-align:center;">
                              <div style="font-weight:700;font-size:13px;">${shop?.name || 'SNG POS'}</div>
                              <div style="border-top:1px dashed #000;border-bottom:1px dashed #000;margin:4px 0;padding:4px 0;">
                                PRINTER TEST OK<br/>${p.name} (${p.paperWidthMm}mm)
                              </div>
                              <div style="font-size:10px;">${new Date().toLocaleString('en-IN')}</div>
                            </div>`;
                          }
                          triggerThermalRollPrint(is58 ? 58 : 80);
                        }}
                      >
                        <Printer size={13} /> Test
                      </Button>
                      {p.id !== 'printer_system' && (
                        <button
                          onClick={() => db.printers.delete(p.id)}
                          aria-label="Delete printer"
                          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger-fg)] cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {tab === 'DESIGN' && shop && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Panel className="lg:col-span-7 p-4 space-y-3">
            <div className="text-[13px] font-semibold uppercase tracking-[0.03em] text-[var(--text-secondary)]">
              Receipt Toggles
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-[13px]">
              {(
                [
                  ['receiptShowLogo', 'Show Shop Logo'],
                  ['receiptShowPhone', 'Show Phone'],
                  ['receiptShowAddress', 'Show Address'],
                  ['receiptShowGstin', 'Show GSTIN'],
                  ['receiptShowTaxSplit', 'Show CGST/SGST Split'],
                  ['receiptShowCustomer', 'Show Customer Details'],
                  ['receiptShowHsn', 'Show HSN Code'],
                  ['receiptShowMrpSavings', 'Show MRP Savings'],
                  ['receiptShowUpiQr', 'Show UPI Payment QR'],
                  ['receiptShowCashier', 'Show Cashier Name'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(shop[key])}
                    onChange={(e) => updateReceiptPref({ [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>

            <Select
              label="Default Receipt Paper Size"
              value={shop.receiptPaperSize}
              onChange={(e) => updateReceiptPref({ receiptPaperSize: e.target.value })}
            >
              <option value="58MM">58 mm Thermal Roll</option>
              <option value="80MM">80 mm Thermal Roll</option>
              <option value="A4">A4 Invoice</option>
            </Select>

            <Input
              label="Custom Footer Message"
              value={shop.receiptFooter}
              onChange={(e) => updateReceiptPref({ receiptFooter: e.target.value })}
            />
          </Panel>

          <Panel className="lg:col-span-5 p-4">
            <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] mb-3">
              Live Preview ({shop.receiptPaperSize})
            </div>
            <div className="bg-white text-black p-4 rounded border border-[var(--border-default)] font-mono-code text-[11.5px] space-y-1.5">
              <div className="text-center border-b border-dashed border-zinc-400 pb-2">
                <div className="font-bold text-[13px]">{shop.name || 'Your Shop Name'}</div>
                {shop.receiptShowAddress && shop.address && <div>{shop.address}</div>}
                {shop.receiptShowPhone && shop.phone && <div>Ph: {shop.phone}</div>}
                {shop.receiptShowGstin && shop.gstin && <div>GSTIN: {shop.gstin}</div>}
              </div>
              <div className="flex justify-between">
                <span>Sample Item × 2</span>
                <span>₹290.00</span>
              </div>
              {shop.receiptShowTaxSplit && (
                <div className="flex justify-between text-[10.5px] text-zinc-600">
                  <span>CGST 2.5% + SGST 2.5%</span>
                  <span>₹13.80</span>
                </div>
              )}
              <div className="flex justify-between font-bold border-t border-dashed border-zinc-400 pt-1">
                <span>GRAND TOTAL</span>
                <span>₹290.00</span>
              </div>
              {shop.receiptFooter && (
                <div className="text-center pt-2 text-[10.5px] border-t border-dashed border-zinc-400">
                  {shop.receiptFooter}
                </div>
              )}
            </div>
          </Panel>
        </div>
      )}

      {tab === 'QUEUE' && (
        <Panel className="overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--border-default)] flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await db.print_jobs.clear();
                pushToast({ message: 'Print queue cleared.' });
              }}
            >
              Clear Queue
            </Button>
          </div>
          <table className="sng-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Type</th>
                <th>Reference</th>
                <th>Printer</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-[var(--text-muted)]">
                    No print jobs logged yet.
                  </td>
                </tr>
              ) : (
                jobs.map((j) => (
                  <tr key={j.id}>
                    <td className="tabular-nums text-[var(--text-secondary)]">
                      {formatDateTime(j.createdAt)}
                    </td>
                    <td>{j.jobType}</td>
                    <td className="font-mono-code text-[12px]">{j.referenceNo}</td>
                    <td>{j.printerName}</td>
                    <td>
                      <Badge tone={j.status === 'PRINTED' ? 'positive' : 'warning'}>
                        {j.status}
                      </Badge>
                    </td>
                    <td className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const surface = document.getElementById('print-surface');
                          const is58 = shop?.receiptPaperSize === '58MM';
                          if (surface) {
                            surface.innerHTML = `<div class="${is58 ? 'print-receipt-58mm' : 'print-receipt-80mm'}">
                              <div style="font-weight:700;text-align:center;">${shop?.name || 'SNG POS'}</div>
                              <div style="border-top:1px dashed #000;margin:4px 0;padding-top:4px;">${j.previewText || j.referenceNo}</div>
                            </div>`;
                          }
                          triggerThermalRollPrint(is58 ? 58 : 80);
                        }}
                      >
                        <RotateCcw size={13} /> Retry
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Panel>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Printer"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={addPrinter}>
              Save Printer
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            label="Printer Name"
            placeholder="e.g. Counter 80mm Thermal"
            value={pName}
            onChange={(e) => setPName(e.target.value)}
            autoFocus
          />
          <Select
            label="Connection"
            value={pConn}
            onChange={(e) => setPConn(e.target.value as PrinterConfig['connectionType'])}
          >
            <option value="USB">USB (WebUSB)</option>
            <option value="BLUETOOTH">Bluetooth</option>
            <option value="LAN_TCP">LAN / Network</option>
            <option value="SYSTEM_PRINT">System Print</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Paper Width"
              value={String(pWidth)}
              onChange={(e) => setPWidth(Number(e.target.value) as 58 | 80)}
            >
              <option value="80">80 mm (48 chars)</option>
              <option value="58">58 mm (32 chars)</option>
            </Select>
            <Select
              label="Role"
              value={pRole}
              onChange={(e) => setPRole(e.target.value as PrinterConfig['role'])}
            >
              <option value="BOTH">Receipt & KOT</option>
              <option value="RECEIPT">Receipt Only</option>
              <option value="KOT">KOT Only</option>
            </Select>
          </div>
        </div>
      </Modal>
    </div>
  );
}
