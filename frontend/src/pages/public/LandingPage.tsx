import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Barcode,
  BookOpen,
  Building2,
  CakeSlice,
  Check,
  ChefHat,
  ChevronDown,
  CloudOff,
  CreditCard,
  Dumbbell,
  Footprints,
  Gem,
  Menu,
  Printer,
  QrCode,
  Scissors,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Smartphone,
  Store,
  Users,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { SngStatusPill, SngWordmark } from '../../components/SngComponents';
import { SngTrendArrowIcon } from '../../components/SngIcons';
import { SNG_HARDWARE_PLANS } from '../../data/sngPlans';

const INDUSTRIES = [
  {
    icon: <UtensilsCrossed size={20} />,
    name: 'Restaurant & Cafe',
    desc: 'Left category menu rail, tables, kitchen KOT display & fast counter billing.',
  },
  {
    icon: <ShoppingBag size={20} />,
    name: 'General Store & Kirana',
    desc: 'Barcode scanning, batch & expiry alerts, wholesale rates & udhaar ledger.',
  },
  {
    icon: <CakeSlice size={20} />,
    name: 'Bakery & Sweets',
    desc: 'Weight billing (250g–2kg), custom cake pre-orders & production logs.',
  },
  {
    icon: <Scissors size={20} />,
    name: 'Salon & Spa',
    desc: 'Service & product billing, walk-in appointments & stylist commissions.',
  },
  {
    icon: <Smartphone size={20} />,
    name: 'Electronics & Mobile',
    desc: 'IMEI / serial number tracking, repair job sheets, trade-ins & EMI plans.',
  },
  {
    icon: <Shirt size={20} />,
    name: 'Fashion Retail',
    desc: 'Size/colour stock, 5% / 12% GST slabs, alterations & store credit.',
  },
  {
    icon: <Dumbbell size={20} />,
    name: 'Gym & Fitness',
    desc: 'Member QR passes, expiry alerts, attendance check-in & trainer tracking.',
  },
  {
    icon: <Gem size={20} />,
    name: 'Jewellery Store',
    desc: 'Milligram weight & metal-rate calculator, making charges & old gold logs.',
  },
  {
    icon: <BookOpen size={20} />,
    name: 'Books & Stationery',
    desc: 'ISBN / barcode billing, school bundles, bulk orders & customer holds.',
  },
  {
    icon: <Footprints size={20} />,
    name: 'Footwear Store',
    desc: 'Size-wise stock (with half sizes), instant exchanges & box labels.',
  },
];

const CORE_FEATURES = [
  {
    icon: <Zap size={20} />,
    title: '3-Tap Fast POS Billing',
    desc: 'Counter, takeaway, delivery & dine-in billing with keyboard shortcuts and USB barcode scanner support.',
  },
  {
    icon: <Barcode size={20} />,
    title: '1-2-3 Barcode Studio',
    desc: 'Pick any shop item, choose sticker roll (50×25mm, 40×30mm, 58mm, 80mm) or A4 sheet, and print crisp SVG labels.',
  },
  {
    icon: <Users size={20} />,
    title: 'Customers & Suppliers',
    desc: 'Separate Customers ledger for Udhaar & WhatsApp reminders, and Suppliers ledger with GSTIN & vendor settlements.',
  },
  {
    icon: <ChefHat size={20} />,
    title: 'Restaurant Menu & KOT',
    desc: 'Left-side category menu rail so staff never get confused, paired with live table tracking and kitchen KOTs.',
  },
  {
    icon: <Printer size={20} />,
    title: 'Thermal & A4 Printing',
    desc: 'Print 58mm, 80mm thermal receipts and A4 GST invoices straight from the browser or share on WhatsApp.',
  },
  {
    icon: <QrCode size={20} />,
    title: 'Dynamic UPI QR Bills',
    desc: 'Auto-generates the exact bill amount QR code at checkout and prints it cleanly on every receipt.',
  },
  {
    icon: <ShieldCheck size={20} />,
    title: "Owner's Private Panel",
    desc: 'Control exactly what staff can view. Hide sales totals, reports, or settings from cashier logins.',
  },
  {
    icon: <CloudOff size={20} />,
    title: 'Offline-First + Gmail',
    desc: 'Sign in directly with your Gmail account—no phone number needed—and bill smoothly even offline.',
  },
];

