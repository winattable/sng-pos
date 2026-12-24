import React, { useMemo, useState } from 'react';
import { useSng } from '../../store/SngContext';
import {
  type JewelExchangeEntity,
  type JewelItemEntity,
  type JewelMetalRateEntity,
  type JewelMetalType,
  type JewelOrderEntity,
} from '../../types/industry';
import { computeJewelleryBreakdown, formatMg, gramsInputToMg } from '../../utils/jewellery';
import { BUSINESS_TYPES } from '../../types/sng';
import { formatDateOnly, formatDateTime, formatPaise, newUuid, rupeesToPaise } from '../../utils/money';
import {
  AddButton,
  EmptyNote,
  Field,
  HubCard,
  Kpi,
  Modal,
  Row,
  Toast,
  dateKey,
  inputCls,
  parseDateInput,
  todayInput,
  useHubSettings,
  useToast,
} from './hubKit';

const METALS: JewelMetalType[] = ['GOLD', 'SILVER', 'PLATINUM', 'DIAMOND'];
const CATEGORIES = [
  'Ring', 'Necklace', 'Chain', 'Bangle', 'Bracelet', 'Earring', 'Pendant', 'Anklet', 'Coin', 'Silver Article', 'Diamond', 'Custom',
];
const PURITIES = ['24K', '22K', '18K', '14K', '999', '925'];
const MAKING_TYPES: ('PERCENT' | 'PER_GRAM' | 'FIXED')[] = ['PERCENT', 'PER_GRAM', 'FIXED'];
const ORDER_TYPES: JewelOrderEntity['orderType'][] = ['CUSTOM', 'REPAIR', 'POLISH', 'CLEANING'];
const ORDER_FLOW: Record<JewelOrderEntity['status'], JewelOrderEntity['status']> = {
  BOOKED: 'IN_PROGRESS',
  IN_PROGRESS: 'READY',
  READY: 'DELIVERED',
  DELIVERED: 'DELIVERED',
};

const emptyItemForm = {
  name: '',
  sku: '',
  barcode: '',
  category: 'Ring',
  metalType: 'GOLD' as JewelMetalType,
  purity: '22K',
  grossWeightG: '',
  stoneWeightG: '',
  makingChargeType: 'PERCENT' as JewelItemEntity['makingChargeType'],
  makingChargeValue: '12',
  wastagePercent: '3',
  stoneCharge: '',
  additionalCharge: '',
  huidNumber: '',
  hallmarkCertified: false,
  supplierName: '',
  purchaseCost: '',
};

