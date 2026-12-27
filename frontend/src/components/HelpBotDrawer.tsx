import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Send, ArrowRight, Sparkles } from 'lucide-react';
import { Button, Drawer } from './ui';

interface BotMessage {
  id: string;
  from: 'bot' | 'user';
  text: string;
  steps?: string[];
  actionLabel?: string;
  actionTo?: string;
}

interface HelpTopic {
  keywords: string[];
  title: string;
  answer: string;
  steps: string[];
  actionLabel?: string;
  actionTo?: string;
}

const HELP_TOPICS: HelpTopic[] = [
  {
    keywords: ['bill', 'invoice', 'sell', 'sale', 'checkout', 'pay', 'banaye', 'kaise'],
    title: 'How to create a bill',
    answer: 'Creating a fast bill takes under 10 seconds:',
    steps: [
      'Click "New Bill" in the top bar or press N on your keyboard.',
      'Tap items (or scan a barcode) to add them to Current Bill.',
      'Enter the Customer Name and Phone Number — new customers are saved automatically.',
      'Pick Cash, UPI, or Card (and optionally redeem Loyalty Points) and tap Pay Now / Complete & Print.',
    ],
    actionLabel: 'Open New Bill',
    actionTo: '/new-bill',
  },
  {
    keywords: ['barcode', 'label', 'sticker', 'qr', 'hang', 'tag', 'print'],
    title: 'How to create & print barcodes (with auto-stock)',
    answer: 'Barcodes automatically sync with Inventory when you create and print them:',
    steps: [
      'Open Barcodes (shortcut B) and tap "+ Create barcode".',
      'Enter Product Name, MRP, Shop Price (Discount % auto-calculates) and tap "Save & Print".',
      'Choose your printer roll (58 mm, 80 mm, 50×25 mm, 40×30 mm, or A4 3×8) and Copies (1–500).',
      'Keep "Add X to inventory" ON and print — the exact printed quantity is automatically added to Inventory.',
    ],
    actionLabel: 'Open Barcodes',
    actionTo: '/barcodes',
  },
  {
    keywords: ['loyalty', 'point', 'coin', 'cashback', 'discount', 'redeem'],
    title: 'How Loyalty Points work (like UPI Coins)',
    answer: 'Customers earn points on every bill and can spend them at checkout:',
    steps: [
      'Configure your earn/redeem rule in Settings → Loyalty & Discounts (e.g. ₹100 spent = 1 pt, 1 pt = ₹1).',
      'During New Bill, type the customer name or phone — their Loyalty Points balance appears immediately.',
      'Tick "Use Loyalty Points" (full or custom partial points) to deduct directly from the bill total.',
    ],
    actionLabel: 'Loyalty & Discounts',
    actionTo: '/settings/loyalty',
  },
  {
    keywords: ['customer', 'udhaar', 'credit', 'due', 'history', 'bought', 'grahak'],
    title: 'How to track Customers, Purchase History & Udhaar',
    answer: 'Every customer added during billing or manually is saved in Customers:',
    steps: [
      'Open Customers (shortcut C) to see all buyers and pending receivables.',
      'Click any customer row to view exactly what items they bought, when they bought them, and their Loyalty Points.',
      'Use "Collect Udhaar" or "WhatsApp Reminder" inside the customer drawer to settle dues.',
    ],
    actionLabel: 'Open Customers',
    actionTo: '/customers',
  },
  {
    keywords: ['stock', 'inventory', 'low', 'deduct', 'add stock', 'adjust'],
    title: 'How Inventory & Auto Stock Deduction works',
    answer: 'Stock updates automatically on every sale, purchase, return, and barcode print:',
    steps: [
      'Open Inventory & Stock to see current stock levels, low-stock alerts, and total stock value.',
      'Click "Update Stock" on any item to + Add, − Deduct, or = Set Exact physical count.',
      'Switch to the "Stock Activity" tab to audit every automatic Bill Sale, Barcode Print, and Purchase entry.',
    ],
    actionLabel: 'Open Inventory',
    actionTo: '/inventory',
  },
  {
    keywords: ['2 year', 'two year', 'report', 'profit', 'gst', 'sales data', 'history', 'money'],
    title: 'How to view Past 2 Years Sales, Money Received & Paid',
    answer: 'Full 24-month business history is built into Reports and Payments:',
    steps: [
      'Open Reports to see the "2-Year Sales History" KPI strip (Past 2 Years, Last 12 Months, Previous 12 Months, YoY Growth %).',
      'Export any report to CSV or Print / PDF with one click.',
      'Open Payments & Shifts → Money Received / Money Paid for the full 2-year cashflow ledger.',
    ],
    actionLabel: 'Open 2-Year Reports',
    actionTo: '/reports',
  },
  {
    keywords: ['plan', 'subscription', 'basic', 'silver', 'gold', 'upgrade', 'renew', 'expire'],
    title: 'Plans, 1-Year Subscription & Upgrades',
    answer: 'SNG POS has 3 yearly plans (Basic, Silver, Gold) with strict plan features:',
    steps: [
      'Open More Tools → Plan & Subscription (or click your Plan badge in the left sidebar).',
      'Compare Basic (Core Billing), Silver (+ Owner Panel & Loyalty), and Gold (+ Barcode Printing Software).',
      'Tap "Pay / Buy" or "Renew" to message SNG POS directly on WhatsApp (+91 73856 29784) with a pre-filled request.',
    ],
    actionLabel: 'View Plans',
    actionTo: '/premium',
  },
  {
    keywords: ['refer', 'referral', 'free month', 'invite', 'friend'],
    title: 'Refer a Friend & Get 1 Month Free',
    answer: 'When a shopkeeper uses your referral code and buys ANY plan, you get +1 Month FREE:',
    steps: [
      'Open More Tools → Referrals and copy or share your referral code on WhatsApp.',
      'Once your referred friend purchases Basic, Silver, or Gold, record it to add +30 days (+1 Month FREE) immediately to your subscription.',
    ],
    actionLabel: 'Open Referrals',
    actionTo: '/referrals',
  },
  {
    keywords: ['whatsapp', 'offer', 'bulk', 'broadcast', 'promo'],
    title: 'How to send WhatsApp Bulk Offers',
    answer: 'Send festival or weekend offers to your customers in seconds:',
    steps: [
      'Open WhatsApp Offers (from the sidebar or the top banner on Customers).',
      'Pick a ready-made template (or write your own using {name} and {shop}).',
      'Select customers and tap the green Send button (or Copy Numbers for a WhatsApp Broadcast list).',
    ],
    actionLabel: 'Open WhatsApp Offers',
    actionTo: '/whatsapp-offers',
  },
  {
    keywords: ['printer', 'thermal', '58mm', '80mm', 'receipt', 'pdf'],
    title: 'Printer Setup & Receipt Design',
    answer: 'SNG POS supports 58 mm, 80 mm thermal printers and A4 PDF printing:',
    steps: [
      'Open Printers & Receipts to add your thermal printer or run a test print.',
      'Customize logo, phone, GSTIN, HSN, MRP savings, and footer under Settings → Bill Design & Print.',
      'Barcodes automatically calibrate to 203 DPI for your chosen roll width.',
    ],
    actionLabel: 'Open Printers',
    actionTo: '/printers',
  },
  {
    keywords: ['language', 'hindi', 'marathi', 'gujarati', 'tamil', 'theme', 'dark'],
    title: 'Change Language & Dark/Light Appearance',
    answer: 'SNG POS supports 11 Indian languages plus Light and Dark mode:',
    steps: [
      'Open Settings → Language & Appearance.',
      'Pick any of the 11 languages — the entire interface translates immediately.',
      'Choose Light, Dark, or System theme and Comfortable or Compact table rows.',
    ],
    actionLabel: 'Language & Appearance',
    actionTo: '/settings/appearance',
  },
  {
    keywords: ['staff', 'cashier', 'pin', 'permission', 'visibility', 'role'],
    title: 'Add Staff & Control What They Can See',
    answer: 'You can add cashiers/managers with 6-digit PINs and custom visibility switches:',
    steps: [
      'Open More Tools → Staff & PINs and tap "+ Add Staff".',
      'Choose a role and toggle exactly which sections that person can see (Billing, Inventory, Reports, Settings, etc.).',
      'Switch active staff anytime from the bottom-left sidebar footer.',
    ],
    actionLabel: 'Open Staff & PINs',
    actionTo: '/staff',
  },
  {
    keywords: ['supplier', 'vendor', 'purchase', 'payable'],
    title: 'Suppliers & Purchase Stock-In',
    answer: 'Suppliers are kept strictly separate from retail Customers:',
    steps: [
      'Open Suppliers (shortcut S) to manage vendor GSTINs and payable balances.',
      'Record stock deliveries under Transactions → Purchases to auto-increment Inventory.',
      'Click any supplier row to record a UPI/Bank/Cash payment settlement.',
    ],
    actionLabel: 'Open Suppliers',
    actionTo: '/suppliers',
  },
  {
    keywords: ['return', 'void', 'cancel', 'refund', 'alteration', 'tailor'],
    title: 'Returns, Voiding Bills & Fashion Alterations',
    answer: 'Returns and cancellations automatically restore stock to Inventory:',
    steps: [
      'To cancel a bill: open Transactions → Sales, click Void, confirm reason and "Restore stock".',
      'To record a return: open Transactions → Sale Returns and pick the returned item.',
      'For garment tailoring: open Visual Fashion POS → Alterations tab → New Alteration.',
    ],
    actionLabel: 'Open Sales',
    actionTo: '/transactions/sale',
  },
];

