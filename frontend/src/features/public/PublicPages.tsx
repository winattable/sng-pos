import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  MessageSquare,
  Phone,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Home,
  Printer,
  Barcode,
  Boxes,
  Users,
  BarChart3,
  Globe,
} from 'lucide-react';
import { usePageSeo } from '../../domain/seo';
import { PLAN_CATALOG, buildPlanWhatsAppUrl } from '../../domain/subscription';
import { Badge, Button, HighlightCard, Input, Panel } from '../../components/ui';

const SNG_SALES_WHATSAPP_DISPLAY = '+91 73856 29784';

export const SNG_FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'Does SNG POS work offline without an internet connection?',
    a: 'Yes. SNG POS is architected offline-first using local IndexedDB storage in your browser. Billing, stock deduction, barcode creation, customer and supplier ledgers, and 58mm/80mm direct thermal receipt printing all run at counter speed even when Wi-Fi or mobile data disconnects.',
  },
  {
    q: 'Which thermal printers and barcode label sizes are supported?',
    a: 'SNG POS supports 58mm and 80mm thermal receipt printers via our zero-blank-paper Direct RAW ESC/POS Print Bridge, as well as standard A4 PDF invoices. Barcode Studio supports 38×25mm, 40×30mm, 50×25mm, 58mm, 80mm, A4 3×8 (24 labels per sheet), and custom width × height mm sticker sizes with live 203 DPI scannability checks.',
  },
  {
    q: 'Does SNG POS print a UPI QR code for the exact bill amount?',
    a: 'Yes. Every completed bill generates a scannable UPI QR code pre-filled with the exact Grand Total of that bill (using your configured UPI ID or a demo UPI ID in Demo mode) on both the on-screen receipt preview and the physical thermal printout.',
  },
  {
    q: 'How does automatic stock management work with Barcode Studio and Billing?',
    a: 'When you create a product barcode and print labels (for example, 100 labels for a Blue Shirt), SNG POS automatically adds +100 units to your inventory with a Barcode Print audit entry. Every time a bill is completed, sold quantities are atomically deducted from stock, and voided bills automatically restore stock.',
  },
  {
    q: 'Are Customers and Suppliers kept separate?',
    a: 'Yes. Customers (/customers) strictly tracks retail buyers, receivables (udhaar), loyalty points, purchase history, and WhatsApp bulk offers. Suppliers (/suppliers) strictly tracks wholesale vendors, GSTINs, purchase bills, and payables.',
  },
  {
    q: 'Can the shop owner restrict what staff members can see?',
    a: 'Yes. Under Staff & PINs, the owner sets 6-digit PIN logins and granular per-staff visibility switches for Billing, Sales & Amounts, Inventory, Barcodes, Customers, Suppliers, Reports, Expenses, and Settings. By default, Cashiers see Billing Only with all sales totals and amounts hidden.',
  },
  {
    q: 'What are the Basic, Silver, and Gold yearly plans?',
    a: 'Basic Plan (₹5,000–₹6,000, ₹2,000/yr renewal) covers POS hardware + billing software for 1 device. Silver Plan (₹7,000–₹8,000, ₹3,000/yr renewal) adds dual access, Owner Private Panel, Loyalty Card, and full reports. Gold Plan (₹10,000–₹11,000, ₹4,000/yr renewal) adds Barcode Printing Software and multi-device access.',
  },
  {
    q: 'How does the SNG POS referral reward work?',
    a: 'Share your unique referral code with another shopkeeper. When they purchase any SNG POS yearly plan using your code, your active subscription is automatically extended by 1 full month for free.',
  },
];

