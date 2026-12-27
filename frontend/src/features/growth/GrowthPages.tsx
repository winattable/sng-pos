import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Sparkles,
  Download,
  MessageSquare,
  Crown,
  Laptop,
  Plus,
  Share2,
  Copy,
  HelpCircle,
  Check,
  Send,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID, baseMeta } from '../../db/database';
import {
  PLAN_LIST,
  buildPlanWhatsAppUrl,
  loadReferralRewards,
  recordReferralConversion,
  useSubscription,
  type PlanTier,
  type ReferralRewardRecord,
} from '../../domain/subscription';
import { formatDateTime } from '../../domain/money';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  HighlightCard,
  Input,
  Modal,
  PageHeader,
  Panel,
  Select,
} from '../../components/ui';

// ─── 1. FESTIVAL GREETINGS (/greetings) ──────────────────────────────────────

const FESTIVALS = [
  { name: 'Diwali', title: 'Happy Diwali!', body: 'Wishing you and your family a bright, prosperous, and joyful Diwali.' },
  { name: 'Holi', title: 'Happy Holi!', body: 'May your life be filled with vibrant colours of happiness and success.' },
  { name: 'Ganesh Chaturthi', title: 'Ganpati Bappa Morya!', body: 'Wishing you wisdom, good health, and prosperity on Ganesh Chaturthi.' },
  { name: 'Eid Mubarak', title: 'Eid Mubarak!', body: 'May this special day bring peace, happiness, and blessings to your home.' },
  { name: 'New Year', title: 'Happy New Year!', body: 'Thank you for shopping with us. Wishing you a wonderful year ahead!' },
];

