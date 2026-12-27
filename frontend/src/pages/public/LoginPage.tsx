import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, KeyRound, Mail, Phone, ShieldCheck, Store } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, type BusinessTypeCode } from '../../types/sng';
import { SngWordmark } from '../../components/SngComponents';

const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const LoginPage: React.FC = () => {
  const { loginWithGmail, loginMerchant, loginDemoShop } = useSng();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState<'GMAIL' | 'SIGNUP' | 'STAFF'>(
    searchParams.get('mode') === 'signup'
      ? 'SIGNUP'
      : searchParams.get('mode') === 'staff'
      ? 'STAFF'
      : 'GMAIL'
  );

  const [email, setEmail] = useState('');
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessTypeCode>('GENERAL_STORE');

  // Staff PIN fallback
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPin, setStaffPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleGmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginWithGmail({
      email,
      shopName: mode === 'SIGNUP' ? shopName : undefined,
      ownerName: mode === 'SIGNUP' ? ownerName : undefined,
      businessType: mode === 'SIGNUP' ? businessType : undefined,
      isSignup: mode === 'SIGNUP',
    });
    if (!res.ok) {
      setError(res.error || 'Could not sign in with Gmail.');
      return;
    }
    navigate(res.isNewShop ? '/onboarding' : '/dashboard', { replace: true });
  };

  const handleQuickGoogleSignIn = () => {
    setError(null);
    const targetEmail = email.trim() || 'owner.sngpos@gmail.com';
    const res = loginWithGmail({
      email: targetEmail,
      isSignup: false,
    });
    if (!res.ok) {
      setError(res.error || 'Could not sign in.');
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  const handleStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginMerchant(staffPhone, staffPin, 'STAFF');
    if (!res.ok) {
      setError(res.error || 'Invalid staff credentials.');
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Clean 52px Top Bar */}
      <header className="h-[52px] px-4 sm:px-6 bg-[var(--bg-surface)] border-b border-[var(--border-default)] flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft size={15} />
          <span>Back</span>
        </Link>
        <div className="flex items-center gap-2">
          <SngWordmark size="md" className="text-[var(--sng-text-primary)]" />
          <span className="px-2 py-0.5 rounded-full bg-[var(--sng-soft-blue)] text-[var(--sng-chip-blue-text)] text-[11px] font-bold">
            Cloud POS
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            loginDemoShop('OWNER');
            navigate('/dashboard', { replace: true });
          }}
          className="text-[12.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
        >
          Try Demo
        </button>
      </header>

      {/* Split / Centered Clean Auth Layout */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[880px] grid grid-cols-1 md:grid-cols-[1fr_420px] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[12px] overflow-hidden">
          {/* Left Value Panel (Desktop) */}
          <div className="hidden md:flex flex-col justify-between p-8 bg-[var(--bg-subtle)] border-r border-[var(--border-default)]">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[11.5px] font-medium text-[var(--text-secondary)]">
                <ShieldCheck size={13} className="text-[var(--status-positive)]" />
                <span>Offline-First Counter POS · No Phone OTP Needed</span>
              </div>
              <h2 className="text-[22px] leading-[28px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                From Gmail sign-in to thermal receipt &amp; barcode print in under 30 seconds.
              </h2>
              <p className="text-[13.5px] leading-[20px] text-[var(--text-secondary)]">
                Sign in directly with your Gmail account—no mobile number required. Built for daily counter speed across 10 Indian retail &amp; service categories.
              </p>
            </div>

            <ul className="space-y-2.5 text-[13px] text-[var(--text-primary)]">
              {[
                'Gmail-only account sign-in (no phone number needed)',
                '1-click Barcode & Sticker printing for thermal & A4 printers',
                'Separate Customers (Udhaar) & Suppliers (GSTIN/Payables)',
                'Works offline on Desktop, Tablet & Mobile browsers',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Check size={15} className="text-[var(--accent)] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="text-[11.5px] text-[var(--text-muted)]">
              SNG POS Web v10 · Local-first data persistence
            </div>
          </div>

          {/* Right Auth Form */}
          <div className="p-6 sm:p-7 space-y-5">
            <div>
              <h1 className="text-[20px] leading-[26px] font-semibold tracking-[-0.02em]">
                {mode === 'GMAIL'
                  ? 'Sign in with Gmail'
                  : mode === 'SIGNUP'
                  ? 'Create your shop'
                  : 'Staff Counter Login'}
              </h1>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                {mode === 'GMAIL'
                  ? 'Use your Gmail account to open your shop counter.'
                  : mode === 'SIGNUP'
                  ? 'No phone number required — just your Gmail and shop name.'
                  : 'Sign in with your assigned staff PIN.'}
              </p>
            </div>

            {/* Clean Segmented Tabs */}
            <div className="grid grid-cols-3 p-0.5 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12.5px] font-medium">
              {(
                [
                  { id: 'GMAIL', label: 'Gmail Login' },
                  { id: 'SIGNUP', label: 'New Shop' },
                  { id: 'STAFF', label: 'Staff PIN' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setMode(t.id);
                    setError(null);
                  }}
                  className={`h-[30px] rounded-[5px] transition-colors cursor-pointer ${
                    mode === t.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {mode !== 'STAFF' ? (
              <div className="space-y-4">
                {/* Direct Google / Gmail Button */}
                <button
                  type="button"
                  onClick={handleQuickGoogleSignIn}
                  className="w-full h-[46px] px-4 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] hover:bg-[var(--sng-surface-muted)] text-[14px] font-bold text-[var(--sng-text-primary)] inline-flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
                >
                  <GoogleMark />
                  <span>Continue with Google (Gmail)</span>
                </button>

                <div className="flex items-center gap-3 text-[11.5px] text-[var(--text-muted)]">
                  <div className="h-px flex-1 bg-[var(--border-default)]" />
                  <span>or enter your Gmail address</span>
                  <div className="h-px flex-1 bg-[var(--border-default)]" />
                </div>

                <form onSubmit={handleGmailSubmit} className="space-y-3">
                  {mode === 'SIGNUP' && (
                    <>
                      <div>
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                          Shop / Business Name *
                        </label>
                        <div className="relative">
                          <Store size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                          <input
                            required
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                            placeholder="e.g. Tayade Supermart"
                            className="w-full h-[38px] pl-9 pr-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] outline-none focus:border-[var(--accent)]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                            Owner Name
                          </label>
                          <input
                            value={ownerName}
                            onChange={(e) => setOwnerName(e.target.value)}
                            placeholder="Your name"
                            className="w-full h-[38px] px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] outline-none focus:border-[var(--accent)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                            Business Type
                          </label>
                          <select
                            value={businessType}
                            onChange={(e) => setBusinessType(e.target.value as BusinessTypeCode)}
                            className="w-full h-[38px] px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] outline-none focus:border-[var(--accent)]"
                          >
                            {Object.values(BUSINESS_TYPES).map((b) => (
                              <option key={b.code} value={b.code}>
                                {b.shortLabel}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      Gmail Account *
                    </label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="yourname@gmail.com"
                        className="w-full h-[38px] pl-9 pr-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="p-2.5 rounded-[6px] bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-[12.5px] font-medium">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="sng-primary-btn w-full inline-flex items-center justify-center gap-1.5 text-[14.5px] cursor-pointer"
                  >
                    <span>{mode === 'SIGNUP' ? 'Create Shop & Start Billing' : 'Continue with Gmail'}</span>
                    <ArrowRight size={15} />
                  </button>
                </form>
              </div>
            ) : (
              <form onSubmit={handleStaffSubmit} className="space-y-3">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    Staff Mobile *
                  </label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      required
                      type="tel"
                      value={staffPhone}
                      onChange={(e) => setStaffPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full h-[38px] pl-9 pr-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13.5px] font-mono-code outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    4-Digit PIN *
                  </label>
                  <div className="relative">
                    <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      required
                      type="password"
                      maxLength={4}
                      value={staffPin}
                      onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="w-full h-[38px] pl-9 pr-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[14px] font-mono-code tracking-[0.2em] outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
                {error && (
                  <div className="p-2.5 rounded-[6px] bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-[12.5px] font-medium">
                    {error}
                  </div>
                )}
                <button
                  type="submit"
                  className="w-full h-[40px] rounded-[6px] bg-[var(--accent)] text-white text-[13.5px] font-medium hover:opacity-92 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Sign In as Staff</span>
                  <ArrowRight size={15} />
                </button>
                <div className="pt-2 border-t border-[var(--border-default)] space-y-1.5 text-[12px] text-[var(--text-secondary)]">
                  <div>Demo Staff:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Cashier', phone: '9823045122', pin: '3333' },
                      { label: 'Manager', phone: '9823045121', pin: '2222' },
                    ].map((s) => (
                      <button
                        key={s.phone}
                        type="button"
                        onClick={() => {
                          setStaffPhone(s.phone);
                          setStaffPin(s.pin);
                        }}
                        className="px-2.5 py-1 rounded-[6px] border border-[var(--border-default)] hover:bg-[var(--bg-subtle)] cursor-pointer font-mono-code text-[11.5px]"
                      >
                        {s.label}: {s.phone} / {s.pin}
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
