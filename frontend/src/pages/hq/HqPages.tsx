import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CalendarPlus,
  CreditCard,
  Download,
  Eye,
  Flag,
  KeyRound,
  LogOut,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  TicketPercent,
  Users,
  X,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, type BroadcastNotice, type FeedbackTicket, type HqTenantShop, type SubscriptionPlan } from '../../types/sng';
import { formatDateOnly, formatDateTime, formatPaise, formatTimeAgo, rupeesToPaise } from '../../utils/money';
import { downloadCsv } from '../../utils/exportCsv';
import { SngCard, SngCompactSwitch, SngFilterPill, SngPillServiceCard, SngStatusPill } from '../../components/SngComponents';
import { SngTrendArrowIcon } from '../../components/SngIcons';

const inputCls = 'mt-1 w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14px] bg-[var(--sng-surface)] outline-none focus:border-[var(--sng-primary)]';
const labelCls = 'text-[12.5px] font-semibold text-[var(--sng-text-secondary)]';
const DAY = 86400000;

const HqTitle: React.FC<{ title: string; subtitle: string; action?: React.ReactNode }> = ({ title, subtitle, action }) => (
  <div className="flex items-center justify-between gap-3 flex-wrap">
    <div>
      <div className="flex items-center gap-2">
        <h1 className="text-[22px] font-bold tracking-[-0.3px]">{title}</h1>
        <span className="px-2 py-0.5 rounded-full bg-[#093C8C] text-white text-[10.5px] font-bold uppercase tracking-wide">HQ</span>
      </div>
      <p className="text-[13px] text-[var(--sng-text-secondary)]">{subtitle}</p>
    </div>
    {action}
  </div>
);

/** Role guard: FOUNDER & CO_FOUNDER are root peers. */
function useHqPerms() {
  const { currentHqAdmin } = useSng();
  const r = currentHqAdmin.role;
  const root = r === 'FOUNDER' || r === 'CO_FOUNDER';
  return {
    root,
    canImpersonate: root,
    canEditPlans: root || r === 'FINANCE_OPS',
    canFlags: root,
    canSuspend: root,
    canExtendTrial: root || r === 'SUPPORT_OPS',
    maxTrialDays: root ? 365 : r === 'SUPPORT_OPS' ? 7 : 0,
    canSupport: root || r === 'SUPPORT_OPS',
  };
}

const NoPerm: React.FC<{ what: string }> = ({ what }) => (
  <div className="rounded-xl bg-[var(--sng-warning-soft)] text-[var(--sng-warning)] px-3.5 py-2.5 text-[13px] font-semibold flex items-center gap-2">
    <ShieldCheck size={16} /> Your HQ role cannot {what}. Requires Founder / Co-Founder.
  </div>
);

