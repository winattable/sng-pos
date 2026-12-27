import React, { useState } from 'react';
import { useSng } from '../../store/SngContext';
import type {
  SalonAppointmentEntity,
  SalonFeedbackEntity,
  SalonMembershipEntity,
  SalonServiceEntity,
  SalonStylistEntity,
} from '../../types/industry';
import { formatDateOnly, formatDateTime, formatPaise, newUuid, rupeesToPaise } from '../../utils/money';
import {
  AddButton,
  EmptyNote,
  Field,
  Modal,
  Row,
  inputCls,
  parseDateInput,
  todayInput,
  useHubSettings,
  useQuickBill,
  useToast,
} from './hubKit';

export const SalonHub: React.FC<{ tab: string }> = ({ tab }) => {
  const { state, updateIndustryData } = useSng();
  const data = state.industryData;
  const { numbers } = useHubSettings('SALON_SPA');
  const quickBill = useQuickBill();
  const [toastNode, showToast] = useToast();

  const defaultSlot = numbers.defaultSlotMinutes ?? 30;
  const defaultComm = numbers.defaultCommissionPercent ?? 10;

  const [serviceModal, setServiceModal] = useState(false);
  const [apptModal, setApptModal] = useState(false);
  const [stylistModal, setStylistModal] = useState(false);
  const [memberModal, setMemberModal] = useState(false);
  const [fbModal, setFbModal] = useState(false);

  const [serviceForm, setServiceForm] = useState({ name: '', category: 'Hair', price: '', durationMin: String(defaultSlot) });
  const [apptForm, setApptForm] = useState({ customerName: '', customerPhone: '', serviceName: '', stylistName: '', date: todayInput(), notes: '' });
  const [stylistForm, setStylistForm] = useState({ name: '', phone: '', specialization: 'Hair & Styling', commissionPercent: String(defaultComm) });
  const [memberForm, setMemberForm] = useState({ customerName: '', customerPhone: '', packageName: '', totalSessions: '6', amount: '', expiresAt: todayInput() });
  const [fbForm, setFbForm] = useState({ customerName: '', rating: '5', stylistName: '', comment: '' });

  const submitService = () => {
    if (!serviceForm.name.trim()) return;
    const now = Date.now();
    const created: SalonServiceEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      name: serviceForm.name.trim(),
      category: serviceForm.category.trim(),
      pricePaise: rupeesToPaise(serviceForm.price),
      durationMin: Math.max(5, Math.round(Number(serviceForm.durationMin) || defaultSlot)),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, salonServices: [created, ...d.salonServices] }));
    setServiceModal(false);
    setServiceForm({ name: '', category: 'Hair', price: '', durationMin: String(defaultSlot) });
    showToast(`Added service "${created.name}"`);
  };

  const submitAppt = () => {
    if (!apptForm.customerName.trim()) return;
    const now = Date.now();
    const created: SalonAppointmentEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      customerName: apptForm.customerName.trim(),
      customerPhone: apptForm.customerPhone.trim(),
      serviceName: apptForm.serviceName.trim() || 'Walk-in Service',
      stylistName: apptForm.stylistName.trim(),
      startMillis: parseDateInput(apptForm.date, now),
      status: 'BOOKED',
      notes: apptForm.notes.trim(),
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, salonAppointments: [created, ...d.salonAppointments] }));
    setApptModal(false);
    setApptForm({ customerName: '', customerPhone: '', serviceName: '', stylistName: '', date: todayInput(), notes: '' });
    showToast(`Booked appointment for ${created.customerName}`);
  };

  const submitStylist = () => {
    if (!stylistForm.name.trim()) return;
    const now = Date.now();
    const created: SalonStylistEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      name: stylistForm.name.trim(),
      phone: stylistForm.phone.trim(),
      specialization: stylistForm.specialization.trim(),
      commissionPercent: Math.max(0, Math.min(100, Number(stylistForm.commissionPercent) || defaultComm)),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, salonStylists: [created, ...d.salonStylists] }));
    setStylistModal(false);
    setStylistForm({ name: '', phone: '', specialization: 'Hair & Styling', commissionPercent: String(defaultComm) });
    showToast(`Added stylist ${created.name}`);
  };

  const submitMember = () => {
    if (!memberForm.customerName.trim() || !memberForm.packageName.trim()) return;
    const now = Date.now();
    const created: SalonMembershipEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      customerName: memberForm.customerName.trim(),
      customerPhone: memberForm.customerPhone.trim(),
      packageName: memberForm.packageName.trim(),
      totalSessions: Math.max(1, Math.round(Number(memberForm.totalSessions) || 1)),
      usedSessions: 0,
      amountPaise: rupeesToPaise(memberForm.amount),
      expiresAtMillis: parseDateInput(memberForm.expiresAt, now + 90 * 86400000),
      createdAt: now,
      updatedAt: now,
    };
    updateIndustryData((d) => ({ ...d, salonMemberships: [created, ...d.salonMemberships] }));
    setMemberModal(false);
    showToast(`Added package "${created.packageName}"`);
  };

  const submitFeedback = () => {
    if (!fbForm.customerName.trim()) return;
    const now = Date.now();
    const created: SalonFeedbackEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      customerName: fbForm.customerName.trim(),
      rating: Math.max(1, Math.min(5, Math.round(Number(fbForm.rating) || 5))),
      comment: fbForm.comment.trim(),
      stylistName: fbForm.stylistName.trim(),
      createdAt: now,
    };
    updateIndustryData((d) => ({ ...d, salonFeedback: [created, ...d.salonFeedback] }));
    setFbModal(false);
    setFbForm({ customerName: '', rating: '5', stylistName: '', comment: '' });
    showToast('Saved customer feedback');
  };

  return (
    <div className="space-y-4">
      {toastNode}

      {tab === 'services' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="Add Service" onClick={() => setServiceModal(true)} /></div>
          {data.salonServices.length === 0 ? (
            <EmptyNote text="No salon services added yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.salonServices.map((s) => (
                <Row key={s.id} className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[14.5px] font-bold">{s.name}</div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)]">{s.category} · {s.durationMin} min</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      quickBill({ itemId: s.id, itemName: s.name, unitPricePaise: s.pricePaise, gstRateBps: 1800 });
                      showToast(`Billed ${s.name}`);
                    }}
                    className="min-h-[38px] px-3.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[12.5px] font-bold cursor-pointer"
                  >
                    Bill {formatPaise(s.pricePaise)}
                  </button>
                </Row>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'appointments' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="Book Appointment" onClick={() => setApptModal(true)} /></div>
          {data.salonAppointments.length === 0 ? (
            <EmptyNote text="No appointments booked yet." />
          ) : (
            data.salonAppointments.map((a) => (
              <Row key={a.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-[14.5px] font-bold">{a.customerName} · {a.serviceName}</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    {formatDateTime(a.startMillis)} {a.stylistName ? `· ${a.stylistName}` : ''} · {a.status}
                  </div>
                </div>
                {a.status !== 'DONE' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateIndustryData((d) => ({
                        ...d,
                        salonAppointments: d.salonAppointments.map((x) =>
                          x.id === a.id ? { ...x, status: 'DONE', updatedAt: Date.now() } : x
                        ),
                      }))
                    }
                    className="min-h-[38px] px-3 rounded-full bg-[var(--sng-success-soft)] text-[var(--sng-success)] text-[12px] font-bold cursor-pointer"
                  >
                    Mark Done
                  </button>
                )}
              </Row>
            ))
          )}
        </div>
      )}

      {tab === 'stylists' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="Add Stylist" onClick={() => setStylistModal(true)} /></div>
          {data.salonStylists.length === 0 ? (
            <EmptyNote text="No stylists added yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.salonStylists.map((st) => (
                <Row key={st.id}>
                  <div className="text-[14.5px] font-bold">{st.name}</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    {st.specialization} · {st.phone} · Comm: {st.commissionPercent}%
                  </div>
                </Row>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'memberships' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="Add Package" onClick={() => setMemberModal(true)} /></div>
          {data.salonMemberships.length === 0 ? (
            <EmptyNote text="No prepaid memberships or packages yet." />
          ) : (
            data.salonMemberships.map((m) => (
              <Row key={m.id} className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[14.5px] font-bold">{m.customerName} · {m.packageName}</div>
                  <div className="text-[12px] text-[var(--sng-text-secondary)]">
                    Used {m.usedSessions}/{m.totalSessions} · Exp {formatDateOnly(m.expiresAtMillis)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={m.usedSessions >= m.totalSessions}
                  onClick={() =>
                    updateIndustryData((d) => ({
                      ...d,
                      salonMemberships: d.salonMemberships.map((x) =>
                        x.id === m.id ? { ...x, usedSessions: Math.min(x.totalSessions, x.usedSessions + 1) } : x
                      ),
                    }))
                  }
                  className="min-h-[38px] px-3 rounded-full bg-[var(--sng-primary)] text-white text-[12px] font-bold cursor-pointer disabled:opacity-40"
                >
                  Use 1
                </button>
              </Row>
            ))
          )}
        </div>
      )}

      {tab === 'feedback' && (
        <div className="space-y-3">
          <div className="flex justify-end"><AddButton label="Add Feedback" onClick={() => setFbModal(true)} /></div>
          {data.salonFeedback.length === 0 ? (
            <EmptyNote text="No customer feedback yet." />
          ) : (
            data.salonFeedback.map((f) => (
              <Row key={f.id}>
                <div className="flex justify-between">
                  <span className="text-[14.5px] font-bold">{f.customerName}</span>
                  <span className="text-[13px] font-bold text-[var(--sng-warning)]">{'★'.repeat(f.rating)}</span>
                </div>
                <div className="text-[12px] text-[var(--sng-text-secondary)]">{f.stylistName ? `Stylist: ${f.stylistName} · ` : ''}{f.comment}</div>
              </Row>
            ))
          )}
        </div>
      )}

      <Modal open={serviceModal} title="Add Salon Service" onClose={() => setServiceModal(false)}>
        <div className="space-y-3">
          <Field label="Service Name *"><input className={inputCls} value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price (₹)"><input type="number" className={inputCls} value={serviceForm.price} onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })} /></Field>
            <Field label="Duration (min)"><input type="number" className={inputCls} value={serviceForm.durationMin} onChange={(e) => setServiceForm({ ...serviceForm, durationMin: e.target.value })} /></Field>
          </div>
          <Field label="Category"><input className={inputCls} value={serviceForm.category} onChange={(e) => setServiceForm({ ...serviceForm, category: e.target.value })} /></Field>
          <button type="button" onClick={submitService} className="sng-primary-btn w-full cursor-pointer">Save Service</button>
        </div>
      </Modal>

      <Modal open={apptModal} title="Book Appointment" onClose={() => setApptModal(false)}>
        <div className="space-y-3">
          <Field label="Customer Name *"><input className={inputCls} value={apptForm.customerName} onChange={(e) => setApptForm({ ...apptForm, customerName: e.target.value })} /></Field>
          <Field label="Phone"><input className={inputCls} value={apptForm.customerPhone} onChange={(e) => setApptForm({ ...apptForm, customerPhone: e.target.value })} /></Field>
          <Field label="Service"><input className={inputCls} value={apptForm.serviceName} onChange={(e) => setApptForm({ ...apptForm, serviceName: e.target.value })} /></Field>
          <Field label="Stylist"><input className={inputCls} value={apptForm.stylistName} onChange={(e) => setApptForm({ ...apptForm, stylistName: e.target.value })} /></Field>
          <Field label="Date"><input type="date" className={inputCls} value={apptForm.date} onChange={(e) => setApptForm({ ...apptForm, date: e.target.value })} /></Field>
          <button type="button" onClick={submitAppt} className="sng-primary-btn w-full cursor-pointer">Save Appointment</button>
        </div>
      </Modal>

      <Modal open={stylistModal} title="Add Stylist" onClose={() => setStylistModal(false)}>
        <div className="space-y-3">
          <Field label="Name *"><input className={inputCls} value={stylistForm.name} onChange={(e) => setStylistForm({ ...stylistForm, name: e.target.value })} /></Field>
          <Field label="Phone"><input className={inputCls} value={stylistForm.phone} onChange={(e) => setStylistForm({ ...stylistForm, phone: e.target.value })} /></Field>
          <Field label="Specialization"><input className={inputCls} value={stylistForm.specialization} onChange={(e) => setStylistForm({ ...stylistForm, specialization: e.target.value })} /></Field>
          <Field label="Commission %"><input type="number" className={inputCls} value={stylistForm.commissionPercent} onChange={(e) => setStylistForm({ ...stylistForm, commissionPercent: e.target.value })} /></Field>
          <button type="button" onClick={submitStylist} className="sng-primary-btn w-full cursor-pointer">Save Stylist</button>
        </div>
      </Modal>

      <Modal open={memberModal} title="Add Membership Package" onClose={() => setMemberModal(false)}>
        <div className="space-y-3">
          <Field label="Customer Name *"><input className={inputCls} value={memberForm.customerName} onChange={(e) => setMemberForm({ ...memberForm, customerName: e.target.value })} /></Field>
          <Field label="Package Name *"><input className={inputCls} value={memberForm.packageName} onChange={(e) => setMemberForm({ ...memberForm, packageName: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Sessions"><input type="number" className={inputCls} value={memberForm.totalSessions} onChange={(e) => setMemberForm({ ...memberForm, totalSessions: e.target.value })} /></Field>
            <Field label="Amount (₹)"><input type="number" className={inputCls} value={memberForm.amount} onChange={(e) => setMemberForm({ ...memberForm, amount: e.target.value })} /></Field>
          </div>
          <button type="button" onClick={submitMember} className="sng-primary-btn w-full cursor-pointer">Save Package</button>
        </div>
      </Modal>

      <Modal open={fbModal} title="Add Customer Feedback" onClose={() => setFbModal(false)}>
        <div className="space-y-3">
          <Field label="Customer Name *"><input className={inputCls} value={fbForm.customerName} onChange={(e) => setFbForm({ ...fbForm, customerName: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Rating (1-5)"><input type="number" min="1" max="5" className={inputCls} value={fbForm.rating} onChange={(e) => setFbForm({ ...fbForm, rating: e.target.value })} /></Field>
            <Field label="Stylist"><input className={inputCls} value={fbForm.stylistName} onChange={(e) => setFbForm({ ...fbForm, stylistName: e.target.value })} /></Field>
          </div>
          <Field label="Comment"><input className={inputCls} value={fbForm.comment} onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })} /></Field>
          <button type="button" onClick={submitFeedback} className="sng-primary-btn w-full cursor-pointer">Save Feedback</button>
        </div>
      </Modal>
    </div>
  );
};
