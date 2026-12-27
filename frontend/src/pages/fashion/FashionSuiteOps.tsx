import React, { useMemo, useState } from 'react';
import { Download, Plus, Printer } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import type {
  FashionAlterationJob,
  FashionDataState,
  FashionOnlineOrder,
  FashionReturnExchange,
  FashionScheme,
  OutletStockTransfer,
  StockCountSession,
} from '../../types/industry';
import { formatDateOnly, formatPaise, newUuid, rupeesToPaise } from '../../utils/money';
import { downloadCsv } from '../../utils/exportCsv';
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
} from '../industry/hubKit';

interface OpsProps {
  section: string;
  fd: FashionDataState;
  updateFashion: (fn: (f: FashionDataState) => FashionDataState) => void;
  showToast: (msg: string, kind?: 'info' | 'error') => void;
  onQuickBill: (label: string, pricePaise: number, customerName?: string, gstBps?: number) => void;
}

const ALT_FLOW: Record<FashionAlterationJob['status'], FashionAlterationJob['status']> = {
  PENDING: 'IN_PROGRESS',
  IN_PROGRESS: 'READY',
  READY: 'DELIVERED',
  DELIVERED: 'DELIVERED',
};
const ONL_FLOW: Record<FashionOnlineOrder['status'], FashionOnlineOrder['status']> = {
  NEW: 'PACKED',
  PACKED: 'SHIPPED',
  SHIPPED: 'DELIVERED',
  DELIVERED: 'DELIVERED',
};
const TRF_FLOW: Record<OutletStockTransfer['status'], OutletStockTransfer['status']> = {
  PENDING: 'IN_TRANSIT',
  IN_TRANSIT: 'RECEIVED',
  RECEIVED: 'RECEIVED',
};

