import React, { useState } from 'react';
import { useSng } from '../../store/SngContext';
import type {
  BakeryCustomOrderEntity,
  BakeryProductionBatchEntity,
  BakeryWastageLogEntity,
} from '../../types/industry';
import { formatDateOnly, formatPaise, newUuid, rupeesToPaise } from '../../utils/money';
import {
  AddButton,
  EmptyNote,
  Field,
  HubCard,
  Kpi,
  Modal,
  Row,
  Toggle,
  inputCls,
  parseDateInput,
  todayInput,
  useQuickBill,
  useToast,
} from './hubKit';

const WEIGHT_PRESETS = [
  { label: '250g', kg: 0.25 },
  { label: '500g', kg: 0.5 },
  { label: '1kg', kg: 1 },
  { label: '2kg', kg: 2 },
];

export const BakeryHub: React.FC<{ tab: string }> = ({ tab }) => {
  const { state, updateIndustryData } = useSng();
  const data = state.industryData;
  const quickBill = useQuickBill();
  const [toastNode, showToast] = useToast();

  const [weightForm, setWeightForm] = useState({ name: 'Black Forest Cake', ratePerKg: '800', weightKg: 0.5 });
  const [orderModal, setOrderModal] = useState(false);
  const [prodModal, setProdModal] = useState(false);
  const [wasteModal, setWasteModal] = useState(false);

  const [orderForm, setOrderForm] = useState({
    customerName: '',
    customerPhone: '',
    cakeType: 'Birthday Cake',
    flavour: 'Chocolate Truffle',
    weightKg: '1',
    eggless: true,
    layers: '1',
    message: '',
    estPrice: '',
    advance: '',
    dueDate: todayInput(),
  });
  const [prodForm, setProdForm] = useState({ productName: '', qtyProduced: '10', unit: 'kg', notes: '' });
  const [wasteForm, setWasteForm] = useState({ productName: '', qty: '1', unit: 'kg', reason: 'Expired / Damaged', loss: '' });

  const totalWastagePaise = data.bakeryWastageLogs.reduce((s, w) => s + w.lossPaise, 0);
  const openOrders = data.bakeryCustomOrders.filter((o) => o.status === 'BOOKED' || o.status === 'READY').length;

  const submitOrder = () => {
    if (!orderForm.customerName.trim()) {
      showToast('Enter customer name.', 'error');
      return;
    }
    const now = Date.now();
    const created: BakeryCustomOrderEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      customerName: orderForm.customerName.trim(),
      customerPhone: orderForm.customerPhone.trim(),
      cakeType: orderForm.cakeType.trim(),
      flavour: orderForm.flavour.trim(),
      weightKg: Math.max(0.25, Number(orderForm.weightKg) || 1),
      eggless: orderForm.eggless,
      layers: Math.max(1, Math.round(Number(orderForm.layers) || 1)),
      message: orderForm.message.trim(),
      estPricePaise: rupeesToPaise(orderForm.estPrice),
      advancePaise: rupeesToPaise(orderForm.advance),
      dueDateMillis: parseDateInput(orderForm.dueDate, now),
      status: 'BOOKED',
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, bakeryCustomOrders: [created, ...d.bakeryCustomOrders] }));
    setOrderModal(false);
    showToast(`Booked custom cake for ${created.customerName}`);
  };

  const submitProduction = () => {
    if (!prodForm.productName.trim()) {
      showToast('Enter product name.', 'error');
      return;
    }
    const now = Date.now();
    const created: BakeryProductionBatchEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      productName: prodForm.productName.trim(),
      qtyProduced: Math.max(0, Number(prodForm.qtyProduced) || 0),
      unit: prodForm.unit,
      productionDateMillis: now,
      notes: prodForm.notes.trim(),
      createdAt: now,
    };
    updateIndustryData((d) => ({ ...d, bakeryProductionBatches: [created, ...d.bakeryProductionBatches] }));
    setProdModal(false);
    setProdForm({ productName: '', qtyProduced: '10', unit: 'kg', notes: '' });
    showToast(`Logged production batch: ${created.productName}`);
  };

  const submitWastage = () => {
    if (!wasteForm.productName.trim()) {
      showToast('Enter product name.', 'error');
      return;
    }
    const now = Date.now();
    const created: BakeryWastageLogEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      productName: wasteForm.productName.trim(),
      qty: Math.max(0, Number(wasteForm.qty) || 0),
      unit: wasteForm.unit,
      reason: wasteForm.reason.trim(),
      lossPaise: rupeesToPaise(wasteForm.loss),
      createdAt: now,
    };
    updateIndustryData((d) => ({ ...d, bakeryWastageLogs: [created, ...d.bakeryWastageLogs] }));
    setWasteModal(false);
    setWasteForm({ productName: '', qty: '1', unit: 'kg', reason: 'Expired / Damaged', loss: '' });
    showToast(`Logged wastage loss ${formatPaise(created.lossPaise)}`);
  };

  const computedWeightPaise = Math.round(rupeesToPaise(weightForm.ratePerKg) * weightForm.weightKg);

  return (
    <div className="space-y-4">
      {toastNode}

      {tab === 'products' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {state.items.slice(0, 12).map((it) => (
            <Row key={it.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[14.5px] font-bold truncate">{it.name}</div>
                <div className="text-[12px] text-[var(--sng-text-secondary)]">
                  {it.dietaryType} · {it.unit}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  quickBill({ itemId: it.id, itemName: it.name, unitPricePaise: it.pricePaise, gstRateBps: it.gstRateBasisPoints });
                  showToast(`Sold ${it.name}`);
                }}
                className="min-h-[38px] px-3.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[12.5px] font-bold cursor-pointer shrink-0"
              >
                {formatPaise(it.pricePaise)}
              </button>
            </Row>
          ))}
        </div>
      )}

      {tab === 'weight' && (
        <HubCard title="Quick Weight Billing">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Sweet / Cake Name">
              <input className={inputCls} value={weightForm.name} onChange={(e) => setWeightForm({ ...weightForm, name: e.target.value })} />
            </Field>
            <Field label="Rate per kg (₹)">
              <input type="number" className={inputCls} value={weightForm.ratePerKg} onChange={(e) => setWeightForm({ ...weightForm, ratePerKg: e.target.value })} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {WEIGHT_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setWeightForm({ ...weightForm, weightKg: p.kg })}
                className={`min-h-[42px] px-4 rounded-full border text-[13px] font-bold cursor-pointer ${
                  weightForm.weightKg === p.kg
                    ? 'bg-[var(--sng-primary)] text-white border-[var(--sng-primary)]'
                    : 'border-[var(--sng-border)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--sng-border)]">
            <div className="text-[20px] font-bold text-[var(--sng-primary)] tabular-nums">
              {formatPaise(computedWeightPaise)} ({weightForm.weightKg} kg)
            </div>
            <button
              type="button"
              onClick={() => {
                quickBill({
                  itemName: `${weightForm.name} (${weightForm.weightKg} kg)`,
                  unitPricePaise: computedWeightPaise,
                  gstRateBps: 500,
                });
                showToast(`Billed ${weightForm.weightKg} kg ${weightForm.name}`);
              }}
              className="sng-primary-btn px-6 cursor-pointer"
            >
              Bill Now
            </button>
          </div>
        </HubCard>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <div className="text-[14px] text-[var(--sng-text-secondary)]">Custom cake pre-orders &amp; advances</div>
            <AddButton label="New Cake Order" onClick={() => setOrderModal(true)} />
          </div>
          {data.bakeryCustomOrders.length === 0 ? (
            <EmptyNote text="No custom cake orders yet." />
          ) : (
            data.bakeryCustomOrders.map((o) => (
              <Row key={o.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-[14.5px] font-bold">
                    {o.customerName} · {o.flavour} ({o.weightKg} kg {o.eggless ? 'Eggless' : 'Egg'})
                  </div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    {o.cakeType} · {o.layers} layer · Due {formatDateOnly(o.dueDateMillis)} {o.message ? `· "${o.message}"` : ''}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[14px] font-bold tabular-nums">{formatPaise(o.estPricePaise)}</div>
                  <div className="text-[11.5px] text-[var(--sng-success)]">Adv {formatPaise(o.advancePaise)} · {o.status}</div>
                </div>
              </Row>
            ))
          )}
        </div>
      )}

      {tab === 'production' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <AddButton label="Log Production Batch" onClick={() => setProdModal(true)} />
            <AddButton label="Log Wastage" onClick={() => setWasteModal(true)} />
          </div>
          <HubCard title="Daily Production Batches">
            {data.bakeryProductionBatches.length === 0 ? (
              <EmptyNote text="No production batches logged today." />
            ) : (
              <div className="space-y-2">
                {data.bakeryProductionBatches.map((b) => (
                  <div key={b.id} className="flex justify-between text-[13.5px] py-1.5 border-b border-[var(--sng-border)] last:border-0">
                    <span className="font-semibold">{b.productName}</span>
                    <span>{b.qtyProduced} {b.unit}</span>
                  </div>
                ))}
              </div>
            )}
          </HubCard>
          <HubCard title="Wastage Loss Logs">
            {data.bakeryWastageLogs.length === 0 ? (
              <EmptyNote text="No wastage logged." />
            ) : (
              <div className="space-y-2">
                {data.bakeryWastageLogs.map((w) => (
                  <div key={w.id} className="flex justify-between text-[13.5px] py-1.5 border-b border-[var(--sng-border)] last:border-0">
                    <span>{w.productName} ({w.qty} {w.unit}) · {w.reason}</span>
                    <span className="font-bold text-[var(--sng-danger)]">{formatPaise(w.lossPaise)}</span>
                  </div>
                ))}
              </div>
            )}
          </HubCard>
        </div>
      )}

      {tab === 'reports' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi label="Open Cake Orders" value={String(openOrders)} alert={openOrders > 0} />
          <Kpi label="Production Batches" value={String(data.bakeryProductionBatches.length)} />
          <Kpi label="Wastage Entries" value={String(data.bakeryWastageLogs.length)} />
          <Kpi label="Wastage Loss" value={formatPaise(totalWastagePaise)} alert={totalWastagePaise > 0} />
        </div>
      )}

      <Modal open={orderModal} title="New Custom Cake Order" onClose={() => setOrderModal(false)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Customer Name *"><input className={inputCls} value={orderForm.customerName} onChange={(e) => setOrderForm({ ...orderForm, customerName: e.target.value })} /></Field>
          <Field label="Phone"><input className={inputCls} value={orderForm.customerPhone} onChange={(e) => setOrderForm({ ...orderForm, customerPhone: e.target.value })} /></Field>
          <Field label="Flavour"><input className={inputCls} value={orderForm.flavour} onChange={(e) => setOrderForm({ ...orderForm, flavour: e.target.value })} /></Field>
          <Field label="Weight (kg)"><input type="number" step="0.25" className={inputCls} value={orderForm.weightKg} onChange={(e) => setOrderForm({ ...orderForm, weightKg: e.target.value })} /></Field>
          <Field label="Estimated Price (₹)"><input type="number" className={inputCls} value={orderForm.estPrice} onChange={(e) => setOrderForm({ ...orderForm, estPrice: e.target.value })} /></Field>
          <Field label="Advance (₹)"><input type="number" className={inputCls} value={orderForm.advance} onChange={(e) => setOrderForm({ ...orderForm, advance: e.target.value })} /></Field>
          <Field label="Due Date"><input type="date" className={inputCls} value={orderForm.dueDate} onChange={(e) => setOrderForm({ ...orderForm, dueDate: e.target.value })} /></Field>
          <Field label="Layers"><input type="number" min="1" className={inputCls} value={orderForm.layers} onChange={(e) => setOrderForm({ ...orderForm, layers: e.target.value })} /></Field>
          <Field label="Message on Cake" className="sm:col-span-2"><input className={inputCls} value={orderForm.message} onChange={(e) => setOrderForm({ ...orderForm, message: e.target.value })} /></Field>
          <div className="sm:col-span-2">
            <Toggle checked={orderForm.eggless} onChange={(v) => setOrderForm({ ...orderForm, eggless: v })} label={orderForm.eggless ? 'Eggless' : 'Contains Egg'} />
          </div>
        </div>
        <button type="button" onClick={submitOrder} className="mt-4 sng-primary-btn w-full cursor-pointer">Save Cake Order</button>
      </Modal>

      <Modal open={prodModal} title="Log Production Batch" onClose={() => setProdModal(false)}>
        <div className="space-y-3">
          <Field label="Product Name *"><input className={inputCls} value={prodForm.productName} onChange={(e) => setProdForm({ ...prodForm, productName: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantity"><input type="number" className={inputCls} value={prodForm.qtyProduced} onChange={(e) => setProdForm({ ...prodForm, qtyProduced: e.target.value })} /></Field>
            <Field label="Unit"><input className={inputCls} value={prodForm.unit} onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })} /></Field>
          </div>
          <Field label="Notes"><input className={inputCls} value={prodForm.notes} onChange={(e) => setProdForm({ ...prodForm, notes: e.target.value })} /></Field>
          <button type="button" onClick={submitProduction} className="sng-primary-btn w-full cursor-pointer">Save Batch</button>
        </div>
      </Modal>

      <Modal open={wasteModal} title="Log Wastage" onClose={() => setWasteModal(false)}>
        <div className="space-y-3">
          <Field label="Product Name *"><input className={inputCls} value={wasteForm.productName} onChange={(e) => setWasteForm({ ...wasteForm, productName: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Qty"><input type="number" className={inputCls} value={wasteForm.qty} onChange={(e) => setWasteForm({ ...wasteForm, qty: e.target.value })} /></Field>
            <Field label="Loss Value (₹)"><input type="number" className={inputCls} value={wasteForm.loss} onChange={(e) => setWasteForm({ ...wasteForm, loss: e.target.value })} /></Field>
          </div>
          <Field label="Reason"><input className={inputCls} value={wasteForm.reason} onChange={(e) => setWasteForm({ ...wasteForm, reason: e.target.value })} /></Field>
          <button type="button" onClick={submitWastage} className="sng-primary-btn w-full cursor-pointer">Save Wastage Log</button>
        </div>
      </Modal>
    </div>
  );
};
