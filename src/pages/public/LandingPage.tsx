import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Check,
  ChefHat,
  CloudOff,
  CreditCard,
  Printer,
  QrCode,
  ShieldCheck,
  Smartphone,
  Store,
  Users,
  Zap,
} from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { SngStatusPill, SngWordmark } from '../../components/SngComponents';
import { SngTrendArrowIcon } from '../../components/SngIcons';

export const LandingPage: React.FC = () => {
  const { state } = useSng();
  const navigate = useNavigate();
  const isLoggedIn = state.isMerchantAuthenticated;

  const features = [
    {
      icon: <Zap size={21} />,
      title: '3-Tap Fast POS Billing',
      desc: 'Lightning-fast counter, takeaway, delivery & dine-in billing with keyboard shortcuts (F2, Ctrl+Enter) and USB barcode scanner support.',
    },
    {
      icon: <Printer size={21} />,
      title: 'Print Straight from Browser',
      desc: 'Crisp 58mm, 80mm thermal and A4 GST invoice printing right from your website — plus 1-click WhatsApp bill sharing.',
    },
    {
      icon: <QrCode size={21} />,
      title: 'Dynamic UPI QR on Every Bill',
      desc: 'Auto-generates the exact bill amount QR code at checkout and prints it on the receipt so customers pay in one scan.',
    },
    {
      icon: <ChefHat size={21} />,
      title: 'Tables & Kitchen KOT Display',
      desc: 'Live dining floor map, table timers, running totals, and a real-time Kanban kitchen screen for restaurants and cafes.',
    },
    {
      icon: <CloudOff size={21} />,
      title: 'Offline-First Cloud Sync',
      desc: 'Bill uninterrupted on SNG Android even without internet. Every invoice, item edit, and payment syncs to your web portal.',
    },
    {
      icon: <BarChart3 size={21} />,
      title: 'GSTR-1 & Profit Reports',
      desc: 'Day book, item-wise sales, party ledger (Udhaar), low stock alerts, shift cash register, and CA-ready CSV exports.',
    },
  ];

  const businessTypes = [
    'Restaurants & Cafes',
    'Kirana & General Stores',
    'Bakeries & Sweet Shops',
    'Salons & Spas',
    'Electronics & Mobile',
    'Fashion Retail',
    'Gym & Fitness',
    'Jewellery Stores',
    'Books & Stationery',
    'Footwear Stores',
  ];

  return (
    <div className="min-h-screen bg-[var(--sng-bg)] text-[var(--sng-text-primary)] flex flex-col">
      {/* Public Top Navbar */}
      <header className="sticky top-0 z-30 bg-[var(--sng-surface)] border-b border-[var(--sng-border)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <SngWordmark size="md" className="text-[var(--sng-text-primary)]" />
            <span className="hidden sm:inline text-[12px] font-semibold px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-chip-blue-text)]">
              Cloud POS
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-[14px] font-semibold text-[var(--sng-text-secondary)]">
            <a href="#features" className="hover:text-[var(--sng-primary)] transition-colors">Features</a>
            <a href="#printing" className="hover:text-[var(--sng-primary)] transition-colors">Web Printing</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="min-h-[42px] px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110"
              >
                Open Dashboard <ArrowRight size={16} />
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="min-h-[42px] px-4 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[var(--sng-text-primary)] text-[14px] font-semibold inline-flex items-center hover:bg-[var(--sng-surface-muted)]"
                >
                  Login
                </Link>
                <Link
                  to="/login?mode=signup"
                  className="min-h-[42px] px-4 sm:px-5 rounded-full bg-[var(--sng-primary)] text-white text-[14px] font-bold inline-flex items-center gap-1.5 hover:brightness-110"
                >
                  <span>Get Started</span>
                  <ArrowRight size={15} className="hidden sm:inline" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-[1200px] mx-auto w-full px-4 sm:px-6 pt-10 sm:pt-16 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <SngStatusPill text="Synced with SNG Android POS • Made for India" variant="blue" />
            <h1 className="text-[32px] sm:text-[46px] leading-[1.08] font-extrabold tracking-[-1.2px] text-[var(--sng-text-primary)]">
              Fast billing, live tables &amp; web receipt printing —{' '}
              <span className="text-[var(--sng-primary)]">all in one POS.</span>
            </h1>
            <p className="text-[16px] sm:text-[18px] leading-[1.55] text-[var(--sng-text-secondary)] max-w-[580px]">
              Run your shop from your mobile or browser with zero friction. Create GST bills in 3 taps,
              display dynamic UPI QR codes, track customer Udhaar, and print 58mm/80mm/A4 receipts right from the website.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate(isLoggedIn ? '/dashboard' : '/login')}
                className="sng-primary-btn px-7 inline-flex items-center gap-2 text-[15.5px] cursor-pointer"
              >
                <span>{isLoggedIn ? 'Go to My Shop' : 'Login to Your Shop'}</span>
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                onClick={() => navigate('/demo')}
                className="min-h-[52px] px-6 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[var(--sng-text-primary)] font-bold text-[15px] cursor-pointer hover:bg-[var(--sng-surface-muted)]"
              >
                Try Sample Shop (Instant Login)
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-semibold text-[var(--sng-text-secondary)] pt-1">
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-[var(--sng-growth-green)]" /> 10 business types</span>
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-[var(--sng-growth-green)]" /> Works offline on Android</span>
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-[var(--sng-growth-green)]" /> GST &amp; Non-GST ready</span>
            </div>
          </div>

          {/* Live SNG Dashboard Preview Card */}
          <div className="lg:col-span-5">
            <div className="sng-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SngWordmark size="sm" />
                  <span className="text-[12px] text-[var(--sng-text-secondary)]">Live Preview</span>
                </div>
                <SngStatusPill text="ACTIVE" variant="green" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="sng-highlight-card p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-[12.5px] font-bold">
                    <span className="w-7 h-7 rounded-lg bg-[var(--sng-growth-green-soft)] text-[var(--sng-growth-green)] flex items-center justify-center">
                      <SngTrendArrowIcon size={15} />
                    </span>
                    Today&apos;s sales
                  </div>
                  <div className="text-[26px] font-bold text-[var(--sng-growth-green)] tabular-nums">₹14,850</div>
                  <div className="text-[12px] font-semibold text-[var(--sng-primary)]">42 Bills</div>
                </div>
                <div className="rounded-[18px] bg-[var(--sng-surface-muted)] border border-[var(--sng-border)] p-3.5 flex flex-col justify-between">
                  <div className="text-[12.5px] font-bold text-[var(--sng-text-secondary)]">Thermal Print</div>
                  <div className="font-receipt text-[11px] bg-white border border-[var(--sng-border)] rounded-lg p-2 space-y-0.5">
                    <div className="font-bold text-center">SHREE SAI CAFE</div>
                    <div className="flex justify-between"><span>Masala Dosa x2</span><span>240.00</span></div>
                    <div className="flex justify-between font-bold border-t border-dashed border-gray-300 pt-0.5"><span>TOTAL</span><span>₹240.00</span></div>
                  </div>
                </div>
              </div>

              <div className="rounded-[16px] bg-[var(--sng-surface-muted)] p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center">
                    <Printer size={18} />
                  </div>
                  <div>
                    <div className="text-[13.5px] font-bold">Instant Web Printing</div>
                    <div className="text-[12px] text-[var(--sng-text-secondary)]">58mm • 80mm • A4 Invoice</div>
                  </div>
                </div>
                <SngStatusPill text="Ready" variant="green" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Business Types Strip */}
      <section className="border-y border-[var(--sng-border)] bg-[var(--sng-surface)] py-5">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-center gap-2.5">
          {businessTypes.map((bt) => (
            <span
              key={bt}
              className="px-3.5 py-1.5 rounded-full bg-[var(--sng-surface-muted)] border border-[var(--sng-border)] text-[13px] font-semibold text-[var(--sng-text-primary)]"
            >
              {bt}
            </span>
          ))}
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="max-w-[1200px] mx-auto w-full px-4 sm:px-6 py-14 space-y-8">
        <div className="text-center max-w-[620px] mx-auto space-y-2">
          <h2 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.6px]">
            Everything a growing shop needs
          </h2>
          <p className="text-[15px] text-[var(--sng-text-secondary)]">
            Identical interface across mobile and desktop — cashiers learn SNG POS in under 10 minutes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f) => (
            <div key={f.title} className="sng-card p-5 space-y-3">
              <div className="w-11 h-11 rounded-[14px] bg-[var(--sng-soft-blue)] text-[var(--sng-primary)] flex items-center justify-center">
                {f.icon}
              </div>
              <h3 className="text-[16.5px] font-bold">{f.title}</h3>
              <p className="text-[13.5px] leading-[1.55] text-[var(--sng-text-secondary)]">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How Web Printing Works */}
      <section id="printing" className="max-w-[1200px] mx-auto w-full px-4 sm:px-6 pb-16">
        <div className="sng-highlight-card p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-2 lg:col-span-1">
            <SngStatusPill text="Web Print Ready" variant="primary" />
            <h2 className="text-[24px] font-extrabold tracking-[-0.4px] pt-1">
              Login &amp; print receipts in 3 seconds
            </h2>
            <p className="text-[14px] text-[var(--sng-text-secondary)]">
              No complex drivers needed. Works with USB thermal printers, Bluetooth printers, and regular A4 office printers directly from Chrome or Edge.
            </p>
          </div>
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {[
              { step: '1', icon: <Store size={19} />, title: 'Login to Shop', text: 'Sign in using your registered mobile number & 4-digit PIN.' },
              { step: '2', icon: <CreditCard size={19} />, title: 'Create or Open Bill', text: 'Tap items to bill or select any past invoice from Sales.' },
              { step: '3', icon: <Printer size={19} />, title: 'Choose Size & Print', text: 'Pick 58mm, 80mm thermal, or A4 and print or share on WhatsApp.' },
            ].map((s) => (
              <div key={s.step} className="rounded-[18px] bg-white/85 border border-[var(--sng-highlight-border)] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-full bg-[var(--sng-primary)] text-white text-[13px] font-bold flex items-center justify-center">
                    {s.step}
                  </span>
                  <span className="text-[var(--sng-primary)]">{s.icon}</span>
                </div>
                <div className="text-[15px] font-bold">{s.title}</div>
                <div className="text-[13px] text-[var(--sng-text-secondary)]">{s.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-[var(--sng-border)] bg-[var(--sng-surface)] py-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[var(--sng-text-secondary)]">
          <div className="flex items-center gap-3">
            <SngWordmark size="sm" className="text-[var(--sng-text-primary)]" />
            <span>© {new Date().getFullYear()} SNG POS · Smart Billing for Indian Shops</span>
          </div>
          <div className="flex items-center gap-5">
            <span className="inline-flex items-center gap-1.5"><Smartphone size={14} /> Android + Web</span>
            <span className="inline-flex items-center gap-1.5"><Users size={14} /> Multi-Staff RBAC</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck size={14} /> Encrypted Sync</span>
            <Link to="/login" className="font-semibold text-[var(--sng-primary)] hover:underline">Merchant Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
