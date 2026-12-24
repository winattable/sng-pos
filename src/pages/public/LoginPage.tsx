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

  const [mode, setMode] = useState<'LOGIN' | 'SIGNUP'>(
    searchParams.get('mode') === 'signup' ? 'SIGNUP' : 'LOGIN'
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
      mode === 'LOGIN'
        ? loginMerchant(phone, pin)
        : registerMerchant({ shopName, ownerName, phone, pin, businessType });

    if (!res.ok) {
      setError(res.error || 'Could not sign in.');
      return;
    }
    navigate(mode === 'SIGNUP' ? '/onboarding' : '/dashboard', { replace: true });
  };

  const fillDemo = () => {
    setMode('LOGIN');
    setPhone('9823045120');
    setPin('1234');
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
              {mode === 'LOGIN' ? 'Login to your shop' : 'Create your SNG shop'}
            </h1>
            <p className="text-[13.5px] text-[var(--sng-text-secondary)]">
              {mode === 'LOGIN'
                ? 'Sign in with your mobile number & 4-digit PIN to bill and print receipts.'
                : 'Set up your shop in 30 seconds and start printing bills right from your browser.'}
            </p>
          </div>

          <SngSegmentedTabs
            tabs={[
              { id: 'LOGIN', label: 'Merchant Login' },
              { id: 'SIGNUP', label: 'Create Shop' },
            ]}
            activeId={mode}
            onChange={(id) => {
              setMode(id as 'LOGIN' | 'SIGNUP');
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
              <span>{mode === 'LOGIN' ? 'Sign In & Open POS' : 'Create Shop & Start Billing'}</span>
              <ArrowRight size={18} />
            </button>
          </form>

          {mode === 'LOGIN' && (
            <div className="rounded-[16px] bg-[var(--sng-highlight-end)] border border-[var(--sng-highlight-border)] p-3.5 space-y-2.5 text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-bold text-[var(--sng-deep-hero)] inline-flex items-center gap-1">
                    <CheckCircle2 size={14} className="text-[var(--sng-growth-green)]" /> Sample Shop: Shree Sai Cafe &amp; Kitchen
                  </div>
                  <div className="text-[var(--sng-text-secondary)]">
                    Mobile: <strong className="text-[var(--sng-text-primary)]">9823045120</strong> · PIN: <strong className="text-[var(--sng-text-primary)]">1234</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={fillDemo}
                  className="px-3 py-1.5 rounded-full bg-[var(--sng-surface)] border border-[var(--sng-highlight-border)] text-[var(--sng-primary)] font-bold cursor-pointer hover:bg-white"
                >
                  Auto-fill
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  loginDemoShop();
                  navigate('/dashboard', { replace: true });
                }}
                className="w-full min-h-[42px] rounded-full bg-[#16A34A] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-105"
              >
                <span>Instant Login to Sample Shop</span>
                <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
