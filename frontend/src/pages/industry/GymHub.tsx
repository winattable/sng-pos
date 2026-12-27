import React, { useMemo, useState } from 'react';
import { useSng } from '../../store/SngContext';
import {
  type GymMemberEntity,
  type GymPlanEntity,
  type GymServiceEntity,
  type GymServiceType,
  type GymTrainerEntity,
} from '../../types/industry';
import { formatPaise, newUuid, rupeesToPaise, formatDateTime } from '../../utils/money';
import {
  AddButton,
  EmptyNote,
  Field,
  HubCard,
  Kpi,
  Modal,
  Row,
  Toggle,
  dateKey,
  inputCls,
  parseDateInput,
  todayInput,
  useHubSettings,
  useQuickBill,
  useToast,
} from './hubKit';

type MemberStatus = 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'FROZEN';

const SERVICE_TYPES: GymServiceType[] = ['PT', 'DIET', 'ASSESSMENT', 'YOGA', 'ZUMBA', 'CLASS', 'MERCH'];
const DAY_MS = 24 * 60 * 60 * 1000;

export const GymHub: React.FC<{ tab: string }> = ({ tab }) => {
  const { state, updateIndustryData } = useSng();
  const data = state.industryData;
  const { numbers } = useHubSettings('GYM_FITNESS');
  const quickBill = useQuickBill();
  const [toastNode, showToast] = useToast();
  const reminderDays = numbers.gymReminderDays ?? 7;

  const [search, setSearch] = useState('');
  const [memberModal, setMemberModal] = useState(false);
  const [planModal, setPlanModal] = useState(false);
  const [trainerModal, setTrainerModal] = useState(false);
  const [serviceModal, setServiceModal] = useState(false);
  const [renewId, setRenewId] = useState<string | null>(null);

  const [memberForm, setMemberForm] = useState({
    name: '',
    phone: '',
    emergencyContact: '',
    planId: '',
    trainerId: '',
    startDate: todayInput(),
    paid: '',
    lockerNo: '',
    notes: '',
  });
  const [planForm, setPlanForm] = useState({
    name: '',
    durationDays: '30',
    price: '',
    registrationFee: '',
    description: '',
    includesPersonalTraining: false,
    maxDiscountPercent: '15',
  });
  const [trainerForm, setTrainerForm] = useState({
    name: '',
    phone: '',
    specialization: '',
    salary: '',
    commissionPercent: '15',
    scheduleNote: '',
  });
  const [serviceForm, setServiceForm] = useState({
    name: '',
    serviceType: 'PT' as GymServiceType,
    trainerName: '',
    sessions: '1',
    price: '',
  });
  const [renewForm, setRenewForm] = useState({ planId: '', paid: '' });

  const activePlans = data.gymPlans.filter((p) => p.isActive);
  const activeTrainers = data.gymTrainers.filter((t) => t.isActive);

  const statusOf = (m: GymMemberEntity): MemberStatus => {
    if (m.isFrozen) return 'FROZEN';
    const now = Date.now();
    if (m.endDateMillis < now) return 'EXPIRED';
    if (m.endDateMillis <= now + reminderDays * DAY_MS) return 'EXPIRING';
    return 'ACTIVE';
  };

  const activeMembers = data.gymMembers.filter((m) => statusOf(m) === 'ACTIVE').length;
  const expiringMembers = data.gymMembers.filter((m) => statusOf(m) === 'EXPIRING').length;
  const expiredMembers = data.gymMembers.filter((m) => statusOf(m) === 'EXPIRED').length;
  const pendingDues = data.gymMembers.reduce((sum, m) => sum + m.balancePaise, 0);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.gymMembers;
    return data.gymMembers.filter(
      (m) => m.name.toLowerCase().includes(q) || m.phone.includes(q) || m.memberCode.toLowerCase().includes(q)
    );
  }, [data.gymMembers, search]);

  const openMemberModal = () => {
    setMemberForm((f) => ({ ...f, planId: f.planId || activePlans[0]?.id || '' }));
    setMemberModal(true);
  };

  const submitMember = () => {
    const plan = data.gymPlans.find((p) => p.id === memberForm.planId);
    if (!memberForm.name.trim() || !plan) {
      showToast('Enter a name and choose a plan.', 'error');
      return;
    }
    const now = Date.now();
    const start = parseDateInput(memberForm.startDate, now);
    const totalFee = plan.pricePaise + plan.registrationFeePaise;
    const paid = Math.min(totalFee, Math.max(0, rupeesToPaise(memberForm.paid)));
    const balance = Math.max(0, totalFee - paid);
    const trainer = data.gymTrainers.find((t) => t.id === memberForm.trainerId);
    const code = `G${String(data.gymMembers.length + 1).padStart(4, '0')}`;
    const member: GymMemberEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      memberCode: code,
      name: memberForm.name.trim(),
      phone: memberForm.phone.trim(),
      emergencyContact: memberForm.emergencyContact.trim(),
      planId: plan.id,
      planName: plan.name,
      trainerId: trainer?.id || '',
      trainerName: trainer?.name || '',
      startDateMillis: start,
      endDateMillis: start + plan.durationDays * DAY_MS,
      feePaidPaise: paid,
      balancePaise: balance,
      isFrozen: false,
      lockerNo: memberForm.lockerNo.trim(),
      notes: memberForm.notes.trim(),
      qrCode: `GYM:${code}`,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, gymMembers: [member, ...d.gymMembers] }));
    if (paid > 0) {
      quickBill({
        itemId: member.id,
        itemName: `Membership - ${plan.name}`,
        unitPricePaise: totalFee,
        customerName: member.name,
        paymentMethod: 'CASH',
        referenceNote: `Member ${code}`,
      });
    }
    setMemberModal(false);
    setMemberForm({
      name: '',
      phone: '',
      emergencyContact: '',
      planId: plan.id,
      trainerId: '',
      startDate: todayInput(),
      paid: '',
      lockerNo: '',
      notes: '',
    });
    showToast(`${member.name} registered (${code})`);
  };

  const submitPlan = () => {
    if (!planForm.name.trim()) {
      showToast('Enter a plan name.', 'error');
      return;
    }
    const now = Date.now();
    const plan: GymPlanEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      name: planForm.name.trim(),
      durationDays: Math.max(1, parseInt(planForm.durationDays || '30', 10) || 30),
      pricePaise: rupeesToPaise(planForm.price),
      registrationFeePaise: rupeesToPaise(planForm.registrationFee),
      description: planForm.description.trim(),
      facilities: 'Gym Floor, Cardio',
      includesPersonalTraining: planForm.includesPersonalTraining,
      maxDiscountPercent: Math.min(100, Math.max(0, parseInt(planForm.maxDiscountPercent || '15', 10) || 0)),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, gymPlans: [plan, ...d.gymPlans] }));
    setPlanModal(false);
    setPlanForm({ name: '', durationDays: '30', price: '', registrationFee: '', description: '', includesPersonalTraining: false, maxDiscountPercent: '15' });
    showToast(`Plan ${plan.name} added`);
  };

  const submitTrainer = () => {
    if (!trainerForm.name.trim()) {
      showToast('Enter a trainer name.', 'error');
      return;
    }
    const now = Date.now();
    const trainer: GymTrainerEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      name: trainerForm.name.trim(),
      phone: trainerForm.phone.trim(),
      specialization: trainerForm.specialization.trim(),
      salaryPaise: rupeesToPaise(trainerForm.salary),
      commissionPercent: Math.max(0, parseInt(trainerForm.commissionPercent || '15', 10) || 0),
      scheduleNote: trainerForm.scheduleNote.trim(),
      totalSalesPaise: 0,
      totalCommissionPaise: 0,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, gymTrainers: [trainer, ...d.gymTrainers] }));
    setTrainerModal(false);
    setTrainerForm({ name: '', phone: '', specialization: '', salary: '', commissionPercent: '15', scheduleNote: '' });
    showToast(`Trainer ${trainer.name} added`);
  };

  const submitService = () => {
    if (!serviceForm.name.trim()) {
      showToast('Enter a service name.', 'error');
      return;
    }
    const now = Date.now();
    const service: GymServiceEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      name: serviceForm.name.trim(),
      serviceType: serviceForm.serviceType,
      trainerName: serviceForm.trainerName.trim(),
      sessions: Math.max(1, parseInt(serviceForm.sessions || '1', 10) || 1),
      pricePaise: rupeesToPaise(serviceForm.price),
      soldCount: 0,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, gymServices: [service, ...d.gymServices] }));
    setServiceModal(false);
    setServiceForm({ name: '', serviceType: 'PT', trainerName: '', sessions: '1', price: '' });
    showToast(`Service ${service.name} added`);
  };

  const checkIn = (m: GymMemberEntity) => {
    const now = Date.now();
    const key = dateKey(now);
    const open = data.gymAttendance.find(
      (a) => a.memberId === m.id && a.checkOutMillis === null && a.dateKey === key
    );
    if (open) {
      showToast(`${m.name} is already checked in`, 'error');
      return;
    }
    updateIndustryData((d) => ({
      ...d,
      gymAttendance: [
        {
          id: newUuid(),
          shopId: state.shop.id,
          memberId: m.id,
          memberCode: m.memberCode,
          memberName: m.name,
          checkInMillis: now,
          checkOutMillis: null,
          method: 'MANUAL',
          dateKey: key,
          createdAt: now,
        },
        ...d.gymAttendance,
      ],
    }));
    showToast(`${m.name} checked in`);
  };

  const checkOut = (attendanceId: string) => {
    updateIndustryData((d) => ({
      ...d,
      gymAttendance: d.gymAttendance.map((a) =>
        a.id === attendanceId ? { ...a, checkOutMillis: Date.now() } : a
      ),
    }));
    showToast('Checked out');
  };

  const toggleFreeze = (m: GymMemberEntity) => {
    updateIndustryData((d) => ({
      ...d,
      gymMembers: d.gymMembers.map((x) =>
        x.id === m.id ? { ...x, isFrozen: !x.isFrozen, updatedAt: Date.now() } : x
      ),
    }));
  };

  const openRenew = (m: GymMemberEntity) => {
    setRenewForm({ planId: m.planId || activePlans[0]?.id || '', paid: '' });
    setRenewId(m.id);
  };

  const submitRenew = () => {
    const m = data.gymMembers.find((x) => x.id === renewId);
    const plan = data.gymPlans.find((p) => p.id === renewForm.planId);
    if (!m || !plan) {
      showToast('Choose a plan to renew.', 'error');
      return;
    }
    const now = Date.now();
    const totalFee = plan.pricePaise + plan.registrationFeePaise;
    const paid = Math.min(totalFee, Math.max(0, rupeesToPaise(renewForm.paid)));
    const base = Math.max(now, m.endDateMillis);
    updateIndustryData((d) => ({
      ...d,
      gymMembers: d.gymMembers.map((x) =>
        x.id === m.id
          ? {
              ...x,
              planId: plan.id,
              planName: plan.name,
              startDateMillis: now > x.endDateMillis ? now : x.startDateMillis,
              endDateMillis: base + plan.durationDays * DAY_MS,
              feePaidPaise: x.feePaidPaise + paid,
              balancePaise: Math.max(0, x.balancePaise + totalFee - paid),
              isFrozen: false,
              updatedAt: now,
            }
          : x
      ),
    }));
    quickBill({
      itemId: m.id,
      itemName: `Renewal - ${plan.name}`,
      unitPricePaise: totalFee,
      customerName: m.name,
      paymentMethod: 'CASH',
      referenceNote: `Renewal ${m.memberCode}`,
    });
    setRenewId(null);
    showToast(`${m.name} renewed`);
  };

  const sellService = (s: GymServiceEntity) => {
    const now = Date.now();
    quickBill({
      itemId: s.id,
      itemName: `${s.name} (${s.serviceType})`,
      unitPricePaise: s.pricePaise,
      quantity: s.sessions,
      customerName: 'Cash Sale',
      paymentMethod: 'CASH',
      referenceNote: `Gym service ${s.serviceType}`,
    });
    const trainer = data.gymTrainers.find((t) => t.name.toLowerCase() === s.trainerName.toLowerCase());
    updateIndustryData((d) => ({
      ...d,
      gymServices: d.gymServices.map((x) => (x.id === s.id ? { ...x, soldCount: x.soldCount + 1, updatedAt: now } : x)),
      gymTrainers: trainer
        ? d.gymTrainers.map((t) =>
            t.id === trainer.id
              ? {
                  ...t,
                  totalSalesPaise: t.totalSalesPaise + s.pricePaise * s.sessions,
                  totalCommissionPaise:
                    t.totalCommissionPaise +
                    Math.round((s.pricePaise * s.sessions * t.commissionPercent) / 100),
                  updatedAt: now,
                }
              : t
          )
        : d.gymTrainers,
    }));
    showToast(`Billed ${s.name}`);
  };

  const today = dateKey(Date.now());
  const todayCheckIns = data.gymAttendance.filter((a) => a.dateKey === today);
  const insideNow = data.gymAttendance.filter((a) => a.checkOutMillis === null);

  const statusPill = (s: MemberStatus) => {
    const cls =
      s === 'ACTIVE'
        ? 'bg-[var(--sng-success-soft)] text-[var(--sng-success)]'
        : s === 'EXPIRING'
        ? 'bg-[var(--sng-warning-soft)] text-[var(--sng-warning)]'
        : s === 'EXPIRED'
        ? 'bg-[var(--sng-danger-soft)] text-[var(--sng-danger)]'
        : 'bg-[var(--sng-surface-muted)] text-[var(--sng-text-secondary)]';
    return <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${cls}`}>{s}</span>;
  };

  return (
    <div className="space-y-4">
      {toastNode}

      {tab === 'members' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Active Members" value={String(activeMembers)} />
            <Kpi label={`Expiring (${reminderDays}d)`} value={String(expiringMembers)} alert={expiringMembers > 0} />
            <Kpi label="Expired" value={String(expiredMembers)} />
            <Kpi label="Pending Dues" value={formatPaise(pendingDues)} alert={pendingDues > 0} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone or member code"
              className={`${inputCls} flex-1 min-w-[180px]`}
            />
            <AddButton label="Register Member" onClick={openMemberModal} />
          </div>
          {filteredMembers.length === 0 ? (
            <EmptyNote text="No members yet. Add a plan, then register your first member." />
          ) : (
            <div className="space-y-2.5">
              {filteredMembers.map((m) => (
                <Row key={m.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold flex items-center gap-2 flex-wrap">
                        {m.name} {statusPill(statusOf(m))}
                        <span className="text-[11.5px] font-semibold text-[var(--sng-text-secondary)]">{m.memberCode}</span>
                      </div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)] mt-0.5">
                        {m.planName} · Ends {formatDateTime(m.endDateMillis)} · {m.phone || 'No phone'}
                        {m.trainerName ? ` · Trainer ${m.trainerName}` : ''}
                        {m.lockerNo ? ` · Locker ${m.lockerNo}` : ''}
                      </div>
                      <div className="text-[12.5px] mt-1">
                        Paid {formatPaise(m.feePaidPaise)}
                        {m.balancePaise > 0 && (
                          <span className="text-[var(--sng-danger)] font-semibold"> · Due {formatPaise(m.balancePaise)}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => checkIn(m)} className="min-h-[38px] px-3 rounded-full bg-[var(--sng-primary)] text-white text-[12px] font-bold cursor-pointer">
                        Check In
                      </button>
                      <button type="button" onClick={() => openRenew(m)} className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-semibold cursor-pointer">
                        Renew
                      </button>
                      <button type="button" onClick={() => toggleFreeze(m)} className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-semibold cursor-pointer">
                        {m.isFrozen ? 'Resume' : 'Freeze'}
                      </button>
                    </div>
                  </div>
                </Row>
              ))}
            </div>
          )}

          <Modal open={memberModal} title="Register Member" onClose={() => setMemberModal(false)}>
            {activePlans.length === 0 ? (
              <div className="text-[13px] text-[var(--sng-text-secondary)]">
                Add a membership plan first (Plans tab), then register the member.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Name *"><input className={inputCls} value={memberForm.name} onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })} /></Field>
                <Field label="Phone"><input className={inputCls} value={memberForm.phone} onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })} /></Field>
                <Field label="Emergency contact"><input className={inputCls} value={memberForm.emergencyContact} onChange={(e) => setMemberForm({ ...memberForm, emergencyContact: e.target.value })} /></Field>
                <Field label="Plan *">
                  <select className={inputCls} value={memberForm.planId} onChange={(e) => setMemberForm({ ...memberForm, planId: e.target.value })}>
                    {activePlans.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} · {formatPaise(p.pricePaise + p.registrationFeePaise)}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Trainer">
                  <select className={inputCls} value={memberForm.trainerId} onChange={(e) => setMemberForm({ ...memberForm, trainerId: e.target.value })}>
                    <option value="">No trainer</option>
                    {activeTrainers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </Field>
                <Field label="Start date"><input type="date" className={inputCls} value={memberForm.startDate} onChange={(e) => setMemberForm({ ...memberForm, startDate: e.target.value })} /></Field>
                <Field label="Amount paid (₹)"><input inputMode="decimal" className={inputCls} value={memberForm.paid} onChange={(e) => setMemberForm({ ...memberForm, paid: e.target.value })} /></Field>
                <Field label="Locker no."><input className={inputCls} value={memberForm.lockerNo} onChange={(e) => setMemberForm({ ...memberForm, lockerNo: e.target.value })} /></Field>
                <Field label="Notes" className="sm:col-span-2"><input className={inputCls} value={memberForm.notes} onChange={(e) => setMemberForm({ ...memberForm, notes: e.target.value })} /></Field>
                <div className="sm:col-span-2 flex justify-end">
                  <button type="button" onClick={submitMember} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">
                    Register & Bill
                  </button>
                </div>
              </div>
            )}
          </Modal>

          <Modal open={!!renewId} title="Renew Membership" onClose={() => setRenewId(null)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Plan">
                <select className={inputCls} value={renewForm.planId} onChange={(e) => setRenewForm({ ...renewForm, planId: e.target.value })}>
                  {activePlans.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} · {formatPaise(p.pricePaise + p.registrationFeePaise)}</option>
                  ))}
                </select>
              </Field>
              <Field label="Amount paid (₹)"><input inputMode="decimal" className={inputCls} value={renewForm.paid} onChange={(e) => setRenewForm({ ...renewForm, paid: e.target.value })} /></Field>
              <div className="sm:col-span-2 flex justify-end">
                <button type="button" onClick={submitRenew} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">
                  Renew & Bill
                </button>
              </div>
            </div>
          </Modal>
        </>
      )}

      {tab === 'plans' && (
        <>
          <div className="flex justify-end"><AddButton label="Add Plan" onClick={() => setPlanModal(true)} /></div>
          {data.gymPlans.length === 0 ? (
            <EmptyNote text="No membership plans yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.gymPlans.map((p) => (
                <HubCard key={p.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[15px] font-bold">{p.name}</div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)]">
                        {p.durationDays} days · {formatPaise(p.pricePaise)}
                        {p.registrationFeePaise > 0 ? ` + ${formatPaise(p.registrationFeePaise)} joining fee` : ''}
                      </div>
                      {p.description && <div className="text-[12.5px] mt-1">{p.description}</div>}
                      <div className="text-[12px] text-[var(--sng-text-secondary)] mt-1">{p.facilities}</div>
                    </div>
                    <Toggle
                      checked={p.isActive}
                      label={p.isActive ? 'Active' : 'Inactive'}
                      onChange={(next) =>
                        updateIndustryData((d) => ({
                          ...d,
                          gymPlans: d.gymPlans.map((x) => (x.id === p.id ? { ...x, isActive: next, updatedAt: Date.now() } : x)),
                        }))
                      }
                    />
                  </div>
                </HubCard>
              ))}
            </div>
          )}
          <Modal open={planModal} title="Add Membership Plan" onClose={() => setPlanModal(false)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Plan name *" className="sm:col-span-2"><input className={inputCls} value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} /></Field>
              <Field label="Duration (days)"><input inputMode="numeric" className={inputCls} value={planForm.durationDays} onChange={(e) => setPlanForm({ ...planForm, durationDays: e.target.value })} /></Field>
              <Field label="Price (₹)"><input inputMode="decimal" className={inputCls} value={planForm.price} onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })} /></Field>
              <Field label="Registration fee (₹)"><input inputMode="decimal" className={inputCls} value={planForm.registrationFee} onChange={(e) => setPlanForm({ ...planForm, registrationFee: e.target.value })} /></Field>
              <Field label="Max discount %"><input inputMode="numeric" className={inputCls} value={planForm.maxDiscountPercent} onChange={(e) => setPlanForm({ ...planForm, maxDiscountPercent: e.target.value })} /></Field>
              <Field label="Description" className="sm:col-span-2"><input className={inputCls} value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} /></Field>
              <div className="sm:col-span-2">
                <Toggle checked={planForm.includesPersonalTraining} label="Includes personal training" onChange={(v) => setPlanForm({ ...planForm, includesPersonalTraining: v })} />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button type="button" onClick={submitPlan} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">Save Plan</button>
              </div>
            </div>
          </Modal>
        </>
      )}

      {tab === 'attendance' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Kpi label="Today Check-Ins" value={String(todayCheckIns.length)} />
            <Kpi label="Currently Inside" value={String(insideNow.length)} />
          </div>
          {data.gymAttendance.length === 0 ? (
            <EmptyNote text="No attendance records yet. Use Check In on the Members tab." />
          ) : (
            <div className="space-y-2.5">
              {data.gymAttendance.slice(0, 60).map((a) => (
                <Row key={a.id}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold">{a.memberName} <span className="text-[11.5px] text-[var(--sng-text-secondary)]">{a.memberCode}</span></div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)]">
                        In {formatDateTime(a.checkInMillis)} · {a.checkOutMillis ? `Out ${formatDateTime(a.checkOutMillis)}` : 'Inside now'} · {a.method}
                      </div>
                    </div>
                    {a.checkOutMillis === null && (
                      <button type="button" onClick={() => checkOut(a.id)} className="min-h-[38px] px-3 rounded-full border border-[var(--sng-border)] text-[12px] font-semibold cursor-pointer shrink-0">
                        Check Out
                      </button>
                    )}
                  </div>
                </Row>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'trainers' && (
        <>
          <div className="flex justify-end"><AddButton label="Add Trainer" onClick={() => setTrainerModal(true)} /></div>
          {data.gymTrainers.length === 0 ? (
            <EmptyNote text="No trainers yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.gymTrainers.map((t) => (
                <HubCard key={t.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[15px] font-bold">{t.name}</div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)]">
                        {t.specialization || 'Trainer'} · {t.phone || 'No phone'}
                      </div>
                      <div className="text-[12.5px] mt-1">
                        Commission {t.commissionPercent}% · Sales {formatPaise(t.totalSalesPaise)} · Earned {formatPaise(t.totalCommissionPaise)}
                      </div>
                      {t.scheduleNote && <div className="text-[12px] text-[var(--sng-text-secondary)] mt-1">{t.scheduleNote}</div>}
                    </div>
                    <Toggle
                      checked={t.isActive}
                      label={t.isActive ? 'Active' : 'Inactive'}
                      onChange={(next) =>
                        updateIndustryData((d) => ({
                          ...d,
                          gymTrainers: d.gymTrainers.map((x) => (x.id === t.id ? { ...x, isActive: next, updatedAt: Date.now() } : x)),
                        }))
                      }
                    />
                  </div>
                </HubCard>
              ))}
            </div>
          )}
          <Modal open={trainerModal} title="Add Trainer" onClose={() => setTrainerModal(false)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Name *"><input className={inputCls} value={trainerForm.name} onChange={(e) => setTrainerForm({ ...trainerForm, name: e.target.value })} /></Field>
              <Field label="Phone"><input className={inputCls} value={trainerForm.phone} onChange={(e) => setTrainerForm({ ...trainerForm, phone: e.target.value })} /></Field>
              <Field label="Specialization"><input className={inputCls} value={trainerForm.specialization} onChange={(e) => setTrainerForm({ ...trainerForm, specialization: e.target.value })} /></Field>
              <Field label="Salary (₹)"><input inputMode="decimal" className={inputCls} value={trainerForm.salary} onChange={(e) => setTrainerForm({ ...trainerForm, salary: e.target.value })} /></Field>
              <Field label="Commission %"><input inputMode="numeric" className={inputCls} value={trainerForm.commissionPercent} onChange={(e) => setTrainerForm({ ...trainerForm, commissionPercent: e.target.value })} /></Field>
              <Field label="Schedule note"><input className={inputCls} value={trainerForm.scheduleNote} onChange={(e) => setTrainerForm({ ...trainerForm, scheduleNote: e.target.value })} /></Field>
              <div className="sm:col-span-2 flex justify-end">
                <button type="button" onClick={submitTrainer} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">Save Trainer</button>
              </div>
            </div>
          </Modal>
        </>
      )}

      {tab === 'services' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Active Members" value={String(activeMembers)} />
            <Kpi label="Expiring" value={String(expiringMembers)} />
            <Kpi label="Expired" value={String(expiredMembers)} />
            <Kpi label="Pending Dues" value={formatPaise(pendingDues)} alert={pendingDues > 0} />
          </div>
          <div className="flex justify-end"><AddButton label="Add Service" onClick={() => setServiceModal(true)} /></div>
          {data.gymServices.length === 0 ? (
            <EmptyNote text="No services yet. Add PT, diet, assessment or class packages." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.gymServices.map((s) => (
                <HubCard key={s.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[15px] font-bold">{s.name}</div>
                      <div className="text-[12.5px] text-[var(--sng-text-secondary)]">
                        {s.serviceType} · {s.sessions} session{s.sessions === 1 ? '' : 's'} · {formatPaise(s.pricePaise)}
                        {s.trainerName ? ` · ${s.trainerName}` : ''}
                      </div>
                      <div className="text-[12px] text-[var(--sng-text-secondary)] mt-1">Sold {s.soldCount}</div>
                    </div>
                    <button type="button" onClick={() => sellService(s)} className="min-h-[38px] px-3 rounded-full bg-[var(--sng-primary)] text-white text-[12px] font-bold cursor-pointer shrink-0">
                      Quick Sell
                    </button>
                  </div>
                </HubCard>
              ))}
            </div>
          )}
          <Modal open={serviceModal} title="Add PT / Class Service" onClose={() => setServiceModal(false)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Name *"><input className={inputCls} value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} /></Field>
              <Field label="Type">
                <select className={inputCls} value={serviceForm.serviceType} onChange={(e) => setServiceForm({ ...serviceForm, serviceType: e.target.value as GymServiceType })}>
                  {SERVICE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Trainer name"><input className={inputCls} value={serviceForm.trainerName} onChange={(e) => setServiceForm({ ...serviceForm, trainerName: e.target.value })} /></Field>
              <Field label="Sessions"><input inputMode="numeric" className={inputCls} value={serviceForm.sessions} onChange={(e) => setServiceForm({ ...serviceForm, sessions: e.target.value })} /></Field>
              <Field label="Price (₹)"><input inputMode="decimal" className={inputCls} value={serviceForm.price} onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })} /></Field>
              <div className="sm:col-span-2 flex justify-end">
                <button type="button" onClick={submitService} className="min-h-[44px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold cursor-pointer">Save Service</button>
              </div>
            </div>
          </Modal>
        </>
      )}
    </div>
  );
};
