import React, { useState } from 'react';
import { useSng } from '../../store/SngContext';
import type {
  ElecEmiPlanEntity,
  ElecProductEntity,
  ElecRepairEntity,
  ElecSerialEntity,
  ElecTradeInEntity,
} from '../../types/industry';
import { formatDateOnly, formatPaise, newUuid, rupeesToPaise } from '../../utils/money';
import {
  AddButton,
  EmptyNote,
  Field,
  Modal,
  Row,
  inputCls,
  useHubSettings,
  useQuickBill,
  useToast,
} from './hubKit';

const REPAIR_FLOW: Record<ElecRepairEntity['status'], ElecRepairEntity['status']> = {
  RECEIVED: 'IN_PROGRESS',
  IN_PROGRESS: 'READY',
  READY: 'DELIVERED',
  DELIVERED: 'DELIVERED',
};

export const ElectronicsHub: React.FC<{ tab: string }> = ({ tab }) => {
  const { state, updateIndustryData } = useSng();
  const data = state.industryData;
  const { numbers } = useHubSettings('ELECTRONICS_MOBILE');
  const quickBill = useQuickBill();
  const [toastNode, showToast] = useToast();
  const defaultWarranty = numbers.defaultWarrantyMonths ?? 12;

  const [devModal, setDevModal] = useState(false);
  const [serialModal, setSerialModal] = useState(false);
  const [repairModal, setRepairModal] = useState(false);
  const [tradeModal, setTradeModal] = useState(false);
  const [emiModal, setEmiModal] = useState(false);

  const [devForm, setDevForm] = useState({ name: '', brand: '', category: 'Smartphone', modelNo: '', price: '', warrantyMonths: String(defaultWarranty) });
  const [serialForm, setSerialForm] = useState({ productName: '', imeiOrSerial: '' });
  const [repairForm, setRepairForm] = useState({ customerName: '', customerPhone: '', deviceName: '', imeiOrSerial: '', issue: '', est: '', advance: '' });
  const [tradeForm, setTradeForm] = useState({ customerName: '', customerPhone: '', oldDevice: '', condition: 'Good', valuation: '', newProductName: '' });
  const [emiForm, setEmiForm] = useState({ customerName: '', customerPhone: '', productName: '', total: '', downPayment: '', months: '6' });

  const submitDevice = () => {
    if (!devForm.name.trim()) return;
    const now = Date.now();
    const created: ElecProductEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      name: devForm.name.trim(),
      brand: devForm.brand.trim(),
      category: devForm.category.trim(),
      modelNo: devForm.modelNo.trim(),
      pricePaise: rupeesToPaise(devForm.price),
      gstRateBps: 1800,
      warrantyMonths: Math.max(0, Math.round(Number(devForm.warrantyMonths) || defaultWarranty)),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, elecProducts: [created, ...d.elecProducts] }));
    setDevModal(false);
    setDevForm({ name: '', brand: '', category: 'Smartphone', modelNo: '', price: '', warrantyMonths: String(defaultWarranty) });
    showToast(`Added device "${created.name}"`);
  };

  const submitSerial = () => {
    if (!serialForm.imeiOrSerial.trim()) return;
    const now = Date.now();
    const created: ElecSerialEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      productId: '',
      productName: serialForm.productName.trim() || 'Device',
      imeiOrSerial: serialForm.imeiOrSerial.trim(),
      status: 'IN_STOCK',
      warrantyEndMillis: now + defaultWarranty * 30 * 86400000,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, elecSerials: [created, ...d.elecSerials] }));
    setSerialModal(false);
    setSerialForm({ productName: '', imeiOrSerial: '' });
    showToast(`Added IMEI/Serial ${created.imeiOrSerial}`);
  };

  const submitRepair = () => {
    if (!repairForm.customerName.trim() || !repairForm.deviceName.trim()) return;
    const now = Date.now();
    const created: ElecRepairEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      customerName: repairForm.customerName.trim(),
      customerPhone: repairForm.customerPhone.trim(),
      deviceName: repairForm.deviceName.trim(),
      imeiOrSerial: repairForm.imeiOrSerial.trim(),
      issue: repairForm.issue.trim(),
      estPaise: rupeesToPaise(repairForm.est),
      advancePaise: rupeesToPaise(repairForm.advance),
      status: 'RECEIVED',
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, elecRepairs: [created, ...d.elecRepairs] }));
    setRepairModal(false);
    showToast(`Created repair job for ${created.deviceName}`);
  };

  const submitTrade = () => {
    if (!tradeForm.customerName.trim() || !tradeForm.oldDevice.trim()) return;
    const now = Date.now();
    const created: ElecTradeInEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      customerName: tradeForm.customerName.trim(),
      customerPhone: tradeForm.customerPhone.trim(),
      oldDevice: tradeForm.oldDevice.trim(),
      condition: tradeForm.condition,
      valuationPaise: rupeesToPaise(tradeForm.valuation),
      newProductName: tradeForm.newProductName.trim(),
      createdAt: now,
    };
    updateIndustryData((d) => ({ ...d, elecTradeIns: [created, ...d.elecTradeIns] }));
    setTradeModal(false);
    showToast(`Logged trade-in ${formatPaise(created.valuationPaise)}`);
  };

  const submitEmi = () => {
    if (!emiForm.customerName.trim() || !emiForm.productName.trim()) return;
    const now = Date.now();
    const totalPaise = rupeesToPaise(emiForm.total);
    const downPaymentPaise = rupeesToPaise(emiForm.downPayment);
    const months = Math.max(1, Math.round(Number(emiForm.months) || 6));
    const monthlyPaise = Math.round(Math.max(0, totalPaise - downPaymentPaise) / months);
    const created: ElecEmiPlanEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      customerName: emiForm.customerName.trim(),
      customerPhone: emiForm.customerPhone.trim(),
      productName: emiForm.productName.trim(),
      totalPaise,
      downPaymentPaise,
      months,
      monthlyPaise,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, elecEmiPlans: [created, ...d.elecEmiPlans] }));
    setEmiModal(false);
    showToast(`Created EMI plan: ${formatPaise(monthlyPaise)}/mo`);
  };

  return (
    <div className="space-y-4">
      {toastNode}

      {tab === 'devices' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="Add Device" onClick={() => setDevModal(true)} /></div>
          {data.elecProducts.length === 0 ? (
            <EmptyNote text="No electronics devices yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.elecProducts.map((p) => (
                <Row key={p.id} className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[14.5px] font-bold">{p.brand} {p.name}</div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)]">{p.category} · {p.warrantyMonths}m warranty</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      quickBill({ itemId: p.id, itemName: `${p.brand} ${p.name}`.trim(), unitPricePaise: p.pricePaise, gstRateBps: p.gstRateBps });
                      showToast(`Billed ${p.name}`);
                    }}
                    className="min-h-[38px] px-3.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[12.5px] font-bold cursor-pointer"
                  >
                    {formatPaise(p.pricePaise)}
                  </button>
                </Row>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'serials' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="Add IMEI / Serial" onClick={() => setSerialModal(true)} /></div>
          {data.elecSerials.length === 0 ? (
            <EmptyNote text="No IMEI / serial units logged yet." />
          ) : (
            data.elecSerials.map((s) => (
              <Row key={s.id} className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[14.5px] font-bold">{s.productName}</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">IMEI/SN: {s.imeiOrSerial} · Warranty till {formatDateOnly(s.warrantyEndMillis)}</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[11px] font-bold">{s.status}</span>
              </Row>
            ))
          )}
        </div>
      )}

      {tab === 'repairs' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="New Repair Job" onClick={() => setRepairModal(true)} /></div>
          {data.elecRepairs.length === 0 ? (
            <EmptyNote text="No repair job sheets yet." />
          ) : (
            data.elecRepairs.map((r) => (
              <Row key={r.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-[14.5px] font-bold">{r.deviceName} · {r.customerName}</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">{r.issue} · Est {formatPaise(r.estPaise)} · {r.status}</div>
                </div>
                {r.status !== 'DELIVERED' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateIndustryData((d) => ({
                        ...d,
                        elecRepairs: d.elecRepairs.map((x) =>
                          x.id === r.id ? { ...x, status: REPAIR_FLOW[x.status], updatedAt: Date.now() } : x
                        ),
                      }))
                    }
                    className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-bold cursor-pointer"
                  >
                    → {REPAIR_FLOW[r.status]}
                  </button>
                )}
              </Row>
            ))
          )}
        </div>
      )}

      {tab === 'tradeins' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="Log Trade-In" onClick={() => setTradeModal(true)} /></div>
          {data.elecTradeIns.length === 0 ? (
            <EmptyNote text="No device trade-ins logged yet." />
          ) : (
            data.elecTradeIns.map((t) => (
              <Row key={t.id} className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[14.5px] font-bold">{t.oldDevice} ({t.condition})</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">{t.customerName} {t.newProductName ? `→ ${t.newProductName}` : ''}</div>
                </div>
                <div className="text-[14.5px] font-bold text-[var(--sng-primary)] tabular-nums">{formatPaise(t.valuationPaise)}</div>
              </Row>
            ))
          )}
        </div>
      )}

      {tab === 'emi' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="New EMI Plan" onClick={() => setEmiModal(true)} /></div>
          {data.elecEmiPlans.length === 0 ? (
            <EmptyNote text="No EMI plans yet." />
          ) : (
            data.elecEmiPlans.map((e) => (
              <Row key={e.id} className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[14.5px] font-bold">{e.customerName} · {e.productName}</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    Total {formatPaise(e.totalPaise)} · Down {formatPaise(e.downPaymentPaise)} · {e.months} months
                  </div>
                </div>
                <div className="text-[14px] font-bold text-[var(--sng-primary)] tabular-nums">{formatPaise(e.monthlyPaise)}/mo</div>
              </Row>
            ))
          )}
        </div>
      )}

      <Modal open={devModal} title="Add Device" onClose={() => setDevModal(false)}>
        <div className="space-y-3">
          <Field label="Device Name *"><input className={inputCls} value={devForm.name} onChange={(e) => setDevForm({ ...devForm, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Brand"><input className={inputCls} value={devForm.brand} onChange={(e) => setDevForm({ ...devForm, brand: e.target.value })} /></Field>
            <Field label="Price (₹)"><input type="number" className={inputCls} value={devForm.price} onChange={(e) => setDevForm({ ...devForm, price: e.target.value })} /></Field>
            <Field label="Category"><input className={inputCls} value={devForm.category} onChange={(e) => setDevForm({ ...devForm, category: e.target.value })} /></Field>
            <Field label="Warranty (months)"><input type="number" className={inputCls} value={devForm.warrantyMonths} onChange={(e) => setDevForm({ ...devForm, warrantyMonths: e.target.value })} /></Field>
          </div>
          <button type="button" onClick={submitDevice} className="sng-primary-btn w-full cursor-pointer">Save Device</button>
        </div>
      </Modal>

      <Modal open={serialModal} title="Add IMEI / Serial" onClose={() => setSerialModal(false)}>
        <div className="space-y-3">
          <Field label="Product Name"><input className={inputCls} value={serialForm.productName} onChange={(e) => setSerialForm({ ...serialForm, productName: e.target.value })} /></Field>
          <Field label="IMEI / Serial Number *"><input className={inputCls} value={serialForm.imeiOrSerial} onChange={(e) => setSerialForm({ ...serialForm, imeiOrSerial: e.target.value })} /></Field>
          <button type="button" onClick={submitSerial} className="sng-primary-btn w-full cursor-pointer">Save Serial</button>
        </div>
      </Modal>

      <Modal open={repairModal} title="New Repair Job" onClose={() => setRepairModal(false)}>
        <div className="space-y-3">
          <Field label="Customer Name *"><input className={inputCls} value={repairForm.customerName} onChange={(e) => setRepairForm({ ...repairForm, customerName: e.target.value })} /></Field>
          <Field label="Device Name *"><input className={inputCls} value={repairForm.deviceName} onChange={(e) => setRepairForm({ ...repairForm, deviceName: e.target.value })} /></Field>
          <Field label="Issue"><input className={inputCls} value={repairForm.issue} onChange={(e) => setRepairForm({ ...repairForm, issue: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Est. Cost (₹)"><input type="number" className={inputCls} value={repairForm.est} onChange={(e) => setRepairForm({ ...repairForm, est: e.target.value })} /></Field>
            <Field label="Advance (₹)"><input type="number" className={inputCls} value={repairForm.advance} onChange={(e) => setRepairForm({ ...repairForm, advance: e.target.value })} /></Field>
          </div>
          <button type="button" onClick={submitRepair} className="sng-primary-btn w-full cursor-pointer">Create Job Sheet</button>
        </div>
      </Modal>

      <Modal open={tradeModal} title="Log Trade-In" onClose={() => setTradeModal(false)}>
        <div className="space-y-3">
          <Field label="Customer Name *"><input className={inputCls} value={tradeForm.customerName} onChange={(e) => setTradeForm({ ...tradeForm, customerName: e.target.value })} /></Field>
          <Field label="Old Device *"><input className={inputCls} value={tradeForm.oldDevice} onChange={(e) => setTradeForm({ ...tradeForm, oldDevice: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Condition"><input className={inputCls} value={tradeForm.condition} onChange={(e) => setTradeForm({ ...tradeForm, condition: e.target.value })} /></Field>
            <Field label="Valuation (₹)"><input type="number" className={inputCls} value={tradeForm.valuation} onChange={(e) => setTradeForm({ ...tradeForm, valuation: e.target.value })} /></Field>
          </div>
          <Field label="New Device (optional)"><input className={inputCls} value={tradeForm.newProductName} onChange={(e) => setTradeForm({ ...tradeForm, newProductName: e.target.value })} /></Field>
          <button type="button" onClick={submitTrade} className="sng-primary-btn w-full cursor-pointer">Save Trade-In</button>
        </div>
      </Modal>

      <Modal open={emiModal} title="New EMI Plan" onClose={() => setEmiModal(false)}>
        <div className="space-y-3">
          <Field label="Customer Name *"><input className={inputCls} value={emiForm.customerName} onChange={(e) => setEmiForm({ ...emiForm, customerName: e.target.value })} /></Field>
          <Field label="Product Name *"><input className={inputCls} value={emiForm.productName} onChange={(e) => setEmiForm({ ...emiForm, productName: e.target.value })} /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Total (₹)"><input type="number" className={inputCls} value={emiForm.total} onChange={(e) => setEmiForm({ ...emiForm, total: e.target.value })} /></Field>
            <Field label="Down (₹)"><input type="number" className={inputCls} value={emiForm.downPayment} onChange={(e) => setEmiForm({ ...emiForm, downPayment: e.target.value })} /></Field>
            <Field label="Months"><input type="number" className={inputCls} value={emiForm.months} onChange={(e) => setEmiForm({ ...emiForm, months: e.target.value })} /></Field>
          </div>
          <button type="button" onClick={submitEmi} className="sng-primary-btn w-full cursor-pointer">Save EMI Plan</button>
        </div>
      </Modal>
    </div>
  );
};