export const JewelleryHub: React.FC<{ tab: string }> = ({ tab }) => {
  const { state, updateIndustryData, createBill } = useSng();
  const data = state.industryData;
  const { numbers, strings } = useHubSettings('JEWELLERY');
  const [toastNode, showToast] = useToast();
  const defaultMakingType = (strings.defaultMakingChargeType as JewelItemEntity['makingChargeType']) || 'PERCENT';

  const [itemModal, setItemModal] = useState(false);
  const [rateModal, setRateModal] = useState(false);
  const [exchangeModal, setExchangeModal] = useState(false);
  const [orderModal, setOrderModal] = useState(false);
  const [billItemId, setBillItemId] = useState<string | null>(null);
  const [collectOrderId, setCollectOrderId] = useState<string | null>(null);

  const [itemForm, setItemForm] = useState({
    ...emptyItemForm,
    makingChargeValue: String(numbers.defaultMakingChargeValue ?? 12),
    wastagePercent: String(numbers.defaultWastagePercent ?? 3),
  });
  const [rateForm, setRateForm] = useState({
    metalType: 'GOLD' as JewelMetalType,
    purity: '22K',
    ratePerGram: '',
    effectiveAt: todayInput(),
    notes: '',
  });
  const [exchangeForm, setExchangeForm] = useState({
    customerName: '',
    customerPhone: '',
    metalType: 'GOLD' as JewelMetalType,
    purity: '22K',
    grossWeightG: '',
    stoneDeductionG: '',
    ratePerGram: '',
    linkedInvoiceNo: '',
    note: '',
  });
  const [orderForm, setOrderForm] = useState({
    orderType: 'CUSTOM' as JewelOrderEntity['orderType'],
    customerName: '',
    customerPhone: '',
    itemDescription: '',
    targetMetalPurity: '22K',
    estWeightG: '',
    estTotal: '',
    advance: '',
    dueDate: todayInput(),
  });
  const [billForm, setBillForm] = useState({ exchangeDeduction: '', paymentMethod: 'CASH', customerName: '' });
  const [collectForm, setCollectForm] = useState({ amount: '' });

  const [calc, setCalc] = useState({
    grossWeightG: '10.5',
    stoneWeightG: '0.5',
    ratePerGram: '7000',
    wastagePercent: String(numbers.defaultWastagePercent ?? 3),
    makingChargeType: defaultMakingType,
    makingChargeValue: String(numbers.defaultMakingChargeValue ?? 12),
    stoneCharge: '500',
    additionalCharge: '100',
  });

  const latestRate = (metal: JewelMetalType, purity: string): number => {
    const matches = data.jewelMetalRates
      .filter((r) => r.metalType === metal && r.purity === purity)
      .sort((a, b) => b.effectiveAtMillis - a.effectiveAtMillis);
    return matches[0]?.ratePerGramPaise ?? 0;
  };

  const itemEstimate = (item: JewelItemEntity) =>
    computeJewelleryBreakdown({
      grossWeightMg: item.grossWeightMg,
      stoneWeightMg: item.stoneWeightMg,
      ratePerGramPaise: latestRate(item.metalType, item.purity),
      wastagePercent: item.wastagePercent,
      makingChargeType: item.makingChargeType,
      makingChargeValue: item.makingChargeValue,
      stoneChargePaise: item.stoneChargePaise,
      additionalChargePaise: item.additionalChargePaise,
      gstRateBps: state.shop.isGstRegistered ? BUSINESS_TYPES.JEWELLERY.defaultGstBps : 0,
    });

  const estimates = useMemo(() => {
    const map: Record<string, ReturnType<typeof computeJewelleryBreakdown>> = {};
    for (const item of data.jewelItems) map[item.id] = itemEstimate(item);
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.jewelItems, data.jewelMetalRates, state.shop.isGstRegistered]);

  const inStock = data.jewelItems.filter((i) => i.status === 'IN_STOCK');
  const openOrders = data.jewelOrders.filter((o) => o.status !== 'DELIVERED');
  const goldMg = inStock.filter((i) => i.metalType === 'GOLD').reduce((s, i) => s + i.netWeightMg, 0);
  const silverMg = inStock.filter((i) => i.metalType === 'SILVER').reduce((s, i) => s + i.netWeightMg, 0);
  const oldGoldValue = data.jewelExchanges.reduce((s, e) => s + e.valuationPaise, 0);

  const openItemModal = () => {
    setItemForm({
      ...emptyItemForm,
      makingChargeType: defaultMakingType,
      makingChargeValue: String(numbers.defaultMakingChargeValue ?? 12),
      wastagePercent: String(numbers.defaultWastagePercent ?? 3),
    });
    setItemModal(true);
  };

  const submitItem = () => {
    if (!itemForm.name.trim()) {
      showToast('Enter an item name.', 'error');
      return;
    }
    const now = Date.now();
    const grossWeightMg = gramsInputToMg(itemForm.grossWeightG);
    const stoneWeightMg = Math.min(grossWeightMg, gramsInputToMg(itemForm.stoneWeightG));
    const item: JewelItemEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      sku: itemForm.sku.trim(),
      barcode: itemForm.barcode.trim(),
      name: itemForm.name.trim(),
      category: itemForm.category,
      metalType: itemForm.metalType,
      purity: itemForm.purity,
      grossWeightMg,
      stoneWeightMg,
      netWeightMg: Math.max(0, grossWeightMg - stoneWeightMg),
      stoneDetails: '',
      makingChargeType: itemForm.makingChargeType,
      makingChargeValue: Math.max(0, parseInt(itemForm.makingChargeValue || '0', 10) || 0),
      wastagePercent: Math.min(50, Math.max(0, parseInt(itemForm.wastagePercent || '0', 10) || 0)),
      stoneChargePaise: rupeesToPaise(itemForm.stoneCharge),
      additionalChargePaise: rupeesToPaise(itemForm.additionalCharge),
      huidNumber: itemForm.huidNumber.trim(),
      hallmarkCertified: itemForm.hallmarkCertified,
      supplierName: itemForm.supplierName.trim(),
      purchaseCostPaise: rupeesToPaise(itemForm.purchaseCost),
      status: 'IN_STOCK',
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, jewelItems: [item, ...d.jewelItems] }));
    setItemModal(false);
    showToast(`${item.name} added to inventory`);
  };

  const submitRate = () => {
    const rate = rupeesToPaise(rateForm.ratePerGram);
    if (rate <= 0) {
      showToast('Enter a rate per gram.', 'error');
      return;
    }
    const entry: JewelMetalRateEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      metalType: rateForm.metalType,
      purity: rateForm.purity,
      ratePerGramPaise: rate,
      effectiveAtMillis: parseDateInput(rateForm.effectiveAt, Date.now()),
      notes: rateForm.notes.trim(),
      createdAt: Date.now(),
    };
    updateIndustryData((d) => ({ ...d, jewelMetalRates: [entry, ...d.jewelMetalRates] }));
    setRateModal(false);
    setRateForm({ metalType: 'GOLD', purity: '22K', ratePerGram: '', effectiveAt: todayInput(), notes: '' });
    showToast('Metal rate saved');
  };

  const submitExchange = () => {
    if (!exchangeForm.customerName.trim()) {
      showToast('Enter the customer name.', 'error');
      return;
    }
    const gross = gramsInputToMg(exchangeForm.grossWeightG);
    const deduction = Math.min(gross, gramsInputToMg(exchangeForm.stoneDeductionG));
    const net = Math.max(0, gross - deduction);
    const rate = rupeesToPaise(exchangeForm.ratePerGram);
    const entry: JewelExchangeEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      customerName: exchangeForm.customerName.trim(),
      customerPhone: exchangeForm.customerPhone.trim(),
      metalType: exchangeForm.metalType,
      purity: exchangeForm.purity,
      grossWeightMg: gross,
      stoneDeductionMg: deduction,
      netWeightMg: net,
      exchangeRatePerGramPaise: rate,
      valuationPaise: Number((BigInt(net) * BigInt(rate)) / 1000n),
      linkedInvoiceNo: exchangeForm.linkedInvoiceNo.trim(),
      note: exchangeForm.note.trim(),
      createdAt: Date.now(),
    };
    updateIndustryData((d) => ({ ...d, jewelExchanges: [entry, ...d.jewelExchanges] }));
    setExchangeModal(false);
    setExchangeForm({ customerName: '', customerPhone: '', metalType: 'GOLD', purity: '22K', grossWeightG: '', stoneDeductionG: '', ratePerGram: '', linkedInvoiceNo: '', note: '' });
    showToast('Old gold exchange recorded');
  };

  const submitOrder = () => {
    if (!orderForm.customerName.trim() || !orderForm.itemDescription.trim()) {
      showToast('Enter customer name and item description.', 'error');
      return;
    }
    const now = Date.now();
    const est = rupeesToPaise(orderForm.estTotal);
    const advance = Math.min(est, Math.max(0, rupeesToPaise(orderForm.advance)));
    const order: JewelOrderEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      orderType: orderForm.orderType,
      customerName: orderForm.customerName.trim(),
      customerPhone: orderForm.customerPhone.trim(),
      itemDescription: orderForm.itemDescription.trim(),
      targetMetalPurity: orderForm.targetMetalPurity,
      estWeightMg: gramsInputToMg(orderForm.estWeightG),
      estTotalPaise: est,
      advancePaise: advance,
      balancePaise: Math.max(0, est - advance),
      dueDateMillis: parseDateInput(orderForm.dueDate, now),
      status: 'BOOKED',
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, jewelOrders: [order, ...d.jewelOrders] }));
    setOrderModal(false);
    setOrderForm({ orderType: 'CUSTOM', customerName: '', customerPhone: '', itemDescription: '', targetMetalPurity: '22K', estWeightG: '', estTotal: '', advance: '', dueDate: todayInput() });
    showToast('Order booked');
  };

  const advanceOrder = (order: JewelOrderEntity) => {
    updateIndustryData((d) => ({
      ...d,
      jewelOrders: d.jewelOrders.map((o) =>
        o.id === order.id ? { ...o, status: ORDER_FLOW[o.status], updatedAt: Date.now() } : o
      ),
    }));
  };

  const submitCollect = () => {
    const order = data.jewelOrders.find((o) => o.id === collectOrderId);
    if (!order) return;
    const pay = Math.max(0, rupeesToPaise(collectForm.amount));
    if (pay <= 0) {
      showToast('Enter an amount.', 'error');
      return;
    }
    const newAdvance = Math.min(order.estTotalPaise, order.advancePaise + pay);
    updateIndustryData((d) => ({
      ...d,
      jewelOrders: d.jewelOrders.map((o) =>
        o.id === order.id
          ? { ...o, advancePaise: newAdvance, balancePaise: Math.max(0, o.estTotalPaise - newAdvance), updatedAt: Date.now() }
          : o
      ),
    }));
    setCollectOrderId(null);
    setCollectForm({ amount: '' });
    showToast(`Collected ${formatPaise(pay)}`);
  };

  const openBill = (item: JewelItemEntity) => {
    setBillForm({ exchangeDeduction: '', paymentMethod: 'CASH', customerName: '' });
    setBillItemId(item.id);
  };

  const submitBillPiece = () => {
    const item = data.jewelItems.find((i) => i.id === billItemId);
    if (!item) return;
    if (latestRate(item.metalType, item.purity) <= 0) {
      showToast(`Set a manual rate for ${item.metalType} ${item.purity} in Rates & Calc first.`, 'error');
      return;
    }
    const est = itemEstimate(item);
    const deduction = Math.min(est.total, Math.max(0, rupeesToPaise(billForm.exchangeDeduction)));
    const total = Math.max(0, est.total - deduction);
    const cgst = Math.floor(est.gst / 2);
    const series = state.industrySettings.JEWELLERY?.invoiceSeries || BUSINESS_TYPES.JEWELLERY.invoiceSeries;
    const customer = state.customers.find((c) => c.id === billForm.customerName);
    const method = billForm.paymentMethod as 'CASH' | 'UPI' | 'CARD' | 'CREDIT';
    if (method === 'CREDIT' && !customer) {
      showToast('Choose a saved customer for a credit bill.', 'error');
      return;
    }
    createBill({
      customerId: customer?.id ?? null,
      customerName: customer?.name || 'Cash Sale',
      orderType: 'COUNTER',
      lines: [
        {
          itemId: item.id,
          itemName: item.name,
          quantity: 1,
          unitPricePaise: est.taxable,
          gstRateBasisPoints: state.shop.isGstRegistered ? BUSINESS_TYPES.JEWELLERY.defaultGstBps : 0,
          taxPaise: est.gst,
          lineTotalPaise: total,
        },
      ],
      subtotalPaise: est.taxable,
      discountPaise: deduction,
      cgstPaise: cgst,
      sgstPaise: est.gst - cgst,
      roundOffPaise: 0,
      totalPaise: total,
      paymentMethod: method,
      tenderedPaise: total,
      referenceNote: `Jewellery bill ${item.sku || item.name}`,
      invoiceSeries: series,
    });
    updateIndustryData((d) => ({
      ...d,
      jewelItems: d.jewelItems.map((i) => (i.id === item.id ? { ...i, status: 'SOLD', updatedAt: Date.now() } : i)),
    }));
    setBillItemId(null);
    showToast(`${item.name} billed for ${formatPaise(total)}`);
  };

  const calcResult = useMemo(
    () =>
      computeJewelleryBreakdown({
        grossWeightMg: gramsInputToMg(calc.grossWeightG),
        stoneWeightMg: gramsInputToMg(calc.stoneWeightG),
        ratePerGramPaise: rupeesToPaise(calc.ratePerGram),
        wastagePercent: parseInt(calc.wastagePercent || '0', 10) || 0,
        makingChargeType: calc.makingChargeType,
        makingChargeValue: parseInt(calc.makingChargeValue || '0', 10) || 0,
        stoneChargePaise: rupeesToPaise(calc.stoneCharge),
        additionalChargePaise: rupeesToPaise(calc.additionalCharge),
        gstRateBps: state.shop.isGstRegistered ? BUSINESS_TYPES.JEWELLERY.defaultGstBps : 0,
      }),
    [calc, state.shop.isGstRegistered]
  );

  const billItem = data.jewelItems.find((i) => i.id === billItemId);

  const reportKpis = (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
      <Kpi label="In-Stock Items" value={String(inStock.length)} />
      <Kpi label="Total Gold Weight" value={formatMg(goldMg)} />
      <Kpi label="Total Silver Weight" value={formatMg(silverMg)} />
      <Kpi label="Open Orders" value={String(openOrders.length)} alert={openOrders.length > 0} />
      <Kpi label="Old Gold Exchanged" value={formatPaise(oldGoldValue)} />
    </div>
  );

  return (
    <div className="space-y-4">
      {toastNode}

      {tab === 'inventory' && (
        <>
          {reportKpis}
          <div className="flex justify-end"><AddButton label="Add Item" onClick={openItemModal} /></div>
          {data.jewelItems.length === 0 ? (
            <EmptyNote text="No jewellery items yet. Add an item, then set a metal rate to see live estimates." />
          ) : (
            <div className="space-y-2.5">
              {data.jewelItems.map((item) => {
                const est = estimates[item.id];
                const rate = latestRate(item.metalType, item.purity);
                return (
                  <Row key={item.id}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold flex items-center gap-2 flex-wrap">
                          {item.name}
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${item.status === 'IN_STOCK' ? 'bg-[var(--sng-success-soft)] text-[var(--sng-success)]' : 'bg-[var(--sng-surface-muted)] text-[var(--sng-text-secondary)]'}`}>
                            {item.status}
                          </span>
                        </div>
                        <div className="text-[12.5px] text-[var(--sng-text-secondary)] mt-0.5">
                          {item.category} · {item.metalType} {item.purity} · Net {formatMg(item.netWeightMg)} · {item.sku || item.barcode || 'No SKU'}
                          {item.huidNumber ? ` · HUID ${item.huidNumber}` : ''}
                        </div>
                        <div className="text-[12.5px] mt-1">
                          {rate > 0 ? (
                            <>Metal {formatPaise(est.metalValue)} + Wastage {formatPaise(est.wastage)} + Making {formatPaise(est.makingCharge)} · GST {formatPaise(est.gst)} · <strong>Total {formatPaise(est.total)}</strong></>
                          ) : (
                            <span className="text-[var(--sng-warning)] font-semibold">Set a rate for {item.metalType} {item.purity} to get an estimate</span>
                          )}
                        </div>
                      </div>
                      {item.status === 'IN_STOCK' && (
                        <button type="button" onClick={() => openBill(item)} className="min-h-[38px] px-3.5 rounded-full bg-[var(--sng-primary)] text-white text-[12px] font-bold cursor-pointer shrink-0">
                          Bill Piece
                        </button>
                      )}
                    </div>
                  </Row>
                );
              })}
            </div>
          )}

          <Modal open={itemModal} title="Add Jewellery Item" onClose={() => setItemModal(false)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Item name *"><input className={inputCls} value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} /></Field>
              <Field label="Category">
                <select className={inputCls} value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="SKU"><input className={inputCls} value={itemForm.sku} onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })} /></Field>
              <Field label="Barcode"><input className={inputCls} value={itemForm.barcode} onChange={(e) => setItemForm({ ...itemForm, barcode: e.target.value })} /></Field>
              <Field label="Metal">
                <select className={inputCls} value={itemForm.metalType} onChange={(e) => setItemForm({ ...itemForm, metalType: e.target.value as JewelMetalType })}>
                  {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Field>
              <Field label="Purity">
                <select className={inputCls} value={itemForm.purity} onChange={(e) => setItemForm({ ...itemForm, purity: e.target.value })}>
                  {PURITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="Gross weight (g)"><input inputMode="decimal" className={inputCls} value={itemForm.grossWeightG} onChange={(e) => setItemForm({ ...itemForm, grossWeightG: e.target.value })} /></Field>
              <Field label="Stone weight (g)"><input inputMode="decimal" className={inputCls} value={itemForm.stoneWeightG} onChange={(e) => setItemForm({ ...itemForm, stoneWeightG: e.target.value })} /></Field>
              <Field label="Making charge type">
                <select className={inputCls} value={itemForm.makingChargeType} onChange={(e) => setItemForm({ ...itemForm, makingChargeType: e.target.value as JewelItemEntity['makingChargeType'] })}>
                  {MAKING_TYPES.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Field>
              <Field label="Making charge value"><input inputMode="decimal" className={inputCls} value={itemForm.makingChargeValue} onChange={(e) => setItemForm({ ...itemForm, makingChargeValue: e.target.value })} /></Field>
              <Field label="Wastage %"><input inputMode="numeric" className={inputCls} value={itemForm.wastagePercent} onChange={(e) => setItemForm({ ...itemForm, wastagePercent: e.target.value })} /></Field>
              <Field label="Stone charge (₹)"><input inputMode="decimal" className={inputCls} value={itemForm.stoneCharge} onChange={(e) => setItemForm({ ...itemForm, stoneCharge: e.target.value })} /></Field>
              <Field label="Additional charge (₹)"><input inputMode="decimal" className={inputCls} value={itemForm.additionalCharge} onChange={(e) => setItemForm({ ...itemForm, additionalCharge: e.target.value })} /></Field>
              <Field label="Purchase cost (₹)"><input inputMode="decimal" className={inputCls} value={itemForm.purchaseCost} onChange={(e) => setItemForm({ ...itemForm, purchaseCost: e.target.value })} /></Field>
              <Field label="HUID number"><input className={inputCls} value={itemForm.huidNumber} onChange={(e) => setItemForm({ ...itemForm, huidNumber: e.target.value })} /></Field>
              <Field label="Supplier"><input className={inputCls} value={itemForm.supplierName} onChange={(e) => setItemForm({ ...itemForm, supplierName: e.target.value })} /></Field>
              <div className="sm:col-span-2">
                <button type="button" onClick={() => setItemForm({ ...itemForm, hallmarkCertified: !itemForm.hallmarkCertified })} className={`min-h-[42px] px-3.5 rounded-full border text-[12.5px] font-semibold cursor-pointer ${itemForm.hallmarkCertified ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-primary)] text-[var(--sng-primary)]' : 'border-[var(--sng-border)]'}`}>
                  Hallmark certified: {itemForm.hallmarkCertified ? 'Yes' : 'No'}
                </button>
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button type="button" onClick={submitItem} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">Save Item</button>
              </div>
            </div>
          </Modal>

          <Modal open={!!billItemId} title={`Bill ${billItem?.name ?? 'Item'}`} onClose={() => setBillItemId(null)}>
            {billItem && (
              <div className="space-y-3">
                <div className="rounded-[14px] bg-[var(--sng-surface-muted)] p-3 text-[13px] space-y-1">
                  <div className="flex justify-between"><span>Metal value</span><span>{formatPaise(estimates[billItem.id]?.metalValue ?? 0)}</span></div>
                  <div className="flex justify-between"><span>Wastage + making + stone</span><span>{formatPaise((estimates[billItem.id]?.wastage ?? 0) + (estimates[billItem.id]?.makingCharge ?? 0) + billItem.stoneChargePaise + billItem.additionalChargePaise)}</span></div>
                  <div className="flex justify-between"><span>GST ({BUSINESS_TYPES.JEWELLERY.defaultGstBps / 100}%)</span><span>{formatPaise(estimates[billItem.id]?.gst ?? 0)}</span></div>
                  <div className="flex justify-between font-bold"><span>Total</span><span>{formatPaise(estimates[billItem.id]?.total ?? 0)}</span></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Exchange deduction (₹)"><input inputMode="decimal" className={inputCls} value={billForm.exchangeDeduction} onChange={(e) => setBillForm({ ...billForm, exchangeDeduction: e.target.value })} /></Field>
                  <Field label="Payment method">
                    <select className={inputCls} value={billForm.paymentMethod} onChange={(e) => setBillForm({ ...billForm, paymentMethod: e.target.value })}>
                      <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="CARD">Card</option><option value="CREDIT">Credit</option>
                    </select>
                  </Field>
                  {billForm.paymentMethod === 'CREDIT' && (
                    <Field label="Customer" className="sm:col-span-2">
                      <select className={inputCls} value={billForm.customerName} onChange={(e) => setBillForm({ ...billForm, customerName: e.target.value })}>
                        <option value="">Select customer</option>
                        {state.customers.filter((c) => c.partyType === 'CUSTOMER').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </Field>
                  )}
                  <div className="sm:col-span-2 flex justify-end">
                    <button type="button" onClick={submitBillPiece} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">Create Bill</button>
                  </div>
                </div>
              </div>
            )}
          </Modal>
        </>
      )}

      {tab === 'rates' && (
        <>
          <div className="flex justify-end"><AddButton label="Add Metal Rate" onClick={() => setRateModal(true)} /></div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <HubCard title="Latest Manual Rates">
              {data.jewelMetalRates.length === 0 ? (
                <EmptyNote text="No metal rates yet. Add a rate per gram." />
              ) : (
                <div className="space-y-2">
                  {data.jewelMetalRates.slice(0, 12).map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--sng-border)] px-3 py-2">
                      <div>
                        <div className="text-[13.5px] font-bold">{r.metalType} {r.purity}</div>
                        <div className="text-[11.5px] text-[var(--sng-text-secondary)]">{formatDateOnly(r.effectiveAtMillis)}{r.notes ? ` · ${r.notes}` : ''}</div>
                      </div>
                      <div className="text-[14px] font-bold tabular-nums">{formatPaise(r.ratePerGramPaise)}/g</div>
                    </div>
                  ))}
                </div>
              )}
            </HubCard>
            <HubCard title="Jewellery Calculator">
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Gross weight (g)"><input inputMode="decimal" className={inputCls} value={calc.grossWeightG} onChange={(e) => setCalc({ ...calc, grossWeightG: e.target.value })} /></Field>
                <Field label="Stone weight (g)"><input inputMode="decimal" className={inputCls} value={calc.stoneWeightG} onChange={(e) => setCalc({ ...calc, stoneWeightG: e.target.value })} /></Field>
                <Field label="Rate (₹/g)"><input inputMode="decimal" className={inputCls} value={calc.ratePerGram} onChange={(e) => setCalc({ ...calc, ratePerGram: e.target.value })} /></Field>
                <Field label="Wastage %"><input inputMode="numeric" className={inputCls} value={calc.wastagePercent} onChange={(e) => setCalc({ ...calc, wastagePercent: e.target.value })} /></Field>
                <Field label="Making type">
                  <select className={inputCls} value={calc.makingChargeType} onChange={(e) => setCalc({ ...calc, makingChargeType: e.target.value as JewelItemEntity['makingChargeType'] })}>
                    {MAKING_TYPES.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </Field>
                <Field label="Making value"><input inputMode="decimal" className={inputCls} value={calc.makingChargeValue} onChange={(e) => setCalc({ ...calc, makingChargeValue: e.target.value })} /></Field>
                <Field label="Stone charge (₹)"><input inputMode="decimal" className={inputCls} value={calc.stoneCharge} onChange={(e) => setCalc({ ...calc, stoneCharge: e.target.value })} /></Field>
                <Field label="Additional (₹)"><input inputMode="decimal" className={inputCls} value={calc.additionalCharge} onChange={(e) => setCalc({ ...calc, additionalCharge: e.target.value })} /></Field>
              </div>
              <div className="mt-3 rounded-[14px] bg-[var(--sng-surface-muted)] p-3 text-[13px] space-y-1">
                <div className="flex justify-between"><span>Net weight</span><span>{formatMg(calcResult.netWeightMg)}</span></div>
                <div className="flex justify-between"><span>Metal value</span><span>{formatPaise(calcResult.metalValue)}</span></div>
                <div className="flex justify-between"><span>Wastage</span><span>{formatPaise(calcResult.wastage)}</span></div>
                <div className="flex justify-between"><span>Making charge</span><span>{formatPaise(calcResult.makingCharge)}</span></div>
                <div className="flex justify-between"><span>Taxable</span><span>{formatPaise(calcResult.taxable)}</span></div>
                <div className="flex justify-between"><span>GST</span><span>{formatPaise(calcResult.gst)}</span></div>
                <div className="flex justify-between font-bold text-[15px]"><span>Total</span><span>{formatPaise(calcResult.total)}</span></div>
              </div>
            </HubCard>
          </div>
          <Modal open={rateModal} title="Add Metal Rate" onClose={() => setRateModal(false)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Metal">
                <select className={inputCls} value={rateForm.metalType} onChange={(e) => setRateForm({ ...rateForm, metalType: e.target.value as JewelMetalType })}>
                  {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Field>
              <Field label="Purity">
                <select className={inputCls} value={rateForm.purity} onChange={(e) => setRateForm({ ...rateForm, purity: e.target.value })}>
                  {PURITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="Rate per gram (₹)"><input inputMode="decimal" className={inputCls} value={rateForm.ratePerGram} onChange={(e) => setRateForm({ ...rateForm, ratePerGram: e.target.value })} /></Field>
              <Field label="Effective date"><input type="date" className={inputCls} value={rateForm.effectiveAt} onChange={(e) => setRateForm({ ...rateForm, effectiveAt: e.target.value })} /></Field>
              <Field label="Notes" className="sm:col-span-2"><input className={inputCls} value={rateForm.notes} onChange={(e) => setRateForm({ ...rateForm, notes: e.target.value })} /></Field>
              <div className="sm:col-span-2 flex justify-end">
                <button type="button" onClick={submitRate} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">Save Rate</button>
              </div>
            </div>
          </Modal>
        </>
      )}

      {tab === 'exchanges' && (
        <>
          <div className="flex justify-end"><AddButton label="Old Gold Entry" onClick={() => setExchangeModal(true)} /></div>
          {data.jewelExchanges.length === 0 ? (
            <EmptyNote text="No old gold exchanges yet." />
          ) : (
            <div className="space-y-2.5">
              {data.jewelExchanges.map((e) => (
                <Row key={e.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[14.5px] font-bold">{e.customerName} · {e.metalType} {e.purity}</div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)]">
                        Gross {formatMg(e.grossWeightMg)} − stone {formatMg(e.stoneDeductionMg)} = net {formatMg(e.netWeightMg)} @ {formatPaise(e.exchangeRatePerGramPaise)}/g
                        {e.linkedInvoiceNo ? ` · Bill ${e.linkedInvoiceNo}` : ''}
                      </div>
                    </div>
                    <div className="text-[15px] font-bold">{formatPaise(e.valuationPaise)}</div>
                  </div>
                </Row>
              ))}
            </div>
          )}
          <Modal open={exchangeModal} title="Old Gold Exchange" onClose={() => setExchangeModal(false)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Customer name *"><input className={inputCls} value={exchangeForm.customerName} onChange={(e) => setExchangeForm({ ...exchangeForm, customerName: e.target.value })} /></Field>
              <Field label="Phone"><input className={inputCls} value={exchangeForm.customerPhone} onChange={(e) => setExchangeForm({ ...exchangeForm, customerPhone: e.target.value })} /></Field>
              <Field label="Metal">
                <select className={inputCls} value={exchangeForm.metalType} onChange={(e) => setExchangeForm({ ...exchangeForm, metalType: e.target.value as JewelMetalType })}>
                  {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Field>
              <Field label="Purity">
                <select className={inputCls} value={exchangeForm.purity} onChange={(e) => setExchangeForm({ ...exchangeForm, purity: e.target.value })}>
                  {PURITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="Gross weight (g)"><input inputMode="decimal" className={inputCls} value={exchangeForm.grossWeightG} onChange={(e) => setExchangeForm({ ...exchangeForm, grossWeightG: e.target.value })} /></Field>
              <Field label="Stone deduction (g)"><input inputMode="decimal" className={inputCls} value={exchangeForm.stoneDeductionG} onChange={(e) => setExchangeForm({ ...exchangeForm, stoneDeductionG: e.target.value })} /></Field>
              <Field label="Exchange rate (₹/g)"><input inputMode="decimal" className={inputCls} value={exchangeForm.ratePerGram} onChange={(e) => setExchangeForm({ ...exchangeForm, ratePerGram: e.target.value })} /></Field>
              <Field label="Linked invoice no."><input className={inputCls} value={exchangeForm.linkedInvoiceNo} onChange={(e) => setExchangeForm({ ...exchangeForm, linkedInvoiceNo: e.target.value })} /></Field>
              <Field label="Note" className="sm:col-span-2"><input className={inputCls} value={exchangeForm.note} onChange={(e) => setExchangeForm({ ...exchangeForm, note: e.target.value })} /></Field>
              <div className="sm:col-span-2 flex justify-end">
                <button type="button" onClick={submitExchange} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">Save Exchange</button>
              </div>
            </div>
          </Modal>
        </>
      )}

      {tab === 'orders' && (
        <>
          <div className="flex justify-end"><AddButton label="New Order" onClick={() => setOrderModal(true)} /></div>
          {data.jewelOrders.length === 0 ? (
            <EmptyNote text="No custom, repair or polish orders yet." />
          ) : (
            <div className="space-y-2.5">
              {data.jewelOrders.map((o) => (
                <Row key={o.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-bold">{o.customerName} · {o.orderType} <span className="text-[11.5px] font-semibold text-[var(--sng-text-secondary)]">{o.status}</span></div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)]">
                        {o.itemDescription} · {o.targetMetalPurity}{o.estWeightMg > 0 ? ` · ${formatMg(o.estWeightMg)}` : ''} · Due {formatDateOnly(o.dueDateMillis)}
                      </div>
                      <div className="text-[12.5px] mt-1">
                        Estimate {formatPaise(o.estTotalPaise)} · Advance {formatPaise(o.advancePaise)} · Balance <strong>{formatPaise(o.balancePaise)}</strong>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {o.status !== 'DELIVERED' && (
                        <button type="button" onClick={() => advanceOrder(o)} className="min-h-[38px] px-3 rounded-full bg-[var(--sng-primary)] text-white text-[12px] font-bold cursor-pointer">
                          Mark {ORDER_FLOW[o.status]}
                        </button>
                      )}
                      {o.balancePaise > 0 && (
                        <button type="button" onClick={() => { setCollectForm({ amount: '' }); setCollectOrderId(o.id); }} className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-semibold cursor-pointer">
                          Collect Payment
                        </button>
                      )}
                    </div>
                  </div>
                </Row>
              ))}
            </div>
          )}
          <Modal open={orderModal} title="New Jewellery Order" onClose={() => setOrderModal(false)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Order type">
                <select className={inputCls} value={orderForm.orderType} onChange={(e) => setOrderForm({ ...orderForm, orderType: e.target.value as JewelOrderEntity['orderType'] })}>
                  {ORDER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Customer name *"><input className={inputCls} value={orderForm.customerName} onChange={(e) => setOrderForm({ ...orderForm, customerName: e.target.value })} /></Field>
              <Field label="Phone"><input className={inputCls} value={orderForm.customerPhone} onChange={(e) => setOrderForm({ ...orderForm, customerPhone: e.target.value })} /></Field>
              <Field label="Target purity">
                <select className={inputCls} value={orderForm.targetMetalPurity} onChange={(e) => setOrderForm({ ...orderForm, targetMetalPurity: e.target.value })}>
                  {PURITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="Item description *" className="sm:col-span-2"><input className={inputCls} value={orderForm.itemDescription} onChange={(e) => setOrderForm({ ...orderForm, itemDescription: e.target.value })} /></Field>
              <Field label="Est. weight (g)"><input inputMode="decimal" className={inputCls} value={orderForm.estWeightG} onChange={(e) => setOrderForm({ ...orderForm, estWeightG: e.target.value })} /></Field>
              <Field label="Est. total (₹)"><input inputMode="decimal" className={inputCls} value={orderForm.estTotal} onChange={(e) => setOrderForm({ ...orderForm, estTotal: e.target.value })} /></Field>
              <Field label="Advance (₹)"><input inputMode="decimal" className={inputCls} value={orderForm.advance} onChange={(e) => setOrderForm({ ...orderForm, advance: e.target.value })} /></Field>
              <Field label="Due date"><input type="date" className={inputCls} value={orderForm.dueDate} onChange={(e) => setOrderForm({ ...orderForm, dueDate: e.target.value })} /></Field>
              <div className="sm:col-span-2 flex justify-end">
                <button type="button" onClick={submitOrder} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">Save Order</button>
              </div>
            </div>
          </Modal>
          <Modal open={!!collectOrderId} title="Collect Payment" onClose={() => setCollectOrderId(null)}>
            <div className="space-y-3">
              <Field label="Amount (₹)"><input inputMode="decimal" className={inputCls} value={collectForm.amount} onChange={(e) => setCollectForm({ amount: e.target.value })} /></Field>
              <div className="flex justify-end">
                <button type="button" onClick={submitCollect} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">Add to Advance</button>
              </div>
            </div>
          </Modal>
        </>
      )}

      {tab === 'reports' && <>{reportKpis}</>}
      {tab !== 'inventory' && tab !== 'rates' && tab !== 'exchanges' && tab !== 'orders' && tab !== 'reports' && (
        <Toast message={`Unknown tab: ${tab} (${dateKey(Date.now())})`} kind="error" />
      )}
    </div>
  );
};