const FAQS = [
  {
    q: 'Does SNG POS work with thermal receipt and barcode sticker printers?',
    a: 'Yes. It prints cleanly on 58mm and 80mm thermal receipt printers, 50×25mm and 40×30mm barcode sticker rolls, and standard A4 sheets (24 labels per page).',
  },
  {
    q: 'Do I need a phone number to sign in on the web app?',
    a: 'No. You can sign in or create your shop directly with your Gmail account without entering a mobile number.',
  },
  {
    q: 'What is included in the Basic, Silver, and Gold plans?',
    a: 'All three plans include the POS Billing Machine, Type-C Cable, Adapter, Billing & Receipt Software, and One-Year Warranty. Silver adds Machine Cover, Dual Access Panel, Owner Private Panel & Royalty Card; Gold adds Barcode Printing Software and Multiple Device Access.',
  },
  {
    q: 'Are Customer Udhaar and Supplier Payables kept separate?',
    a: 'Yes. Customers and Suppliers have completely separate sections, balances, search filters, and payment ledgers.',
  },
  {
    q: 'Can I keep billing if the shop internet disconnects?',
    a: 'Yes. SNG POS saves bills, items, and payments locally so your counter keeps running even offline.',
  },
];

export const LandingPage: React.FC = () => {
  const { state } = useSng();
  const navigate = useNavigate();
  const isLoggedIn = state.isMerchantAuthenticated;
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--sng-bg)] text-[var(--sng-text-primary)] flex flex-col">
      {/* Public Sticky Top Navbar */}
      <header className="sticky top-0 z-30 bg-[var(--sng-surface)]/95 backdrop-blur-md border-b border-[var(--sng-border)]">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 h-[66px] flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <SngWordmark size="md" className="text-[var(--sng-text-primary)]" />
            <span className="hidden sm:inline text-[12px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-chip-blue-text)]">
              Cloud POS
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-[14px] font-semibold text-[var(--sng-text-secondary)]">
            <a href="#industries" className="hover:text-[var(--sng-primary)] transition-colors">10 Industries</a>
            <a href="#features" className="hover:text-[var(--sng-primary)] transition-colors">Features</a>
            <a href="#plans" className="hover:text-[var(--sng-primary)] transition-colors">Plans</a>
            <a href="#printing" className="hover:text-[var(--sng-primary)] transition-colors">Printing</a>
            <a href="#faq" className="hover:text-[var(--sng-primary)] transition-colors">FAQ</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="min-h-[42px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 shadow-[0_4px_14px_rgba(11,77,179,0.22)] transition-all"
              >
                <span>Open Dashboard</span>
                <ArrowRight size={16} />
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="min-h-[42px] px-4 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[var(--sng-text-primary)] text-[14px] font-semibold inline-flex items-center hover:bg-[var(--sng-surface-muted)] transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/login?mode=signup"
                  className="min-h-[42px] px-4 sm:px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold inline-flex items-center gap-1.5 hover:brightness-110 shadow-[0_4px_14px_rgba(11,77,179,0.22)] transition-all"
                >
                  <span>Get Started</span>
                  <ArrowRight size={15} className="hidden sm:inline" />
                </Link>
              </>
            )}
            <button
              type="button"
              aria-label="Toggle navigation"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden w-10 h-10 rounded-full border border-[var(--sng-border)] flex items-center justify-center text-[var(--sng-text-primary)] hover:bg-[var(--sng-surface-muted)] cursor-pointer"
            >
              {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Nav */}
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-[var(--sng-border)] bg-[var(--sng-surface)] px-4 py-3 flex flex-col gap-1 text-[14px] font-semibold text-[var(--sng-text-secondary)] sng-fade-in">
            {[
              ['#industries', '10 Industries'],
              ['#features', 'Features'],
              ['#plans', 'Plans'],
              ['#printing', 'Printing'],
              ['#faq', 'FAQ'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileNavOpen(false)}
                className="py-2 px-3 rounded-xl hover:bg-[var(--sng-surface-muted)] hover:text-[var(--sng-primary)]"
              >
                {label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="max-w-[1220px] mx-auto w-full px-4 sm:px-6 pt-10 sm:pt-16 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5 sng-rise-in">
            <SngStatusPill text="Synced with SNG POS Machine & Android" variant="blue" />
            <h1 className="text-[32px] sm:text-[46px] leading-[1.1] font-extrabold tracking-[-1.1px] text-[var(--sng-text-primary)]">
              Fast billing, barcode labels &amp; live shop control —{' '}
              <span className="text-[var(--sng-primary)]">all in one POS.</span>
            </h1>
            <p className="text-[15.5px] sm:text-[17.5px] leading-[1.6] text-[var(--sng-text-secondary)] max-w-[590px]">
              Run your counter from your SNG POS machine, mobile, or browser. Sign in with Gmail in seconds,
              create GST bills in 3 taps, print barcodes &amp; 58mm/80mm receipts, and manage separate Customer Udhaar and Supplier ledgers.
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate(isLoggedIn ? '/dashboard' : '/login')}
                className="sng-primary-btn px-7 inline-flex items-center justify-center gap-2 text-[15px] cursor-pointer"
              >
                <span>{isLoggedIn ? 'Go to My Shop' : 'Continue with Gmail'}</span>
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                onClick={() => navigate('/demo')}
                className="min-h-[48px] px-6 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[var(--sng-text-primary)] font-bold text-[15px] inline-flex items-center justify-center cursor-pointer hover:bg-[var(--sng-surface-muted)] transition-colors"
              >
                Try Sample Shop
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-semibold text-[var(--sng-text-secondary)] pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Check size={15} className="text-[var(--sng-growth-green)]" /> Gmail login
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={15} className="text-[var(--sng-growth-green)]" /> 10 business types
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={15} className="text-[var(--sng-growth-green)]" /> Thermal &amp; Barcode ready
              </span>
            </div>
          </div>

          {/* Clean Live Counter Preview Card */}
          <div className="lg:col-span-5 sng-rise-in" style={{ animationDelay: '70ms' }}>
            <div className="sng-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SngWordmark size="sm" />
                  <span className="text-[12px] font-semibold text-[var(--sng-text-secondary)]">Workspace Preview</span>
                </div>
                <SngStatusPill text="READY" variant="green" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sng-highlight-card p-4 flex flex-col justify-between min-h-[126px]">
                  <div className="flex items-center gap-2 text-[12.5px] font-bold">
                    <span className="w-7 h-7 rounded-lg bg-[var(--sng-growth-green-soft)] text-[var(--sng-growth-green)] flex items-center justify-center shrink-0">
                      <SngTrendArrowIcon size={15} />
                    </span>
                    <span>Fast Counter</span>
                  </div>
                  <div>
                    <div className="text-[19px] font-extrabold text-[var(--sng-primary)]">3-Tap Billing</div>
                    <div className="text-[12px] font-medium text-[var(--sng-text-secondary)] mt-0.5">
                      Cash · UPI QR · Credit
                    </div>
                  </div>
                </div>

                <div className="rounded-[18px] bg-[var(--sng-surface-muted)] border border-[var(--sng-border)] p-4 flex flex-col justify-between min-h-[126px]">
                  <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--sng-text-primary)]">
                    <Printer size={16} className="text-[var(--sng-primary)] shrink-0" />
                    <span>Direct Print</span>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[13px] font-bold text-[var(--sng-text-primary)]">58mm · 80mm · A4</div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)]">
                      Receipts &amp; 50×25mm barcode stickers
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[16px] bg-[var(--sng-surface-muted)] border border-[var(--sng-border)] p-3 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center shrink-0">
                    <Barcode size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold truncate">Barcode Studio</div>
                    <div className="text-[11.5px] text-[var(--sng-text-secondary)] truncate">Code 128 · EAN-13</div>
                  </div>
                </div>
                <div className="rounded-[16px] bg-[var(--sng-surface-muted)] border border-[var(--sng-border)] p-3 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[var(--sng-growth-green-soft)] text-[var(--sng-growth-green)] flex items-center justify-center shrink-0">
                    <Building2 size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold truncate">Split Ledgers</div>
                    <div className="text-[11.5px] text-[var(--sng-text-secondary)] truncate">Customers &amp; Vendors</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="border-y border-[var(--sng-border)] bg-[var(--sng-surface)] py-7">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x divide-[var(--sng-border)] text-center">
          {[
            ['10 Industries', 'Dedicated hubs from Restaurant to Jewellery'],
            ['58 / 80mm + A4', 'Thermal receipts & barcode sticker printing'],
            ['1-Year Warranty', 'Included on every SNG POS billing machine'],
            ['Offline-First', 'Keep billing smoothly even without internet'],
          ].map(([big, small]) => (
            <div key={big} className="px-3 space-y-1 flex flex-col justify-center">
              <div className="text-[20px] sm:text-[24px] font-extrabold text-[var(--sng-primary)] tracking-[-0.4px]">
                {big}
              </div>
              <div className="text-[12.5px] sm:text-[13px] text-[var(--sng-text-secondary)] max-w-[230px] mx-auto">
                {small}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 10 Supported Business Types */}
      <section id="industries" className="max-w-[1220px] mx-auto w-full px-4 sm:px-6 py-16 space-y-10">
        <div className="text-center max-w-[660px] mx-auto space-y-2.5">
          <SngStatusPill text="Built for 10 Shop Categories" variant="blue" />
          <h2 className="text-[26px] sm:text-[34px] font-extrabold tracking-[-0.6px] pt-1">
            Tailored workspaces for every shop type
          </h2>
          <p className="text-[15px] text-[var(--sng-text-secondary)]">
            Pick your business type once during setup—SNG POS configures your GST rates, invoice series, and industry tools automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {INDUSTRIES.map((ind) => (
            <div key={ind.name} className="sng-card sng-hover-lift p-4 h-full flex flex-col gap-2.5">
              <div className="w-10 h-10 rounded-[12px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center shrink-0">
                {ind.icon}
              </div>
              <h3 className="text-[14.5px] font-bold leading-snug text-[var(--sng-text-primary)]">
                {ind.name}
              </h3>
              <p className="text-[12.5px] leading-[1.5] text-[var(--sng-text-secondary)] flex-1">
                {ind.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Features Grid */}
      <section id="features" className="bg-[var(--sng-surface)] border-y border-[var(--sng-border)] py-16">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-[640px] mx-auto space-y-2.5">
            <SngStatusPill text="Complete Counter Toolkit" variant="blue" />
            <h2 className="text-[26px] sm:text-[34px] font-extrabold tracking-[-0.6px] pt-1">
              Everything a growing shop needs
            </h2>
            <p className="text-[15px] text-[var(--sng-text-secondary)]">
              Clean, fast workflows across mobile, POS machine, and desktop browser—easy for any cashier to use from day one.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CORE_FEATURES.map((f) => (
              <div key={f.title} className="sng-card sng-hover-lift p-5 h-full flex flex-col gap-3">
                <div className="w-11 h-11 rounded-[14px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center shrink-0">
                  {f.icon}
                </div>
                <h3 className="text-[15.5px] font-bold text-[var(--sng-text-primary)]">{f.title}</h3>
                <p className="text-[13px] leading-[1.55] text-[var(--sng-text-secondary)] flex-1">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hardware + Software Plans Section — Pixel-Aligned Across All 3 Columns */}
      <section id="plans" className="max-w-[1220px] mx-auto w-full px-4 sm:px-6 py-16 space-y-10">
        <div className="text-center max-w-[660px] mx-auto space-y-2.5">
          <SngStatusPill text="POS Machine + Software Plans" variant="blue" />
          <h2 className="text-[26px] sm:text-[34px] font-extrabold tracking-[-0.6px] pt-1">
            Simple plans for every counter
          </h2>
          <p className="text-[15px] text-[var(--sng-text-secondary)]">
            Every plan includes the POS Billing Machine, Type-C Cable, Adapter, Billing &amp; Receipt Software, and One-Year Warranty.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {SNG_HARDWARE_PLANS.map((plan) => (
            <div
              key={plan.code}
              className={`p-6 h-full flex flex-col sng-hover-lift ${
                plan.popular
                  ? 'sng-highlight-card ring-2 ring-[var(--sng-primary)]/35'
                  : 'sng-card'
              }`}
            >
              {/* Fixed-height Header & Price Row so all 3 cards align horizontally */}
              <div className="min-h-[124px] flex flex-col justify-between pb-4 border-b border-[var(--sng-border)]">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 min-h-[28px]">
                    <h3 className="text-[20px] font-extrabold text-[var(--sng-text-primary)]">
                      {plan.name}
                    </h3>
                    {plan.popular && <SngStatusPill text="POPULAR" variant="primary" />}
                  </div>
                  <p className="text-[13px] leading-[1.45] text-[var(--sng-text-secondary)]">
                    {plan.subtitle}
                  </p>
                </div>
                <div className="text-[28px] leading-[34px] font-extrabold text-[var(--sng-primary)] tabular-nums pt-3">
                  {plan.priceRange}
                </div>
              </div>

              {/* Flex-1 Feature List stretches evenly across all 3 columns */}
              <ul className="flex-1 py-5 space-y-2.5 text-[13.5px] text-[var(--sng-text-primary)]">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check size={16} className="text-[var(--sng-growth-green)] shrink-0 mt-0.5" />
                    <span className="leading-[1.45]">{feat}</span>
                  </li>
                ))}
              </ul>

              {/* Aligned Renewal Options Block */}
              <div className="pt-4 pb-5 border-t border-[var(--sng-border)] min-h-[112px] space-y-1.5">
                <div className="text-[11.5px] font-bold uppercase tracking-wider text-[var(--sng-text-secondary)]">
                  Renewal Options
                </div>
                {plan.renewals.map((ren) => (
                  <div key={ren} className="text-[13px] font-semibold text-[var(--sng-text-primary)] tabular-nums">
                    {ren}
                  </div>
                ))}
              </div>

              {/* Aligned Bottom CTA */}
              <button
                type="button"
                onClick={() => navigate('/login?mode=signup')}
                className={
                  plan.popular
                    ? 'sng-primary-btn w-full inline-flex items-center justify-center gap-2 text-[14.5px] cursor-pointer mt-auto'
                    : 'w-full min-h-[48px] rounded-full border border-[var(--sng-primary)] bg-[var(--sng-surface)] text-[var(--sng-primary)] font-bold text-[14.5px] hover:bg-[var(--sng-soft-blue)] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors mt-auto'
                }
              >
                <span>Choose {plan.name}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* How Web & Barcode Printing Works */}
      <section id="printing" className="max-w-[1220px] mx-auto w-full px-4 sm:px-6 pb-16">
        <div className="sng-highlight-card p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="space-y-2.5 lg:col-span-4">
            <SngStatusPill text="Web & Thermal Print Ready" variant="primary" />
            <h2 className="text-[24px] sm:text-[28px] font-extrabold tracking-[-0.4px] pt-1 leading-tight">
              Login &amp; print bills or barcodes in 3 steps
            </h2>
            <p className="text-[14px] leading-[1.55] text-[var(--sng-text-secondary)]">
              Works with SNG thermal machines, USB/Bluetooth thermal printers, sticker roll printers, and standard A4 office printers.
            </p>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
            {[
              { step: '1', icon: <Store size={19} />, title: 'Sign in with Gmail', text: 'Open your shop directly with your Gmail account—no mobile number required.' },
              { step: '2', icon: <CreditCard size={19} />, title: 'Bill or Pick Item', text: 'Tap dishes/items to bill, or open Barcode Studio for 1-2-3 label printing.' },
              { step: '3', icon: <Printer size={19} />, title: 'Print or Share', text: 'Print 58mm, 80mm, 50×25mm sticker, or A4 sheet—or share bill on WhatsApp.' },
            ].map((s) => (
              <div
                key={s.step}
                className="rounded-[18px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-4 h-full flex flex-col gap-2.5 sng-hover-lift"
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center">
                    {s.icon}
                  </span>
                  <span className="text-[11.5px] font-extrabold text-[var(--sng-primary)]">STEP {s.step}</span>
                </div>
                <div className="text-[15px] font-bold text-[var(--sng-text-primary)]">{s.title}</div>
                <p className="text-[12.5px] leading-[1.55] text-[var(--sng-text-secondary)] flex-1">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Smooth Animated FAQ Section */}
      <section id="faq" className="max-w-[900px] mx-auto w-full px-4 sm:px-6 pb-16 space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.5px]">
            Frequently Asked Questions
          </h2>
          <p className="text-[14.5px] text-[var(--sng-text-secondary)]">
            Common questions about SNG POS hardware, barcode printing, and offline billing.
          </p>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="sng-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[var(--sng-surface-muted)]/50 transition-colors"
                >
                  <span className="text-[14.5px] sm:text-[15px] font-bold text-[var(--sng-text-primary)]">
                    {item.q}
                  </span>
                  <ChevronDown
                    size={18}
                    className={`text-[var(--sng-text-secondary)] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[var(--sng-primary)]' : ''
                    }`}
                  />
                </button>
                <div
                  className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="px-5 pb-4 pt-2.5 text-[13.5px] leading-[1.6] text-[var(--sng-text-secondary)] border-t border-[var(--sng-border)]">
                      {item.a}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA Banner */}
      <section className="max-w-[1220px] mx-auto w-full px-4 sm:px-6 pb-16">
        <div className="rounded-[24px] bg-[var(--sng-deep-hero)] text-white p-7 sm:p-11 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-[600px]">
            <h2 className="text-[24px] sm:text-[32px] font-extrabold tracking-[-0.5px] leading-tight">
              Ready to speed up your shop counter?
            </h2>
            <p className="text-[14.5px] sm:text-[15.5px] text-white/85">
              Sign in with your Gmail account or open the live sample shop to try billing and barcode printing right away.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto shrink-0">
            <button
              type="button"
              onClick={() => navigate('/login?mode=signup')}
              className="min-h-[48px] px-7 rounded-full bg-white text-[var(--sng-deep-hero)] font-bold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-blue-50 transition-colors"
            >
              <span>Create Shop with Gmail</span>
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="min-h-[48px] px-6 rounded-full border border-white/30 bg-white/10 text-white font-bold text-[15px] inline-flex items-center justify-center cursor-pointer hover:bg-white/20 transition-colors"
            >
              Open Live Demo
            </button>
          </div>
        </div>
      </section>

      {/* Clean Multi-Column Footer (Zero Fake Contact Info) */}
      <footer className="mt-auto bg-[var(--sng-surface)] border-t border-[var(--sng-border)]">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <SngWordmark size="md" className="text-[var(--sng-text-primary)]" />
              <span className="text-[11.5px] font-bold px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-chip-blue-text)]">
                POS
              </span>
            </div>
            <p className="text-[13px] leading-[1.6] text-[var(--sng-text-secondary)]">
              Offline-first smart billing, barcode printing studio, and GST POS platform built for 10 retail &amp; hospitality categories.
            </p>
          </div>

          <div className="space-y-3">
            <div className="text-[13px] font-extrabold uppercase tracking-wider text-[var(--sng-text-primary)]">
              Product
            </div>
            <ul className="space-y-2 text-[13.5px] text-[var(--sng-text-secondary)]">
              <li><a href="#features" className="hover:text-[var(--sng-primary)] transition-colors">3-Tap POS Billing</a></li>
              <li><a href="#features" className="hover:text-[var(--sng-primary)] transition-colors">Barcode &amp; Label Studio</a></li>
              <li><a href="#features" className="hover:text-[var(--sng-primary)] transition-colors">Customers &amp; Suppliers</a></li>
              <li><a href="#printing" className="hover:text-[var(--sng-primary)] transition-colors">Thermal &amp; A4 Printing</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <div className="text-[13px] font-extrabold uppercase tracking-wider text-[var(--sng-text-primary)]">
              Plans &amp; Industries
            </div>
            <ul className="space-y-2 text-[13.5px] text-[var(--sng-text-secondary)]">
              <li><a href="#plans" className="hover:text-[var(--sng-primary)] transition-colors">Basic Plan (₹5,000 – ₹6,000)</a></li>
              <li><a href="#plans" className="hover:text-[var(--sng-primary)] transition-colors">Silver Plan (₹7,000 – ₹8,000)</a></li>
              <li><a href="#plans" className="hover:text-[var(--sng-primary)] transition-colors">Gold Plan (₹10,000 – ₹11,000)</a></li>
              <li><a href="#industries" className="hover:text-[var(--sng-primary)] transition-colors">All 10 Business Types</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <div className="text-[13px] font-extrabold uppercase tracking-wider text-[var(--sng-text-primary)]">
              Quick Access
            </div>
            <ul className="space-y-2 text-[13.5px] text-[var(--sng-text-secondary)]">
              <li><Link to="/login" className="hover:text-[var(--sng-primary)] transition-colors">Gmail Login</Link></li>
              <li><Link to="/login?mode=signup" className="hover:text-[var(--sng-primary)] transition-colors">Create New Shop</Link></li>
              <li><Link to="/demo" className="hover:text-[var(--sng-primary)] transition-colors">Try Live Sample Shop</Link></li>
              <li><a href="#faq" className="hover:text-[var(--sng-primary)] transition-colors">Questions &amp; Answers</a></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[var(--sng-border)]">
          <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12.5px] text-[var(--sng-text-secondary)]">
            <span>© {new Date().getFullYear()} SNG POS. All rights reserved.</span>
            <div className="flex items-center gap-4">
              <a href="#plans" className="hover:text-[var(--sng-primary)]">1-Year Warranty</a>
              <span>·</span>
              <a href="#faq" className="hover:text-[var(--sng-primary)]">Offline-First Storage</a>
              <span>·</span>
              <Link to="/login" className="hover:text-[var(--sng-primary)]">Merchant Login</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
