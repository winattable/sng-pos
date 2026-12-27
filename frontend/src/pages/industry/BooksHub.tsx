import React, { useMemo, useState } from 'react';
import { useSng } from '../../store/SngContext';
import type {
  BookBulkOrderEntity,
  BookBundleEntity,
  BookProductEntity,
  BookProductType,
  BookReservationEntity,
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
  useHubSettings,
  useQuickBill,
  useToast,
} from './hubKit';

const PRODUCT_TYPES: BookProductType[] = [
  'BOOK',
  'NOTEBOOK',
  'PEN_PENCIL',
  'SCHOOL_STAT',
  'OFFICE_STAT',
  'ART',
  'EXAM_PREP',
  'OTHER',
];
const GST_OPTIONS = [0, 500, 1200, 1800];
const BULK_TYPES: BookBulkOrderEntity['orderType'][] = ['SCHOOL', 'COLLEGE', 'COACHING', 'OFFICE'];
const BULK_FLOW: Record<BookBulkOrderEntity['status'], BookBulkOrderEntity['status']> = {
  QUOTED: 'CONFIRMED',
  CONFIRMED: 'DISPATCHED',
  DISPATCHED: 'DELIVERED',
  DELIVERED: 'DELIVERED',
};
const RES_FLOW: Record<BookReservationEntity['status'], BookReservationEntity['status']> = {
  RESERVED: 'NOTIFIED',
  NOTIFIED: 'FULFILLED',
  FULFILLED: 'FULFILLED',
};

