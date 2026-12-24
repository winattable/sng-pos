import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, Phone, Store } from 'lucide-react';
import { useSng } from '../../store/SngContext';
import { BUSINESS_TYPES, type BusinessTypeCode } from '../../types/sng';
import { SngSegmentedTabs, SngWordmark } from '../../components/SngComponents';

export const LoginPage: React.FC = () => {
  const { loginMerchant, loginDemoShop, registerMerchant } = useSng();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState<'OWNER' | 'STAFF' | 'SIGNUP'>(
    searchParams.get('mode') === 'signup'
      ? 'SIGNUP'
      : searchParams.get('mode') === 'staff'
      ? 'STAFF'
      : 'OWNER'
  );
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessTypeCode>('RESTAURANT');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res =
      mode === 'SIGNUP'
        ? registerMerchant({ shopName, ownerName, phone, pin, businessType })
        : loginMerchant(phone, pin, mode === 'OWNER' ? 'OWNER' : 'STAFF');

    if (!res.ok) {
      setError(res.error || 'Could not sign in.');
      return;
    }
    navigate(mode === 'SIGNUP' ? '/onboarding' : '/dashboard', { replace: true });
  };

  const fillDemo = (nextMode: 'OWNER' | 'STAFF', p: string, code: string) => {
    setMode(nextMode);
    setPhone(p);
    setPin(code);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[var(--sng-bg)] flex flex-col">
      {/* Top Bar */}
      <header className="h-[60px] px-4 sm:px-6 bg-[var(--sng-surface)] border-b border-[var(--sng-border)] flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--sng-text-primary)] hover:text-[var(--sng-primary)]">
          <ArrowLeft size={18} />
          <span>Back to Home</span>
        </Link>
        <SngWordmark size="md" />
        <div className="w-[90px]" />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[460px] sng-card p-6 sm:p-7 space-y-5 sng-fade-in">
          <div className="text-center space-y-1.5">
            <div className="mx-auto w-[54px] h-[54px] rounded-full bg-[var(--sng-primary)] flex items-center justify-center shadow-sm">
              <span className="font-wordmark text-[15px] leading-none text-white">SNG</span>
            </div>
            <h1 className="text-[22px] font-bold tracking-[-0.3px] pt-1">
              {mode === 'OWNER'
                ? 'Owner Login'
                : mode === 'STAFF'
                ? 'Staff Login'
                : 'Create your SNG shop'}
            </h1>
            <p className="text-[13.5px] text-[var(--sng-text-secondary)]">
              {mode === 'OWNER'
                ? 'Full access to sales, reports, loyalty rules & staff visibility.'
                : mode === 'STAFF'
                ? 'Sign in with your staff mobile & PIN. Only owner-approved features are shown.'
                : 'Set up your shop in 30 seconds and choose any of 10 business types.'}
            </p>
          </div>

          <SngSegmentedTabs
            tabs={[
              { id: 'OWNER', label: 'Owner Login' },
              { id: 'STAFF', label: 'Staff Login' },
              { id: 'SIGNUP', label: 'New Shop' },
            ]}
            activeId={mode}
            onChange={(id) => {
              setMode(id as 'OWNER' | 'STAFF' | 'SIGNUP');
              setError(null);
            }}
          />

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'SIGNUP' && (
              <>
                <div>
                  <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">
                    Shop / Business Name *
                  </label>
                  <div className="relative mt-1">
                    <Store size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
                    <input
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="e.g. Shree Sai Cafe"
                      className="w-full h-[46px] pl-10 pr-3.5 rounded-xl border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[14.5px] outline-none focus:border-[var(--sng-primary)]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">
                      Owner Name *
                    </label>
                    <input
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Your name"
                      className="mt-1 w-full h-[46px] px-3.5 rounded-xl border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[14.5px] outline-none focus:border-[var(--sng-primary)]"
                    />
                  </div>
                  <div>
                    <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">
                      Business Type
                    </label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value as BusinessTypeCode)}
                      className="mt-1 w-full h-[46px] px-3 rounded-xl border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[14px] outline-none focus:border-[var(--sng-primary)]"
                    >
                      {Object.values(BUSINESS_TYPES).map((b) => (
                        <option key={b.code} value={b.code} className="text-[#111827]">
                          {b.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">
                Registered Mobile Number *
              </label>
              <div className="relative mt-1">
                <Phone size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full h-[46px] pl-10 pr-3.5 rounded-xl border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[14.5px] outline-none focus:border-[var(--sng-primary)]"
                />
              </div>
            </div>

            <div>
              <label className="text-[12.5px] font-semibold text-[var(--sng-text-secondary)]">
                4-Digit Staff PIN *
              </label>
              <div className="relative mt-1">
                <KeyRound size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
                <input
                  required
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full h-[46px] pl-10 pr-3.5 rounded-xl border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[16px] tracking-[0.25em] outline-none focus:border-[var(--sng-primary)]"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-[var(--sng-danger-soft)] text-[var(--sng-danger)] px-3.5 py-2.5 text-[13px] font-semibold">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="sng-primary-btn w-full flex items-center justify-center gap-2 text-[15px] cursor-pointer"
            >
              <span>
                {mode === 'OWNER'
                  ? 'Sign In as Owner'
                  : mode === 'STAFF'
                  ? 'Sign In as Staff'
                  : 'Create Shop & Start Billing'}
              </span>
              <ArrowRight size={18} />
            </button>
          </form>

          {mode === 'OWNER' && (
            <div className="rounded-[16px] bg-[var(--sng-highlight-end)] border border-[var(--sng-highlight-border)] p-3.5 space-y-2.5 text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-bold text-[var(--sng-deep-hero)] inline-flex items-center gap-1">
                    <CheckCircle2 size={14} className="text-[var(--sng-growth-green)]" /> Demo Owner Account
                  </div>
                  <div className="text-[var(--sng-text-secondary)]">
                    Mobile: <strong className="text-[var(--sng-text-primary)]">9823045120</strong> · PIN: <strong className="text-[var(--sng-text-primary)]">1234</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fillDemo('OWNER', '9823045120', '1234')}
                  className="px-3 py-1.5 rounded-full bg-[var(--sng-surface)] border border-[var(--sng-highlight-border)] text-[var(--sng-primary)] font-bold cursor-pointer hover:bg-white"
                >
                  Auto-fill
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  loginDemoShop('OWNER');
                  navigate('/dashboard', { replace: true });
                }}
                className="w-full min-h-[42px] rounded-full bg-[#16A34A] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-105"
              >
                <span>Instant Login as Owner</span>
                <ArrowRight size={15} />
              </button>
            </div>
          )}

          {mode === 'STAFF' && (
            <div className="rounded-[16px] bg-[var(--sng-surface-muted)] border border-[var(--sng-border)] p-3.5 space-y-2 text-[12.5px]">
              <div className="font-bold text-[var(--sng-text-primary)]">Demo Staff Accounts (Limited View)</div>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  { label: 'Cashier (Amit)', phone: '9823045122', pin: '3333', note: 'Sales & Reports hidden' },
                  { label: 'Manager (Sneha)', phone: '9823045121', pin: '2222', note: 'Admin Settings hidden' },
                  { label: 'Kitchen (Raju)', phone: '9823045123', pin: '4444', note: 'Only Kitchen / Hub visible' },
                ].map((s) => (
                  <button
                    key={s.phone}
                    type="button"
                    onClick={() => fillDemo('STAFF', s.phone, s.pin)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--sng-surface)] border border-[var(--sng-border)] hover:border-[var(--sng-primary)] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div>
                      <div className="font-bold text-[var(--sng-text-primary)]">{s.label}</div>
                      <div className="text-[11px] text-[var(--sng-text-secondary)]">{s.note}</div>
                    </div>
                    <span className="text-[11.5px] font-mono font-bold text-[var(--sng-primary)] shrink-0">
                      {s.phone} / {s.pin}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  loginDemoShop('CASHIER');
                  navigate('/dashboard', { replace: true });
                }}
                className="w-full min-h-[40px] rounded-full bg-[var(--sng-primary)] text-white text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Instant Demo as Cashier</span>
                <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