function PublicLayout({
  children,
  activePath,
}: {
  children: React.ReactNode;
  activePath: string;
}) {
  const navLinks = [
    { to: '/about', label: 'About Us' },
    { to: '/faq', label: 'FAQ' },
    { to: '/contact', label: 'Contact' },
    { to: '/privacy', label: 'Privacy' },
    { to: '/terms', label: 'Terms' },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-b border-[var(--border-subtle)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[var(--primary)] text-white font-brand text-[12px] flex items-center justify-center">
              SNG
            </span>
            <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              SNG POS
            </span>
          </Link>

          <nav aria-label="Public navigation" className="hidden md:flex items-center gap-1">
            {navLinks.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className={`px-3 py-1.5 rounded-full text-[13.5px] font-semibold sng-transition ${
                  activePath === n.to
                    ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="primary" size="sm">
                Open POS App
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {children}
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] mt-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[var(--text-secondary)]">
          <div className="flex items-center gap-2">
            <span className="font-brand text-[14px] text-[var(--primary)]">SNG</span>
            <span>© {new Date().getFullYear()} SNG POS. Offline-First Counter Billing for India.</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {navLinks.map((n) => (
              <Link key={n.to} to={n.to} className="hover:text-[var(--primary)] font-medium">
                {n.label}
              </Link>
            ))}
            <Link to="/login" className="text-[var(--primary)] font-semibold hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function FaqAccordionList() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="space-y-2.5">
      {SNG_FAQS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="rounded-[18px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--bg-muted)]/40 sng-transition"
            >
              <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                {item.q}
              </h3>
              <ChevronDown
                size={18}
                className={`text-[var(--text-secondary)] shrink-0 transition-transform duration-200 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-4 text-[14px] text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)] pt-3">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AboutPage() {
  usePageSeo({
    title: 'About SNG POS — Offline-First GST Billing, Thermal Printing & Barcode Software',
    description:
      'Learn how SNG POS helps Indian retail, fashion, restaurant, bakery, salon, jewellery, gym, and kirana shops process 200+ bills daily offline with direct 58mm/80mm thermal printing, UPI QR codes, and automatic inventory sync.',
    path: '/about',
  });

  return (
    <PublicLayout activePath="/about">
      <HighlightCard className="p-6 sm:p-8 space-y-3">
        <Badge tone="accent">Built for Indian Counters</Badge>
        <h1 className="font-display text-[28px] sm:text-[34px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-tight">
          Fast, Offline-First POS &amp; GST Billing Built for Real Shopkeepers
        </h1>
        <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed max-w-3xl">
          SNG POS is a counter-grade point-of-sale, GST invoicing, barcode label studio, and
          business ledger platform designed specifically for independent Indian shops processing
          hundreds of bills every day. Whether you run a fashion apparel showroom, kirana general
          store, restaurant, bakery, salon, electronics shop, fitness club, jewellery store, book
          shop, or footwear outlet, SNG POS gives you a calm, dependable workspace that never slows
          down when your internet connection drops.
        </p>
        <div className="pt-2 flex flex-wrap gap-2.5">
          <Link to="/login">
            <Button variant="primary">Try Live Demo</Button>
          </Link>
          <Link to="/contact">
            <Button variant="secondary">Talk to Sales ({SNG_SALES_WHATSAPP_DISPLAY})</Button>
          </Link>
        </div>
      </HighlightCard>

      {/* Core Capabilities Grid */}
      <section className="space-y-4">
        <h2 className="font-display text-[22px] font-bold tracking-[-0.02em]">
          Why 10 Indian Business Categories Choose SNG POS
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: <Printer size={20} />,
              title: 'Direct 58mm / 80mm Thermal & UPI QR',
              body: 'Print crisp receipts directly to POS-58 and POS-80 thermal printers with zero blank paper feed, complete with a scannable UPI QR code pre-filled for the exact bill total.',
            },
            {
              icon: <Barcode size={20} />,
              title: 'Adjustable Barcode Studio + Auto-Stock',
              body: 'Generate Code 128, EAN-13, Code 39, and QR stickers showing Product Name, MRP, Shop Price, and Discount. Printing labels automatically adds that exact quantity to Inventory.',
            },
            {
              icon: <Boxes size={20} />,
              title: 'Atomic Inventory & Low-Stock Alerts',
              body: 'Every bill sale automatically deducts stock, cancellations restore stock, and purchases add stock—all tracked inside an auditable stock movement ledger with low-stock warnings.',
            },
            {
              icon: <Users size={20} />,
              title: 'Separated Customers & Suppliers',
              body: 'Keep retail buyers, udhaar receivables, loyalty points, and WhatsApp bulk offers strictly separate from wholesale suppliers, vendor GSTINs, purchase bills, and payables.',
            },
            {
              icon: <BarChart3 size={20} />,
              title: '2-Year Sales History & GST Reports',
              body: 'Track past 24 months of sales, money received, money paid, CGST/SGST/IGST summaries, and shift cash variance without waiting on cloud servers.',
            },
            {
              icon: <Globe size={20} />,
              title: '11 Indian Languages & Staff Controls',
              body: 'Switch the entire interface into Hindi, Marathi, Gujarati, Bengali, Tamil, Telugu, Kannada, Punjabi, Malayalam, Odia, or English, with per-staff PINs and granular screen visibility.',
            },
          ].map((c) => (
            <Panel key={c.title} className="p-5 space-y-2.5">
              <div className="w-10 h-10 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                {c.icon}
              </div>
              <h3 className="font-display text-[16px] font-bold text-[var(--text-primary)]">
                {c.title}
              </h3>
              <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">{c.body}</p>
            </Panel>
          ))}
        </div>
      </section>

      {/* Detailed SEO Narrative (600+ Words) */}
      <Panel className="p-6 sm:p-8 space-y-5">
        <h2 className="font-display text-[22px] font-bold tracking-[-0.02em]">
          Engineered for Counter Speed, Zero Clutter &amp; Complete Owner Control
        </h2>
        <div className="space-y-4 text-[14.5px] text-[var(--text-secondary)] leading-relaxed">
          <p>
            Traditional cloud-only billing tools freeze whenever broadband drops during peak evening
            rush, while legacy desktop software feels dated and locks shopkeepers into expensive
            manual updates. SNG POS bridges both worlds by storing your complete catalog, bills,
            stock movements, customer receivables, supplier payables, and saved barcodes directly in
            an offline-first IndexedDB database on your device. Every search, barcode scan, loyalty
            point deduction, discount calculation, and GST split executes in milliseconds with zero
            network latency.
          </p>
          <p>
            For <strong>Fashion Retail &amp; Apparel Stores</strong>, SNG POS provides a dedicated
            Visual Fashion POS counter with garment photos, size/colour variant matrices, garment
            GST slabs (5% up to ₹1,000 and 12% above ₹1,000), custom photo uploads, hang-tag barcode
            stickers displaying Product Name, MRP, Shop Price, and Discount percentage, and an
            Alterations tracker. At checkout, both staff and owners can adjust the final payable
            amount, apply percentage or flat discounts, redeem customer loyalty points like UPI
            cashback, and trigger spoken payment confirmations.
          </p>
          <p>
            For <strong>Restaurants, Cafes &amp; Bakeries</strong>, SNG POS includes table
            management, Kitchen Order Tickets (KOT), Kitchen Display System (KDS), and expiry-batch
            tracking. For <strong>Kirana General Stores, Salons, Electronics, Gyms, Jewellery, Book
            Shops, and Footwear Stores</strong>, each business category automatically configures its
            own tailored hub, units, tax defaults, and operational workflows during the 4-step
            onboarding wizard.
          </p>
          <p>
            Security and owner privacy are built into every layer. Shop owners can create staff
            accounts with salted 6-digit PINs and toggle exact visibility permissions—allowing
            cashiers to create bills and print receipts while keeping sales history, profit reports,
            supplier ledgers, and financial totals private to the owner. With transparent yearly
            <strong> Basic, Silver, and Gold plans</strong>, a 1-year hardware warranty, and a
            built-in referral program that rewards every successful referral with{' '}
            <strong>1 full month free</strong>, SNG POS scales effortlessly from a single counter to
            a multi-device retail operation.
          </p>
        </div>

        <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(['BASIC', 'SILVER', 'GOLD'] as const).map((tier) => {
            const p = PLAN_CATALOG[tier];
            return (
              <div
                key={tier}
                className="p-4 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-muted)]/40 space-y-1.5"
              >
                <div className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  {p.name}
                </div>
                <div className="font-display text-[18px] font-bold text-[var(--growth-green)] tabular-nums">
                  {p.priceRange}
                </div>
                <p className="text-[12.5px] text-[var(--text-secondary)]">
                  {p.renewalLabel}
                </p>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Embedded FAQ Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-[22px] font-bold tracking-[-0.02em]">
            Frequently Asked Questions
          </h2>
          <Link to="/faq" className="text-[13.5px] font-semibold text-[var(--primary)] hover:underline">
            View all FAQs
          </Link>
        </div>
        <FaqAccordionList />
      </section>
    </PublicLayout>
  );
}

export function FaqPage() {
  usePageSeo({
    title: 'FAQ — SNG POS Billing, Thermal Printers, Barcodes & Plans',
    description:
      'Answers to common questions about SNG POS offline billing, 58mm/80mm thermal printers, UPI QR receipts, Barcode Studio auto-stock sync, staff permissions, and Basic/Silver/Gold yearly plans.',
    path: '/faq',
  });

  return (
    <PublicLayout activePath="/faq">
      <div className="space-y-2">
        <h1 className="font-display text-[28px] sm:text-[32px] font-bold tracking-[-0.03em]">
          Frequently Asked Questions
        </h1>
        <p className="text-[14.5px] text-[var(--text-secondary)]">
          Everything you need to know about running SNG POS at your counter.
        </p>
      </div>
      <FaqAccordionList />
      <Panel className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[17px] font-bold">Still have a question?</h2>
          <p className="text-[13.5px] text-[var(--text-secondary)]">
            Message our team directly on WhatsApp at {SNG_SALES_WHATSAPP_DISPLAY} for live setup help.
          </p>
        </div>
        <Link to="/contact">
          <Button variant="primary">Contact Support</Button>
        </Link>
      </Panel>
    </PublicLayout>
  );
}

export function ContactPage() {
  usePageSeo({
    title: 'Contact Us — SNG POS Sales, Demo & Printer Support',
    description:
      'Contact SNG POS for Basic, Silver, or Gold plan pricing, POS billing machine setup, thermal printer configuration, or live product demos via WhatsApp (+91 73856 29784).',
    path: '/contact',
  });

  const [name, setName] = useState('');
  const [shopName, setShopName] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = encodeURIComponent(
      `Hello SNG POS Team,\nName: ${name || 'Shop Owner'}\nShop: ${shopName || 'My Shop'}\nInquiry: ${
        message || 'I would like a demo and pricing details for SNG POS.'
      }`
    );
    window.open(`https://wa.me/917385629784?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <PublicLayout activePath="/contact">
      <div className="space-y-2">
        <h1 className="font-display text-[28px] sm:text-[32px] font-bold tracking-[-0.03em]">
          Contact SNG POS
        </h1>
        <p className="text-[14.5px] text-[var(--text-secondary)]">
          Get help with POS hardware bundles, thermal printer setup, plan upgrades, or a live demo.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Panel className="p-6 space-y-4">
          <h2 className="font-display text-[18px] font-bold">Direct WhatsApp &amp; Phone</h2>
          <div className="flex items-center gap-3 p-4 rounded-[16px] bg-[var(--growth-green-soft)]/50 border border-[var(--growth-green)]/30">
            <div className="w-10 h-10 rounded-full bg-[var(--growth-green)] text-white flex items-center justify-center shrink-0">
              <Phone size={18} />
            </div>
            <div>
              <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
                Sales &amp; Onboarding WhatsApp
              </div>
              <div className="font-display text-[17px] font-bold text-[var(--text-primary)] tabular-nums">
                {SNG_SALES_WHATSAPP_DISPLAY}
              </div>
            </div>
          </div>
          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
            Reach out for Basic, Silver, or Gold POS machine + software bundles, renewal assistance,
            or help connecting your 58mm/80mm thermal printer.
          </p>
          <Button
            variant="primary"
            className="w-full"
            onClick={() =>
              window.open(buildPlanWhatsAppUrl({ plan: 'GOLD' }), '_blank', 'noopener,noreferrer')
            }
          >
            <MessageSquare size={16} /> Chat on WhatsApp Now
          </Button>
        </Panel>

        <Panel className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="font-display text-[18px] font-bold">Send an Inquiry</h2>
            <Input
              label="Your Name"
              placeholder="e.g. Rajesh Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Shop / Business Name"
              placeholder="e.g. Trendz Fashion Studio"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
            />
            <div className="space-y-1.5">
              <label className="block text-[13px] font-semibold text-[var(--text-primary)]">
                How can we help?
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us your business type (Fashion, Kirana, Restaurant, etc.) and plan interest..."
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[14px] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>
            <Button type="submit" variant="primary" className="w-full">
              <CheckCircle2 size={16} /> Send via WhatsApp
            </Button>
          </form>
        </Panel>
      </div>
    </PublicLayout>
  );
}

export function PrivacyPolicyPage() {
  usePageSeo({
    title: 'Privacy Policy — SNG POS',
    description:
      'SNG POS Privacy Policy explaining how offline-first local IndexedDB storage, optional email OTP sign-in, and merchant billing data are handled.',
    path: '/privacy',
  });

  return (
    <PublicLayout activePath="/privacy">
      <Panel className="p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck size={22} className="text-[var(--primary)]" />
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em]">Privacy Policy</h1>
        </div>
        <p className="text-[13px] text-[var(--text-secondary)]">Last updated: December 28, 2026</p>
        <div className="space-y-4 text-[14px] text-[var(--text-secondary)] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
              1. Offline-First Local Data Storage
            </h2>
            <p>
              SNG POS stores your shop profile, product catalog, bills, stock movements, customer
              ledgers, supplier ledgers, and saved barcodes locally inside your browser&apos;s
              IndexedDB storage. Your operational billing records stay on your device unless you
              explicitly export a JSON/CSV backup or share a receipt via WhatsApp.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
              2. Sign-In &amp; Email OTP
            </h2>
            <p>
              When you sign in with an email address and password, your email is used solely to
              deliver a one-time 6-digit verification code and identify your active session. We do
              not sell, rent, or trade merchant or customer phone numbers or email addresses to
              third parties.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
              3. Staff PINs &amp; Local Security
            </h2>
            <p>
              Staff 6-digit PINs are hashed with per-user salts before storage. Shop owners remain
              responsible for device access and maintaining periodic JSON backups under Settings →
              Backup &amp; Import.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
              4. Contact Regarding Privacy
            </h2>
            <p>
              For privacy questions or data deletion guidance, contact SNG POS support via{' '}
              <Link to="/contact" className="text-[var(--primary)] font-semibold hover:underline">
                our Contact page
              </Link>{' '}
              or WhatsApp at {SNG_SALES_WHATSAPP_DISPLAY}.
            </p>
          </section>
        </div>
      </Panel>
    </PublicLayout>
  );
}

export function TermsPage() {
  usePageSeo({
    title: 'Terms & Conditions — SNG POS',
    description:
      'SNG POS Terms & Conditions covering Basic, Silver, and Gold yearly plans, annual renewals, referral rewards, and offline billing usage.',
    path: '/terms',
  });

  return (
    <PublicLayout activePath="/terms">
      <Panel className="p-6 sm:p-8 space-y-5">
        <h1 className="font-display text-[26px] font-bold tracking-[-0.02em]">
          Terms &amp; Conditions
        </h1>
        <p className="text-[13px] text-[var(--text-secondary)]">Last updated: December 28, 2026</p>
        <div className="space-y-4 text-[14px] text-[var(--text-secondary)] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
              1. Subscription Plans &amp; Yearly Validity
            </h2>
            <p>
              SNG POS is offered under Basic, Silver, and Gold yearly plans. Feature availability
              strictly corresponds to the active plan tier. Each subscription runs for 1 year from
              activation and requires renewal upon expiry to maintain uninterrupted access.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
              2. Referral Program (+1 Month Free)
            </h2>
            <p>
              Active merchants who refer a new merchant using their referral code receive 1 free
              month added to their active subscription once the referred merchant completes a paid
              plan purchase.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
              3. Merchant Data &amp; Tax Compliance
            </h2>
            <p>
              Merchants are responsible for verifying their GSTIN, HSN codes, tax slabs, and
              maintaining local JSON backups of their offline POS database before clearing browser
              data or switching devices.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
              4. Support &amp; Inquiries
            </h2>
            <p>
              Questions about licensing, renewals, or hardware warranty can be directed to our team
              on the{' '}
              <Link to="/contact" className="text-[var(--primary)] font-semibold hover:underline">
                Contact Us page
              </Link>
              .
            </p>
          </section>
        </div>
      </Panel>
    </PublicLayout>
  );
}

export function NotFoundPage() {
  const navigate = useNavigate();
  usePageSeo({
    title: '404 Page Not Found — SNG POS',
    description: 'The requested SNG POS page could not be found.',
    path: '/404',
    noIndex: true,
  });

  return (
    <PublicLayout activePath="/404">
      <div className="max-w-md mx-auto my-10">
        <Panel className="p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-display text-[20px] font-bold flex items-center justify-center">
            404
          </div>
          <h1 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
            Page Not Found
          </h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            The page you are looking for does not exist or has moved. Your POS data is safe.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button variant="secondary" onClick={() => navigate(-1)}>
              <ArrowLeft size={15} /> Go Back
            </Button>
            <Link to="/">
              <Button variant="primary">
                <Home size={15} /> Open Dashboard
              </Button>
            </Link>
          </div>
        </Panel>
      </div>
    </PublicLayout>
  );
}

export function ServerErrorPage({ onReset }: { onReset?: () => void }) {
  usePageSeo({
    title: '500 Server Error — SNG POS',
    description: 'An unexpected error occurred in SNG POS.',
    path: '/500',
    noIndex: true,
  });

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-4">
      <Panel className="max-w-md w-full p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-[var(--danger-soft)] text-[var(--danger)] flex items-center justify-center">
          <AlertTriangle size={26} />
        </div>
        <h1 className="font-display text-[22px] font-bold text-[var(--text-primary)]">
          500 · Something Went Wrong
        </h1>
        <p className="text-[14px] text-[var(--text-secondary)]">
          An unexpected error interrupted this screen. Your offline billing and inventory data
          remain safely stored on this device.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <Button
            variant="primary"
            onClick={() => {
              if (onReset) onReset();
              else window.location.assign('/');
            }}
          >
            <RefreshCw size={15} /> Reload SNG POS
          </Button>
        </div>
      </Panel>
    </div>
  );
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <ServerErrorPage
          onReset={() => {
            this.setState({ hasError: false });
            window.location.assign('/');
          }}
        />
      );
    }
    return this.props.children;
  }
}
