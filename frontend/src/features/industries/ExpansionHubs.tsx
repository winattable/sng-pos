import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Barcode, CheckCircle2, ArrowRightLeft } from 'lucide-react';
import { db, baseMeta } from '../../db/database';
import { checkInGymMember, recordFootwearExchange, registerGymMember } from '../../db/repositories';
import { calculateJewelleryPrice, formatMg, gramsToMg, type MakingChargeType } from '../../domain/jewelleryCalc';
import { formatDate, formatInr, nowMs, parseRupeesToPaise, todayDateKey } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Input, Modal, PageHeader, Panel, Select } from '../../components/ui';

function TabsBar({ tabs, active, onChange }: { tabs: string[]; active: number; onChange: (i: number) => void }) {
  return (
    <div className="flex items-center gap-2 border-b border-[var(--border-default)] overflow-x-auto">
      {tabs.map((lbl, idx) => (
        <button
          key={lbl}
          onClick={() => onChange(idx)}
          className={`px-3 py-2 text-[13.5px] font-medium border-b-2 -mb-px whitespace-nowrap cursor-pointer ${
            active === idx
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-secondary)]'
          }`}
        >
          {lbl}
        </button>
      ))}
    </div>
  );
}

// ─── 5. GYM & FITNESS HUB ────────────────────────────────────────────────────