const QUICK_PROMPTS = [
  'How to create a bill?',
  'How to print barcodes & add stock?',
  'How do Loyalty Points work?',
  'How to view 2-year sales?',
  'Refer a friend for 1 month free',
  'Change language to Hindi / Marathi',
];

function matchHelpTopic(query: string): HelpTopic | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  let best: { topic: HelpTopic; score: number } | null = null;
  for (const topic of HELP_TOPICS) {
    let score = 0;
    for (const kw of topic.keywords) {
      if (q.includes(kw)) score += kw.length >= 5 ? 3 : 2;
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { topic, score };
    }
  }
  return best?.topic || null;
}

export function HelpBotDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<BotMessage[]>([
    {
      id: 'welcome',
      from: 'bot',
      text: 'Hi! I am the SNG Help Assistant. Ask me anything — like how to create a bill, print barcodes, redeem loyalty points, view 2-year sales, or change language.',
    },
  ]);

  const askQuestion = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    const userMsg: BotMessage = { id: `u_${Date.now()}`, from: 'user', text: q };
    const topic = matchHelpTopic(q);
    const botMsg: BotMessage = topic
      ? {
          id: `b_${Date.now() + 1}`,
          from: 'bot',
          text: `${topic.title} — ${topic.answer}`,
          steps: topic.steps,
          actionLabel: topic.actionLabel,
          actionTo: topic.actionTo,
        }
      : {
          id: `b_${Date.now() + 1}`,
          from: 'bot',
          text: 'I can help with Billing, Barcodes & Auto-Stock, Loyalty Points, Customers, Suppliers, 2-Year Sales Reports, WhatsApp Offers, Printers, Staff PINs, Plans, Referrals, and Language. Try picking one of the quick questions below or type a keyword like "barcode" or "loyalty".',
        };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="SNG Help Assistant"
      subtitle="Step-by-step instructions for every POS feature"
      widthClass="max-w-[420px]"
      footer={
        <form
          className="w-full flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask how to do anything…"
            data-testid="help_bot_input"
            className="flex-1 h-11 px-4 rounded-[14px] bg-[var(--bg-muted)] border border-[var(--border-subtle)] text-[13.5px] text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
          />
          <Button type="submit" variant="primary" size="md" aria-label="Send question">
            <Send size={15} />
          </Button>
        </form>
      }
    >
      <div className="space-y-4">
        {/* Quick Suggestion Chips */}
        <div className="space-y-1.5">
          <div className="text-[11.5px] font-bold uppercase tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
            <Sparkles size={13} className="text-[var(--primary)]" /> Popular Questions
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                className="px-3 py-1.5 rounded-full text-[12px] font-semibold bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--highlight-border)] hover:opacity-90 sng-transition cursor-pointer text-left"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Chat Thread */}
        <div className="space-y-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-[16px] px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  m.from === 'user'
                    ? 'bg-[var(--primary)] text-white font-medium'
                    : 'bg-[var(--bg-muted)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                {m.from === 'bot' && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--primary)] mb-1">
                    <Bot size={13} /> SNG Assistant
                  </div>
                )}
                <div>{m.text}</div>
                {m.steps && m.steps.length > 0 && (
                  <ol className="mt-2 space-y-1 list-decimal list-inside text-[12.5px] text-[var(--text-secondary)]">
                    {m.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                )}
                {m.actionLabel && m.actionTo && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(m.actionTo!);
                    }}
                    className="mt-2.5 inline-flex items-center gap-1 text-[12.5px] font-bold text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    {m.actionLabel} <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Drawer>
  );
}