/* ================================================================== */
/* 1. HQ Executive Dashboard                                           */
/* ================================================================== */
export const HqDashboardPage: React.FC = () => {
  const { state } = useSng();
  const navigate = useNavigate();
  const t = state.hqTenants;

  const mrr = useMemo(
    () =>
      t.filter((s) => s.subStatus === 'ACTIVE').reduce((acc, s) => {
        const p = state.plans.find((x) => x.code === s.planCode);
        if (!p) return acc;
        return acc + (s.billingCycle === 'YEARLY' ? Math.round(p.priceYearlyPaise / 12) : p.priceMonthlyPaise);
      }, 0),
    [t, state.plans]
  );
  const paying = t.filter((s) => s.subStatus === 'ACTIVE').length;
  const trial = t.filter((s) => s.subStatus === 'TRIAL').length;
  const activeToday = t.filter((s) => Date.now() - s.lastSyncAt < DAY).length;
  const gmv = t.reduce((a, s) => a + s.todaySalesPaise, 0);
  const expiring = t.filter((s) => s.subStatus === 'TRIAL' && s.subEndsAt - Date.now() < 3 * DAY && s.subEndsAt > Date.now());
  const pastDue = t.filter((s) => s.subStatus === 'PAST_DUE');
  const openTickets = state.tickets.filter((x) => x.status !== 'RESOLVED');

  const planDist = state.plans.map((p) => ({ name: p.name, count: t.filter((s) => s.planCode === p.code).length }));
  const totalShops = Math.max(1, t.length);
  const colors = ['#0B4DB3', '#16A34A', '#F04B2D', '#B45309'];
  let acc = 0;
  const donut = planDist.map((d, i) => {
    const start = (acc / totalShops) * 360;
    acc += d.count;
    return `${colors[i % colors.length]} ${start}deg ${(acc / totalShops) * 360}deg`;
  });

  // Synthetic 12-week signup & revenue trend derived from tenant createdAt
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const end = Date.now() - (11 - i) * 7 * DAY;
    const signups = t.filter((s) => s.createdAt <= end && s.createdAt > end - 7 * DAY).length;
    const cumulative = t.filter((s) => s.createdAt <= end).length;
    return { label: `W${i + 1}`, signups, cumulative };
  });
  const maxCum = Math.max(1, ...weeks.map((w) => w.cumulative));

  return (
    <div className="space-y-4 sng-fade-in">
      <HqTitle title="HQ Executive Dashboard" subtitle="Platform-wide SaaS control tower · all tenants" />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sng-highlight-card p-4 min-h-[150px] flex flex-col justify-between">
          <div className="flex items-center gap-2">
            <div className="w-[34px] h-[34px] rounded-[10px] bg-[var(--sng-growth-green-soft)] text-[var(--sng-growth-green)] flex items-center justify-center"><SngTrendArrowIcon size={18} /></div>
            <span className="text-[14px] font-bold">Monthly Recurring Revenue</span>
          </div>
          <div className="text-[30px] font-bold text-[var(--sng-growth-green)] tabular-nums">{formatPaise(mrr)}</div>
          <div><SngStatusPill text="+18.4% MoM" variant="green" /></div>
        </div>
        <SngCard onClick={() => navigate('/hq/shops')} className="min-h-[150px] flex flex-col justify-between">
          <div className="flex items-center gap-2"><Store size={19} /><span className="text-[14px] font-bold">Active Shops</span></div>
          <div className="text-[30px] font-bold tabular-nums">{t.length}</div>
          <div className="text-[12.5px] text-[var(--sng-text-secondary)]">{activeToday} active today · {paying} paid · {trial} trial</div>
        </SngCard>
        <SngCard className="min-h-[150px] flex flex-col justify-between">
          <div className="flex items-center gap-2"><CreditCard size={19} /><span className="text-[14px] font-bold">Platform GMV Today</span></div>
          <div className="text-[28px] font-bold tabular-nums">{formatPaise(gmv)}</div>
          <div className="text-[12.5px] text-[var(--sng-text-secondary)]">{t.reduce((a, s) => a + s.totalBills, 0).toLocaleString('en-IN')} bills lifetime</div>
        </SngCard>
        <SngCard className="min-h-[150px] flex flex-col justify-between">
          <div className="flex items-center gap-2"><Activity size={19} /><span className="text-[14px] font-bold">Sync &amp; API Health</span></div>
          <div className="text-[28px] font-bold tabular-nums text-[var(--sng-growth-green)]">99.4%</div>
          <div className="text-[12.5px] text-[var(--sng-text-secondary)]">p95 84ms · {state.hqTenants.filter((s) => Date.now() - s.lastSyncAt > DAY && s.status === 'ACTIVE').length} stale shops</div>
        </SngCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <SngCard className="lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[15.5px] font-bold">Shop Growth (12 weeks)</div>
            <SngStatusPill text={`${weeks.reduce((a, w) => a + w.signups, 0)} new signups`} variant="blue" />
          </div>
          <div className="flex items-end gap-2 h-[150px]">
            {weeks.map((w) => (
              <div key={w.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <span className="text-[10.5px] font-bold text-[var(--sng-growth-green)]">{w.signups ? `+${w.signups}` : ''}</span>
                <div className="w-full max-w-[30px] rounded-t-md bg-[var(--sng-primary)]/85" style={{ height: `${Math.max(6, (w.cumulative / maxCum) * 100)}%` }} />
                <span className="text-[10.5px] text-[var(--sng-text-secondary)]">{w.label}</span>
              </div>
            ))}
          </div>
        </SngCard>
        <SngCard>
          <div className="text-[15.5px] font-bold mb-3">Plan Distribution</div>
          <div className="flex items-center gap-4">
            <div className="w-[110px] h-[110px] rounded-full shrink-0 relative" style={{ background: `conic-gradient(${donut.join(',')})` }}>
              <div className="absolute inset-[22px] rounded-full bg-[var(--sng-surface)] flex items-center justify-center text-[18px] font-bold">{t.length}</div>
            </div>
            <div className="space-y-2 text-[12.5px]">
              {planDist.map((d, i) => (
                <div key={d.name} className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colors[i % colors.length] }} />
                  <span className="font-semibold">{d.name}</span>
                  <span className="text-[var(--sng-text-secondary)]">{d.count}</span>
                </div>
              ))}
            </div>
          </div>
        </SngCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-3">
          <div className="text-[17px] font-bold px-0.5">Action Queue</div>
          <SngPillServiceCard title={`${expiring.length} trials expiring in 3 days`} subtitle={expiring.map((s) => s.name).join(', ') || 'None right now'} icon={<CalendarPlus size={19} />} iconTint="var(--sng-warning)" iconCircleBg="var(--sng-warning-soft)" onClick={() => navigate('/hq/shops')} />
          <SngPillServiceCard title={`${openTickets.length} open support tickets`} subtitle={openTickets[0]?.title || 'Inbox zero'} icon={<MessageSquare size={19} />} onClick={() => navigate('/hq/support')} />
          <SngPillServiceCard title={`${pastDue.length} failed payment renewals`} subtitle={pastDue.map((s) => s.name).join(', ') || 'All payments healthy'} icon={<AlertTriangle size={19} />} iconTint="var(--sng-danger)" iconCircleBg="var(--sng-danger-soft)" onClick={() => navigate('/hq/plans')} />
        </div>
        <SngCard>
          <div className="text-[15.5px] font-bold mb-2">Top Active Shops Today</div>
          <div className="divide-y divide-[var(--sng-border)]">
            {[...t].sort((a, b) => b.todaySalesPaise - a.todaySalesPaise).slice(0, 5).map((s, i) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <SngStatusPill text={`#${i + 1}`} variant={i === 0 ? 'primary' : 'blue'} />
                  <div>
                    <div className="text-[14px] font-bold">{s.name}</div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)]">{s.city} · {BUSINESS_TYPES[s.businessType].shortLabel}</div>
                  </div>
                </div>
                <span className="text-[14.5px] font-bold text-[var(--sng-growth-green)] tabular-nums">{formatPaise(s.todaySalesPaise)}</span>
              </div>
            ))}
          </div>
        </SngCard>
      </div>
    </div>
  );
};

/* ================================================================== */
/* 2. Tenants Directory & Shop Inspector                               */
/* ================================================================== */
const FEATURE_KEYS: [string, string][] = [
  ['restaurant_mode', 'Restaurant Tables & KOT'],
  ['whatsapp_bills', 'WhatsApp Share'],
  ['multi_device_sync', 'Multi-Device Sync'],
  ['csv_import', 'CSV Import'],
  ['custom_reports', 'Custom Reports'],
];