export const BooksHub: React.FC<{ tab: string }> = ({ tab }) => {
  const { state, updateIndustryData } = useSng();
  const data = state.industryData;
  const { toggles, strings } = useHubSettings('BOOKS_STATIONERY');
  const quickBill = useQuickBill();
  const [toastNode, showToast] = useToast();

  const defaultAcademicYear = strings.defaultAcademicYear || '2026-27';
  const [wholesaleMode, setWholesaleMode] = useState(false);
  const [search, setSearch] = useState('');

  const [productModal, setProductModal] = useState(false);
  const [bundleModal, setBundleModal] = useState(false);
  const [bulkModal, setBulkModal] = useState(false);
  const [resModal, setResModal] = useState(false);
  const [sellProductId, setSellProductId] = useState<string | null>(null);
  const [sellBundleId, setSellBundleId] = useState<string | null>(null);

  const [productForm, setProductForm] = useState({
    productType: 'BOOK' as BookProductType,
    title: '',
    author: '',
    publisher: '',
    edition: '',
    language: 'English',
    subject: '',
    classGrade: '',
    board: 'CBSE',
    schoolName: '',
    academicYear: defaultAcademicYear,
    medium: 'English',
    isbn: '',
    sku: '',
    barcode: '',
    supplierName: '',
    purchase: '',
    retail: '',
    wholesale: '',
    gstRateBps: '0',
    stockQty: '10',
    lowStockAlert: '3',
  });
  const [bundleForm, setBundleForm] = useState({
    name: '',
    schoolName: '',
    board: 'CBSE',
    classGrade: '',
    academicYear: defaultAcademicYear,
    itemSummary: '',
    bundlePrice: '',
    stockSets: '10',
  });
  const [bulkForm, setBulkForm] = useState({
    institutionName: '',
    contactPerson: '',
    phone: '',
    orderType: 'SCHOOL' as BookBulkOrderEntity['orderType'],
    itemsSummary: '',
    total: '',
    advance: '',
    deliveryDate: todayInput(),
  });
  const [resForm, setResForm] = useState({
    customerName: '',
    phone: '',
    bookTitle: '',
    isbn: '',
    qty: '1',
    expectedDate: todayInput(),
  });
  const [sellForm, setSellForm] = useState({
    qty: '1',
    customerName: '',
    paymentMethod: 'CASH' as 'CASH' | 'UPI' | 'CARD' | 'CREDIT',
  });

  const activePrice = (p: BookProductEntity) =>
    wholesaleMode && p.wholesalePaise > 0 ? p.wholesalePaise : p.retailPaise;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.bookProducts;
    return data.bookProducts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q) ||
        p.isbn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.publisher.toLowerCase().includes(q) ||
        p.schoolName.toLowerCase().includes(q)
    );
  }, [data.bookProducts, search]);

  const lowStockCount = data.bookProducts.filter((p) => p.isActive && p.stockQty <= p.lowStockAlert).length;
  const openReservations = data.bookReservations.filter((r) => r.status !== 'FULFILLED').length;
  const openBulkOrders = data.bookBulkOrders.filter((b) => b.status !== 'DELIVERED').length;
  const bulkBalancePaise = data.bookBulkOrders.reduce((s, b) => s + b.balancePaise, 0);

  const submitProduct = () => {
    if (!productForm.title.trim()) {
      showToast('Enter a book or item title.', 'error');
      return;
    }
    const now = Date.now();
    const created: BookProductEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      productType: productForm.productType,
      sku: productForm.sku.trim() || `BK-${String(data.bookProducts.length + 1).padStart(3, '0')}`,
      barcode: productForm.barcode.trim(),
      isbn: productForm.isbn.trim(),
      title: productForm.title.trim(),
      author: productForm.author.trim(),
      publisher: productForm.publisher.trim(),
      edition: productForm.edition.trim(),
      language: productForm.language.trim(),
      subject: productForm.subject.trim(),
      classGrade: productForm.classGrade.trim(),
      board: productForm.board.trim(),
      schoolName: productForm.schoolName.trim(),
      academicYear: productForm.academicYear.trim() || defaultAcademicYear,
      medium: productForm.medium.trim(),
      supplierName: productForm.supplierName.trim(),
      purchasePaise: rupeesToPaise(productForm.purchase),
      retailPaise: rupeesToPaise(productForm.retail),
      wholesalePaise: rupeesToPaise(productForm.wholesale),
      gstRateBps: Math.max(0, Number(productForm.gstRateBps) || 0),
      stockQty: Math.max(0, Math.round(Number(productForm.stockQty) || 0)),
      lowStockAlert: Math.max(0, Math.round(Number(productForm.lowStockAlert) || 0)),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, bookProducts: [created, ...d.bookProducts] }));
    setProductModal(false);
    setProductForm((f) => ({ ...f, title: '', author: '', isbn: '', sku: '', barcode: '', retail: '', wholesale: '' }));
    showToast(`Added "${created.title}"`);
  };

  const sellProductTarget = data.bookProducts.find((p) => p.id === sellProductId);
  const confirmSellProduct = () => {
    if (!sellProductTarget) return;
    const qty = Math.max(1, Math.round(Number(sellForm.qty) || 1));
    if (qty > sellProductTarget.stockQty) {
      showToast(`Only ${sellProductTarget.stockQty} in stock.`, 'error');
      return;
    }
    const unitPricePaise = activePrice(sellProductTarget);
    quickBill({
      itemId: sellProductTarget.id,
      itemName: `${sellProductTarget.title}${wholesaleMode && sellProductTarget.wholesalePaise > 0 ? ' (Wholesale)' : ''}`,
      unitPricePaise,
      quantity: qty,
      gstRateBps: sellProductTarget.gstRateBps,
      customerName: sellForm.customerName,
      paymentMethod: sellForm.paymentMethod,
      referenceNote: sellProductTarget.isbn ? `ISBN ${sellProductTarget.isbn}` : 'Books sale',
    });
    updateIndustryData((d) => ({
      ...d,
      bookProducts: d.bookProducts.map((p) =>
        p.id === sellProductTarget.id ? { ...p, stockQty: Math.max(0, p.stockQty - qty), updatedAt: Date.now() } : p
      ),
    }));
    setSellProductId(null);
    setSellForm({ qty: '1', customerName: '', paymentMethod: 'CASH' });
    showToast(`Sold ${qty} × ${sellProductTarget.title} at ${formatPaise(unitPricePaise)}`);
  };

  const submitBundle = () => {
    if (!bundleForm.name.trim()) {
      showToast('Enter a school set name.', 'error');
      return;
    }
    const now = Date.now();
    const created: BookBundleEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      name: bundleForm.name.trim(),
      schoolName: bundleForm.schoolName.trim(),
      board: bundleForm.board.trim(),
      classGrade: bundleForm.classGrade.trim(),
      academicYear: bundleForm.academicYear.trim() || defaultAcademicYear,
      itemSummary: bundleForm.itemSummary.trim(),
      bundlePricePaise: rupeesToPaise(bundleForm.bundlePrice),
      stockSets: Math.max(0, Math.round(Number(bundleForm.stockSets) || 0)),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, bookBundles: [created, ...d.bookBundles] }));
    setBundleModal(false);
    setBundleForm((f) => ({ ...f, name: '', classGrade: '', itemSummary: '', bundlePrice: '' }));
    showToast(`Added school set "${created.name}"`);
  };

  const sellBundleTarget = data.bookBundles.find((b) => b.id === sellBundleId);
  const confirmSellBundle = () => {
    if (!sellBundleTarget) return;
    const qty = Math.max(1, Math.round(Number(sellForm.qty) || 1));
    if (qty > sellBundleTarget.stockSets) {
      showToast(`Only ${sellBundleTarget.stockSets} set(s) in stock.`, 'error');
      return;
    }
    quickBill({
      itemId: sellBundleTarget.id,
      itemName: `${sellBundleTarget.name} (Set)`,
      unitPricePaise: sellBundleTarget.bundlePricePaise,
      quantity: qty,
      gstRateBps: 0,
      customerName: sellForm.customerName,
      paymentMethod: sellForm.paymentMethod,
      referenceNote: sellBundleTarget.schoolName || 'School set sale',
    });
    updateIndustryData((d) => ({
      ...d,
      bookBundles: d.bookBundles.map((b) =>
        b.id === sellBundleTarget.id ? { ...b, stockSets: Math.max(0, b.stockSets - qty), updatedAt: Date.now() } : b
      ),
    }));
    setSellBundleId(null);
    setSellForm({ qty: '1', customerName: '', paymentMethod: 'CASH' });
    showToast(`Sold ${qty} set(s) of "${sellBundleTarget.name}"`);
  };

  const submitBulk = () => {
    if (!bulkForm.institutionName.trim()) {
      showToast('Enter an institution name.', 'error');
      return;
    }
    const now = Date.now();
    const totalPaise = rupeesToPaise(bulkForm.total);
    const advancePaise = rupeesToPaise(bulkForm.advance);
    const created: BookBulkOrderEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      institutionName: bulkForm.institutionName.trim(),
      contactPerson: bulkForm.contactPerson.trim(),
      phone: bulkForm.phone.trim(),
      orderType: bulkForm.orderType,
      itemsSummary: bulkForm.itemsSummary.trim(),
      totalPaise,
      advancePaise,
      balancePaise: Math.max(0, totalPaise - advancePaise),
      deliveryDateMillis: parseDateInput(bulkForm.deliveryDate, now),
      status: 'QUOTED',
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, bookBulkOrders: [created, ...d.bookBulkOrders] }));
    setBulkModal(false);
    setBulkForm({
      institutionName: '',
      contactPerson: '',
      phone: '',
      orderType: 'SCHOOL',
      itemsSummary: '',
      total: '',
      advance: '',
      deliveryDate: todayInput(),
    });
    showToast(`Logged bulk order for ${created.institutionName}`);
  };

  const submitReservation = () => {
    if (!resForm.customerName.trim() || !resForm.bookTitle.trim()) {
      showToast('Enter customer name and book title.', 'error');
      return;
    }
    const now = Date.now();
    const created: BookReservationEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      customerName: resForm.customerName.trim(),
      phone: resForm.phone.trim(),
      bookTitle: resForm.bookTitle.trim(),
      isbn: resForm.isbn.trim(),
      qty: Math.max(1, Math.round(Number(resForm.qty) || 1)),
      expectedDateMillis: parseDateInput(resForm.expectedDate, now),
      status: 'RESERVED',
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, bookReservations: [created, ...d.bookReservations] }));
    setResModal(false);
    setResForm({ customerName: '', phone: '', bookTitle: '', isbn: '', qty: '1', expectedDate: todayInput() });
    showToast(`Reserved "${created.bookTitle}" for ${created.customerName}`);
  };

  return (
    <div className="space-y-4">
      {toastNode}

      {tab === 'products' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, author, ISBN, SKU, publisher, school…"
              className={`${inputCls} flex-1 min-w-[200px]`}
            />
            {(toggles.enableBooksWholesale ?? true) && (
              <Toggle
                checked={wholesaleMode}
                onChange={setWholesaleMode}
                label={wholesaleMode ? 'Wholesale Price ON' : 'Retail Price'}
              />
            )}
            <AddButton label="Add Book / Item" onClick={() => setProductModal(true)} />
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyNote text="No books or stationery items yet. Click Add Book / Item to start." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredProducts.map((p) => {
                const price = activePrice(p);
                const isLow = p.stockQty <= p.lowStockAlert;
                const usingWholesale = wholesaleMode && p.wholesalePaise > 0;
                return (
                  <Row key={p.id} className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[14.5px] font-bold truncate">{p.title}</div>
                        <div className="text-[12px] text-[var(--sng-text-secondary)] truncate">
                          {[p.productType, p.author, p.publisher, p.classGrade, p.board].filter(Boolean).join(' · ')}
                        </div>
                        {(p.isbn || p.schoolName) && (
                          <div className="text-[11.5px] text-[var(--sng-text-secondary)] truncate mt-0.5">
                            {[p.isbn ? `ISBN ${p.isbn}` : '', p.schoolName].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[15px] font-bold text-[var(--sng-primary)] tabular-nums">
                          {formatPaise(price)}
                        </div>
                        <div className="text-[11px] text-[var(--sng-text-secondary)]">
                          {usingWholesale ? 'Wholesale' : 'Retail'} · GST {p.gstRateBps / 100}%
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--sng-border)]">
                      <span
                        className={`text-[12px] font-semibold ${
                          isLow ? 'text-[var(--sng-warning)]' : 'text-[var(--sng-success)]'
                        }`}
                      >
                        Stock: {p.stockQty} {isLow ? '(Low)' : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSellProductId(p.id);
                          setSellForm({ qty: '1', customerName: '', paymentMethod: 'CASH' });
                        }}
                        className="min-h-[38px] px-3.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[12.5px] font-bold cursor-pointer"
                      >
                        Sell ({formatPaise(price)})
                      </button>
                    </div>
                  </Row>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'sets' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center gap-2">
            <div className="text-[14px] text-[var(--sng-text-secondary)]">
              Pre-bundled school textbook &amp; notebook sets
            </div>
            <AddButton label="Add School Set" onClick={() => setBundleModal(true)} />
          </div>
          {data.bookBundles.length === 0 ? (
            <EmptyNote text="No school sets yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.bookBundles.map((b) => (
                <Row key={b.id} className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-bold truncate">{b.name}</div>
                      <div className="text-[12px] text-[var(--sng-text-secondary)] truncate">
                        {[b.schoolName, b.board, b.classGrade, b.academicYear].filter(Boolean).join(' · ')}
                      </div>
                      {b.itemSummary && (
                        <div className="text-[12px] text-[var(--sng-text-secondary)] mt-1">{b.itemSummary}</div>
                      )}
                    </div>
                    <div className="text-[15px] font-bold text-[var(--sng-primary)] tabular-nums shrink-0">
                      {formatPaise(b.bundlePricePaise)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[var(--sng-border)]">
                    <span className="text-[12px] font-semibold">Available: {b.stockSets} sets</span>
                    <button
                      type="button"
                      disabled={b.stockSets <= 0}
                      onClick={() => {
                        setSellBundleId(b.id);
                        setSellForm({ qty: '1', customerName: '', paymentMethod: 'CASH' });
                      }}
                      className="min-h-[38px] px-3.5 rounded-full bg-[var(--sng-primary)] text-white text-[12.5px] font-bold cursor-pointer disabled:opacity-40"
                    >
                      Sell Set
                    </button>
                  </div>
                </Row>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'bulk' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center gap-2">
            <div className="text-[14px] text-[var(--sng-text-secondary)]">
              School, college, coaching &amp; office bulk orders
            </div>
            <AddButton label="New Bulk Order" onClick={() => setBulkModal(true)} />
          </div>
          {data.bookBulkOrders.length === 0 ? (
            <EmptyNote text="No bulk institutional orders yet." />
          ) : (
            <div className="space-y-2.5">
              {data.bookBulkOrders.map((o) => (
                <Row key={o.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14.5px] font-bold">{o.institutionName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[11px] font-bold">
                        {o.status}
                      </span>
                      <span className="text-[11.5px] text-[var(--sng-text-secondary)]">{o.orderType}</span>
                    </div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)] mt-0.5">
                      {[o.contactPerson, o.phone, `Due ${formatDateOnly(o.deliveryDateMillis)}`].filter(Boolean).join(' · ')}
                    </div>
                    {o.itemsSummary && <div className="text-[12px] mt-1">{o.itemsSummary}</div>}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-[14px] font-bold tabular-nums">{formatPaise(o.totalPaise)}</div>
                      <div className="text-[11.5px] text-[var(--sng-warning)] tabular-nums">
                        Bal {formatPaise(o.balancePaise)}
                      </div>
                    </div>
                    {o.status !== 'DELIVERED' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateIndustryData((d) => ({
                            ...d,
                            bookBulkOrders: d.bookBulkOrders.map((x) =>
                              x.id === o.id ? { ...x, status: BULK_FLOW[x.status], updatedAt: Date.now() } : x
                            ),
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-bold cursor-pointer hover:bg-[var(--sng-surface-muted)]"
                      >
                        → {BULK_FLOW[o.status]}
                      </button>
                    )}
                  </div>
                </Row>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'reservations' && (
        <div className="space-y-3">
          <div className="flex justify-between items-center gap-2">
            <div className="text-[14px] text-[var(--sng-text-secondary)]">Customer book requests &amp; reservations</div>
            <AddButton label="New Reservation" onClick={() => setResModal(true)} />
          </div>
          {data.bookReservations.length === 0 ? (
            <EmptyNote text="No reservations yet." />
          ) : (
            <div className="space-y-2.5">
              {data.bookReservations.map((r) => (
                <Row key={r.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14.5px] font-bold">{r.bookTitle}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[11px] font-bold">
                        {r.status}
                      </span>
                    </div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)]">
                      {r.customerName} {r.phone ? `· ${r.phone}` : ''} · Qty {r.qty} · Exp {formatDateOnly(r.expectedDateMillis)}
                    </div>
                  </div>
                  {r.status !== 'FULFILLED' && (
                    <button
                      type="button"
                      onClick={() =>
                        updateIndustryData((d) => ({
                          ...d,
                          bookReservations: d.bookReservations.map((x) =>
                            x.id === r.id ? { ...x, status: RES_FLOW[x.status], updatedAt: Date.now() } : x
                          ),
                        }))
                      }
                      className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-bold cursor-pointer self-start sm:self-center"
                    >
                      → {RES_FLOW[r.status]}
                    </button>
                  )}
                </Row>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <Kpi label="Total Titles" value={String(data.bookProducts.length)} />
          <Kpi label="Low Stock" value={String(lowStockCount)} alert={lowStockCount > 0} />
          <Kpi label="School Sets" value={String(data.bookBundles.length)} />
          <Kpi label="Open Reservations" value={String(openReservations)} alert={openReservations > 0} />
          <Kpi label="Open Bulk Orders" value={String(openBulkOrders)} alert={openBulkOrders > 0} />
          <Kpi label="Bulk Balance" value={formatPaise(bulkBalancePaise)} alert={bulkBalancePaise > 0} />
        </div>
      )}

      <Modal open={productModal} title="Add Book / Stationery Item" onClose={() => setProductModal(false)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Title *" className="sm:col-span-2">
            <input className={inputCls} value={productForm.title} onChange={(e) => setProductForm({ ...productForm, title: e.target.value })} />
          </Field>
          <Field label="Type">
            <select className={inputCls} value={productForm.productType} onChange={(e) => setProductForm({ ...productForm, productType: e.target.value as BookProductType })}>
              {PRODUCT_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Author">
            <input className={inputCls} value={productForm.author} onChange={(e) => setProductForm({ ...productForm, author: e.target.value })} />
          </Field>
          <Field label="Publisher">
            <input className={inputCls} value={productForm.publisher} onChange={(e) => setProductForm({ ...productForm, publisher: e.target.value })} />
          </Field>
          <Field label="ISBN">
            <input className={inputCls} value={productForm.isbn} onChange={(e) => setProductForm({ ...productForm, isbn: e.target.value })} />
          </Field>
          <Field label="Class / Grade">
            <input className={inputCls} value={productForm.classGrade} onChange={(e) => setProductForm({ ...productForm, classGrade: e.target.value })} />
          </Field>
          <Field label="School Name">
            <input className={inputCls} value={productForm.schoolName} onChange={(e) => setProductForm({ ...productForm, schoolName: e.target.value })} />
          </Field>
          <Field label="Retail Price (₹) *">
            <input type="number" step="0.01" className={inputCls} value={productForm.retail} onChange={(e) => setProductForm({ ...productForm, retail: e.target.value })} />
          </Field>
          <Field label="Wholesale Price (₹)">
            <input type="number" step="0.01" className={inputCls} value={productForm.wholesale} onChange={(e) => setProductForm({ ...productForm, wholesale: e.target.value })} />
          </Field>
          <Field label="GST Rate">
            <select className={inputCls} value={productForm.gstRateBps} onChange={(e) => setProductForm({ ...productForm, gstRateBps: e.target.value })}>
              {GST_OPTIONS.map((b) => (
                <option key={b} value={b}>{b / 100}%</option>
              ))}
            </select>
          </Field>
          <Field label="Stock Qty">
            <input type="number" className={inputCls} value={productForm.stockQty} onChange={(e) => setProductForm({ ...productForm, stockQty: e.target.value })} />
          </Field>
          <Field label="Low Stock Alert">
            <input type="number" className={inputCls} value={productForm.lowStockAlert} onChange={(e) => setProductForm({ ...productForm, lowStockAlert: e.target.value })} />
          </Field>
          <Field label="SKU">
            <input className={inputCls} value={productForm.sku} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })} />
          </Field>
        </div>
        <button type="button" onClick={submitProduct} className="mt-4 sng-primary-btn w-full cursor-pointer">
          Save Book / Item
        </button>
      </Modal>

      <Modal open={!!sellProductTarget} title={`Sell ${sellProductTarget?.title ?? ''}`} onClose={() => setSellProductId(null)}>
        <div className="space-y-3">
          {sellProductTarget && (
            <HubCard className="!p-3 !bg-[var(--sng-soft-blue)]">
              <div className="text-[13px] font-semibold text-[var(--sng-primary)]">
                Unit price ({wholesaleMode && sellProductTarget.wholesalePaise > 0 ? 'Wholesale' : 'Retail'}):{' '}
                {formatPaise(activePrice(sellProductTarget))}
              </div>
            </HubCard>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantity">
              <input type="number" min="1" className={inputCls} value={sellForm.qty} onChange={(e) => setSellForm({ ...sellForm, qty: e.target.value })} />
            </Field>
            <Field label="Payment">
              <select className={inputCls} value={sellForm.paymentMethod} onChange={(e) => setSellForm({ ...sellForm, paymentMethod: e.target.value as 'CASH' | 'UPI' | 'CARD' | 'CREDIT' })}>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="CREDIT">Credit</option>
              </select>
            </Field>
          </div>
          <Field label="Customer Name (optional)">
            <input className={inputCls} value={sellForm.customerName} onChange={(e) => setSellForm({ ...sellForm, customerName: e.target.value })} />
          </Field>
          <button type="button" onClick={confirmSellProduct} className="sng-primary-btn w-full cursor-pointer">
            Confirm Sale &amp; Print Bill
          </button>
        </div>
      </Modal>

      <Modal open={bundleModal} title="Add School Set / Bundle" onClose={() => setBundleModal(false)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Set Name *" className="sm:col-span-2">
            <input className={inputCls} value={bundleForm.name} onChange={(e) => setBundleForm({ ...bundleForm, name: e.target.value })} />
          </Field>
          <Field label="School Name">
            <input className={inputCls} value={bundleForm.schoolName} onChange={(e) => setBundleForm({ ...bundleForm, schoolName: e.target.value })} />
          </Field>
          <Field label="Class / Grade">
            <input className={inputCls} value={bundleForm.classGrade} onChange={(e) => setBundleForm({ ...bundleForm, classGrade: e.target.value })} />
          </Field>
          <Field label="Board">
            <input className={inputCls} value={bundleForm.board} onChange={(e) => setBundleForm({ ...bundleForm, board: e.target.value })} />
          </Field>
          <Field label="Academic Year">
            <input className={inputCls} value={bundleForm.academicYear} onChange={(e) => setBundleForm({ ...bundleForm, academicYear: e.target.value })} />
          </Field>
          <Field label="Bundle Price (₹) *">
            <input type="number" step="0.01" className={inputCls} value={bundleForm.bundlePrice} onChange={(e) => setBundleForm({ ...bundleForm, bundlePrice: e.target.value })} />
          </Field>
          <Field label="Stock Sets">
            <input type="number" className={inputCls} value={bundleForm.stockSets} onChange={(e) => setBundleForm({ ...bundleForm, stockSets: e.target.value })} />
          </Field>
          <Field label="Included Items Summary" className="sm:col-span-2">
            <input className={inputCls} value={bundleForm.itemSummary} onChange={(e) => setBundleForm({ ...bundleForm, itemSummary: e.target.value })} />
          </Field>
        </div>
        <button type="button" onClick={submitBundle} className="mt-4 sng-primary-btn w-full cursor-pointer">
          Save School Set
        </button>
      </Modal>

      <Modal open={!!sellBundleTarget} title={`Sell Set: ${sellBundleTarget?.name ?? ''}`} onClose={() => setSellBundleId(null)}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Sets">
              <input type="number" min="1" className={inputCls} value={sellForm.qty} onChange={(e) => setSellForm({ ...sellForm, qty: e.target.value })} />
            </Field>
            <Field label="Payment">
              <select className={inputCls} value={sellForm.paymentMethod} onChange={(e) => setSellForm({ ...sellForm, paymentMethod: e.target.value as 'CASH' | 'UPI' | 'CARD' | 'CREDIT' })}>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="CREDIT">Credit</option>
              </select>
            </Field>
          </div>
          <Field label="Customer Name">
            <input className={inputCls} value={sellForm.customerName} onChange={(e) => setSellForm({ ...sellForm, customerName: e.target.value })} />
          </Field>
          <button type="button" onClick={confirmSellBundle} className="sng-primary-btn w-full cursor-pointer">
            Sell Set ({sellBundleTarget ? formatPaise(sellBundleTarget.bundlePricePaise) : ''})
          </button>
        </div>
      </Modal>

      <Modal open={bulkModal} title="New Bulk Institutional Order" onClose={() => setBulkModal(false)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Institution Name *" className="sm:col-span-2">
            <input className={inputCls} value={bulkForm.institutionName} onChange={(e) => setBulkForm({ ...bulkForm, institutionName: e.target.value })} />
          </Field>
          <Field label="Order Type">
            <select className={inputCls} value={bulkForm.orderType} onChange={(e) => setBulkForm({ ...bulkForm, orderType: e.target.value as BookBulkOrderEntity['orderType'] })}>
              {BULK_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Contact Person">
            <input className={inputCls} value={bulkForm.contactPerson} onChange={(e) => setBulkForm({ ...bulkForm, contactPerson: e.target.value })} />
          </Field>
          <Field label="Phone">
            <input className={inputCls} value={bulkForm.phone} onChange={(e) => setBulkForm({ ...bulkForm, phone: e.target.value })} />
          </Field>
          <Field label="Delivery Date">
            <input type="date" className={inputCls} value={bulkForm.deliveryDate} onChange={(e) => setBulkForm({ ...bulkForm, deliveryDate: e.target.value })} />
          </Field>
          <Field label="Total (₹)">
            <input type="number" step="0.01" className={inputCls} value={bulkForm.total} onChange={(e) => setBulkForm({ ...bulkForm, total: e.target.value })} />
          </Field>
          <Field label="Advance (₹)">
            <input type="number" step="0.01" className={inputCls} value={bulkForm.advance} onChange={(e) => setBulkForm({ ...bulkForm, advance: e.target.value })} />
          </Field>
          <Field label="Items Summary" className="sm:col-span-2">
            <input className={inputCls} value={bulkForm.itemsSummary} onChange={(e) => setBulkForm({ ...bulkForm, itemsSummary: e.target.value })} />
          </Field>
        </div>
        <button type="button" onClick={submitBulk} className="mt-4 sng-primary-btn w-full cursor-pointer">
          Save Bulk Order
        </button>
      </Modal>

      <Modal open={resModal} title="New Book Reservation" onClose={() => setResModal(false)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Book Title *" className="sm:col-span-2">
            <input className={inputCls} value={resForm.bookTitle} onChange={(e) => setResForm({ ...resForm, bookTitle: e.target.value })} />
          </Field>
          <Field label="Customer Name *">
            <input className={inputCls} value={resForm.customerName} onChange={(e) => setResForm({ ...resForm, customerName: e.target.value })} />
          </Field>
          <Field label="Phone">
            <input className={inputCls} value={resForm.phone} onChange={(e) => setResForm({ ...resForm, phone: e.target.value })} />
          </Field>
          <Field label="ISBN">
            <input className={inputCls} value={resForm.isbn} onChange={(e) => setResForm({ ...resForm, isbn: e.target.value })} />
          </Field>
          <Field label="Quantity">
            <input type="number" min="1" className={inputCls} value={resForm.qty} onChange={(e) => setResForm({ ...resForm, qty: e.target.value })} />
          </Field>
          <Field label="Expected Date" className="sm:col-span-2">
            <input type="date" className={inputCls} value={resForm.expectedDate} onChange={(e) => setResForm({ ...resForm, expectedDate: e.target.value })} />
          </Field>
        </div>
        <button type="button" onClick={submitReservation} className="mt-4 sng-primary-btn w-full cursor-pointer">
          Save Reservation
        </button>
      </Modal>
    </div>
  );
};
