import React, { useState } from 'react';
import {
  Check,
  Database,
  Download,
  MonitorSmartphone,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import {
  BUSINESS_TYPES,
  STAFF_PERMISSION_META,
  makeDefaultPermissionsForRole,
  resolveUserPermissions,
  type BusinessTypeCode,
  type StaffPermissions,
  type UserEntity,
  type UserRole,
} from '../../types/sng';
import { formatDateOnly, formatDateTime, formatPaise, formatTimeAgo } from '../../utils/money';
import { downloadCsv, downloadJson } from '../../utils/exportCsv';
import { SngCard, SngCompactSwitch, SngStatusPill } from '../../components/SngComponents';
import { SNG_HARDWARE_PLANS } from '../../data/sngPlans';
import { QrCodeSvg } from '../../components/QrCodeSvg';

const inputCls = 'mt-1 w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14px] bg-[var(--sng-surface)] outline-none focus:border-[var(--sng-primary)]';
const labelCls = 'text-[12.5px] font-semibold text-[var(--sng-text-secondary)]';

const PageTitle: React.FC<{ title: string; subtitle: string; action?: React.ReactNode }> = ({ title, subtitle, action }) => (
  <div className="flex items-center justify-between gap-3 flex-wrap">
    <div>
      <h1 className="text-[22px] font-bold tracking-[-0.3px]">{title}</h1>
      <p className="text-[13px] text-[var(--sng-text-secondary)]">{subtitle}</p>
    </div>
    {action}
  </div>
);

const SavedToast: React.FC<{ show: boolean }> = ({ show }) =>
  show ? (
    <span className="inline-flex items-center gap-1 text-[13px] font-bold text-[var(--sng-success)]">
      <Check size={15} /> Saved & synced
    </span>
  ) : null;

/* ------------------------------------------------------------------ */
/* 1. Shop Profile & Branding                                          */
/* ------------------------------------------------------------------ */
export const AdminShopPage: React.FC = () => {
  const { state, updateShopProfile } = useSng();
  const [form, setForm] = useState({ ...state.shop });
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    updateShopProfile(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <form onSubmit={save} className="space-y-4 sng-fade-in">
      <PageTitle title="Shop Profile & Branding" subtitle="Synced to every Android & Web terminal" action={<SavedToast show={saved} />} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SngCard className="lg:col-span-2 space-y-3.5">
          <div className="flex items-center gap-4">
            <div className="w-[72px] h-[72px] rounded-full bg-[var(--sng-primary)] overflow-hidden flex items-center justify-center shrink-0">
              {form.logoUrl ? (
                <img src={form.logoUrl} alt="logo" className="w-full h-full object-cover" />
              ) : (
                <span className="font-wordmark text-[18px] leading-none text-white">SNG</span>
              )}
            </div>
            <label className="px-4 py-2 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Upload size={15} /> Upload Logo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => set('logoUrl', String(r.result));
                  r.readAsDataURL(f);
                }}
              />
            </label>
            {form.logoUrl && (
              <button type="button" onClick={() => set('logoUrl', '')} className="text-[12.5px] text-[var(--sng-danger)] font-semibold cursor-pointer">Remove</button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className={labelCls}>Business Name</label><input className={inputCls} value={form.name} onChange={(e) => set('name', e.target.value)} /></div>
            <div>
              <label className={labelCls}>Business Type</label>
              <select className={inputCls} value={form.businessType} onChange={(e) => set('businessType', e.target.value as BusinessTypeCode)}>
                {Object.values(BUSINESS_TYPES).map((b) => <option key={b.code} value={b.code} className="text-[#111827]">{b.displayName}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Owner Name</label><input className={inputCls} value={form.ownerName} onChange={(e) => set('ownerName', e.target.value)} /></div>
            <div><label className={labelCls}>Phone</label><input className={inputCls} value={form.phone} onChange={(e) => set('phone', e.target.value)} /></div>
            <div><label className={labelCls}>Email</label><input className={inputCls} value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
            <div>
              <label className={labelCls}>Language</label>
              <select className={inputCls} value={form.languageCode} onChange={(e) => set('languageCode', e.target.value as 'en' | 'hi' | 'mr')}>
                <option value="en" className="text-[#111827]">English</option>
                <option value="hi" className="text-[#111827]">हिन्दी (Hindi)</option>
                <option value="mr" className="text-[#111827]">मराठी (Marathi)</option>
              </select>
            </div>
          </div>
          <div><label className={labelCls}>Address</label><textarea rows={2} className={inputCls} value={form.address} onChange={(e) => set('address', e.target.value)} /></div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><label className={labelCls}>GSTIN</label><input className={inputCls} value={form.gstin} onChange={(e) => set('gstin', e.target.value.toUpperCase())} /></div>
            <div><label className={labelCls}>FSSAI</label><input className={inputCls} value={form.fssaiNumber} onChange={(e) => set('fssaiNumber', e.target.value)} /></div>
            <div><label className={labelCls}>UPI VPA</label><input className={inputCls} value={form.upiId} onChange={(e) => set('upiId', e.target.value)} placeholder="shop@okaxis" /></div>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[var(--sng-surface-muted)] px-3.5 py-2">
            <span className="text-[14px] font-semibold">GST Registered business</span>
            <SngCompactSwitch checked={form.isGstRegistered} onChange={(v) => set('isGstRegistered', v)} />
          </div>
        </SngCard>

        <SngCard className="space-y-3">
          <div className="text-[15.5px] font-bold">Live UPI QR Preview</div>
          <div className="flex justify-center">
            <QrCodeSvg value={`upi://pay?pa=${encodeURIComponent(form.upiId || 'shop@upi')}&pn=${encodeURIComponent(form.name)}&cu=INR`} size={150} />
          </div>
          <p className="text-[12.5px] text-[var(--sng-text-secondary)] text-center">
            Dynamic amounts are injected automatically at checkout on Android &amp; Web.
          </p>
        </SngCard>
      </div>
      <button type="submit" className="sng-primary-btn px-8 cursor-pointer">Save Shop Profile</button>
    </form>
  );
};

/* ------------------------------------------------------------------ */
/* 2. Staff & Custom Visibility Permissions (All 10 Business Types)    */
/* ------------------------------------------------------------------ */
export const AdminStaffPage: React.FC = () => {
  const { state, currentUser, upsertStaff } = useSng();
  const [editing, setEditing] = useState<Partial<UserEntity> | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!editing?.name || !editing.phone || !editing.role) return;
    const cleanPhone = editing.phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!editing.pin || editing.pin.length !== 4) {
      setFormError('Please enter a 4-digit PIN.');
      return;
    }
    const duplicate = state.staff.find(
      (u) => u.id !== editing.id && u.phone.replace(/\D/g, '').slice(-10) === cleanPhone
    );
    if (duplicate) {
      setFormError(`Mobile number is already assigned to ${duplicate.name}.`);
      return;
    }
    const isSelfOwner = editing.id === currentUser.id && currentUser.role === 'OWNER';
    const nextRole: UserRole = isSelfOwner ? 'OWNER' : editing.role;
    const perms =
      nextRole === 'OWNER'
        ? makeDefaultPermissionsForRole('OWNER')
        : { ...makeDefaultPermissionsForRole(nextRole), ...(editing.permissions || {}) };
    upsertStaff({
      ...editing,
      role: nextRole,
      isActive: isSelfOwner ? true : editing.isActive ?? true,
      permissions: perms,
    } as UserEntity);
    setEditing(null);
  };

  const editPerms: StaffPermissions = editing?.role
    ? editing.role === 'OWNER'
      ? makeDefaultPermissionsForRole('OWNER')
      : { ...makeDefaultPermissionsForRole(editing.role), ...(editing.permissions || {}) }
    : makeDefaultPermissionsForRole('CASHIER');

  return (
    <div className="space-y-4 sng-fade-in">
      <PageTitle
        title="Staff & Visibility Controls"
        subtitle="Create separate Owner & Staff logins and choose exactly what details each staff member can see"
        action={
          <button
            type="button"
            onClick={() =>
              setEditing({
                role: 'CASHIER',
                maxDiscountPercent: 10,
                permissions: makeDefaultPermissionsForRole('CASHIER'),
                isActive: true,
                pin: '',
              })
            }
            className="sng-primary-btn px-5 inline-flex items-center gap-2 text-[14px] cursor-pointer"
          >
            <UserPlus size={18} /> Add Staff
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {state.staff.map((u) => {
          const perms = resolveUserPermissions(u);
          const visibleCount = STAFF_PERMISSION_META.filter((m) => perms[m.key]).length;
          const hiddenCount = STAFF_PERMISSION_META.length - visibleCount;
          return (
            <SngCard key={u.id} className={`space-y-3 ${!u.isActive ? 'opacity-60' : ''}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-11 h-11 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] font-bold flex items-center justify-center shrink-0">
                    {u.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[15.5px] font-bold truncate">{u.name}</div>
                    <div className="text-[12.5px] text-[var(--sng-text-secondary)] break-words">
                      {u.phone} · PIN: <strong className="font-mono">{u.pin}</strong> · Max disc {u.maxDiscountPercent}%
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <SngStatusPill text={u.role} variant={u.role === 'OWNER' ? 'primary' : 'blue'} />
                  <button
                    type="button"
                    onClick={() => setEditing({ ...u, permissions: resolveUserPermissions(u) })}
                    className="w-9 h-9 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer"
                    aria-label={`Edit ${u.name}`}
                  >
                    <Pencil size={15} />
                  </button>
                </div>
              </div>
              <div className="text-[12px] font-semibold text-[var(--sng-text-secondary)]">
                {u.role === 'OWNER'
                  ? 'Full Owner access — sees every feature & financial detail'
                  : `${visibleCount} visible · ${hiddenCount} hidden from this staff login`}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STAFF_PERMISSION_META.map((m) => (
                  <SngStatusPill
                    key={m.key}
                    text={`${perms[m.key] ? '✓' : '✕'} ${m.label}`}
                    variant={perms[m.key] ? 'green' : 'muted'}
                  />
                ))}
              </div>
            </SngCard>
          );
        })}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={save}
            className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-3.5 shadow-2xl sng-fade-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold">{editing.id ? 'Edit Staff & Visibility' : 'Add Staff Login'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="w-9 h-9 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <input required placeholder="Full name" className={inputCls} value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            <input required placeholder="Phone (used for Staff Login)" className={inputCls} value={editing.phone || ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <select
                className={inputCls}
                value={editing.role}
                onChange={(e) => {
                  const nextRole = e.target.value as UserRole;
                  setEditing({
                    ...editing,
                    role: nextRole,
                    permissions: makeDefaultPermissionsForRole(nextRole),
                  });
                }}
              >
                {(['OWNER', 'MANAGER', 'CASHIER', 'CAPTAIN', 'KITCHEN'] as UserRole[]).map((r) => (
                  <option key={r} value={r} className="text-[#111827]">{r}</option>
                ))}
              </select>
              <input
                required
                placeholder="4-digit PIN"
                maxLength={4}
                inputMode="numeric"
                className={inputCls}
                value={editing.pin || ''}
                onChange={(e) => setEditing({ ...editing, pin: e.target.value.replace(/\D/g, '') })}
              />
            </div>
            <div>
              <label className={labelCls}>Max discount cap: {editing.maxDiscountPercent ?? 0}%</label>
              <input type="range" min={0} max={100} value={editing.maxDiscountPercent ?? 0} onChange={(e) => setEditing({ ...editing, maxDiscountPercent: Number(e.target.value) })} className="w-full accent-[var(--sng-primary)]" />
            </div>

            <div className="rounded-2xl border border-[var(--sng-border)] p-3.5 space-y-2.5">
              <div className="text-[13.5px] font-bold">
                {editing.role === 'OWNER'
                  ? 'Owner always has full access to all features'
                  : 'Choose what this staff member can see'}
              </div>
              {STAFF_PERMISSION_META.map((m) => (
                <div key={m.key} className="flex items-center justify-between gap-3 py-1 border-t border-[var(--sng-border)] first:border-0">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold">{m.label}</div>
                    <div className="text-[11.5px] text-[var(--sng-text-secondary)]">{m.desc}</div>
                  </div>
                  <SngCompactSwitch
                    checked={editPerms[m.key]}
                    onChange={(v) => {
                      if (editing.role === 'OWNER') return;
                      setEditing({
                        ...editing,
                        permissions: { ...editPerms, [m.key]: v },
                      });
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[var(--sng-surface-muted)] px-3.5 py-2">
              <span className="text-[14px] font-semibold">Login Active</span>
              <SngCompactSwitch checked={editing.isActive ?? true} onChange={(v) => setEditing({ ...editing, isActive: v })} />
            </div>
            {formError && (
              <div className="rounded-xl bg-[var(--sng-danger-soft)] text-[var(--sng-danger)] px-3.5 py-2 text-[13px] font-semibold">
                {formError}
              </div>
            )}
            <button type="submit" className="sng-primary-btn w-full cursor-pointer">Save Staff &amp; Permissions</button>
          </form>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 3. Active Devices & Sync                                            */
/* ------------------------------------------------------------------ */
export const AdminDevicesPage: React.FC = () => {
  const { state, renameDevice, revokeDevice, triggerSyncNow } = useSng();
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const latestApk = state.globalConfig.latestVersionName;

  return (
    <div className="space-y-4 sng-fade-in">
      <PageTitle
        title="Active Devices & Cloud Sync"
        subtitle={`${state.devices.filter((d) => !d.isRevoked).length} linked terminals · Sync ${formatTimeAgo(state.lastSyncedAt)}`}
        action={
          <button type="button" onClick={triggerSyncNow} className="sng-primary-btn px-5 inline-flex items-center gap-2 text-[14px] cursor-pointer">
            <RefreshCw size={17} /> Force Sync All
          </button>
        }
      />
      <div className="space-y-3">
        {state.devices.map((d) => (
          <SngCard key={d.id} className={`flex flex-col sm:flex-row sm:items-center gap-3 ${d.isRevoked ? 'opacity-55' : ''}`}>
            <div className="w-12 h-12 rounded-[14px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center shrink-0">
              {d.platform === 'ANDROID' ? <Smartphone size={22} /> : <MonitorSmartphone size={22} />}
            </div>
            <div className="flex-1 min-w-0">
              {renaming?.id === d.id ? (
                <div className="flex gap-2">
                  <input autoFocus className="flex-1 rounded-xl border border-[var(--sng-border)] px-3 py-1.5 text-[14px] bg-[var(--sng-surface)]" value={renaming.name} onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} />
                  <button type="button" onClick={() => { renameDevice(d.id, renaming.name); setRenaming(null); }} className="px-3 rounded-full bg-[var(--sng-primary)] text-white text-[12.5px] font-bold cursor-pointer">Save</button>
                </div>
              ) : (
                <div className="text-[15.5px] font-bold">{d.deviceName}</div>
              )}
              <div className="text-[12.5px] text-[var(--sng-text-secondary)]">
                {d.osVersion} · App {d.appVersion} · Prefix {d.billPrefix} · Seq #{d.lastBillSequence}
              </div>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {d.isRevoked ? (
                  <SngStatusPill text="REVOKED" variant="red" />
                ) : (
                  <SngStatusPill text={d.isOnline ? `Online · ${formatTimeAgo(d.lastSeenAt)}` : 'Offline'} variant={d.isOnline ? 'green' : 'amber'} />
                )}
                {d.pendingSyncCount > 0 && <SngStatusPill text={`${d.pendingSyncCount} pending sync`} variant="amber" />}
                {d.platform === 'ANDROID' && !d.appVersion.startsWith(latestApk) && <SngStatusPill text={`Update to ${latestApk}`} variant="blue" />}
              </div>
            </div>
            {!d.isRevoked && (
              <div className="flex gap-2 shrink-0">
                <button type="button" onClick={() => setRenaming({ id: d.id, name: d.deviceName })} className="px-3.5 py-2 rounded-full border border-[var(--sng-border)] text-[12.5px] font-semibold cursor-pointer">Rename</button>
                <button type="button" onClick={() => { if (confirm(`Revoke ${d.deviceName}? It will be logged out instantly.`)) revokeDevice(d.id); }} className="px-3.5 py-2 rounded-full bg-[var(--sng-danger-soft)] text-[var(--sng-danger)] text-[12.5px] font-bold cursor-pointer">Revoke</button>
              </div>
            )}
          </SngCard>
        ))}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 4. Billing, Tax & Receipt Designer                                  */
/* ------------------------------------------------------------------ */
export const AdminBillingPage: React.FC = () => {
  const { state, updateShopProfile } = useSng();
  const s = state.shop;
  const sample = [
    ['Masala Dosa', 2, 24000],
    ['Filter Coffee', 2, 9000],
  ] as const;
  const total = sample.reduce((a, [, , p]) => a + p, 0);
  const tax = Math.round(total - total / 1.05);

  return (
    <div className="space-y-4 sng-fade-in">
      <PageTitle title="Billing, Tax & Receipt Designer" subtitle="Changes apply instantly with live 58mm/80mm preview" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <SngCard className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>Invoice Prefix</label><input className={inputCls} value={s.invoicePrefix} onChange={(e) => updateShopProfile({ invoicePrefix: e.target.value.toUpperCase() })} /></div>
            <div><label className={labelCls}>Next Sequence</label><input type="number" className={inputCls} value={s.nextInvoiceSeq} onChange={(e) => updateShopProfile({ nextInvoiceSeq: Number(e.target.value) || 1 })} /></div>
          </div>
          <div>
            <label className={labelCls}>Thermal Paper Width</label>
            <div className="flex gap-2 mt-1">
              {([58, 80] as const).map((w) => (
                <button key={w} type="button" onClick={() => updateShopProfile({ paperWidthMm: w })} className={`flex-1 py-2.5 rounded-full text-[13.5px] font-bold border cursor-pointer ${s.paperWidthMm === w ? 'bg-[var(--sng-soft-blue)] border-[var(--sng-primary)] text-[var(--sng-primary)]' : 'border-[var(--sng-border)]'}`}>{w}mm</button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls}>GST Slabs</label>
            <div className="flex flex-wrap gap-1.5 mt-1">{['0%', '5%', '12%', '18%', '28%'].map((g) => <SngStatusPill key={g} text={g} variant="blue" />)}</div>
          </div>
          {[
            ['receiptShowLogo', 'Show logo on receipt'],
            ['receiptShowGstin', 'Show GSTIN line'],
            ['receiptShowUpiQr', 'Print UPI QR on bill'],
            ['isGstRegistered', 'Charge GST (CGST + SGST)'],
          ].map(([key, label]) => (
            <div key={key} className="flex items-center justify-between rounded-xl bg-[var(--sng-surface-muted)] px-3.5 py-1">
              <span className="text-[14px] font-semibold">{label}</span>
              <SngCompactSwitch checked={Boolean(s[key as keyof typeof s])} onChange={(v) => updateShopProfile({ [key]: v })} />
            </div>
          ))}
          <div><label className={labelCls}>Footer message</label><input className={inputCls} value={s.receiptFooter} onChange={(e) => updateShopProfile({ receiptFooter: e.target.value })} /></div>
        </SngCard>

        <div className="rounded-[20px] bg-[var(--sng-surface-muted)] p-6 flex justify-center">
          <div className={`bg-white text-[#111827] font-receipt text-[11.5px] leading-[1.5] p-4 rounded-lg shadow-sm w-full ${s.paperWidthMm === 80 ? 'max-w-[340px]' : 'max-w-[260px]'}`}>
            <div className="text-center border-b border-dashed border-gray-300 pb-2">
              {s.receiptShowLogo && (
                <div className="mx-auto w-8 h-8 rounded-full bg-[#0B4DB3] flex items-center justify-center mb-1">
                  <span className="font-wordmark text-[10px] leading-none text-white">SNG</span>
                </div>
              )}
              <div className="font-bold uppercase">{s.name}</div>
              <div className="text-[10px] text-gray-600">{s.phone}</div>
              {s.receiptShowGstin && s.gstin && <div className="text-[10px]">GSTIN: {s.gstin}</div>}
            </div>
            <div className="py-1.5 border-b border-dashed border-gray-300 text-[10.5px]">Bill: {s.invoicePrefix}-{s.nextInvoiceSeq}</div>
            <div className="py-1.5 border-b border-dashed border-gray-300">
              {sample.map(([n, q, p]) => (
                <div key={n} className="flex justify-between"><span>{n} x{q}</span><span>{(p / 100).toFixed(2)}</span></div>
              ))}
            </div>
            {s.isGstRegistered && (
              <div className="py-1 text-[10.5px]">
                <div className="flex justify-between"><span>CGST 2.5%</span><span>{(tax / 200).toFixed(2)}</span></div>
                <div className="flex justify-between"><span>SGST 2.5%</span><span>{(tax / 200).toFixed(2)}</span></div>
              </div>
            )}
            <div className="flex justify-between font-bold text-[13px] border-t border-gray-300 pt-1"><span>TOTAL</span><span>{formatPaise(total, { showDecimals: true })}</span></div>
            {s.receiptShowUpiQr && s.upiId && (
              <div className="flex justify-center py-2"><QrCodeSvg value={`upi://pay?pa=${s.upiId}&am=${(total / 100).toFixed(2)}`} size={80} className="!p-1" /></div>
            )}
            <div className="text-center text-[10px] text-gray-600 pt-1">{s.receiptFooter}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 5. Printers & Station Routing                                       */
/* ------------------------------------------------------------------ */
export const AdminPrintersPage: React.FC = () => {
  const { state, upsertPrinter, retryFailedPrintJobs, simulateFailedPrintJob } = useSng();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [conn, setConn] = useState<'BLUETOOTH' | 'USB' | 'TCP' | 'BLE'>('BLUETOOTH');
  const [addr, setAddr] = useState('');
  const [role, setRole] = useState<'RECEIPT' | 'KITCHEN' | 'BOTH'>('RECEIPT');
  const stations = Array.from(new Set(state.categories.map((c) => c.kotStation)));
  const failed = state.printJobs.filter((j) => j.status === 'FAILED');

  return (
    <div className="space-y-4 sng-fade-in">
      <PageTitle
        title="Printers & KOT Station Routing"
        subtitle="ESC/POS thermal receipt & kitchen printers"
        action={<button type="button" onClick={() => setShowAdd(true)} className="sng-primary-btn px-5 inline-flex items-center gap-2 text-[14px] cursor-pointer"><Plus size={18} /> Add Printer</button>}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {state.printers.map((p) => (
          <SngCard key={p.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-11 h-11 rounded-[14px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center shrink-0"><Printer size={20} /></div>
                <div className="min-w-0">
                  <div className="text-[15px] font-bold break-words">{p.name}</div>
                  <div className="text-[12.5px] text-[var(--sng-text-secondary)] break-all">{p.connectionType} · {p.address} · {p.paperWidthMm}mm</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1 shrink-0">
                <SngStatusPill text={p.role} variant="blue" />
                {p.isDefault && <SngStatusPill text="Default" variant="green" />}
              </div>
            </div>
            {p.role !== 'RECEIPT' && (
              <div>
                <div className="text-[12px] font-semibold text-[var(--sng-text-secondary)] mb-1.5">Routed KOT stations</div>
                <div className="flex flex-wrap gap-1.5">
                  {stations.map((st) => {
                    const on = p.kotStations.includes(st);
                    return (
                      <button key={st} type="button" onClick={() => upsertPrinter({ ...p, kotStations: on ? p.kotStations.filter((x) => x !== st) : [...p.kotStations, st] })} className={`px-3 py-1 rounded-full text-[12px] font-bold border cursor-pointer ${on ? 'bg-[var(--sng-primary)] text-white border-[var(--sng-primary)]' : 'border-[var(--sng-border)] text-[var(--sng-text-secondary)]'}`}>
                        {st}
                      </button>
                    );
                  })}
                </div>
                <div className="text-[11.5px] text-[var(--sng-text-secondary)] mt-1.5">
                  {state.categories.filter((c) => p.kotStations.includes(c.kotStation)).map((c) => c.name).join(', ') || 'No categories routed'}
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => window.print()} className="px-3.5 py-2 rounded-full border border-[var(--sng-border)] text-[12.5px] font-semibold cursor-pointer">Test Print</button>
              {!p.isDefault && <button type="button" onClick={() => state.printers.forEach((x) => upsertPrinter({ ...x, isDefault: x.id === p.id }))} className="px-3.5 py-2 rounded-full bg-[var(--sng-surface-muted)] text-[12.5px] font-semibold cursor-pointer">Make Default</button>}
            </div>
          </SngCard>
        ))}
      </div>

      <SngCard>
        <div className="flex items-center justify-between mb-3">
          <div className="text-[15.5px] font-bold">Print Job Queue {failed.length > 0 && <SngStatusPill text={`${failed.length} failed`} variant="red" className="ml-1" />}</div>
          <div className="flex gap-2">
            <button type="button" onClick={simulateFailedPrintJob} className="text-[12px] text-[var(--sng-text-secondary)] underline cursor-pointer">Simulate failure</button>
            {failed.length > 0 && <button type="button" onClick={retryFailedPrintJobs} className="px-3.5 py-1.5 rounded-full bg-[var(--sng-primary)] text-white text-[12.5px] font-bold cursor-pointer">Retry failed</button>}
          </div>
        </div>
        <div className="divide-y divide-[var(--sng-border)]">
          {state.printJobs.slice(0, 12).map((j) => (
            <div key={j.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <div className="min-w-0 flex-1">
                <div className="font-semibold break-words">{j.title}</div>
                <div className="text-[11.5px] text-[var(--sng-text-secondary)] break-words">{j.printerName} · {formatDateTime(j.createdAt)} {j.errorReason && `· ${j.errorReason}`}</div>
              </div>
              <SngStatusPill text={j.status} variant={j.status === 'FAILED' ? 'red' : j.status === 'PRINTED' ? 'green' : 'amber'} />
            </div>
          ))}
        </div>
      </SngCard>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[420px] rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between"><h3 className="text-[18px] font-bold">Add Printer</h3><button type="button" onClick={() => setShowAdd(false)}><X size={18} /></button></div>
            <input placeholder="Printer name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <select className={inputCls} value={conn} onChange={(e) => setConn(e.target.value as typeof conn)}>
                {['BLUETOOTH', 'USB', 'TCP', 'BLE'].map((c) => <option key={c} className="text-[#111827]">{c}</option>)}
              </select>
              <select className={inputCls} value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
                {['RECEIPT', 'KITCHEN', 'BOTH'].map((c) => <option key={c} className="text-[#111827]">{c}</option>)}
              </select>
            </div>
            <input placeholder={conn === 'TCP' ? 'IP address (192.168.1.50)' : 'MAC / USB id'} className={inputCls} value={addr} onChange={(e) => setAddr(e.target.value)} />
            <button type="button" onClick={() => { if (name.trim()) { upsertPrinter({ name: name.trim(), connectionType: conn, address: addr, role }); setShowAdd(false); setName(''); setAddr(''); } }} className="sng-primary-btn w-full cursor-pointer">Save Printer</button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 6. Plan & Subscription                                              */
/* ------------------------------------------------------------------ */
export const AdminPlanPage: React.FC = () => {
  const { state } = useSng();
  const usedDevices = state.devices.filter((d) => !d.isRevoked).length;

  return (
    <div className="space-y-5 sng-fade-in">
      <PageTitle title="Plans & Account Status" subtitle="SNG POS hardware + software plans and renewals" />
      <div className="sng-highlight-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[13px] font-semibold text-[var(--sng-text-secondary)]">Workspace Status</div>
            <div className="text-[20px] font-bold">Active</div>
          </div>
          <SngStatusPill text="ACTIVE" variant="green" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {[
            ['Active Devices', usedDevices],
            ['Staff Members', state.staff.length],
            ['Catalog Items', state.items.length],
          ].map(([l, u]) => (
            <div key={String(l)} className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
              <div className="text-[12px] font-medium text-[var(--text-secondary)]">{l}</div>
              <div className="text-[18px] font-semibold tabular-nums">{u}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {SNG_HARDWARE_PLANS.map((plan) => (
          <div
            key={plan.code}
            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[8px] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="text-[16px] font-semibold">{plan.name}</div>
              {plan.popular && <SngStatusPill text="POPULAR" variant="blue" />}
            </div>
            <div className="text-[22px] font-semibold tabular-nums">{plan.priceRange}</div>
            <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)] pt-2 border-t border-[var(--border-default)]">
              {plan.features.map((f) => (
                <li key={f}>• {f}</li>
              ))}
            </ul>
            <div className="pt-2 border-t border-[var(--border-default)] space-y-1 text-[12.5px] font-medium text-[var(--text-primary)] tabular-nums">
              {plan.renewals.map((r) => (
                <div key={r}>{r}</div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 7. Data Management & Shop Audit Log                                 */
/* ------------------------------------------------------------------ */
export const AdminDataPage: React.FC = () => {
  const { state } = useSng();
  const [q, setQ] = useState('');
  const logs = state.shopAuditLogs.filter((l) => !q || `${l.actorName} ${l.action} ${l.details}`.toLowerCase().includes(q.toLowerCase()));

  const exportAll = () =>
    downloadJson(`sng_backup_${state.shop.id}_${Date.now()}.json`, {
      shop: state.shop, staff: state.staff.map(({ pin, ...u }) => u), items: state.items, categories: state.categories,
      customers: state.customers, bills: state.bills, billLines: state.billLines, payments: state.payments,
      ledger: state.ledgerTransactions, shifts: state.shifts,
    });

  return (
    <div className="space-y-4 sng-fade-in">
      <PageTitle title="Data Backup & Shop Audit Log" subtitle="Full exports & immutable trail of sensitive actions" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <SngCard onClick={exportAll} className="flex items-center gap-3">
          <Database size={22} className="text-[var(--sng-primary)]" />
          <div><div className="text-[15px] font-bold">Full JSON Backup</div><div className="text-[12.5px] text-[var(--sng-text-secondary)]">All tables, paise-exact</div></div>
        </SngCard>
        <SngCard onClick={() => downloadCsv('items.csv', [['name', 'price_rupees', 'unit', 'gst_percent', 'stock', 'hsn', 'barcode'], ...state.items.map((i) => [i.name, i.pricePaise / 100, i.unit, i.gstRateBasisPoints / 100, i.stockQuantity, i.hsnCode, i.barcode])])} className="flex items-center gap-3">
          <Download size={22} className="text-[var(--sng-primary)]" />
          <div><div className="text-[15px] font-bold">Items CSV</div><div className="text-[12.5px] text-[var(--sng-text-secondary)]">Re-importable format</div></div>
        </SngCard>
        <SngCard onClick={() => downloadCsv('bills.csv', [['bill', 'date', 'party', 'total', 'status'], ...state.bills.map((b) => [b.billNumber, new Date(b.createdAt).toISOString(), b.customerName, b.totalPaise / 100, b.status])])} className="flex items-center gap-3">
          <Download size={22} className="text-[var(--sng-primary)]" />
          <div><div className="text-[15px] font-bold">Bills CSV</div><div className="text-[12.5px] text-[var(--sng-text-secondary)]">For your CA / Tally</div></div>
        </SngCard>
      </div>

      <SngCard>
        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <div className="flex items-center gap-2 text-[15.5px] font-bold"><ShieldAlert size={18} /> Shop Audit Trail</div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: void, price, discount…" className="rounded-full border border-[var(--sng-border)] px-4 py-2 text-[13px] bg-[var(--sng-surface)] w-full sm:w-72" />
        </div>
        <div className="divide-y divide-[var(--sng-border)]">
          {logs.map((l) => (
            <div key={l.id} className="py-2.5 flex flex-wrap items-start justify-between gap-2 text-[13px]">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5"><SngStatusPill text={l.action} variant={l.action.includes('VOID') || l.action.includes('REVOK') ? 'red' : 'blue'} /><span className="font-semibold">{l.actorName}</span></div>
                <div className="text-[12.5px] text-[var(--sng-text-secondary)] mt-0.5 break-words">{l.details}</div>
              </div>
              <span className="text-[11.5px] text-[var(--sng-text-secondary)] shrink-0">{formatDateTime(l.createdAt)}</span>
            </div>
          ))}
          {logs.length === 0 && <div className="py-6 text-center text-[13px] text-[var(--sng-text-secondary)]">No matching audit entries</div>}
        </div>
      </SngCard>
    </div>
  );
};