export const HqShopsPage: React.FC = () => {
  const { state, hqUpdateTenantStatus, hqExtendTrialOrPlan, hqToggleShopFeature, hqImpersonateShop } = useSng();
  const perms = useHqPerms();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [planCode, setPlanCode] = useState('');
  const [days, setDays] = useState(7);
  const [flash, setFlash] = useState<string | null>(null);

  const filters = ['ALL', 'ACTIVE', 'TRIAL', 'PAID', 'EXPIRING', 'SUSPENDED', 'RESTAURANT', 'RETAIL'];
  const list = state.hqTenants.filter((s) => {
    if (q && !`${s.name} ${s.ownerName} ${s.phone} ${s.city}`.toLowerCase().includes(q.toLowerCase())) return false;
    switch (filter) {
      case 'ACTIVE': return s.status === 'ACTIVE';
      case 'TRIAL': return s.subStatus === 'TRIAL';
      case 'PAID': return s.subStatus === 'ACTIVE';
      case 'EXPIRING': return s.subEndsAt - Date.now() < 7 * DAY;
      case 'SUSPENDED': return s.status === 'SUSPENDED';
      case 'RESTAURANT': return s.businessType === 'RESTAURANT';
      case 'RETAIL': return s.businessType !== 'RESTAURANT';
      default: return true;
    }
  });
  const shop: HqTenantShop | undefined = state.hqTenants.find((s) => s.id === inspectId);

  const notify = (m: string) => { setFlash(m); setTimeout(() => setFlash(null), 2200); };

  return (
    <div className="space-y-4 sng-fade-in">
      <HqTitle
        title="Tenants / Shops Directory"
        subtitle={`${state.hqTenants.length} registered shops`}
        action={
          <button type="button" onClick={() => downloadCsv('sng_tenants.csv', [['id', 'name', 'owner', 'phone', 'city', 'type', 'plan', 'status', 'ends'], ...state.hqTenants.map((s) => [s.id, s.name, s.ownerName, s.phone, s.city, s.businessType, s.planCode, s.subStatus, formatDateOnly(s.subEndsAt)])])} className="min-h-[42px] px-4 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Download size={15} /> Export CSV
          </button>
        }
      />
      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shop, owner, phone, city..." className="w-full h-[46px] pl-11 pr-4 rounded-full bg-[var(--sng-surface)] border border-[var(--sng-border)] text-[14.5px] outline-none focus:border-[var(--sng-primary)]" />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filters.map((f) => <SngFilterPill key={f} label={f === 'EXPIRING' ? 'Expiring Soon' : f.charAt(0) + f.slice(1).toLowerCase()} selected={filter === f} onClick={() => setFilter(f)} />)}
      </div>

      <SngCard className="!p-0 overflow-x-auto">
        <table className="w-full text-[13px] min-w-[860px]">
          <thead className="bg-[var(--sng-surface-muted)] text-left text-[var(--sng-text-secondary)]">
            <tr>
              <th className="py-3 px-4">Shop</th><th className="py-3 px-3">Plan</th><th className="py-3 px-3">Status</th>
              <th className="py-3 px-3">Expiry</th><th className="py-3 px-3">Devices</th><th className="py-3 px-3">Today</th><th className="py-3 px-3">Last Sync</th><th />
            </tr>
          </thead>
          <tbody>
            {list.map((s) => {
              const daysLeft = Math.ceil((s.subEndsAt - Date.now()) / DAY);
              return (
                <tr key={s.id} onClick={() => { setInspectId(s.id); setPlanCode(s.planCode); setReason(''); }} className="border-t border-[var(--sng-border)] hover:bg-[var(--sng-soft-blue)]/30 cursor-pointer">
                  <td className="py-3 px-4">
                    <div className="font-bold text-[14px]">{s.name}</div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)]">{s.ownerName} · {s.city}</div>
                  </td>
                  <td className="py-3 px-3">{s.planName}</td>
                  <td className="py-3 px-3">
                    <SngStatusPill text={s.status === 'SUSPENDED' ? 'SUSPENDED' : s.subStatus} variant={s.status === 'SUSPENDED' ? 'red' : s.subStatus === 'ACTIVE' ? 'green' : s.subStatus === 'TRIAL' ? 'blue' : 'amber'} />
                  </td>
                  <td className={`py-3 px-3 tabular-nums ${daysLeft <= 3 ? 'text-[var(--sng-danger)] font-bold' : ''}`}>{daysLeft > 0 ? `${daysLeft}d` : 'Expired'}</td>
                  <td className="py-3 px-3 tabular-nums">{s.deviceCount}</td>
                  <td className="py-3 px-3 tabular-nums font-bold text-[var(--sng-growth-green)]">{formatPaise(s.todaySalesPaise)}</td>
                  <td className="py-3 px-3 text-[var(--sng-text-secondary)]">{formatTimeAgo(s.lastSyncAt)}</td>
                  <td className="py-3 px-3 text-[var(--sng-primary)] font-bold">Inspect →</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </SngCard>

      {shop && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setInspectId(null)}>
          <div className="w-full max-w-[520px] h-full bg-[var(--sng-surface)] overflow-y-auto shadow-2xl sng-fade-in" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-[var(--sng-surface)] border-b border-[var(--sng-border)] px-5 py-4 flex items-center justify-between z-10">
              <div>
                <div className="text-[18px] font-bold">{shop.name}</div>
                <div className="text-[12.5px] text-[var(--sng-text-secondary)]">{shop.id}</div>
              </div>
              <button type="button" onClick={() => setInspectId(null)} className="w-10 h-10 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-4">
              {flash && <div className="rounded-xl bg-[var(--sng-success-soft)] text-[var(--sng-success)] px-3 py-2 text-[13px] font-bold">{flash} · logged to audit</div>}
              {shop.status === 'SUSPENDED' && (
                <div className="rounded-xl bg-[var(--sng-danger-soft)] text-[var(--sng-danger)] px-3 py-2 text-[13px] font-semibold">Suspended: {shop.suspensionReason}</div>
              )}
              <div className="grid grid-cols-2 gap-2.5 text-[13px]">
                {[
                  ['Owner', shop.ownerName], ['Phone', shop.phone], ['Email', shop.email], ['City', shop.city],
                  ['Type', BUSINESS_TYPES[shop.businessType].shortLabel], ['Plan', `${shop.planName} (${shop.billingCycle})`],
                  ['Expiry', formatDateOnly(shop.subEndsAt)], ['Devices', String(shop.deviceCount)],
                  ['Lifetime bills', shop.totalBills.toLocaleString('en-IN')], ['Last sync', formatTimeAgo(shop.lastSyncAt)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-[var(--sng-surface-muted)] px-3 py-2">
                    <div className="text-[11px] font-semibold text-[var(--sng-text-secondary)]">{k}</div>
                    <div className="font-semibold truncate">{v}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <label className={labelCls}>Mandatory reason note (audit)</label>
                <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Requested via WhatsApp support" />
              </div>

              {/* Plan / Trial */}
              <SngCard className="space-y-2.5">
                <div className="text-[14.5px] font-bold">Change Plan / Extend Trial</div>
                {!perms.canExtendTrial ? <NoPerm what="extend trials" /> : (
                  <>
                    <select className={inputCls} value={planCode} onChange={(e) => setPlanCode(e.target.value)} disabled={!perms.root}>
                      {state.plans.map((p) => <option key={p.code} value={p.code} className="text-[#111827]">{p.name}</option>)}
                    </select>
                    <div className="flex gap-2 flex-wrap">
                      {[7, 30, 90].filter((d) => d <= perms.maxTrialDays).map((d) => (
                        <SngFilterPill key={d} label={`+${d} days`} selected={days === d} onClick={() => setDays(d)} />
                      ))}
                      {perms.root && <input type="number" value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value)))} className="w-20 rounded-full border border-[var(--sng-border)] px-3 text-[13px] bg-[var(--sng-surface)]" />}
                    </div>
                    <button type="button" disabled={!reason.trim()} onClick={() => { hqExtendTrialOrPlan(shop.id, planCode, Math.min(days, perms.maxTrialDays), reason); notify(`Extended ${days} days on ${planCode}`); }} className="sng-primary-btn w-full text-[14px] disabled:opacity-45 cursor-pointer">
                      Apply Override
                    </button>
                  </>
                )}
              </SngCard>

              {/* Feature overrides */}
              <SngCard className="space-y-1">
                <div className="text-[14.5px] font-bold mb-1 flex items-center gap-2"><Flag size={16} /> Per-Shop Feature Overrides</div>
                {!perms.root ? <NoPerm what="override features" /> : FEATURE_KEYS.map(([k, l]) => (
                  <div key={k} className="flex items-center justify-between">
                    <span className="text-[13.5px] font-semibold">{l}</span>
                    <SngCompactSwitch checked={!!shop.featureOverrides[k]} onChange={(v) => hqToggleShopFeature(shop.id, k, v)} />
                  </div>
                ))}
              </SngCard>

              {/* Danger zone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button type="button" disabled={!perms.canImpersonate} onClick={() => { hqImpersonateShop(shop.id); navigate('/'); }} className="min-h-[46px] rounded-full bg-[#093C8C] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer">
                  <Eye size={16} /> Login As Shop (Audited)
                </button>
                <button type="button" disabled={!perms.root} onClick={() => notify('All devices logged out')} className="min-h-[46px] rounded-full border border-[var(--sng-border)] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer">
                  <LogOut size={16} /> Force Logout Devices
                </button>
                <button type="button" disabled={!perms.root} onClick={() => notify('Owner password reset link sent via SMS')} className="min-h-[46px] rounded-full border border-[var(--sng-border)] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer">
                  <KeyRound size={16} /> Reset Owner Password
                </button>
                {shop.status === 'ACTIVE' ? (
                  <button type="button" disabled={!perms.canSuspend || !reason.trim()} onClick={() => { if (confirm(`Suspend ${shop.name}? Cloud sync & web login will be blocked; Android keeps local read-only data.`)) { hqUpdateTenantStatus(shop.id, 'SUSPENDED', reason); notify('Shop suspended'); } }} className="min-h-[46px] rounded-full bg-[var(--sng-danger)] text-white text-[13.5px] font-bold disabled:opacity-40 cursor-pointer">
                    Suspend Shop
                  </button>
                ) : (
                  <button type="button" disabled={!perms.canSuspend} onClick={() => { hqUpdateTenantStatus(shop.id, 'ACTIVE', reason || 'Reactivated'); notify('Shop activated'); }} className="min-h-[46px] rounded-full bg-[var(--sng-growth-green)] text-white text-[13.5px] font-bold disabled:opacity-40 cursor-pointer">
                    Activate Shop
                  </button>
                )}
              </div>
              {!reason.trim() && <p className="text-[12px] text-[var(--sng-text-secondary)]">Reason note is required for plan overrides and suspension.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ================================================================== */
/* 3. Plans, Coupons & Payments                                        */
/* ================================================================== */
export const HqPlansPage: React.FC = () => {
  const { state, hqUpsertPlan, hqCreateCoupon } = useSng();
  const perms = useHqPerms();
  const [editing, setEditing] = useState<SubscriptionPlan | null>(null);
  const [code, setCode] = useState('');
  const [pct, setPct] = useState('20');
  const [uses, setUses] = useState('100');

  return (
    <div className="space-y-4 sng-fade-in">
      <HqTitle title="Subscriptions, Plans & Coupons" subtitle="Pricing & limits are pushed to every client via /config/bootstrap" />
      {!perms.canEditPlans && <NoPerm what="edit pricing" />}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {state.plans.map((p) => (
          <SngCard key={p.id} className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-[16px] font-bold">{p.name}</div>
              <SngStatusPill text={p.code} variant="muted" />
            </div>
            <div className="text-[28px] font-bold text-[var(--sng-growth-green)] tabular-nums">
              {formatPaise(p.priceMonthlyPaise)}<span className="text-[13px] text-[var(--sng-text-secondary)] font-semibold">/mo</span>
            </div>
            <div className="text-[12.5px] text-[var(--sng-text-secondary)]">{formatPaise(p.priceYearlyPaise)}/year</div>
            <div className="text-[13px] space-y-1">
              <div>• {p.maxDevices} devices · {p.maxStaff} staff · {p.maxItems.toLocaleString('en-IN')} items</div>
              {[['cloudSyncEnabled', 'Cloud Sync'], ['webAccessEnabled', 'Web POS Access'], ['restaurantModeEnabled', 'Restaurant & KOT'], ['whatsappBillsEnabled', 'WhatsApp Bills']].map(([k, l]) => (
                <div key={k} className={p[k as keyof SubscriptionPlan] ? '' : 'text-[var(--sng-text-secondary)] line-through'}>• {l}</div>
              ))}
            </div>
            {perms.canEditPlans && (
              <button type="button" onClick={() => setEditing({ ...p })} className="w-full min-h-[42px] rounded-full border border-[var(--sng-border)] text-[13.5px] font-semibold cursor-pointer">Edit Plan</button>
            )}
          </SngCard>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SngCard className="space-y-3">
          <div className="text-[15.5px] font-bold flex items-center gap-2"><TicketPercent size={18} /> Promo Coupons</div>
          {state.coupons.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl bg-[var(--sng-surface-muted)] px-3.5 py-2.5">
              <div>
                <div className="font-receipt font-bold text-[14px]">{c.code}</div>
                <div className="text-[12px] text-[var(--sng-text-secondary)]">{c.discountType === 'PERCENT' ? `${c.discountValue}% off` : `${formatPaise(c.discountValue)} off`} · expires {formatDateOnly(c.expiresAt)}</div>
              </div>
              <SngStatusPill text={`${c.usedCount}/${c.maxUses} used`} variant="blue" />
            </div>
          ))}
          {perms.canEditPlans && (
            <div className="flex gap-2 flex-wrap">
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CODE" className="flex-1 min-w-[110px] rounded-full border border-[var(--sng-border)] px-3.5 py-2 text-[13px] font-receipt bg-[var(--sng-surface)]" />
              <input type="number" value={pct} onChange={(e) => setPct(e.target.value)} className="w-20 rounded-full border border-[var(--sng-border)] px-3 py-2 text-[13px] bg-[var(--sng-surface)]" title="% off" />
              <input type="number" value={uses} onChange={(e) => setUses(e.target.value)} className="w-20 rounded-full border border-[var(--sng-border)] px-3 py-2 text-[13px] bg-[var(--sng-surface)]" title="Max uses" />
              <button type="button" onClick={() => { if (code.trim()) { hqCreateCoupon({ code: code.trim(), discountType: 'PERCENT', discountValue: Number(pct), maxUses: Number(uses), expiresAt: Date.now() + 30 * DAY, isActive: true }); setCode(''); } }} className="px-4 py-2 rounded-full bg-[var(--sng-primary)] text-white text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer"><Plus size={15} /> Create</button>
            </div>
          )}
        </SngCard>
        <SngCard className="space-y-2">
          <div className="text-[15.5px] font-bold">Razorpay / Cashfree Webhook Log</div>
          {state.hqTenants.slice(0, 5).map((s, i) => (
            <div key={s.id} className="flex items-center justify-between text-[13px] py-1.5 border-b border-[var(--sng-border)] last:border-0">
              <div>
                <div className="font-semibold">{s.subStatus === 'PAST_DUE' ? 'payment.failed' : 'subscription.charged'}</div>
                <div className="text-[11.5px] text-[var(--sng-text-secondary)]">{s.name} · pay_Nx{(9123 + i * 37).toString(36)}</div>
              </div>
              <SngStatusPill text={s.subStatus === 'PAST_DUE' ? 'FAILED' : 'OK'} variant={s.subStatus === 'PAST_DUE' ? 'red' : 'green'} />
            </div>
          ))}
        </SngCard>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[460px] rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between"><h3 className="text-[18px] font-bold">Edit {editing.name}</h3><button type="button" onClick={() => setEditing(null)}><X size={18} /></button></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>Monthly ₹</label><input type="number" className={inputCls} value={editing.priceMonthlyPaise / 100} onChange={(e) => setEditing({ ...editing, priceMonthlyPaise: rupeesToPaise(e.target.value) })} /></div>
              <div><label className={labelCls}>Yearly ₹</label><input type="number" className={inputCls} value={editing.priceYearlyPaise / 100} onChange={(e) => setEditing({ ...editing, priceYearlyPaise: rupeesToPaise(e.target.value) })} /></div>
              <div><label className={labelCls}>Max devices</label><input type="number" className={inputCls} value={editing.maxDevices} onChange={(e) => setEditing({ ...editing, maxDevices: Number(e.target.value) })} /></div>
              <div><label className={labelCls}>Max staff</label><input type="number" className={inputCls} value={editing.maxStaff} onChange={(e) => setEditing({ ...editing, maxStaff: Number(e.target.value) })} /></div>
            </div>
            {(['cloudSyncEnabled', 'webAccessEnabled', 'restaurantModeEnabled', 'whatsappBillsEnabled'] as const).map((k) => (
              <div key={k} className="flex items-center justify-between rounded-xl bg-[var(--sng-surface-muted)] px-3.5">
                <span className="text-[13.5px] font-semibold">{k.replace('Enabled', '').replace(/([A-Z])/g, ' $1')}</span>
                <SngCompactSwitch checked={editing[k]} onChange={(v) => setEditing({ ...editing, [k]: v })} />
              </div>
            ))}
            <button type="button" onClick={() => { hqUpsertPlan(editing); setEditing(null); }} className="sng-primary-btn w-full cursor-pointer">Save Plan</button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ================================================================== */
/* 4. Remote Feature Flags & App Version Control                       */
/* ================================================================== */
export const HqControlsPage: React.FC = () => {
  const { state, hqUpdateGlobalConfig } = useSng();
  const perms = useHqPerms();
  const [cfg, setCfg] = useState(state.globalConfig);
  const [confirmPw, setConfirmPw] = useState('');
  const [saved, setSaved] = useState(false);
  const dirtyMaint = cfg.maintenanceEnabled !== state.globalConfig.maintenanceEnabled;

  const save = () => {
    if (dirtyMaint && confirmPw.length < 6) return;
    hqUpdateGlobalConfig(cfg);
    setConfirmPw('');
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-4 sng-fade-in">
      <HqTitle title="Feature Flags & APK Version Gate" subtitle="Served to Android & Web via GET /api/v1/config/bootstrap" action={saved ? <SngStatusPill text="Published & audited" variant="green" /> : undefined} />
      {!perms.canFlags && <NoPerm what="change global controls" />}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SngCard className="space-y-3">
          <div className="text-[15.5px] font-bold flex items-center gap-2"><Smartphone size={18} /> Android App Version Manager</div>
          <div className="grid grid-cols-3 gap-2.5">
            <div><label className={labelCls}>Latest code</label><input type="number" disabled={!perms.canFlags} className={inputCls} value={cfg.latestVersionCode} onChange={(e) => setCfg({ ...cfg, latestVersionCode: Number(e.target.value) })} /></div>
            <div><label className={labelCls}>Latest name</label><input disabled={!perms.canFlags} className={inputCls} value={cfg.latestVersionName} onChange={(e) => setCfg({ ...cfg, latestVersionName: e.target.value })} /></div>
            <div><label className={labelCls}>Min supported</label><input type="number" disabled={!perms.canFlags} className={inputCls} value={cfg.minSupportedVersionCode} onChange={(e) => setCfg({ ...cfg, minSupportedVersionCode: Number(e.target.value) })} /></div>
          </div>
          <div><label className={labelCls}>Release notes</label><textarea rows={2} disabled={!perms.canFlags} className={inputCls} value={cfg.releaseNotes} onChange={(e) => setCfg({ ...cfg, releaseNotes: e.target.value })} /></div>
          <div className="rounded-xl bg-[var(--sng-soft-blue)] px-3.5 py-2.5 text-[12.5px] text-[var(--sng-deep-hero)]">
            APKs below <strong>v{cfg.minSupportedVersionCode}</strong> see a hard “Update Required” modal; below <strong>v{cfg.latestVersionCode}</strong> see a soft “Update Available” banner.
          </div>
        </SngCard>

        <SngCard className="space-y-3">
          <div className="text-[15.5px] font-bold flex items-center gap-2"><AlertTriangle size={18} /> Global Maintenance Mode</div>
          <div className="flex items-center justify-between rounded-xl bg-[var(--sng-surface-muted)] px-3.5">
            <span className="text-[14px] font-semibold">Maintenance banner + API pause</span>
            <SngCompactSwitch disabled={!perms.canFlags} checked={cfg.maintenanceEnabled} onChange={(v) => setCfg({ ...cfg, maintenanceEnabled: v })} />
          </div>
          <textarea rows={2} disabled={!perms.canFlags} className={inputCls} value={cfg.maintenanceBanner} onChange={(e) => setCfg({ ...cfg, maintenanceBanner: e.target.value })} />
          <p className="text-[12px] text-[var(--sng-text-secondary)]">Android continues offline billing; changes queue in Room until the API resumes.</p>
          {dirtyMaint && (
            <div className="rounded-xl bg-[var(--sng-danger-soft)] p-3 space-y-2">
              <div className="text-[12.5px] font-bold text-[var(--sng-danger)]">High-risk action · re-verify password + 2FA</div>
              <input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} placeholder="Password / TOTP (min 6 chars)" className="w-full rounded-xl border border-red-200 px-3 py-2 text-[13px] bg-white text-[#111827]" />
            </div>
          )}
        </SngCard>
      </div>

      <SngCard className="space-y-3">
        <div className="text-[15.5px] font-bold flex items-center gap-2"><Flag size={18} /> Gradual Rollouts & Kill Switches</div>
        {Object.entries(cfg.featureRollouts).map(([k, v]) => (
          <div key={k} className="flex items-center gap-4">
            <span className="w-48 text-[13.5px] font-semibold font-receipt truncate">{k}</span>
            <input type="range" min={0} max={100} step={5} disabled={!perms.canFlags} value={v} onChange={(e) => setCfg({ ...cfg, featureRollouts: { ...cfg.featureRollouts, [k]: Number(e.target.value) } })} className="flex-1 accent-[var(--sng-primary)]" />
            <span className="w-12 text-right text-[13.5px] font-bold tabular-nums">{v}%</span>
            <button type="button" disabled={!perms.canFlags} onClick={() => setCfg({ ...cfg, featureRollouts: { ...cfg.featureRollouts, [k]: 0 } })} className="px-3 py-1 rounded-full bg-[var(--sng-danger-soft)] text-[var(--sng-danger)] text-[11.5px] font-bold disabled:opacity-40 cursor-pointer">Kill</button>
          </div>
        ))}
      </SngCard>

      <button type="button" disabled={!perms.canFlags || (dirtyMaint && confirmPw.length < 6)} onClick={save} className="sng-primary-btn px-8 disabled:opacity-45 cursor-pointer">Publish Config</button>
    </div>
  );
};

/* ================================================================== */
/* 5. Support Tickets & Feedback Inbox                                 */
/* ================================================================== */
const CANNED = [
  'Namaste! Please disable battery optimisation for SNG POS in Android Settings → Apps and update to the latest APK.',
  'Your GSTR-1 HSN summary is available in the Web POS → Reports → GST Report → CSV.',
  'Thank you for the feedback! We have shared it with our product team.',
];

export const HqSupportPage: React.FC = () => {
  const { state, hqUpdateTicketStatus } = useSng();
  const perms = useHqPerms();
  const [filter, setFilter] = useState<'ALL' | FeedbackTicket['status']>('ALL');
  const [activeId, setActiveId] = useState<string | null>(state.tickets[0]?.id || null);
  const active = state.tickets.find((t) => t.id === activeId);
  const [notes, setNotes] = useState(active?.internalNotes || '');
  const [reply, setReply] = useState('');
  const list = state.tickets.filter((t) => filter === 'ALL' || t.status === filter);

  return (
    <div className="space-y-4 sng-fade-in">
      <HqTitle title="Support & Feedback Inbox" subtitle="Tickets from Android HelpScreen & FeedbackScreen" />
      <div className="flex gap-2 overflow-x-auto">
        {(['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((f) => <SngFilterPill key={f} label={`${f.replace('_', ' ')} (${f === 'ALL' ? state.tickets.length : state.tickets.filter((t) => t.status === f).length})`} selected={filter === f} onClick={() => setFilter(f)} />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
        <div className="lg:col-span-2 space-y-2.5">
          {list.map((t) => (
            <SngCard key={t.id} onClick={() => { setActiveId(t.id); setNotes(t.internalNotes); setReply(''); }} className={`!p-3.5 ${t.id === activeId ? '!border-[var(--sng-primary)] ring-2 ring-[var(--sng-primary)]/15' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <SngStatusPill text={t.category} variant={t.category === 'ISSUE' ? 'red' : 'blue'} />
                <span className="text-[11.5px] text-[var(--sng-text-secondary)]">{formatTimeAgo(t.createdAt)}</span>
              </div>
              <div className="text-[14px] font-bold mt-1.5 line-clamp-2">{t.title}</div>
              <div className="text-[12px] text-[var(--sng-text-secondary)]">{t.shopName} · v{t.appVersion}</div>
            </SngCard>
          ))}
        </div>
        {active && (
          <SngCard className="lg:col-span-3 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[17px] font-bold">{active.title}</div>
                <div className="text-[12.5px] text-[var(--sng-text-secondary)]">{active.shopName} · {active.ownerPhone} · {active.deviceInfo} · App {active.appVersion}</div>
              </div>
              <SngStatusPill text={active.status} variant={active.status === 'RESOLVED' ? 'green' : active.status === 'OPEN' ? 'red' : 'amber'} />
            </div>
            <div className="rounded-xl bg-[var(--sng-surface-muted)] p-3.5 text-[14px]">{active.description}</div>
            <div>
              <label className={labelCls}>Internal Founder notes</label>
              <textarea rows={2} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={!perms.canSupport} />
            </div>
            <div>
              <label className={labelCls}>Canned responses</label>
              <div className="flex flex-col gap-1.5 mt-1">
                {CANNED.map((c, i) => (
                  <button key={i} type="button" onClick={() => setReply(c)} className="text-left text-[12.5px] px-3 py-2 rounded-xl border border-[var(--sng-border)] hover:bg-[var(--sng-soft-blue)]/40 cursor-pointer line-clamp-1">{c}</button>
                ))}
              </div>
              <textarea rows={3} className={inputCls} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply to shop owner..." />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => window.open(`https://wa.me/${active.ownerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(reply || `Hi from SNG Support regarding: ${active.title}`)}`, '_blank')} className="px-4 min-h-[42px] rounded-full bg-[#16A34A] text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <MessageSquare size={15} /> WhatsApp Reply
              </button>
              {(['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((st) => (
                <button key={st} type="button" disabled={!perms.canSupport} onClick={() => hqUpdateTicketStatus(active.id, st, notes)} className={`px-4 min-h-[42px] rounded-full text-[13px] font-bold border disabled:opacity-40 cursor-pointer ${active.status === st ? 'bg-[var(--sng-primary)] text-white border-[var(--sng-primary)]' : 'border-[var(--sng-border)]'}`}>
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </SngCard>
        )}
      </div>
    </div>
  );
};

/* ================================================================== */
/* 6. Broadcast Announcements                                          */
/* ================================================================== */
export const HqBroadcastsPage: React.FC = () => {
  const { state, hqCreateBroadcast, hqToggleBroadcast } = useSng();
  const perms = useHqPerms();
  const [form, setForm] = useState<Omit<BroadcastNotice, 'id'>>({ title: '', message: '', targetSegment: 'ALL', ctaLabel: '', ctaUrl: '', startsAt: Date.now(), endsAt: Date.now() + 7 * DAY, isActive: true });
  const reach = (seg: BroadcastNotice['targetSegment']) =>
    state.hqTenants.filter((s) => seg === 'ALL' || (seg === 'TRIAL' && s.subStatus === 'TRIAL') || (seg === 'PAID' && s.subStatus === 'ACTIVE') || (seg === 'RESTAURANT' && s.businessType === 'RESTAURANT')).length;

  return (
    <div className="space-y-4 sng-fade-in">
      <HqTitle title="Broadcast Announcements" subtitle="In-app banners for Android & Merchant Web" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <SngCard className="space-y-3">
          <div className="text-[15.5px] font-bold flex items-center gap-2"><Megaphone size={18} /> New Broadcast</div>
          {!perms.root && <NoPerm what="publish broadcasts" />}
          <input className={inputCls} placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <textarea rows={3} className={inputCls} placeholder="Message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'TRIAL', 'PAID', 'RESTAURANT'] as const).map((s) => <SngFilterPill key={s} label={`${s} (${reach(s)})`} selected={form.targetSegment === s} onClick={() => setForm({ ...form, targetSegment: s })} />)}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input className={inputCls} placeholder="CTA label" value={form.ctaLabel} onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })} />
            <input className={inputCls} placeholder="CTA URL" value={form.ctaUrl} onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })} />
          </div>
          <div><label className={labelCls}>Auto-expire after (days)</label><input type="number" className={inputCls} value={Math.round((form.endsAt - form.startsAt) / DAY)} onChange={(e) => setForm({ ...form, endsAt: form.startsAt + Number(e.target.value) * DAY })} /></div>
          {form.title && (
            <div className="rounded-xl bg-[var(--sng-soft-blue)] border border-[var(--sng-highlight-border)] px-3.5 py-2.5 text-[12.5px] text-[var(--sng-deep-hero)]">
              <strong>{form.title}:</strong> {form.message} {form.ctaLabel && <span className="font-bold text-[var(--sng-primary)]">· {form.ctaLabel} →</span>}
            </div>
          )}
          <button type="button" disabled={!perms.root || !form.title.trim()} onClick={() => { hqCreateBroadcast({ ...form, startsAt: Date.now() }); setForm({ ...form, title: '', message: '', ctaLabel: '', ctaUrl: '' }); }} className="sng-primary-btn w-full disabled:opacity-45 cursor-pointer">Publish to {reach(form.targetSegment)} shops</button>
        </SngCard>
        <div className="space-y-3">
          {state.broadcasts.map((b) => (
            <SngCard key={b.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[15px] font-bold">{b.title}</div>
                <SngCompactSwitch checked={b.isActive} onChange={() => hqToggleBroadcast(b.id)} disabled={!perms.root} />
              </div>
              <div className="text-[13px] text-[var(--sng-text-secondary)]">{b.message}</div>
              <div className="flex gap-1.5 flex-wrap">
                <SngStatusPill text={b.targetSegment} variant="blue" />
                <SngStatusPill text={`Until ${formatDateOnly(b.endsAt)}`} variant="muted" />
                {b.ctaLabel && <SngStatusPill text={b.ctaLabel} variant="muted" />}
              </div>
            </SngCard>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ================================================================== */
/* 7. Founder Team & Immutable Audit Log                               */
/* ================================================================== */
export const HqTeamPage: React.FC = () => {
  const { state, currentHqAdmin, switchHqAdmin } = useSng();
  const [q, setQ] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const logs = state.platformAuditLogs.filter((l) => !q || `${l.adminName} ${l.action} ${l.targetShopName || ''}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-4 sng-fade-in">
      <HqTitle title="Founder Team & Global Audit Log" subtitle="Immutable record of every HQ action · visible to both Founders" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {state.platformAdmins.map((a) => (
          <SngCard key={a.id} className={`space-y-2 ${a.id === currentHqAdmin.id ? '!border-[#093C8C] ring-2 ring-[#093C8C]/15' : ''}`}>
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-full font-bold flex items-center justify-center ${a.role === 'FOUNDER' || a.role === 'CO_FOUNDER' ? 'bg-[#093C8C] text-white' : 'bg-[var(--sng-soft-blue)] text-[var(--sng-primary)]'}`}>{a.name.slice(0, 2).toUpperCase()}</div>
              <div className="min-w-0">
                <div className="text-[14.5px] font-bold truncate">{a.name}</div>
                <div className="text-[12px] text-[var(--sng-text-secondary)] truncate">{a.email}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <SngStatusPill text={a.role.replace('_', '-')} variant={a.role === 'FOUNDER' || a.role === 'CO_FOUNDER' ? 'primary' : 'blue'} />
              <SngStatusPill text={a.totpEnabled ? '2FA ON' : '2FA OFF'} variant={a.totpEnabled ? 'green' : 'red'} />
            </div>
            <div className="text-[11.5px] text-[var(--sng-text-secondary)]">Last login {formatTimeAgo(a.lastLoginAt)}</div>
            {a.id !== currentHqAdmin.id && (
              <button type="button" onClick={() => switchHqAdmin(a.id)} className="w-full py-1.5 rounded-full border border-[var(--sng-border)] text-[12px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1">
                <Users size={13} /> Preview as this role
              </button>
            )}
          </SngCard>
        ))}
      </div>

      <SngCard>
        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <div className="text-[15.5px] font-bold flex items-center gap-2"><ShieldCheck size={18} /> Platform Audit Log ({state.platformAuditLogs.length})</div>
          <div className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Who extended / impersonated / toggled…" className="rounded-full border border-[var(--sng-border)] px-4 py-2 text-[13px] bg-[var(--sng-surface)] w-64" />
            <button type="button" onClick={() => downloadCsv('platform_audit.csv', [['time', 'admin', 'role', 'action', 'shop', 'before', 'after', 'ip'], ...state.platformAuditLogs.map((l) => [new Date(l.createdAt).toISOString(), l.adminName, l.adminRole, l.action, l.targetShopName || '', l.beforeJson || '', l.afterJson || '', l.ipAddress])])} className="w-10 h-10 rounded-full border border-[var(--sng-border)] flex items-center justify-center cursor-pointer"><Download size={16} /></button>
          </div>
        </div>
        <div className="divide-y divide-[var(--sng-border)]">
          {logs.map((l) => (
            <div key={l.id} className="py-2.5 text-[13px] cursor-pointer" onClick={() => setExpanded(expanded === l.id ? null : l.id)}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <SngStatusPill text={l.action} variant={l.action.includes('SUSPEND') || l.action.includes('IMPERSON') ? 'red' : 'blue'} />
                    <span className="font-semibold">{l.adminName}</span>
                    <span className="text-[var(--sng-text-secondary)]">({l.adminRole})</span>
                  </div>
                  <div className="text-[12.5px] text-[var(--sng-text-secondary)] mt-0.5">{l.targetShopName || 'Platform-wide'} · IP {l.ipAddress}</div>
                </div>
                <span className="text-[11.5px] text-[var(--sng-text-secondary)] shrink-0">{formatDateTime(l.createdAt)}</span>
              </div>
              {expanded === l.id && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                  <pre className="rounded-xl bg-[var(--sng-danger-soft)]/60 p-2.5 text-[11px] font-receipt whitespace-pre-wrap break-all">before: {l.beforeJson || 'null'}</pre>
                  <pre className="rounded-xl bg-[var(--sng-success-soft)]/60 p-2.5 text-[11px] font-receipt whitespace-pre-wrap break-all">after: {l.afterJson || 'null'}</pre>
                </div>
              )}
            </div>
          ))}
        </div>
      </SngCard>
    </div>
  );
};
