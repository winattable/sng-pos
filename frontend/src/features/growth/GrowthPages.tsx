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
  const plans = [
    {
      name: 'Basic Plan',
      price: '₹5,000 – ₹6,000',
      renewal: 'Annual Renewal: ₹2,000',
      features: [
        'POS Billing Machine, Type-C Cable & Adapter',
        'Billing and Receipt Software',
        'One-Year Warranty',
        'Single Access Panel',
        'Only One Device Supported',
      ],
    },
    {
      name: 'Silver Plan',
      price: '₹7,000 – ₹8,000',
      renewal: '1-Yr: ₹3,000 · 2-Yr: ₹5,000',
      features: [
        'POS Billing Machine, Type-C Cable, Adapter & Machine Cover',
        'Billing and Receipt Software + One-Year Warranty',
        'Dual Access Panel & Owner Private Panel',
        'Loyalty Card Included',
      ],
    },
    {
      name: 'Gold Plan',
      price: '₹10,000 – ₹11,000',
      renewal: '1-Yr: ₹4,000 · 2-Yr: ₹6,000 · 3-Yr: ₹10,000',
      highlight: true,
      features: [
        'POS Billing Machine, Type-C Cable, Adapter & Machine Cover',
        'Billing, Receipt & Barcode Printing Software',
        'Owner Private Panel & Multiple Device Access',
        'One-Year Warranty + Loyalty Card Included',
      ],
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Plan & Subscription" subtitle="Compare SNG POS hardware & software tiers." />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((p) => {
          const Card = p.highlight ? HighlightCard : Panel;
          return (
            <Card key={p.name} className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-display text-[18px] font-bold">{p.name}</span>
                  {p.highlight && (
                    <Badge tone="accent">
                      <Crown size={12} /> Full Suite
                    </Badge>
                  )}
                </div>
                <div className="mt-2 font-display text-[26px] font-bold text-[var(--growth-green)] tabular-nums">
                  {p.price}
                </div>
                <div className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">{p.renewal}</div>
                <ul className="mt-4 space-y-2 text-[13.5px]">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check size={15} className="text-[var(--primary)] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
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

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [prefix, setPrefix] = useState('DEV2');

  const addDevice = async () => {
    if (!name.trim()) return;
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
  const code = `SNG-${(shop?.name || 'SHOP').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'POS'}26`;
  const link = `${window.location.origin}/?ref=${code}`;

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Referrals" subtitle="Invite fellow shopkeepers to SNG POS." />
      <HighlightCard className="p-6 space-y-4">
        <div className="font-display text-[18px] font-bold">Your Referral Code</div>
        <div className="font-mono-code text-[24px] font-bold text-[var(--primary)]">{code}</div>
        <div className="text-[13px] text-[var(--text-secondary)] break-all">{link}</div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={() => {
              navigator.clipboard?.writeText(link);
              pushToast({ message: 'Referral link copied.' });
            }}
          >
            <Copy size={15} /> Copy Invite Link
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              window.open(
                `https://wa.me/?text=${encodeURIComponent(`Try SNG POS for fast offline billing & barcodes: ${link}`)}`,
                '_blank',
                'noopener,noreferrer'
              )
            }
          >
            <Share2 size={15} /> Share on WhatsApp
          </Button>
        </div>
      </HighlightCard>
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