export const FashionSuiteOps: React.FC<OpsProps> = ({ section, fd, updateFashion, showToast, onQuickBill }) => {
  const { state } = useSng();

  const variantLabel = (variantId: string) => {
    const v = fd.variants.find((x) => x.id === variantId);
    if (!v) return 'Unknown variant';
    const st = fd.styles.find((s) => s.id === v.styleId);
    return `${st?.name ?? 'Style'} · ${v.size} · ${v.colour}`;
  };

  // Returns / Exchanges state
  const [retModal, setRetModal] = useState(false);
  const [retForm, setRetForm] = useState({
    originalBillNo: '',
    customerName: '',
    customerPhone: '',
    kind: 'SIZE_EXCHANGE' as FashionReturnExchange['kind'],
    returnedVariantId: '',
    replacementVariantId: '',
    qty: '1',
    priceDiff: '0',
    refundMode: 'STORE_CREDIT' as FashionReturnExchange['refundMode'],
    reason: '',
  });

  // Stock Count & Transfers state
  const [countTitle, setCountTitle] = useState('');
  const [trfModal, setTrfModal] = useState(false);
  const [trfForm, setTrfForm] = useState({ fromOutlet: 'Main Flagship Store', toOutlet: 'Mall Kiosk Branch', variantId: '', qty: '2' });

  // Schemes state
  const [schemeModal, setSchemeModal] = useState(false);
  const [schemeForm, setSchemeForm] = useState({
    name: '',
    schemeType: 'PERCENT' as FashionScheme['schemeType'],
    value: '10',
    minBill: '1000',
  });

  // Loyalty & Store Credit state
  const [loyForm, setLoyForm] = useState({ customerName: '', customerPhone: '', points: '25', note: '' });
  const [scForm, setScForm] = useState({ customerName: '', customerPhone: '', amount: '500', note: '' });

  // Alterations state
  const [altModal, setAltModal] = useState(false);
  const [altForm, setAltForm] = useState({
    customerName: '',
    customerPhone: '',
    garmentLabel: '',
    instructions: '',
    tailorName: 'Master Ramesh',
    charge: '100',
    dueDate: todayInput(),
  });

  // Online order modal
  const [onlModal, setOnlModal] = useState(false);
  const [onlForm, setOnlForm] = useState({ customerName: '', customerPhone: '', itemsSummary: '', total: '' });

  // Attribute group editor
  const [newAttrVal, setNewAttrVal] = useState<Record<string, string>>({});

  // Aggregations
  const creditBalances = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; balancePaise: number }>();
    for (const e of fd.storeCredit) {
      const k = e.customerPhone || e.customerName.toLowerCase();
      const prev = map.get(k);
      if (prev) prev.balancePaise += e.deltaPaise;
      else map.set(k, { name: e.customerName, phone: e.customerPhone, balancePaise: e.deltaPaise });
    }
    return Array.from(map.values());
  }, [fd.storeCredit]);

  const loyaltyBalances = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; points: number }>();
    for (const e of fd.loyaltyLedger) {
      const k = e.customerPhone || e.customerName.toLowerCase();
      const prev = map.get(k);
      if (prev) prev.points += e.pointsDelta;
      else map.set(k, { name: e.customerName, phone: e.customerPhone, points: e.pointsDelta });
    }
    return Array.from(map.values());
  }, [fd.loyaltyLedger]);

  const totalStockValuePaise = useMemo(
    () =>
      fd.variants.reduce((sum, v) => {
        const st = fd.styles.find((s) => s.id === v.styleId);
        return sum + v.stockQty * (st?.salePaise ?? 0);
      }, 0),
    [fd.variants, fd.styles]
  );

  const totalPieces = fd.variants.reduce((s, v) => s + v.stockQty, 0);
  const lowStockVars = fd.variants.filter((v) => v.isActive && v.stockQty <= v.lowStockAlert);
  const totalCreditLiability = creditBalances.reduce((s, b) => s + Math.max(0, b.balancePaise), 0);
  const pendingAlt = fd.alterations.filter((a) => a.status !== 'DELIVERED').length;

  const submitReturn = () => {
    if (!retForm.customerName.trim() || !retForm.returnedVariantId) {
      showToast('Enter customer name and select returned variant.', 'error');
      return;
    }
    if (
      retForm.kind !== 'RETURN' &&
      retForm.replacementVariantId &&
      retForm.returnedVariantId === retForm.replacementVariantId
    ) {
      showToast('Returned and replacement variant cannot be the same.', 'error');
      return;
    }
    const now = Date.now();
    const qty = Math.max(1, Math.round(Number(retForm.qty) || 1));
    const priceDiffPaise = rupeesToPaise(retForm.priceDiff);
    const created: FashionReturnExchange = {
      id: newUuid(),
      originalBillNo: retForm.originalBillNo.trim(),
      customerName: retForm.customerName.trim(),
      customerPhone: retForm.customerPhone.trim(),
      kind: retForm.kind,
      returnedVariantId: retForm.returnedVariantId,
      returnedLabel: variantLabel(retForm.returnedVariantId),
      replacementVariantId: retForm.kind !== 'RETURN' ? retForm.replacementVariantId : '',
      replacementLabel:
        retForm.kind !== 'RETURN' && retForm.replacementVariantId
          ? variantLabel(retForm.replacementVariantId)
          : retForm.kind === 'RETURN'
          ? 'Returned'
          : 'None',
      qty,
      priceDiffPaise,
      refundMode: retForm.refundMode,
      reason: retForm.reason.trim(),
      createdAt: now,
    };

    updateFashion((f) => {
      const nextVars = f.variants.map((v) => {
        let delta = 0;
        if (v.id === created.returnedVariantId) delta += qty;
        if (created.kind !== 'RETURN' && created.replacementVariantId && v.id === created.replacementVariantId) {
          delta -= qty;
        }
        if (delta === 0) return v;
        return { ...v, stockQty: Math.max(0, v.stockQty + delta), updatedAt: now };
      });
      const nextCredit =
        created.refundMode === 'STORE_CREDIT' && created.priceDiffPaise < 0
          ? [
              {
                id: newUuid(),
                customerName: created.customerName,
                customerPhone: created.customerPhone,
                deltaPaise: Math.abs(created.priceDiffPaise),
                note: `Credit note for ${created.kind.replace(/_/g, ' ')} (${created.originalBillNo || 'walk-in'})`,
                createdAt: now,
              },
              ...f.storeCredit,
            ]
          : f.storeCredit;
      return { ...f, variants: nextVars, returns: [created, ...f.returns], storeCredit: nextCredit };
    });

    setRetModal(false);
    setRetForm({
      originalBillNo: '',
      customerName: '',
      customerPhone: '',
      kind: 'SIZE_EXCHANGE',
      returnedVariantId: '',
      replacementVariantId: '',
      qty: '1',
      priceDiff: '0',
      refundMode: 'STORE_CREDIT',
      reason: '',
    });
    showToast(`Saved ${created.kind.replace(/_/g, ' ')} & updated stock atomically`);
  };

  const startStockCount = () => {
    const now = Date.now();
    const session: StockCountSession = {
      id: newUuid(),
      title: countTitle.trim() || `Audit ${formatDateOnly(now)}`,
      status: 'OPEN',
      lines: fd.variants.map((v) => ({
        variantId: v.id,
        label: variantLabel(v.id),
        expectedQty: v.stockQty,
        countedQty: v.stockQty,
      })),
      createdAt: now,
      appliedAt: null,
    };
    updateFashion((f) => ({ ...f, stockCounts: [session, ...f.stockCounts] }));
    setCountTitle('');
    showToast(`Started stock count "${session.title}"`);
  };

  const applyStockCount = (sessionId: string) => {
    const now = Date.now();
    updateFashion((f) => {
      const target = f.stockCounts.find((s) => s.id === sessionId);
      if (!target || target.status === 'APPLIED') return f;
      const byVar = new Map(target.lines.map((l) => [l.variantId, Math.max(0, Math.round(l.countedQty))]));
      return {
        ...f,
        variants: f.variants.map((v) => (byVar.has(v.id) ? { ...v, stockQty: byVar.get(v.id)!, updatedAt: now } : v)),
        stockCounts: f.stockCounts.map((s) => (s.id === sessionId ? { ...s, status: 'APPLIED', appliedAt: now } : s)),
      };
    });
    showToast('Stock count applied — inventory synced');
  };

  const submitTransfer = () => {
    if (!trfForm.variantId) return;
    const qty = Math.max(1, Math.round(Number(trfForm.qty) || 1));
    const trf: OutletStockTransfer = {
      id: newUuid(),
      fromOutlet: trfForm.fromOutlet.trim() || 'Main Store',
      toOutlet: trfForm.toOutlet.trim() || 'Branch 2',
      variantLabel: variantLabel(trfForm.variantId),
      qty,
      status: 'PENDING',
      createdAt: Date.now(),
    };
    updateFashion((f) => ({ ...f, transfers: [trf, ...f.transfers] }));
    setTrfModal(false);
    showToast(`Transfer created: ${qty} pcs → ${trf.toOutlet}`);
  };

  const submitScheme = () => {
    if (!schemeForm.name.trim()) return;
    const val =
      schemeForm.schemeType === 'FLAT_PAISE'
        ? rupeesToPaise(schemeForm.value)
        : Math.max(0, Math.round(Number(schemeForm.value) || 0));
    const scheme: FashionScheme = {
      id: newUuid(),
      name: schemeForm.name.trim(),
      schemeType: schemeForm.schemeType,
      value: val,
      minBillPaise: rupeesToPaise(schemeForm.minBill),
      isActive: true,
      usedCount: 0,
    };
    updateFashion((f) => ({ ...f, schemes: [scheme, ...f.schemes] }));
    setSchemeModal(false);
    setSchemeForm({ name: '', schemeType: 'PERCENT', value: '10', minBill: '1000' });
    showToast(`Created scheme "${scheme.name}"`);
  };

  const submitLoyalty = (sign: 1 | -1) => {
    if (!loyForm.customerName.trim()) {
      showToast('Enter customer name.', 'error');
      return;
    }
    const pts = Math.max(1, Math.round(Number(loyForm.points) || 0)) * sign;
    updateFashion((f) => ({
      ...f,
      loyaltyLedger: [
        {
          id: newUuid(),
          customerName: loyForm.customerName.trim(),
          customerPhone: loyForm.customerPhone.trim(),
          pointsDelta: pts,
          note: loyForm.note.trim() || (sign > 0 ? 'Manual points added' : 'Points redeemed'),
          createdAt: Date.now(),
        },
        ...f.loyaltyLedger,
      ],
    }));
    showToast(`${sign > 0 ? 'Added' : 'Redeemed'} ${Math.abs(pts)} pts for ${loyForm.customerName}`);
  };

  const submitCredit = (sign: 1 | -1) => {
    if (!scForm.customerName.trim()) {
      showToast('Enter customer name.', 'error');
      return;
    }
    const delta = rupeesToPaise(scForm.amount) * sign;
    if (delta === 0) return;
    updateFashion((f) => ({
      ...f,
      storeCredit: [
        {
          id: newUuid(),
          customerName: scForm.customerName.trim(),
          customerPhone: scForm.customerPhone.trim(),
          deltaPaise: delta,
          note: scForm.note.trim() || (sign > 0 ? 'Store credit issued' : 'Store credit redeemed'),
          createdAt: Date.now(),
        },
        ...f.storeCredit,
      ],
    }));
    showToast(`${sign > 0 ? 'Issued' : 'Redeemed'} ${formatPaise(Math.abs(delta))} store credit`);
  };

  const submitAlteration = () => {
    if (!altForm.customerName.trim() || !altForm.instructions.trim()) {
      showToast('Enter customer name and alteration instructions.', 'error');
      return;
    }
    const job: FashionAlterationJob = {
      id: newUuid(),
      customerName: altForm.customerName.trim(),
      customerPhone: altForm.customerPhone.trim(),
      garmentLabel: altForm.garmentLabel.trim() || 'Garment',
      instructions: altForm.instructions.trim(),
      tailorName: altForm.tailorName.trim() || 'Tailor',
      chargePaise: rupeesToPaise(altForm.charge),
      dueDateMillis: parseDateInput(altForm.dueDate, Date.now() + 86400000),
      status: 'PENDING',
      createdAt: Date.now(),
    };
    updateFashion((f) => ({ ...f, alterations: [job, ...f.alterations] }));
    setAltModal(false);
    setAltForm({ ...altForm, customerName: '', customerPhone: '', garmentLabel: '', instructions: '' });
    showToast(`Added alteration job for ${job.customerName}`);
  };

  const submitOnlineOrder = () => {
    if (!onlForm.customerName.trim() || !onlForm.itemsSummary.trim()) return;
    const order: FashionOnlineOrder = {
      id: newUuid(),
      orderNo: `WEB-${1043 + fd.onlineOrders.length}`,
      customerName: onlForm.customerName.trim(),
      customerPhone: onlForm.customerPhone.trim(),
      itemsSummary: onlForm.itemsSummary.trim(),
      totalPaise: rupeesToPaise(onlForm.total),
      status: 'NEW',
      billed: false,
      createdAt: Date.now(),
    };
    updateFashion((f) => ({ ...f, onlineOrders: [order, ...f.onlineOrders] }));
    setOnlModal(false);
    setOnlForm({ customerName: '', customerPhone: '', itemsSummary: '', total: '' });
    showToast(`Logged online order ${order.orderNo}`);
  };

  const exportInventoryCsv = () => {
    const rows: (string | number)[][] = [
      ['SKU', 'Style', 'Brand', 'Category', 'Size', 'Colour', 'Barcode', 'Stock', 'Sale Price (INR)'],
      ...fd.variants.map((v) => {
        const st = fd.styles.find((s) => s.id === v.styleId);
        return [
          st?.sku ?? '',
          st?.name ?? '',
          st?.brand ?? '',
          st?.category ?? '',
          v.size,
          v.colour,
          v.barcode,
          v.stockQty,
          ((st?.salePaise ?? 0) / 100).toFixed(2),
        ];
      }),
    ];
    downloadCsv('sng-fashion-inventory.csv', rows);
    showToast('Downloaded inventory CSV');
  };

  if (section === 'returns') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="text-[13.5px] text-[var(--sng-text-secondary)]">
            Exchange window: <strong>{fd.settings.exchangeWindowDays} days</strong> · atomic stock restock/deduct + store credit
          </div>
          <AddButton label="New Return / Exchange" onClick={() => setRetModal(true)} />
        </div>
        {fd.returns.length === 0 ? (
          <EmptyNote text="No returns or exchanges logged yet." />
        ) : (
          fd.returns.map((r) => (
            <Row key={r.id} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[14.5px] font-bold">{r.customerName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[11px] font-bold">
                    {r.kind.replace(/_/g, ' ')}
                  </span>
                  {r.originalBillNo && <span className="text-[12px] text-[var(--sng-text-secondary)]">#{r.originalBillNo}</span>}
                </div>
                <span className="text-[13px] font-bold tabular-nums">
                  {r.priceDiffPaise === 0
                    ? 'Even Swap'
                    : r.priceDiffPaise > 0
                    ? `Collect ${formatPaise(r.priceDiffPaise)}`
                    : `Refund ${formatPaise(Math.abs(r.priceDiffPaise))} (${r.refundMode})`}
                </span>
              </div>
              <div className="text-[12px] text-[var(--sng-text-secondary)]">
                In (+{r.qty}): {r.returnedLabel} · Out: {r.replacementLabel} · {formatDateOnly(r.createdAt)}
              </div>
              {r.reason && <div className="text-[12px]">{r.reason}</div>}
            </Row>
          ))
        )}

        <Modal open={retModal} title="New Return / Size Exchange" onClose={() => setRetModal(false)}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Customer Name *"><input className={inputCls} value={retForm.customerName} onChange={(e) => setRetForm({ ...retForm, customerName: e.target.value })} /></Field>
            <Field label="Phone"><input className={inputCls} value={retForm.customerPhone} onChange={(e) => setRetForm({ ...retForm, customerPhone: e.target.value })} /></Field>
            <Field label="Type">
              <select className={inputCls} value={retForm.kind} onChange={(e) => setRetForm({ ...retForm, kind: e.target.value as FashionReturnExchange['kind'] })}>
                <option value="SIZE_EXCHANGE">Size Exchange</option>
                <option value="COLOUR_EXCHANGE">Colour Exchange</option>
                <option value="RETURN">Return</option>
              </select>
            </Field>
            <Field label="Original Bill #"><input className={inputCls} value={retForm.originalBillNo} onChange={(e) => setRetForm({ ...retForm, originalBillNo: e.target.value })} /></Field>
            <Field label="Returned Variant (Restock +Qty) *" className="sm:col-span-2">
              <select className={inputCls} value={retForm.returnedVariantId} onChange={(e) => setRetForm({ ...retForm, returnedVariantId: e.target.value })}>
                <option value="">— Choose variant —</option>
                {fd.variants.map((v) => <option key={v.id} value={v.id}>{variantLabel(v.id)} (stock {v.stockQty})</option>)}
              </select>
            </Field>
            {retForm.kind !== 'RETURN' && (
              <Field label="Replacement Variant (Deduct -Qty)" className="sm:col-span-2">
                <select className={inputCls} value={retForm.replacementVariantId} onChange={(e) => setRetForm({ ...retForm, replacementVariantId: e.target.value })}>
                  <option value="">— Choose variant —</option>
                  {fd.variants.map((v) => <option key={v.id} value={v.id}>{variantLabel(v.id)} (stock {v.stockQty})</option>)}
                </select>
              </Field>
            )}
            <Field label="Qty"><input type="number" min="1" className={inputCls} value={retForm.qty} onChange={(e) => setRetForm({ ...retForm, qty: e.target.value })} /></Field>
            <Field label="Price Diff (₹, negative = refund)"><input type="number" step="0.01" className={inputCls} value={retForm.priceDiff} onChange={(e) => setRetForm({ ...retForm, priceDiff: e.target.value })} /></Field>
            <Field label="Refund Mode">
              <select className={inputCls} value={retForm.refundMode} onChange={(e) => setRetForm({ ...retForm, refundMode: e.target.value as FashionReturnExchange['refundMode'] })}>
                <option value="STORE_CREDIT">Store Credit</option>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
              </select>
            </Field>
            <Field label="Reason"><input className={inputCls} value={retForm.reason} onChange={(e) => setRetForm({ ...retForm, reason: e.target.value })} /></Field>
          </div>
          <button type="button" onClick={submitReturn} className="mt-4 sng-primary-btn w-full cursor-pointer">Save &amp; Update Stock</button>
        </Modal>
      </div>
    );
  }

  if (section === 'stock-count') {
    return (
      <div className="space-y-4">
        <HubCard title="Physical Stock Count Sessions">
          <div className="flex flex-wrap gap-2 mb-3">
            <input className={`${inputCls} flex-1 min-w-[200px]`} value={countTitle} onChange={(e) => setCountTitle(e.target.value)} placeholder="Session title (e.g. Monthly Audit — Dec)" />
            <AddButton label="Start Count" onClick={startStockCount} />
          </div>
          {fd.stockCounts.length === 0 ? (
            <EmptyNote text="Start a stock count session to verify shelf quantities and sync discrepancies." />
          ) : (
            <div className="space-y-3">
              {fd.stockCounts.map((s) => (
                <div key={s.id} className="rounded-2xl border border-[var(--sng-border)] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[14.5px] font-bold">{s.title}</div>
                      <div className="text-[12px] text-[var(--sng-text-secondary)]">
                        {s.status} · {s.lines.length} SKUs · {formatDateOnly(s.createdAt)}
                      </div>
                    </div>
                    {s.status === 'OPEN' && (
                      <button type="button" onClick={() => applyStockCount(s.id)} className="min-h-[38px] px-4 rounded-full bg-[var(--sng-primary)] text-white text-[12.5px] font-bold cursor-pointer">
                        Apply Count to Stock
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                    {s.lines.map((l) => {
                      const diff = l.countedQty - l.expectedQty;
                      return (
                        <div key={l.variantId} className="flex flex-wrap items-center justify-between gap-2 py-1.5 border-t border-[var(--sng-border)] text-[12.5px]">
                          <span className="flex-1 min-w-[160px] truncate">{l.label}</span>
                          <span className="text-[var(--sng-text-secondary)]">Exp: {l.expectedQty}</span>
                          <input
                            type="number"
                            disabled={s.status === 'APPLIED'}
                            className="w-20 min-h-[34px] rounded-lg border border-[var(--sng-border)] px-2 text-center bg-[var(--sng-surface)]"
                            value={l.countedQty}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Math.round(Number(e.target.value) || 0));
                              updateFashion((f) => ({
                                ...f,
                                stockCounts: f.stockCounts.map((sc) =>
                                  sc.id === s.id
                                    ? { ...sc, lines: sc.lines.map((ln) => (ln.variantId === l.variantId ? { ...ln, countedQty: nextVal } : ln)) }
                                    : sc
                                ),
                              }));
                            }}
                          />
                          <span className={`w-12 text-right font-bold tabular-nums ${diff === 0 ? 'text-[var(--sng-success)]' : diff < 0 ? 'text-[var(--sng-danger)]' : 'text-[var(--sng-primary)]'}`}>
                            {diff > 0 ? `+${diff}` : diff}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </HubCard>

        <HubCard title="Outlet Stock Transfers">
          <div className="flex justify-end mb-3">
            <AddButton label="New Transfer" onClick={() => setTrfModal(true)} />
          </div>
          {fd.transfers.length === 0 ? (
            <EmptyNote text="No branch transfers logged." />
          ) : (
            <div className="space-y-2">
              {fd.transfers.map((t) => (
                <Row key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-bold">{t.variantLabel} ({t.qty} pcs)</div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)]">
                      {t.fromOutlet} → {t.toOutlet} · {t.status}
                    </div>
                  </div>
                  {t.status !== 'RECEIVED' && (
                    <button
                      type="button"
                      onClick={() =>
                        updateFashion((f) => ({
                          ...f,
                          transfers: f.transfers.map((x) => (x.id === t.id ? { ...x, status: TRF_FLOW[x.status] } : x)),
                        }))
                      }
                      className="min-h-[36px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-bold cursor-pointer"
                    >
                      → {TRF_FLOW[t.status]}
                    </button>
                  )}
                </Row>
              ))}
            </div>
          )}
        </HubCard>

        <Modal open={trfModal} title="New Outlet Transfer" onClose={() => setTrfModal(false)}>
          <div className="space-y-3">
            <Field label="From Outlet"><input className={inputCls} value={trfForm.fromOutlet} onChange={(e) => setTrfForm({ ...trfForm, fromOutlet: e.target.value })} /></Field>
            <Field label="To Outlet"><input className={inputCls} value={trfForm.toOutlet} onChange={(e) => setTrfForm({ ...trfForm, toOutlet: e.target.value })} /></Field>
            <Field label="Variant">
              <select className={inputCls} value={trfForm.variantId} onChange={(e) => setTrfForm({ ...trfForm, variantId: e.target.value })}>
                <option value="">— Choose variant —</option>
                {fd.variants.map((v) => <option key={v.id} value={v.id}>{variantLabel(v.id)}</option>)}
              </select>
            </Field>
            <Field label="Qty"><input type="number" min="1" className={inputCls} value={trfForm.qty} onChange={(e) => setTrfForm({ ...trfForm, qty: e.target.value })} /></Field>
            <button type="button" onClick={submitTransfer} className="sng-primary-btn w-full cursor-pointer">Create Transfer</button>
          </div>
        </Modal>
      </div>
    );
  }

  if (section === 'schemes') {
    return (
      <div className="space-y-3">
        <div className="flex justify-between items-center gap-2">
          <div className="text-[13.5px] text-[var(--sng-text-secondary)]">Active schemes automatically appear inside Fashion Billing.</div>
          <AddButton label="Add Scheme" onClick={() => setSchemeModal(true)} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {fd.schemes.map((s) => (
            <Row key={s.id} className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[14.5px] font-bold">{s.name}</div>
                <div className="text-[12px] text-[var(--sng-text-secondary)]">
                  {s.schemeType === 'PERCENT' ? `${s.value}% OFF` : s.schemeType === 'FLAT_PAISE' ? `${formatPaise(s.value)} OFF` : `${s.value}% on 2nd item`} · Min {formatPaise(s.minBillPaise)} · Used {s.usedCount}×
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateFashion((f) => ({ ...f, schemes: f.schemes.map((x) => (x.id === s.id ? { ...x, isActive: !x.isActive } : x)) }))}
                className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-bold cursor-pointer shrink-0 ${
                  s.isActive ? 'bg-[var(--sng-success-soft)] text-[var(--sng-success)]' : 'bg-[var(--sng-surface-muted)] text-[var(--sng-text-secondary)]'
                }`}
              >
                {s.isActive ? 'Active' : 'Paused'}
              </button>
            </Row>
          ))}
        </div>
        <Modal open={schemeModal} title="Create Promotional Scheme" onClose={() => setSchemeModal(false)}>
          <div className="space-y-3">
            <Field label="Scheme Name *"><input className={inputCls} value={schemeForm.name} onChange={(e) => setSchemeForm({ ...schemeForm, name: e.target.value })} placeholder="e.g. Weekend 15% OFF" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Type">
                <select className={inputCls} value={schemeForm.schemeType} onChange={(e) => setSchemeForm({ ...schemeForm, schemeType: e.target.value as FashionScheme['schemeType'] })}>
                  <option value="PERCENT">Percent Off</option>
                  <option value="FLAT_PAISE">Flat ₹ Off</option>
                  <option value="BOGO">BOGO (% on 2nd)</option>
                </select>
              </Field>
              <Field label={schemeForm.schemeType === 'FLAT_PAISE' ? 'Discount (₹)' : 'Discount (%)'}>
                <input type="number" className={inputCls} value={schemeForm.value} onChange={(e) => setSchemeForm({ ...schemeForm, value: e.target.value })} />
              </Field>
            </div>
            <Field label="Minimum Bill Amount (₹)"><input type="number" className={inputCls} value={schemeForm.minBill} onChange={(e) => setSchemeForm({ ...schemeForm, minBill: e.target.value })} /></Field>
            <button type="button" onClick={submitScheme} className="sng-primary-btn w-full cursor-pointer">Save Scheme</button>
          </div>
        </Modal>
      </div>
    );
  }

  if (section === 'loyalty') {
    return (
      <div className="space-y-4">
        <HubCard title="Loyalty Program Rules">
          <div className="flex flex-wrap gap-3 items-end">
            <Toggle
              checked={fd.loyaltySettings.enabled}
              onChange={(v) => updateFashion((f) => ({ ...f, loyaltySettings: { ...f.loyaltySettings, enabled: v } }))}
              label={fd.loyaltySettings.enabled ? 'Loyalty ON' : 'Loyalty OFF'}
            />
            <Field label="Points per ₹100">
              <input
                type="number"
                className={`${inputCls} w-28`}
                value={fd.loyaltySettings.pointsPer100Inr}
                onChange={(e) => updateFashion((f) => ({ ...f, loyaltySettings: { ...f.loyaltySettings, pointsPer100Inr: Math.max(0, Number(e.target.value) || 0) } }))}
              />
            </Field>
            <Field label="Value / Point (₹)">
              <input
                type="number"
                step="0.5"
                className={`${inputCls} w-28`}
                value={fd.loyaltySettings.redeemPaisePerPoint / 100}
                onChange={(e) => updateFashion((f) => ({ ...f, loyaltySettings: { ...f.loyaltySettings, redeemPaisePerPoint: Math.max(0, rupeesToPaise(e.target.value)) } }))}
              />
            </Field>
          </div>
        </HubCard>

        <HubCard title="Adjust Customer Points">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input className={inputCls} placeholder="Customer name *" value={loyForm.customerName} onChange={(e) => setLoyForm({ ...loyForm, customerName: e.target.value })} />
            <input className={inputCls} placeholder="Phone" value={loyForm.customerPhone} onChange={(e) => setLoyForm({ ...loyForm, customerPhone: e.target.value })} />
            <input type="number" className={inputCls} placeholder="Points" value={loyForm.points} onChange={(e) => setLoyForm({ ...loyForm, points: e.target.value })} />
            <input className={inputCls} placeholder="Note" value={loyForm.note} onChange={(e) => setLoyForm({ ...loyForm, note: e.target.value })} />
          </div>
          <div className="flex gap-2 mt-3">
            <button type="button" onClick={() => submitLoyalty(1)} className="min-h-[40px] px-4 rounded-full bg-[var(--sng-success-soft)] text-[var(--sng-success)] text-[13px] font-bold cursor-pointer">+ Earn Points</button>
            <button type="button" onClick={() => submitLoyalty(-1)} className="min-h-[40px] px-4 rounded-full bg-[var(--sng-warning-soft)] text-[var(--sng-warning)] text-[13px] font-bold cursor-pointer">− Redeem Points</button>
          </div>
        </HubCard>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {loyaltyBalances.map((b) => (
            <Row key={`${b.phone}-${b.name}`} className="flex items-center justify-between">
              <div>
                <div className="text-[14.5px] font-bold">{b.name}</div>
                <div className="text-[12px] text-[var(--sng-text-secondary)]">{b.phone}</div>
              </div>
              <div className="text-right">
                <div className="text-[17px] font-bold text-[var(--sng-primary)] tabular-nums">{b.points} pts</div>
                <div className="text-[11px] text-[var(--sng-text-secondary)]">Worth {formatPaise(b.points * fd.loyaltySettings.redeemPaisePerPoint)}</div>
              </div>
            </Row>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'credit') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Kpi label="Total Store Credit Liability" value={formatPaise(totalCreditLiability)} alert={totalCreditLiability > 0} />
          <Kpi label="Customers with Credit" value={String(creditBalances.filter((b) => b.balancePaise > 0).length)} />
        </div>
        <HubCard title="Issue or Redeem Store Credit">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input className={inputCls} placeholder="Customer name *" value={scForm.customerName} onChange={(e) => setScForm({ ...scForm, customerName: e.target.value })} />
            <input className={inputCls} placeholder="Phone" value={scForm.customerPhone} onChange={(e) => setScForm({ ...scForm, customerPhone: e.target.value })} />
            <input type="number" className={inputCls} placeholder="Amount (₹)" value={scForm.amount} onChange={(e) => setScForm({ ...scForm, amount: e.target.value })} />
            <input className={inputCls} placeholder="Note / CN#" value={scForm.note} onChange={(e) => setScForm({ ...scForm, note: e.target.value })} />
          </div>
          <div className="flex gap-2 mt-3">
            <button type="button" onClick={() => submitCredit(1)} className="min-h-[40px] px-4 rounded-full bg-[var(--sng-primary)] text-white text-[13px] font-bold cursor-pointer">+ Issue Credit Note</button>
            <button type="button" onClick={() => submitCredit(-1)} className="min-h-[40px] px-4 rounded-full border border-[var(--sng-border)] text-[13px] font-bold cursor-pointer">− Redeem</button>
          </div>
        </HubCard>
        <div className="space-y-2">
          {fd.storeCredit.map((e) => (
            <Row key={e.id} className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[14px] font-bold">{e.customerName} {e.customerPhone ? `· ${e.customerPhone}` : ''}</div>
                <div className="text-[12px] text-[var(--sng-text-secondary)]">{e.note} · {formatDateOnly(e.createdAt)}</div>
              </div>
              <span className={`text-[14.5px] font-bold tabular-nums ${e.deltaPaise >= 0 ? 'text-[var(--sng-success)]' : 'text-[var(--sng-danger)]'}`}>
                {e.deltaPaise >= 0 ? `+${formatPaise(e.deltaPaise)}` : `−${formatPaise(Math.abs(e.deltaPaise))}`}
              </span>
            </Row>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'alterations') {
    return (
      <div className="space-y-3">
        <div className="flex justify-between items-center gap-2">
          <div className="text-[13.5px] text-[var(--sng-text-secondary)]">{pendingAlt} pending tailor jobs</div>
          <AddButton label="New Alteration Job" onClick={() => setAltModal(true)} />
        </div>
        {fd.alterations.map((a) => (
          <Row key={a.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[14.5px] font-bold">{a.customerName}</span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[11px] font-bold">{a.status}</span>
                <span className="text-[12px] text-[var(--sng-text-secondary)]">Due {formatDateOnly(a.dueDateMillis)}</span>
              </div>
              <div className="text-[12.5px] font-semibold mt-0.5">{a.garmentLabel}</div>
              <div className="text-[12px] text-[var(--sng-text-secondary)]">{a.instructions} · {a.tailorName}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[13.5px] font-bold tabular-nums">{formatPaise(a.chargePaise)}</span>
              {a.status !== 'DELIVERED' && (
                <button
                  type="button"
                  onClick={() => updateFashion((f) => ({ ...f, alterations: f.alterations.map((x) => (x.id === a.id ? { ...x, status: ALT_FLOW[x.status] } : x)) }))}
                  className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-bold cursor-pointer"
                >
                  → {ALT_FLOW[a.status]}
                </button>
              )}
            </div>
          </Row>
        ))}

        <Modal open={altModal} title="New Alteration Job" onClose={() => setAltModal(false)}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Customer Name *"><input className={inputCls} value={altForm.customerName} onChange={(e) => setAltForm({ ...altForm, customerName: e.target.value })} /></Field>
            <Field label="Phone"><input className={inputCls} value={altForm.customerPhone} onChange={(e) => setAltForm({ ...altForm, customerPhone: e.target.value })} /></Field>
            <Field label="Garment *" className="sm:col-span-2"><input className={inputCls} value={altForm.garmentLabel} onChange={(e) => setAltForm({ ...altForm, garmentLabel: e.target.value })} placeholder="e.g. Navy Blazer · Size L" /></Field>
            <Field label="Instructions *" className="sm:col-span-2"><input className={inputCls} value={altForm.instructions} onChange={(e) => setAltForm({ ...altForm, instructions: e.target.value })} /></Field>
            <Field label="Tailor"><input className={inputCls} value={altForm.tailorName} onChange={(e) => setAltForm({ ...altForm, tailorName: e.target.value })} /></Field>
            <Field label="Charge (₹)"><input type="number" className={inputCls} value={altForm.charge} onChange={(e) => setAltForm({ ...altForm, charge: e.target.value })} /></Field>
            <Field label="Due Date" className="sm:col-span-2"><input type="date" className={inputCls} value={altForm.dueDate} onChange={(e) => setAltForm({ ...altForm, dueDate: e.target.value })} /></Field>
          </div>
          <button type="button" onClick={submitAlteration} className="mt-4 sng-primary-btn w-full cursor-pointer">Save Job</button>
        </Modal>
      </div>
    );
  }

  if (section === 'online-store') {
    return (
      <div className="space-y-4">
        <HubCard title="Online Storefront Settings">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Store Slug"><input className={inputCls} value={fd.onlineSettings.storeSlug} onChange={(e) => updateFashion((f) => ({ ...f, onlineSettings: { ...f.onlineSettings, storeSlug: e.target.value } }))} /></Field>
            <Field label="WhatsApp Order Number"><input className={inputCls} value={fd.onlineSettings.whatsappPhone} onChange={(e) => updateFashion((f) => ({ ...f, onlineSettings: { ...f.onlineSettings, whatsappPhone: e.target.value } }))} /></Field>
            <Field label="Delivery Fee (₹)"><input type="number" className={inputCls} value={fd.onlineSettings.deliveryChargePaise / 100} onChange={(e) => updateFashion((f) => ({ ...f, onlineSettings: { ...f.onlineSettings, deliveryChargePaise: rupeesToPaise(e.target.value) } }))} /></Field>
            <Field label="Free Delivery Above (₹)"><input type="number" className={inputCls} value={fd.onlineSettings.freeDeliveryAbovePaise / 100} onChange={(e) => updateFashion((f) => ({ ...f, onlineSettings: { ...f.onlineSettings, freeDeliveryAbovePaise: rupeesToPaise(e.target.value) } }))} /></Field>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Toggle
              checked={fd.onlineSettings.isLive}
              onChange={(v) => updateFashion((f) => ({ ...f, onlineSettings: { ...f.onlineSettings, isLive: v } }))}
              label={fd.onlineSettings.isLive ? 'Storefront LIVE' : 'Storefront Paused'}
            />
            <span className="text-[12.5px] text-[var(--sng-text-secondary)]">Catalog link: <code>sngpos.shop/{fd.onlineSettings.storeSlug}</code></span>
          </div>
        </HubCard>

        <div className="flex justify-between items-center">
          <div className="text-[15px] font-bold">Online Orders ({fd.onlineOrders.length})</div>
          <AddButton label="Log Online Order" onClick={() => setOnlModal(true)} />
        </div>
        {fd.onlineOrders.map((o) => (
          <Row key={o.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[14.5px] font-bold">{o.orderNo} · {o.customerName}</span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[11px] font-bold">{o.status}</span>
                {o.billed && <span className="px-2 py-0.5 rounded-full bg-[var(--sng-success-soft)] text-[var(--sng-success)] text-[11px] font-bold">Billed</span>}
              </div>
              <div className="text-[12px] text-[var(--sng-text-secondary)]">{o.itemsSummary} · {formatPaise(o.totalPaise)}</div>
            </div>
            <div className="flex gap-2 shrink-0">
              {!o.billed && (
                <button
                  type="button"
                  onClick={() => {
                    onQuickBill(`Online Order ${o.orderNo}: ${o.itemsSummary}`, o.totalPaise, o.customerName, 500);
                    updateFashion((f) => ({ ...f, onlineOrders: f.onlineOrders.map((x) => (x.id === o.id ? { ...x, billed: true } : x)) }));
                  }}
                  className="min-h-[36px] px-3 rounded-full bg-[var(--sng-primary)] text-white text-[12px] font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <Printer size={13} /> Bill
                </button>
              )}
              {o.status !== 'DELIVERED' && (
                <button
                  type="button"
                  onClick={() => updateFashion((f) => ({ ...f, onlineOrders: f.onlineOrders.map((x) => (x.id === o.id ? { ...x, status: ONL_FLOW[x.status] } : x)) }))}
                  className="min-h-[36px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-bold cursor-pointer"
                >
                  → {ONL_FLOW[o.status]}
                </button>
              )}
            </div>
          </Row>
        ))}

        <Modal open={onlModal} title="Log Online Order" onClose={() => setOnlModal(false)}>
          <div className="space-y-3">
            <Field label="Customer Name *"><input className={inputCls} value={onlForm.customerName} onChange={(e) => setOnlForm({ ...onlForm, customerName: e.target.value })} /></Field>
            <Field label="Phone"><input className={inputCls} value={onlForm.customerPhone} onChange={(e) => setOnlForm({ ...onlForm, customerPhone: e.target.value })} /></Field>
            <Field label="Items Summary *"><input className={inputCls} value={onlForm.itemsSummary} onChange={(e) => setOnlForm({ ...onlForm, itemsSummary: e.target.value })} /></Field>
            <Field label="Total Amount (₹)"><input type="number" className={inputCls} value={onlForm.total} onChange={(e) => setOnlForm({ ...onlForm, total: e.target.value })} /></Field>
            <button type="button" onClick={submitOnlineOrder} className="sng-primary-btn w-full cursor-pointer">Save Order</button>
          </div>
        </Modal>
      </div>
    );
  }

  if (section === 'reports') {
    const totalSales = state.bills.filter((b) => b.status === 'PAID').reduce((s, b) => s + b.totalPaise, 0);
    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          <button type="button" onClick={exportInventoryCsv} className="min-h-[40px] px-4 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Download size={15} /> Export Inventory CSV
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi label="Total Sales" value={formatPaise(totalSales)} />
          <Kpi label="Stock Value (MRP)" value={formatPaise(totalStockValuePaise)} sub={`${totalPieces} pcs`} />
          <Kpi label="Low Stock Variants" value={String(lowStockVars.length)} alert={lowStockVars.length > 0} />
          <Kpi label="Pending Alterations" value={String(pendingAlt)} alert={pendingAlt > 0} />
          <Kpi label="Returns & Exchanges" value={String(fd.returns.length)} />
          <Kpi label="Store Credit Liability" value={formatPaise(totalCreditLiability)} alert={totalCreditLiability > 0} />
          <Kpi label="Active Schemes" value={String(fd.schemes.filter((s) => s.isActive).length)} />
          <Kpi label="Online Orders" value={String(fd.onlineOrders.length)} />
        </div>
        {lowStockVars.length > 0 && (
          <HubCard title="Low Stock Size-Colour Alerts">
            <div className="space-y-1.5">
              {lowStockVars.map((v) => (
                <div key={v.id} className="flex justify-between text-[13px] py-1.5 border-b border-[var(--sng-border)] last:border-0">
                  <span>{variantLabel(v.id)}</span>
                  <span className="font-bold text-[var(--sng-warning)]">{v.stockQty} left (alert ≤ {v.lowStockAlert})</span>
                </div>
              ))}
            </div>
          </HubCard>
        )}
      </div>
    );
  }

  if (section === 'analytics') {
    const byCat = new Map<string, number>();
    const bySize = new Map<string, number>();
    for (const v of fd.variants) {
      const st = fd.styles.find((s) => s.id === v.styleId);
      const cat = st?.category ?? 'Other';
      byCat.set(cat, (byCat.get(cat) ?? 0) + v.stockQty);
      bySize.set(v.size, (bySize.get(v.size) ?? 0) + v.stockQty);
    }
    const maxCat = Math.max(1, ...Array.from(byCat.values()));
    const maxSize = Math.max(1, ...Array.from(bySize.values()));
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <HubCard title="Stock by Category (Pieces)">
          <div className="space-y-2.5">
            {Array.from(byCat.entries()).map(([cat, qty]) => (
              <div key={cat} className="space-y-1">
                <div className="flex justify-between text-[13px] font-semibold"><span>{cat}</span><span>{qty} pcs</span></div>
                <div className="h-2.5 rounded-full bg-[var(--sng-surface-muted)] overflow-hidden">
                  <div className="h-full bg-[var(--sng-primary)] rounded-full" style={{ width: `${(qty / maxCat) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </HubCard>
        <HubCard title="Size Curve Distribution">
          <div className="space-y-2.5">
            {Array.from(bySize.entries()).map(([sz, qty]) => (
              <div key={sz} className="space-y-1">
                <div className="flex justify-between text-[13px] font-semibold"><span>Size {sz}</span><span>{qty} pcs</span></div>
                <div className="h-2.5 rounded-full bg-[var(--sng-surface-muted)] overflow-hidden">
                  <div className="h-full bg-[var(--sng-growth-green)] rounded-full" style={{ width: `${(qty / maxSize) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </HubCard>
      </div>
    );
  }

  // settings
  return (
    <div className="space-y-4">
      <HubCard title="Fashion Store Settings">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Invoice Prefix"><input className={inputCls} value={fd.settings.invoicePrefix} onChange={(e) => updateFashion((f) => ({ ...f, settings: { ...f.settings, invoicePrefix: e.target.value } }))} /></Field>
          <Field label="Exchange Window (Days)"><input type="number" className={inputCls} value={fd.settings.exchangeWindowDays} onChange={(e) => updateFashion((f) => ({ ...f, settings: { ...f.settings, exchangeWindowDays: Math.max(0, Number(e.target.value) || 0) } }))} /></Field>
          <Field label="Receipt Footer" className="sm:col-span-2"><input className={inputCls} value={fd.settings.receiptFooter} onChange={(e) => updateFashion((f) => ({ ...f, settings: { ...f.settings, receiptFooter: e.target.value } }))} /></Field>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <Toggle checked={fd.settings.autoBarcode} onChange={(v) => updateFashion((f) => ({ ...f, settings: { ...f.settings, autoBarcode: v } }))} label="Auto-generate Barcodes" />
          <Toggle checked={fd.settings.taxInclusive} onChange={(v) => updateFashion((f) => ({ ...f, settings: { ...f.settings, taxInclusive: v } }))} label="Tax-Inclusive Pricing" />
          <Toggle checked={fd.settings.allowNegativeStock} onChange={(v) => updateFashion((f) => ({ ...f, settings: { ...f.settings, allowNegativeStock: v } }))} label="Allow Negative Stock" />
        </div>
      </HubCard>

      <HubCard title="Invoice Templates">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {fd.invoiceTemplates.map((tpl) => {
            const active = fd.settings.activeTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => updateFashion((f) => ({ ...f, settings: { ...f.settings, activeTemplateId: tpl.id } }))}
                className={`p-3.5 rounded-2xl border-2 text-left cursor-pointer ${active ? 'border-[var(--sng-primary)] bg-[var(--sng-soft-blue)]' : 'border-[var(--sng-border)]'}`}
              >
                <div className="text-[14px] font-bold">{tpl.name}</div>
                <div className="text-[12px] text-[var(--sng-text-secondary)]">Paper: {tpl.paper} · {tpl.showGstBreakup ? 'GST breakup' : 'Simple'}</div>
              </button>
            );
          })}
        </div>
      </HubCard>

      <HubCard title="Attribute Groups (Sizes, Colours, Fabrics, Seasons)">
        <div className="space-y-3">
          {fd.attributeGroups.map((g) => (
            <div key={g.id} className="rounded-xl border border-[var(--sng-border)] p-3 space-y-2">
              <div className="text-[14px] font-bold">{g.name}</div>
              <div className="flex flex-wrap gap-1.5">
                {g.values.map((val) => (
                  <span key={val} className="px-2.5 py-1 rounded-full bg-[var(--sng-surface-muted)] text-[12px] font-semibold">{val}</span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className={`${inputCls} !min-h-[36px] flex-1`}
                  placeholder={`Add ${g.name.toLowerCase()} value…`}
                  value={newAttrVal[g.id] ?? ''}
                  onChange={(e) => setNewAttrVal((p) => ({ ...p, [g.id]: e.target.value }))}
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = (newAttrVal[g.id] ?? '').trim();
                    if (!val) return;
                    updateFashion((f) => ({
                      ...f,
                      attributeGroups: f.attributeGroups.map((x) =>
                        x.id === g.id && !x.values.includes(val) ? { ...x, values: [...x.values, val] } : x
                      ),
                    }));
                    setNewAttrVal((p) => ({ ...p, [g.id]: '' }));
                  }}
                  className="min-h-[36px] px-3 rounded-full bg-[var(--sng-primary)] text-white text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={14} /> Add
                </button>
              </div>
            </div>
          ))}
        </div>
      </HubCard>
    </div>
  );
};