export function GymHub() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const activeUserId = useUiStore((s) => s.activeUserId);
  const pushToast = useUiStore((s) => s.pushToast);
  const tab = Number(params.get('tab') || 0);

  const members =
    useLiveQuery(() =>
      db.gym_members.toArray().then((rows) => rows.sort((a, b) => b.createdAt - a.createdAt))
    ) || [];
  const plans = useLiveQuery(() => db.gym_plans.toArray()) || [];
  const attendance = useLiveQuery(() => db.gym_attendance.orderBy('checkInMillis').reverse().toArray()) || [];

  const [planModal, setPlanModal] = useState(false);
  const [planName, setPlanName] = useState('');
  const [planDays, setPlanDays] = useState('30');
  const [planPrice, setPlanPrice] = useState('1500');

  const [memModal, setMemModal] = useState(false);
  const [memName, setMemName] = useState('');
  const [memPhone, setMemPhone] = useState('');
  const [memPlanId, setMemPlanId] = useState('');
  const [memPaid, setMemPaid] = useState('1500');

  const todayKey = todayDateKey();
  const todayAttendance = attendance.filter((a) => a.dateKey === todayKey);

  const addPlan = async () => {
    if (!planName.trim()) return;
    await db.gym_plans.add({
      ...baseMeta(),
      name: planName.trim(),
      durationDays: Math.max(1, Number(planDays) || 30),
      pricePaise: parseRupeesToPaise(planPrice),
      registrationFeePaise: 0,
      facilities: 'Gym Floor',
      includesPt: false,
      maxDiscountPercent: 10,
      isActive: true,
    });
    setPlanName('');
    setPlanModal(false);
    pushToast({ message: 'Gym plan created.' });
  };

  const addMember = async () => {
    const pid = memPlanId || plans[0]?.id;
    if (!memName.trim() || !pid) {
      pushToast({ message: 'Enter member name and create/select a plan first.', tone: 'warning' });
      return;
    }
    await registerGymMember({
      name: memName,
      phone: memPhone,
      emergencyContact: '',
      planId: pid,
      paidPaise: parseRupeesToPaise(memPaid),
      paymentMode: 'UPI',
      staffId: activeUserId,
    });
    setMemName('');
    setMemPhone('');
    setMemModal(false);
    pushToast({ message: 'Member registered & billed.' });
  };

  const getMemberStatus = (m: (typeof members)[number]) => {
    if (m.isFrozen) return { label: 'FROZEN', tone: 'neutral' as const };
    if (m.endMillis < nowMs()) return { label: 'EXPIRED', tone: 'danger' as const };
    if (m.endMillis <= nowMs() + 7 * 86400000) return { label: 'EXPIRING', tone: 'warning' as const };
    return { label: 'ACTIVE', tone: 'positive' as const };
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gym & Fitness Centre"
        subtitle="Members, plans, QR attendance check-in (with duplicate guard), trainers, and PT services."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/barcodes')}>
              <Barcode size={14} /> Member QR
            </Button>
            <Button variant="secondary" onClick={() => setPlanModal(true)}>
              <Plus size={14} /> Add Plan
            </Button>
            <Button variant="primary" onClick={() => setMemModal(true)}>
              <Plus size={14} /> Register Member
            </Button>
          </>
        }
      />

      <TabsBar
        tabs={[`Members (${members.length})`, `Plans (${plans.length})`, `Attendance (${todayAttendance.length} today)`, 'Trainers', 'Services & Reports']}
        active={tab}
        onChange={(i) => setParams({ tab: String(i) })}
      />

      {tab === 0 && (
        <Panel className="overflow-hidden">
          <table className="sng-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Member</th>
                <th>Plan</th>
                <th>Valid Till</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-[var(--text-muted)]">
                    Create a plan and register your first gym member.
                  </td>
                </tr>
              ) : (
                members.map((m) => {
                  const st = getMemberStatus(m);
                  return (
                    <tr key={m.id}>
                      <td className="font-mono-code text-[12px]">{m.memberCode}</td>
                      <td className="font-medium">
                        {m.name}
                        <div className="text-[11.5px] text-[var(--text-secondary)]">{m.phone}</div>
                      </td>
                      <td>{m.planName}</td>
                      <td className="tabular-nums text-[var(--text-secondary)]">{formatDate(m.endMillis)}</td>
                      <td><Badge tone={st.tone}>{st.label}</Badge></td>
                      <td className="text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={async () => {
                              const res = await checkInGymMember(m.id, 'MANUAL');
                              pushToast({ message: res.message, tone: res.ok ? 'positive' : 'warning' });
                            }}
                          >
                            <CheckCircle2 size={13} /> Check-In
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => db.gym_members.update(m.id, { isFrozen: !m.isFrozen })}
                          >
                            {m.isFrozen ? 'Resume' : 'Freeze'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </Panel>
      )}

      {tab === 1 && (
        <Panel className="overflow-hidden">
          <table className="sng-table">
            <thead>
              <tr>
                <th>Plan</th>
                <th>Duration</th>
                <th className="text-right">Fee</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id}>
                  <td className="font-medium">{p.name}</td>
                  <td className="tabular-nums">{p.durationDays} days</td>
                  <td className="text-right tabular-nums font-medium">{formatInr(p.pricePaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {tab === 2 && (
        <Panel className="overflow-hidden">
          <table className="sng-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Code</th>
                <th>Method</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {todayAttendance.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-[var(--text-muted)]">
                    No check-ins recorded today.
                  </td>
                </tr>
              ) : (
                todayAttendance.map((a) => (
                  <tr key={a.id}>
                    <td className="font-medium">{a.memberName}</td>
                    <td className="font-mono-code text-[12px]">{a.memberCode}</td>
                    <td>{a.method}</td>
                    <td>
                      <Badge tone={a.checkOutMillis ? 'neutral' : 'positive'}>
                        {a.checkOutMillis ? 'Checked Out' : 'Inside'}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Panel>
      )}

      <Modal open={planModal} onClose={() => setPlanModal(false)} title="Create Gym Plan" footer={<Button variant="primary" onClick={addPlan}>Save Plan</Button>}>
        <div className="space-y-3">
          <Input label="Plan Name *" placeholder="Monthly Unlimited" value={planName} onChange={(e) => setPlanName(e.target.value)} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Duration (Days)" type="number" value={planDays} onChange={(e) => setPlanDays(e.target.value)} />
            <Input label="Price (₹)" value={planPrice} onChange={(e) => setPlanPrice(e.target.value)} />
          </div>
        </div>
      </Modal>

      <Modal open={memModal} onClose={() => setMemModal(false)} title="Register Gym Member" footer={<Button variant="primary" onClick={addMember}>Register & Bill</Button>}>
        <div className="space-y-3">
          <Input label="Member Name *" value={memName} onChange={(e) => setMemName(e.target.value)} autoFocus />
          <Input label="Phone" value={memPhone} onChange={(e) => setMemPhone(e.target.value)} />
          <Select label="Plan *" value={memPlanId || plans[0]?.id || ''} onChange={(e) => setMemPlanId(e.target.value)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({formatInr(p.pricePaise)})</option>
            ))}
          </Select>
          <Input label="Amount Paid Now (₹)" value={memPaid} onChange={(e) => setMemPaid(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}

// ─── 6. JEWELLERY STORE HUB ──────────────────────────────────────────────────

export function JewelleryHub() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);
  const tab = Number(params.get('tab') || 0);

  const pieces = useLiveQuery(() => db.jewel_items.toArray()) || [];

  // Live BigInt Calculator State (defaults to PRD test vector for instant inspection)
  const [grossGrams, setGrossGrams] = useState('10.500');
  const [stoneGrams, setStoneGrams] = useState('0.500');
  const [ratePerGram, setRatePerGram] = useState('7000');
  const [makingType, setMakingType] = useState<MakingChargeType>('PERCENT');
  const [makingVal, setMakingVal] = useState('10');
  const [wastagePct, setWastagePct] = useState('2');
  const [stoneCharge, setStoneCharge] = useState('500');
  const [addCharge, setAddCharge] = useState('100');
  const [gstBps, setGstBps] = useState('300');

  const calc = useMemo(
    () =>
      calculateJewelleryPrice({
        grossWeightMg: gramsToMg(grossGrams),
        stoneWeightMg: gramsToMg(stoneGrams),
        ratePerGramPaise: parseRupeesToPaise(ratePerGram),
        makingChargeType: makingType,
        makingChargeValue:
          makingType === 'PERCENT' ? Math.round(Number(makingVal) || 0) : parseRupeesToPaise(makingVal),
        wastagePercent: Math.round(Number(wastagePct) || 0),
        stoneChargePaise: parseRupeesToPaise(stoneCharge),
        additionalChargePaise: parseRupeesToPaise(addCharge),
        gstRateBps: Math.round(Number(gstBps) || 300),
      }),
    [grossGrams, stoneGrams, ratePerGram, makingType, makingVal, wastagePct, stoneCharge, addCharge, gstBps]
  );

  const [addOpen, setAddOpen] = useState(false);
  const [jName, setJName] = useState('');
  const [jHuid, setJHuid] = useState('');
  const [jGross, setJGross] = useState('8.450');

  const addPiece = async () => {
    if (!jName.trim()) return;
    const grossMg = gramsToMg(jGross);
    await db.jewel_items.add({
      ...baseMeta(),
      name: jName.trim(),
      sku: `JWL-${Date.now().toString().slice(-4)}`,
      barcode: `JWL-${Date.now().toString().slice(-6)}`,
      metalType: 'GOLD',
      purity: '22K',
      grossWeightMg: grossMg,
      stoneWeightMg: 0,
      netWeightMg: grossMg,
      stoneDetails: '',
      stoneChargePaise: 0,
      makingChargeType: 'PERCENT',
      makingChargeValue: 12,
      wastagePercent: 3,
      huid: jHuid.trim().toUpperCase(),
      isHallmarked: Boolean(jHuid.trim()),
      purchaseCostPaise: 0,
      status: 'IN_STOCK',
    });
    setJName('');
    setJHuid('');
    setAddOpen(false);
    pushToast({ message: 'Jewellery piece added.' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Jewellery Store"
        subtitle="Exact milligram weight inventory, HUID hallmarking, and BigInt metal price calculator."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/barcodes')}>
              <Barcode size={14} /> Piece Tags
            </Button>
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus size={14} /> Add Piece
            </Button>
          </>
        }
      />

      <TabsBar
        tabs={[`Inventory (${pieces.length})`, 'Rates & Calc', 'Old Gold', 'Orders', 'Reports']}
        active={tab}
        onChange={(i) => setParams({ tab: String(i) })}
      />

      {tab === 1 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Panel className="lg:col-span-7 p-4 grid grid-cols-2 gap-3">
            <Input label="Gross Weight (g)" value={grossGrams} onChange={(e) => setGrossGrams(e.target.value)} />
            <Input label="Stone Weight (g)" value={stoneGrams} onChange={(e) => setStoneGrams(e.target.value)} />
            <Input label="Rate per Gram (₹)" value={ratePerGram} onChange={(e) => setRatePerGram(e.target.value)} />
            <Input label="Wastage (%)" value={wastagePct} onChange={(e) => setWastagePct(e.target.value)} />
            <Select label="Making Type" value={makingType} onChange={(e) => setMakingType(e.target.value as MakingChargeType)}>
              <option value="PERCENT">Percent (%)</option>
              <option value="PER_GRAM">Per Gram (₹)</option>
              <option value="FIXED">Fixed (₹)</option>
            </Select>
            <Input label="Making Value" value={makingVal} onChange={(e) => setMakingVal(e.target.value)} />
            <Input label="Stone Charge (₹)" value={stoneCharge} onChange={(e) => setStoneCharge(e.target.value)} />
            <Input label="Additional Charge (₹)" value={addCharge} onChange={(e) => setAddCharge(e.target.value)} />
            <Input label="GST (bps, 300 = 3%)" value={gstBps} onChange={(e) => setGstBps(e.target.value)} />
          </Panel>

          <Panel className="lg:col-span-5 p-4 space-y-2 text-[13.5px]">
            <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] mb-2">
              Exact Integer Breakdown
            </div>
            <div className="flex justify-between"><span>Net Weight</span><span className="tabular-nums font-medium">{formatMg(calc.netWeightMg)}</span></div>
            <div className="flex justify-between"><span>Metal Value</span><span className="tabular-nums">{formatInr(calc.metalValuePaise)}</span></div>
            <div className="flex justify-between"><span>Wastage</span><span className="tabular-nums">{formatInr(calc.wastagePaise)}</span></div>
            <div className="flex justify-between"><span>Making Charge</span><span className="tabular-nums">{formatInr(calc.makingChargePaise)}</span></div>
            <div className="flex justify-between"><span>Taxable Value</span><span className="tabular-nums">{formatInr(calc.taxablePaise)}</span></div>
            <div className="flex justify-between"><span>GST</span><span className="tabular-nums">{formatInr(calc.gstPaise)}</span></div>
            <div className="flex justify-between pt-2 border-t border-[var(--border-default)] text-[18px] font-semibold">
              <span>Grand Total</span>
              <span className="tabular-nums">{formatInr(calc.totalPaise)}</span>
            </div>
          </Panel>
        </div>
      ) : (
        <Panel className="overflow-hidden">
          <table className="sng-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Piece</th>
                <th>Purity</th>
                <th className="text-right">Net Weight</th>
                <th>HUID</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {pieces.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-[var(--text-muted)]">
                    No jewellery pieces in inventory yet.
                  </td>
                </tr>
              ) : (
                pieces.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono-code text-[12px]">{p.sku}</td>
                    <td className="font-medium">{p.name}</td>
                    <td>{p.metalType} {p.purity}</td>
                    <td className="text-right tabular-nums">{formatMg(p.netWeightMg)}</td>
                    <td className="font-mono-code text-[12px]">{p.huid || '—'}</td>
                    <td><Badge tone={p.status === 'IN_STOCK' ? 'positive' : 'neutral'}>{p.status}</Badge></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Panel>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Jewellery Piece" footer={<Button variant="primary" onClick={addPiece}>Save Piece</Button>}>
        <div className="space-y-3">
          <Input label="Piece Name *" placeholder="22K Gold Ring" value={jName} onChange={(e) => setJName(e.target.value)} autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Gross Weight (g)" value={jGross} onChange={(e) => setJGross(e.target.value)} />
            <Input label="HUID Hallmark #" value={jHuid} onChange={(e) => setJHuid(e.target.value)} className="font-mono-code" />
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── 7. BOOKS & STATIONERY HUB ───────────────────────────────────────────────

export function BooksHub() {
  const [params, setParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);
  const tab = Number(params.get('tab') || 0);

  const books = useLiveQuery(() => db.book_products.toArray()) || [];
  const [wholesaleMode, setWholesaleMode] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [isbn, setIsbn] = useState('');
  const [retail, setRetail] = useState('250');
  const [wholesale, setWholesale] = useState('200');
  const [stock, setStock] = useState('25');

  const addBook = async () => {
    if (!title.trim()) return;
    await db.book_products.add({
      ...baseMeta(),
      title: title.trim(),
      productType: 'BOOK',
      isbn: isbn.trim(),
      author: '',
      publisher: '',
      edition: '',
      language: 'English',
      subject: '',
      classGrade: '',
      board: 'CBSE',
      schoolName: '',
      academicYear: '2026-27',
      medium: 'English',
      purchasePaise: 0,
      retailPaise: parseRupeesToPaise(retail),
      wholesalePaise: parseRupeesToPaise(wholesale),
      gstRateBps: 0,
      stockQty: Number(stock) || 0,
      lowStockAlert: 5,
    });
    setTitle('');
    setIsbn('');
    setAddOpen(false);
    pushToast({ message: 'Book added.' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Books & Stationery"
        subtitle="ISBN catalog, wholesale pricing toggle, school sets, and institutional orders."
        actions={
          <>
            <label className="inline-flex items-center gap-2 text-[13px] px-3 h-9 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] cursor-pointer">
              <input
                type="checkbox"
                checked={wholesaleMode}
                onChange={(e) => setWholesaleMode(e.target.checked)}
              />
              Wholesale Mode
            </label>
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus size={14} /> Add Book / Item
            </Button>
          </>
        }
      />

      <TabsBar
        tabs={[`Books & Items (${books.length})`, 'School Sets', 'Bulk Orders', 'Reservations', 'Reports']}
        active={tab}
        onChange={(i) => setParams({ tab: String(i) })}
      />

      <Panel className="overflow-hidden">
        <table className="sng-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>ISBN</th>
              <th className="text-right">{wholesaleMode ? 'Wholesale Price' : 'Retail Price'}</th>
              <th className="text-right">Stock</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {books.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-8 text-[var(--text-muted)]">
                  No books or stationery items yet.
                </td>
              </tr>
            ) : (
              books.map((b) => {
                const effPrice = wholesaleMode && b.wholesalePaise > 0 ? b.wholesalePaise : b.retailPaise;
                return (
                  <tr key={b.id}>
                    <td className="font-medium">{b.title}</td>
                    <td className="font-mono-code text-[12px]">{b.isbn || '—'}</td>
                    <td className="text-right tabular-nums font-medium">{formatInr(effPrice)}</td>
                    <td className="text-right tabular-nums">{b.stockQty}</td>
                    <td className="text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={b.stockQty <= 0}
                        onClick={async () => {
                          await db.book_products.update(b.id, { stockQty: Math.max(0, b.stockQty - 1) });
                          pushToast({ message: `Sold 1 × ${b.title} (${formatInr(effPrice)})` });
                        }}
                      >
                        Quick Sell
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </Panel>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Book / Stationery" footer={<Button variant="primary" onClick={addBook}>Save</Button>}>
        <div className="space-y-3">
          <Input label="Title *" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          <Input label="ISBN" value={isbn} onChange={(e) => setIsbn(e.target.value)} className="font-mono-code" />
          <div className="grid grid-cols-3 gap-3">
            <Input label="Retail (₹)" value={retail} onChange={(e) => setRetail(e.target.value)} />
            <Input label="Wholesale (₹)" value={wholesale} onChange={(e) => setWholesale(e.target.value)} />
            <Input label="Stock" type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── 8. FOOTWEAR STORE HUB ───────────────────────────────────────────────────

export function FootwearHub() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const pushToast = useUiStore((s) => s.pushToast);
  const tab = Number(params.get('tab') || 0);

  const products = useLiveQuery(() => db.fw_products.toArray()) || [];
  const variants = useLiveQuery(() => db.fw_variants.toArray()) || [];
  const exchanges = useLiveQuery(() => db.fw_exchanges.orderBy('createdAt').reverse().toArray()) || [];

  const [addOpen, setAddOpen] = useState(false);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [sizeLabel, setSizeLabel] = useState('7.5');
  const [colour, setColour] = useState('Black');
  const [saleStr, setSaleStr] = useState('1499');
  const [stockStr, setStockStr] = useState('5');

  const [exOpen, setExOpen] = useState(false);
  const [restockId, setRestockId] = useState('');
  const [deductId, setDeductId] = useState('');
  const [exCustomer, setExCustomer] = useState('');

  const addFootwear = async () => {
    if (!brand.trim() || !model.trim()) return;
    const prod = {
      ...baseMeta(),
      brand: brand.trim(),
      model: model.trim(),
      sku: `FTW-${Date.now().toString().slice(-4)}`,
      category: 'Sneakers',
      gender: 'Unisex' as const,
      material: 'Mesh',
      purchasePaise: 0,
      mrpPaise: parseRupeesToPaise(saleStr),
      salePaise: parseRupeesToPaise(saleStr),
      gstRateBps: 1200,
    };
    await db.transaction('rw', [db.fw_products, db.fw_variants], async () => {
      await db.fw_products.add(prod);
      await db.fw_variants.add({
        ...baseMeta(),
        productId: prod.id,
        sizeSystem: 'UK',
        sizeLabel: sizeLabel.trim() || '8',
        colour: colour.trim() || 'Black',
        barcode: `VAR-${Date.now().toString().slice(-6)}`,
        stockQty: Number(stockStr) || 0,
        lowStockAlert: 2,
      });
    });
    setBrand('');
    setModel('');
    setAddOpen(false);
    pushToast({ message: 'Footwear & size variant added.' });
  };

  const handleExchange = async () => {
    if (!restockId || !deductId) return;
    await recordFootwearExchange({
      exchangeType: 'SIZE_EXCHANGE',
      customerName: exCustomer,
      restockVariantId: restockId,
      deductVariantId: deductId,
      priceDiffPaise: 0,
    });
    setExOpen(false);
    pushToast({ message: 'Size exchange recorded (+1 returned, -1 replacement).' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Footwear Store"
        subtitle="Catalog with half sizes (e.g. UK 7.5), variant barcodes, atomic exchanges, and offers."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/barcodes')}>
              <Barcode size={14} /> Size Tags
            </Button>
            <Button variant="secondary" onClick={() => setExOpen(true)} disabled={variants.length < 2}>
              <ArrowRightLeft size={14} /> Size Exchange
            </Button>
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus size={14} /> Add Pair
            </Button>
          </>
        }
      />

      <TabsBar
        tabs={[`Catalog & Sizes (${variants.length})`, `Exchanges (${exchanges.length})`, 'Offers', 'Reports']}
        active={tab}
        onChange={(i) => setParams({ tab: String(i) })}
      />

      <Panel className="overflow-hidden">
        {tab === 1 ? (
          <table className="sng-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Customer</th>
                <th>Returned (+1)</th>
                <th>Replacement (-1)</th>
              </tr>
            </thead>
            <tbody>
              {exchanges.map((e) => (
                <tr key={e.id}>
                  <td><Badge tone="accent">{e.exchangeType}</Badge></td>
                  <td className="font-medium">{e.customerName}</td>
                  <td>{e.restockLabel}</td>
                  <td>{e.deductLabel || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="sng-table">
            <thead>
              <tr>
                <th>Brand & Model</th>
                <th>Size & Colour</th>
                <th>Barcode</th>
                <th className="text-right">Price</th>
                <th className="text-right">Stock</th>
              </tr>
            </thead>
            <tbody>
              {variants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-[var(--text-muted)]">
                    No footwear variants added yet.
                  </td>
                </tr>
              ) : (
                variants.map((v) => {
                  const p = products.find((x) => x.id === v.productId);
                  return (
                    <tr key={v.id}>
                      <td className="font-medium">{p ? `${p.brand} ${p.model}` : 'Footwear'}</td>
                      <td>{v.sizeSystem} {v.sizeLabel} · {v.colour}</td>
                      <td className="font-mono-code text-[12px]">{v.barcode}</td>
                      <td className="text-right tabular-nums">{p ? formatInr(p.salePaise) : '—'}</td>
                      <td className="text-right tabular-nums font-medium">{v.stockQty}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </Panel>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Footwear Variant" footer={<Button variant="primary" onClick={addFootwear}>Save</Button>}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Brand *" placeholder="Nike / Bata" value={brand} onChange={(e) => setBrand(e.target.value)} autoFocus />
            <Input label="Model *" placeholder="Air Runner" value={model} onChange={(e) => setModel(e.target.value)} />
            <Input label="Size (supports half e.g. 7.5)" value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} />
            <Input label="Colour" value={colour} onChange={(e) => setColour(e.target.value)} />
            <Input label="Sale Price (₹)" value={saleStr} onChange={(e) => setSaleStr(e.target.value)} />
            <Input label="Stock Qty" type="number" value={stockStr} onChange={(e) => setStockStr(e.target.value)} />
          </div>
        </div>
      </Modal>

      <Modal open={exOpen} onClose={() => setExOpen(false)} title="Atomic Size Exchange" footer={<Button variant="primary" onClick={handleExchange}>Record Exchange</Button>}>
        <div className="space-y-3">
          <Input label="Customer Name" value={exCustomer} onChange={(e) => setExCustomer(e.target.value)} />
          <Select label="Returned Variant (+1 Stock)" value={restockId} onChange={(e) => setRestockId(e.target.value)}>
            <option value="">Select returned pair…</option>
            {variants.map((v) => (
              <option key={v.id} value={v.id}>{v.sizeSystem} {v.sizeLabel} · {v.colour} (Stock {v.stockQty})</option>
            ))}
          </Select>
          <Select label="Replacement Variant (-1 Stock)" value={deductId} onChange={(e) => setDeductId(e.target.value)}>
            <option value="">Select replacement pair…</option>
            {variants.map((v) => (
              <option key={v.id} value={v.id}>{v.sizeSystem} {v.sizeLabel} · {v.colour} (Stock {v.stockQty})</option>
            ))}
          </Select>
        </div>
      </Modal>
    </div>
  );
}