export function GreetingsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const [festIdx, setFestIdx] = useState(0);
  const [customMsg, setCustomMsg] = useState(FESTIVALS[0].body);

  const fest = FESTIVALS[festIdx];

  const shareWhatsApp = () => {
    const text = encodeURIComponent(
      `${fest.title}\n${customMsg}\n\n— ${shop?.name || 'SNG POS'}${shop?.phone ? `\nPh: ${shop.phone}` : ''}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const downloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 900, 540);
    grad.addColorStop(0, '#DCEAFF');
    grad.addColorStop(1, '#EEF5FF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 540);
    ctx.fillStyle = '#1560E0';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fest.title, 450, 170);
    ctx.fillStyle = '#111827';
    ctx.font = '24px sans-serif';
    ctx.fillText(customMsg.slice(0, 72), 450, 260);
    ctx.fillStyle = '#149E4B';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(shop?.name || 'SNG POS', 450, 390);
    if (shop?.phone) {
      ctx.fillStyle = '#5F6B7A';
      ctx.font = '20px sans-serif';
      ctx.fillText(`Ph: ${shop.phone}`, 450, 435);
    }
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `sng_greeting_${fest.name.toLowerCase().replace(/\s+/g, '_')}.png`;
    a.click();
    pushToast({ message: 'Greeting card downloaded as PNG.' });
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader title="Festival Greetings" subtitle="Create and share branded greeting cards with your customers." />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Panel className="p-5 space-y-4">
          <Select
            label="Select Occasion"
            value={String(festIdx)}
            onChange={(e) => {
              const idx = Number(e.target.value);
              setFestIdx(idx);
              setCustomMsg(FESTIVALS[idx].body);
            }}
          >
            {FESTIVALS.map((f, i) => (
              <option key={f.name} value={i}>
                {f.name}
              </option>
            ))}
          </Select>
          <div className="flex flex-col gap-1.5">
            <label className="text-[12.5px] font-semibold text-[var(--text-secondary)]">Message</label>
            <textarea
              rows={4}
              value={customMsg}
              onChange={(e) => setCustomMsg(e.target.value)}
              className="p-3 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[14px] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={downloadPng}>
              <Download size={15} /> Download PNG
            </Button>
            <Button variant="primary" onClick={shareWhatsApp}>
              <MessageSquare size={15} /> Share WhatsApp
            </Button>
          </div>
        </Panel>

        <HighlightCard className="p-6 flex flex-col items-center justify-center text-center min-h-[260px]">
          <Sparkles size={26} className="text-[var(--primary)] mb-2" />
          <div className="font-display text-[26px] font-bold text-[var(--primary)]">{fest.title}</div>
          <p className="text-[14px] text-[var(--text-primary)] mt-2 max-w-xs">{customMsg}</p>
          <div className="mt-5 pt-3 border-t border-[var(--highlight-border)] w-full">
            <div className="font-display font-bold text-[16px] text-[var(--growth-green)]">
              {shop?.name || 'SNG POS'}
            </div>
            {shop?.phone && <div className="text-[12.5px] text-[var(--text-secondary)]">{shop.phone}</div>}
          </div>
        </HighlightCard>
      </div>
    </div>
  );
}

// ─── 2. PLAN & SUBSCRIPTION (/premium) ───────────────────────────────────────

export function PlanSubscriptionPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const { sub, expired, daysRemaining, entitlements, selectPlan } = useSubscription();

  const handleBuyPlan = (tier: PlanTier, isRenewal = false) => {
    const url = buildPlanWhatsAppUrl({
      plan: tier,
      shopName: shop?.name,
      isRenewal,
      durationYears: 1,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Plan & Subscription"
        subtitle="Yearly subscription plans — each tier strictly unlocks only its included features."
      />

      {/* Active Subscription Status Card */}
      <HighlightCard className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-display text-[18px] font-bold text-[var(--text-primary)]">
              Current Plan: {entitlements.name}
            </span>
            <Badge tone={expired ? 'danger' : daysRemaining <= 15 ? 'warning' : 'positive'}>
              {expired ? 'Expired' : `Active · ${daysRemaining} days left`}
            </Badge>
          </div>
          <div className="text-[13px] text-[var(--text-secondary)] mt-1 tabular-nums">
            Started: <strong>{formatDateTime(sub.startedAt)}</strong> · Expires:{' '}
            <strong>{formatDateTime(sub.expiresAt)}</strong> (1-Year Yearly Model)
          </div>
        </div>
        <Button
          variant="primary"
          onClick={() => handleBuyPlan(sub.plan, true)}
          data-testid="renew_plan_whatsapp_btn"
        >
          <MessageSquare size={15} /> Renew on WhatsApp (+91 73856 29784)
        </Button>
      </HighlightCard>

      {/* Plan Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLAN_LIST.map((p) => {
          const isCurrent = sub.plan === p.tier && !expired;
          const isGold = p.tier === 'GOLD';
          const Card = isGold ? HighlightCard : Panel;
          return (
            <Card
              key={p.tier}
              className={`p-6 flex flex-col justify-between gap-5 ${
                isCurrent ? 'ring-2 ring-[var(--primary)]' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[19px] font-bold">{p.name}</span>
                  {isCurrent ? (
                    <Badge tone="positive">Current Plan</Badge>
                  ) : isGold ? (
                    <Badge tone="accent">
                      <Crown size={12} /> Full Suite
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-2 font-display text-[26px] font-bold text-[var(--growth-green)] tabular-nums">
                  {p.priceRange}
                </div>
                <div className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">{p.renewalLabel}</div>

                <ul className="mt-4 space-y-2 text-[13.5px]">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check size={15} className="text-[var(--primary)] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
                <Button
                  variant="primary"
                  className="w-full"
                  data-testid={`buy_plan_${p.tier.toLowerCase()}_btn`}
                  onClick={() => handleBuyPlan(p.tier, isCurrent)}
                >
                  <MessageSquare size={15} /> {isCurrent ? `Renew ${p.name}` : `Pay / Buy ${p.name}`}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  data-testid={`select_plan_${p.tier.toLowerCase()}_btn`}
                  disabled={isCurrent}
                  onClick={() => {
                    selectPlan(p.tier, 1);
                    pushToast({
                      message: `Switched to ${p.name} (1-Year active). Only ${p.name} features are now visible.`,
                    });
                  }}
                >
                  {isCurrent ? 'Active on This Device' : `Switch to ${p.name} (1-Year)`}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ─── 3. ACTIVE DEVICES (/devices) ────────────────────────────────────────────

export function ActiveDevicesPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const devices = useLiveQuery(() => db.devices.toArray()) || [];
  const { entitlements } = useSubscription();

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [prefix, setPrefix] = useState('DEV2');

  const addDevice = async () => {
    if (!name.trim()) return;
    if (devices.length >= entitlements.maxDevices) {
      pushToast({
        message: `${entitlements.name} supports up to ${entitlements.maxDevices} device(s). Upgrade to Gold Plan for unlimited devices.`,
        tone: 'warning',
      });
      return;
    }
    await db.devices.add({
      ...baseMeta(),
      name: name.trim(),
      billPrefix: prefix.trim().toUpperCase() || 'DEV',
      lastBillSequence: 0,
      isCurrent: false,
    });
    setName('');
    setAddOpen(false);
    pushToast({ message: 'Linked counter device added.' });
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader
        title="Active Devices"
        subtitle="Manage linked billing counters, bill prefixes, and sequential invoice numbers."
        actions={
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus size={15} /> Link Device
          </Button>
        }
      />
      <Panel className="overflow-hidden">
        <table className="sng-table">
          <thead>
            <tr>
              <th>Counter Name</th>
              <th>Bill Prefix</th>
              <th className="text-right">Last Invoice Seq</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((d) => (
              <tr key={d.id}>
                <td className="font-semibold flex items-center gap-2">
                  <Laptop size={16} className="text-[var(--primary)]" />
                  {d.name}
                </td>
                <td className="font-mono-code text-[13px]">{d.billPrefix}</td>
                <td className="text-right tabular-nums font-bold">{d.lastBillSequence}</td>
                <td>
                  <Badge tone={d.isCurrent ? 'positive' : 'neutral'}>
                    {d.isCurrent ? 'This Device' : 'Linked'}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Link Billing Counter"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={addDevice}>Save Device</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Input label="Counter Name *" placeholder="e.g. Counter 2" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <Input label="Bill Prefix" placeholder="DEV2" value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} className="font-mono-code" />
        </div>
      </Modal>
    </div>
  );
}

// ─── 4. REFERRALS (/referrals) ───────────────────────────────────────────────

export function ReferralsPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const { sub, daysRemaining } = useSubscription();

  const [rewards, setRewards] = useState<ReferralRewardRecord[]>(() => loadReferralRewards());
  const [friendName, setFriendName] = useState('');
  const [friendPlan, setFriendPlan] = useState<PlanTier>('SILVER');

  const code = `SNG-${(shop?.name || 'SHOP').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'POS'}26`;
  const link = `${window.location.origin}/?ref=${code}`;

  const handleClaimReferral = () => {
    if (!friendName.trim()) {
      pushToast({ message: "Enter your referred friend's name or shop name.", tone: 'warning' });
      return;
    }
    const res = recordReferralConversion({ friendName, planBought: friendPlan });
    setRewards(loadReferralRewards());
    setFriendName('');
    pushToast({
      message: `+1 Free Month (+30 days) added to your subscription for referring ${res.reward.friendName}!`,
    });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader
        title="Referrals — Get 1 Month Free"
        subtitle="Refer 1 shopkeeper using your code. When they buy ANY plan (Basic, Silver, or Gold), you get +1 Month FREE!"
      />

      <HighlightCard className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-display text-[18px] font-bold">Your Referral Code</div>
          <Badge tone="positive">
            {rewards.length} Free {rewards.length === 1 ? 'Month' : 'Months'} Earned · {daysRemaining}d left
          </Badge>
        </div>
        <div className="font-mono-code text-[26px] font-bold text-[var(--primary)]">{code}</div>
        <div className="text-[13px] text-[var(--text-secondary)]">
          Reward rule: <strong>1 Referred Buyer (any plan) = +1 Month FREE (+30 days)</strong> added directly to your subscription expiry ({formatDateTime(sub.expiresAt)}).
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={() => {
              navigator.clipboard?.writeText(code);
              pushToast({ message: `Referral code ${code} copied.` });
            }}
          >
            <Copy size={15} /> Copy Code
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              window.open(
                `https://wa.me/?text=${encodeURIComponent(
                  `Try SNG POS for fast offline billing, GST & barcodes! Use my referral code ${code} when you buy any plan: ${link}`
                )}`,
                '_blank',
                'noopener,noreferrer'
              )
            }
          >
            <Share2 size={15} /> Share on WhatsApp
          </Button>
        </div>
      </HighlightCard>

      {/* Record Successful Referral (+1 Month Free) */}
      <Panel className="p-6 space-y-4">
        <div>
          <div className="font-display text-[16px] font-bold">Add Referred Shopkeeper (+1 Month Free)</div>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
            Once your referred friend buys any SNG POS plan, log it here to immediately extend your subscription by 1 free month.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Friend's Name / Shop *"
            placeholder="e.g. Sharma Menswear"
            value={friendName}
            onChange={(e) => setFriendName(e.target.value)}
          />
          <Select
            label="Plan Purchased"
            value={friendPlan}
            onChange={(e) => setFriendPlan(e.target.value as PlanTier)}
          >
            <option value="BASIC">Basic Plan</option>
            <option value="SILVER">Silver Plan</option>
            <option value="GOLD">Gold Plan</option>
          </Select>
        </div>
        <Button variant="primary" onClick={handleClaimReferral} data-testid="claim_referral_btn">
          <Plus size={15} /> Claim +1 Month Free
        </Button>
      </Panel>

      {rewards.length > 0 && (
        <Panel className="overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--border-subtle)] font-display text-[15px] font-bold">
            Referral Rewards History ({rewards.length})
          </div>
          <table className="sng-table">
            <thead>
              <tr>
                <th>Friend / Shop</th>
                <th>Plan Bought</th>
                <th>Date</th>
                <th className="text-right">Reward</th>
              </tr>
            </thead>
            <tbody>
              {rewards.map((r) => (
                <tr key={r.id}>
                  <td className="font-semibold">{r.friendName}</td>
                  <td><Badge tone="accent">{r.planBought}</Badge></td>
                  <td className="tabular-nums text-[var(--text-secondary)]">{formatDateTime(r.createdAt)}</td>
                  <td className="text-right font-bold text-[var(--growth-green)]">+1 Month Free</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}

// ─── 5. HELP & SUPPORT (/help) ───────────────────────────────────────────────

export function HelpSupportPage() {
  const faqs = [
    { q: 'Does SNG POS work without internet?', a: 'Yes. All 80 tables and saved barcodes are stored locally in IndexedDB (Dexie.js), so billing, stock, and printing work 100% offline.' },
    { q: 'How do I print barcodes on 50×25mm rolls or A4 sheets?', a: 'Open Barcodes (shortcut B), create or pick a label, click Print, choose your sticker roll or A4 3×8 (24 labels/page), and press Print / Save PDF.' },
    { q: 'Where do I configure Loyalty Points and Auto Discounts?', a: 'Open Settings → Loyalty & Discounts in the left sidebar. Changes apply immediately on the New Bill counter.' },
    { q: 'What are the global keyboard shortcuts?', a: 'Ctrl/Cmd+K (Command Palette), N (New Bill), B (Barcodes), C (Customers), S (Suppliers), / (Focus Search), F2 (Edit Cart Qty), F9 (Checkout).' },
  ];

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader title="Help & Support" subtitle="Quick answers and keyboard shortcuts for daily counter speed." />
      <Panel className="divide-y divide-[var(--border-subtle)]">
        {faqs.map((f) => (
          <div key={f.q} className="p-5 space-y-1">
            <div className="font-display text-[15.5px] font-bold flex items-center gap-2">
              <HelpCircle size={16} className="text-[var(--primary)] shrink-0" />
              {f.q}
            </div>
            <p className="text-[13.5px] text-[var(--text-secondary)] pl-6">{f.a}</p>
          </div>
        ))}
      </Panel>
    </div>
  );
}

// ─── 6. FEEDBACK (/feedback) ─────────────────────────────────────────────────

export function FeedbackPage() {
  const pushToast = useUiStore((s) => s.pushToast);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  const tickets = useLiveQuery(() => db.feedback_tickets.orderBy('createdAt').reverse().toArray()) || [];

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const submit = async () => {
    if (!subject.trim() || !message.trim()) return;
    await db.feedback_tickets.add({
      ...baseMeta(),
      subject: subject.trim(),
      message: message.trim(),
      contactPhone: shop?.phone || '',
      status: 'SAVED_LOCALLY',
    });
    setSubject('');
    setMessage('');
    pushToast({ message: 'Saved feedback ticket.' });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Send Feedback" subtitle="Share feature requests or report issues directly from your counter." />
      <Panel className="p-6 space-y-4">
        <Input label="Subject *" placeholder="e.g. Thermal printer shortcut" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <div className="flex flex-col gap-1.5">
          <label className="text-[12.5px] font-semibold text-[var(--text-secondary)]">Message *</label>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="p-3 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[14px] focus:border-[var(--primary)] focus:outline-none"
          />
        </div>
        <Button variant="primary" size="lg" onClick={submit}>
          <Send size={15} /> Submit Feedback
        </Button>
      </Panel>

      {tickets.length > 0 && (
        <Panel className="overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--border-subtle)] font-display font-bold text-[14.5px]">
            Saved Tickets ({tickets.length})
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {tickets.map((t) => (
              <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[14px]">{t.subject}</div>
                  <div className="text-[12.5px] text-[var(--text-secondary)]">{t.message}</div>
                </div>
                <span className="text-[11.5px] text-[var(--text-secondary)] whitespace-nowrap">
                  {formatDateTime(t.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
