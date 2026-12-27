import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSng } from '../../store/SngContext';
import type { GsBatchEntity } from '../../types/industry';
import { formatDateOnly, formatPaise, newUuid } from '../../utils/money';
import {
  AddButton,
  EmptyNote,
  Field,
  HubCard,
  Kpi,
  Modal,
  Row,
  inputCls,
  parseDateInput,
  todayInput,
  useHubSettings,
  useQuickBill,
  useToast,
} from './hubKit';

const UNITS = ['pcs', 'kg', 'g', 'L', 'ml', 'pkt', 'dozen', 'box', 'bag', 'bottle'];
const DAY_MS = 24 * 60 * 60 * 1000;

export const GeneralStoreHub: React.FC<{ tab: string }> = ({ tab }) => {
  const { state, updateIndustryData } = useSng();
  const navigate = useNavigate();
  const data = state.industryData;
  const { numbers } = useHubSettings('GENERAL_STORE');
  const quickBill = useQuickBill();
  const [toastNode, showToast] = useToast();

  const expiryAlertDays = numbers.expiryAlertDays ?? 30;
  const lowStockThreshold = numbers.lowStockThreshold ?? 5;

  const [batchModal, setBatchModal] = useState(false);
  const [batchForm, setBatchForm] = useState({
    itemName: '',
    batchNo: '',
    qty: '10',
    unit: 'pcs',
    expiryDate: todayInput(),
  });

  const expiringBatches = data.gsBatches.filter(
    (b) => b.expiryDateMillis <= Date.now() + expiryAlertDays * DAY_MS
  );
  const lowStockItems = state.items.filter((i) => i.isActive && i.stockQuantity <= lowStockThreshold);
  const creditCustomers = state.customers.filter((c) => c.partyType === 'CUSTOMER' && c.creditBalancePaise > 0);
  const totalUdhaar = creditCustomers.reduce((s, c) => s + c.creditBalancePaise, 0);

  const submitBatch = () => {
    if (!batchForm.itemName.trim() || !batchForm.batchNo.trim()) {
      showToast('Enter item name and batch number.', 'error');
      return;
    }
    const now = Date.now();
    const created: GsBatchEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      itemName: batchForm.itemName.trim(),
      batchNo: batchForm.batchNo.trim(),
      qty: Math.max(0, Number(batchForm.qty) || 0),
      unit: batchForm.unit,
      expiryDateMillis: parseDateInput(batchForm.expiryDate, now),
      createdAt: now,
    };
    updateIndustryData((d) => ({ ...d, gsBatches: [created, ...d.gsBatches] }));
    setBatchModal(false);
    setBatchForm({ itemName: '', batchNo: '', qty: '10', unit: 'pcs', expiryDate: todayInput() });
    showToast(`Added batch ${created.batchNo}`);
  };

  return (
    <div className="space-y-4">
      {toastNode}

      {tab === 'products' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[14px] text-[var(--sng-text-secondary)]">
              Multi-unit products with fast counter billing
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => navigate('/items')} className="min-h-[42px] px-4 rounded-full border border-[var(--sng-border)] text-[13px] font-bold cursor-pointer">
                Manage Catalog
              </button>
              <AddButton label="New Bill" onClick={() => navigate('/billing/new')} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state.items.slice(0, 12).map((it) => (
              <Row key={it.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14.5px] font-bold truncate">{it.name}</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    Stock: {it.stockQuantity} {it.unit} {it.barcode ? `· ${it.barcode}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    quickBill({
                      itemId: it.id,
                      itemName: it.name,
                      unitPricePaise: it.pricePaise,
                      gstRateBps: it.gstRateBasisPoints,
                    });
                    showToast(`Billed 1 × ${it.name}`);
                  }}
                  className="min-h-[38px] px-3.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[12.5px] font-bold cursor-pointer shrink-0"
                >
                  {formatPaise(it.pricePaise)}
                </button>
              </Row>
            ))}
          </div>
        </div>
      )}

      {tab === 'batches' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center gap-2">
            <div className="text-[14px] text-[var(--sng-text-secondary)]">
              Alert window: <strong>{expiryAlertDays} days</strong>
            </div>
            <AddButton label="Add Batch" onClick={() => setBatchModal(true)} />
          </div>
          {data.gsBatches.length === 0 ? (
            <EmptyNote text="No batches tracked yet. Add a batch to monitor expiry alerts." />
          ) : (
            <div className="space-y-2.5">
              {data.gsBatches.map((b) => {
                const expired = b.expiryDateMillis < Date.now();
                const soon = !expired && b.expiryDateMillis <= Date.now() + expiryAlertDays * DAY_MS;
                return (
                  <Row key={b.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-bold truncate">{b.itemName}</div>
                      <div className="text-[12px] text-[var(--sng-text-secondary)]">
                        Batch {b.batchNo} · {b.qty} {b.unit} · Exp {formatDateOnly(b.expiryDateMillis)}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                        expired
                          ? 'bg-[var(--sng-danger-soft)] text-[var(--sng-danger)]'
                          : soon
                          ? 'bg-[var(--sng-warning-soft)] text-[var(--sng-warning)]'
                          : 'bg-[var(--sng-success-soft)] text-[var(--sng-success)]'
                      }`}
                    >
                      {expired ? 'EXPIRED' : soon ? 'EXPIRING SOON' : 'OK'}
                    </span>
                  </Row>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'wholesale' && (
        <HubCard title="Wholesale Pricing">
          <div className="text-[13px] text-[var(--sng-text-secondary)] mb-3">
            Quick wholesale rate preview (10% below retail for bulk counter sales).
          </div>
          <div className="space-y-2">
            {state.items.slice(0, 10).map((it) => {
              const wsPaise = Math.round(it.pricePaise * 0.9);
              return (
                <div key={it.id} className="flex items-center justify-between gap-2 py-2 border-b border-[var(--sng-border)] last:border-0">
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold truncate">{it.name}</div>
                    <div className="text-[11.5px] text-[var(--sng-text-secondary)]">Retail {formatPaise(it.pricePaise)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      quickBill({ itemId: it.id, itemName: `${it.name} (WS)`, unitPricePaise: wsPaise, gstRateBps: it.gstRateBasisPoints });
                      showToast(`Wholesale billed ${it.name} @ ${formatPaise(wsPaise)}`);
                    }}
                    className="min-h-[38px] px-3.5 rounded-full bg-[var(--sng-primary)] text-white text-[12.5px] font-bold cursor-pointer shrink-0"
                  >
                    Bill WS {formatPaise(wsPaise)}
                  </button>
                </div>
              );
            })}
          </div>
        </HubCard>
      )}

      {tab === 'credit' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center gap-2">
            <div className="text-[14px] font-semibold">Total Receivable (Udhaar): {formatPaise(totalUdhaar)}</div>
            <button type="button" onClick={() => navigate('/customers')} className="min-h-[40px] px-4 rounded-full bg-[var(--sng-primary)] text-white text-[13px] font-bold cursor-pointer">
              Open Parties
            </button>
          </div>
          {creditCustomers.length === 0 ? (
            <EmptyNote text="No pending customer udhaar balances." />
          ) : (
            creditCustomers.map((c) => (
              <Row key={c.id} className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[14.5px] font-bold">{c.name}</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">{c.phone}</div>
                </div>
                <div className="text-[15px] font-bold text-[var(--sng-warning)] tabular-nums">
                  {formatPaise(c.creditBalancePaise)}
                </div>
              </Row>
            ))
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi label="Products" value={String(state.items.length)} />
          <Kpi label="Low Stock" value={String(lowStockItems.length)} alert={lowStockItems.length > 0} />
          <Kpi label="Expiring Batches" value={String(expiringBatches.length)} alert={expiringBatches.length > 0} />
          <Kpi label="Pending Udhaar" value={formatPaise(totalUdhaar)} alert={totalUdhaar > 0} />
        </div>
      )}

      <Modal open={batchModal} title="Add Stock Batch" onClose={() => setBatchModal(false)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Item Name *" className="sm:col-span-2">
            <input className={inputCls} value={batchForm.itemName} onChange={(e) => setBatchForm({ ...batchForm, itemName: e.target.value })} />
          </Field>
          <Field label="Batch Number *">
            <input className={inputCls} value={batchForm.batchNo} onChange={(e) => setBatchForm({ ...batchForm, batchNo: e.target.value })} />
          </Field>
          <Field label="Expiry Date">
            <input type="date" className={inputCls} value={batchForm.expiryDate} onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })} />
          </Field>
          <Field label="Quantity">
            <input type="number" step="0.01" className={inputCls} value={batchForm.qty} onChange={(e) => setBatchForm({ ...batchForm, qty: e.target.value })} />
          </Field>
          <Field label="Unit">
            <select className={inputCls} value={batchForm.unit} onChange={(e) => setBatchForm({ ...batchForm, unit: e.target.value })}>
              {UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </Field>
        </div>
        <button type="button" onClick={submitBatch} className="mt-4 sng-primary-btn w-full cursor-pointer">
          Save Batch
        </button>
      </Modal>
    </div>
  );
};
