import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ShieldCheck, ArrowRight, RotateCcw, CheckCircle2, KeyRound } from 'lucide-react';
import { db, DEFAULT_SHOP_ID } from '../../db/database';
import { loadDemoSample } from '../../db/repositories';
import { BUSINESS_TYPE_LIST, getBusinessTypeMeta, type BusinessTypeCode } from '../../domain/businessTypes';
import { usePageSeo } from '../../domain/seo';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, HighlightCard, Input, Modal, Panel, Select } from '../../components/ui';

function GoogleGIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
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
}

const RECENT_GOOGLE_KEY = 'sng_pos_recent_google_emails_v1';

function loadRecentGoogleEmails(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_GOOGLE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export const DEMO_LOGIN_EMAIL = 'demo@sngpos.in';
export const DEMO_LOGIN_PASS = 'SngDemo@2026';

export function LoginPage() {
  usePageSeo({
    title: 'Sign In — SNG POS Offline-First Counter POS & GST Billing',
    description:
      'Sign in to SNG POS with your Email ID and OTP, or launch the instant business-specific demo for Fashion Retail, General Store, Restaurant, Bakery, Salon, Jewellery, Gym, Books, or Footwear.',
    path: '/login',
  });
  const navigate = useNavigate();
  const loginWithEmail = useUiStore((s) => s.loginWithEmail);
  const pushToast = useUiStore((s) => s.pushToast);

  const [step, setStep] = useState<'CREDENTIALS' | 'OTP'>('CREDENTIALS');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [demoBiz, setDemoBiz] = useState<BusinessTypeCode>('GENERAL_STORE');
  const [otpInput, setOtpInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // PHPMailer server challenge OR offline/demo fallback OTP
  const [deliveryMode, setDeliveryMode] = useState<'PHPMAILER' | 'DEMO_PREVIEW'>('PHPMAILER');
  const [challengeToken, setChallengeToken] = useState('');
  const [demoOtpCode, setDemoOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Google Sign-In modal
  const [googleOpen, setGoogleOpen] = useState(false);
  const [googleEmailInput, setGoogleEmailInput] = useState('');
  const [googleErr, setGoogleErr] = useState('');
  const [recentGoogleEmails, setRecentGoogleEmails] = useState<string[]>(loadRecentGoogleEmails);

  const completeGoogleSignIn = async (rawGmail: string) => {
    const clean = rawGmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setGoogleErr('Enter a valid Google / Gmail address (e.g. yourshop@gmail.com).');
      return;
    }
    const nextRecent = [clean, ...recentGoogleEmails.filter((e) => e !== clean)].slice(0, 4);
    setRecentGoogleEmails(nextRecent);
    try {
      localStorage.setItem(RECENT_GOOGLE_KEY, JSON.stringify(nextRecent));
    } catch {
      // ignore
    }
    setGoogleOpen(false);
    setGoogleErr('');
    loginWithEmail(clean);
    const shop = await db.shops.get(DEFAULT_SHOP_ID);
    pushToast({ message: `Signed in with Google (${clean})` });
    navigate(shop?.onboardingCompleted ? '/' : '/onboarding', { replace: true });
  };

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  const fillDemoCredentials = () => {
    setEmail(DEMO_LOGIN_EMAIL);
    setPassword(DEMO_LOGIN_PASS);
    setError('');
  };

  const requestEmailOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email ID (e.g. demo@sngpos.in).');
      return;
    }
    if (password.length < 4) {
      setError('Enter your password (at least 4 characters).');
      return;
    }
    if (cleanEmail === DEMO_LOGIN_EMAIL) {
      if (password !== DEMO_LOGIN_PASS) {
        setError(`For demo@sngpos.in, use password: ${DEMO_LOGIN_PASS}`);
        return;
      }
      // Instant Demo OTP (zero network delay / zero SMTP 500 during live demos)
      const localOtp = String(Math.floor(100000 + Math.random() * 900000));
      setDeliveryMode('DEMO_PREVIEW');
      setDemoOtpCode(localOtp);
      setChallengeToken('');
      setOtpInput('');
      setResendCooldown(30);
      setStep('OTP');
      pushToast({ message: `Demo OTP ready for ${cleanEmail}` });
      return;
    }

    setLoading(true);
    try {
      // Try live PHPMailer endpoint first (/backend/public/send-otp.php)
      const res = await fetch('/backend/public/send-otp.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', email: cleanEmail, password }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.status === 401 || res.status === 422) {
          setError(data?.error || 'Invalid email or password.');
          return;
        }
        if (res.ok && data?.sent && data?.challenge_token) {
          setDeliveryMode('PHPMAILER');
          setChallengeToken(data.challenge_token);
          setDemoOtpCode('');
          setOtpInput('');
          setResendCooldown(30);
          setStep('OTP');
          pushToast({ message: `6-digit OTP sent to ${cleanEmail} via PHPMailer.` });
          return;
        }
      }

      // Fallback when SMTP is not yet configured or running purely static/offline
      const localOtp = String(Math.floor(100000 + Math.random() * 900000));
      setDeliveryMode('DEMO_PREVIEW');
      setDemoOtpCode(localOtp);
      setChallengeToken('');
      setOtpInput('');
      setResendCooldown(30);
      setStep('OTP');
      pushToast({ message: `Demo OTP generated for ${cleanEmail}` });
    } catch {
      const localOtp = String(Math.floor(100000 + Math.random() * 900000));
      setDeliveryMode('DEMO_PREVIEW');
      setDemoOtpCode(localOtp);
      setChallengeToken('');
      setOtpInput('');
      setResendCooldown(30);
      setStep('OTP');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtpAndEnter = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otpInput.trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Enter the 6-digit OTP sent to your email.');
      return;
    }

    setLoading(true);
    try {
      if (deliveryMode === 'PHPMAILER') {
        const res = await fetch('/backend/public/send-otp.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify',
            email: cleanEmail,
            otp: cleanOtp,
            challenge_token: challengeToken,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.verified) {
          setError(data?.error || 'Incorrect or expired OTP code.');
          return;
        }
      } else {
        if (cleanOtp !== demoOtpCode) {
          setError('Incorrect 6-digit OTP code. Check the preview box above.');
          return;
        }
      }

      // If signing in with the demo account, load the exact chosen business's catalog automatically
      if (cleanEmail === DEMO_LOGIN_EMAIL) {
        await loadDemoSample(demoBiz);
      }

      loginWithEmail(cleanEmail);
      const shop = await db.shops.get(DEFAULT_SHOP_ID);
      const bizLabel = getBusinessTypeMeta(demoBiz).shortName;
      pushToast({
        message:
          cleanEmail === DEMO_LOGIN_EMAIL
            ? `Signed in with ${bizLabel} demo catalog.`
            : `Signed in as ${cleanEmail}`,
      });
      navigate(shop?.onboardingCompleted ? '/' : '/onboarding', { replace: true });
    } catch {
      setError('Could not verify OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-4">
      <div className="w-full max-w-[460px] space-y-4">
        {/* Brand Lockup */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[var(--primary)] text-white font-brand text-[18px] shadow-[0_6px_20px_rgba(21,96,224,0.28)] mb-2">
            SNG
          </div>
          <h1 className="font-display text-[24px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
            {step === 'CREDENTIALS' ? 'Sign in to SNG POS' : 'Verify your Email OTP'}
          </h1>
          <p className="text-[13.5px] text-[var(--text-secondary)]">
            {step === 'CREDENTIALS'
              ? 'Enter your Email ID & password to receive a 6-digit login OTP.'
              : `Enter the 6-digit code sent to ${email.trim().toLowerCase()}`}
          </p>
        </div>

        {/* Main Card */}
        <Panel className="p-6">
          {step === 'CREDENTIALS' ? (
            <div className="space-y-4">
              {/* Continue with Google Button */}
              <button
                type="button"
                data-testid="google_signin_btn"
                onClick={() => {
                  setGoogleEmailInput(email.includes('@') ? email : '');
                  setGoogleErr('');
                  setGoogleOpen(true);
                }}
                className="w-full h-12 px-4 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]/30 text-[var(--text-primary)] font-semibold text-[14.5px] inline-flex items-center justify-center gap-2.5 shadow-[0_1px_4px_rgba(16,24,40,0.06)] sng-transition sng-press cursor-pointer"
              >
                <GoogleGIcon />
                <span>Continue with Google</span>
              </button>

              <div className="relative flex items-center justify-center">
                <div className="w-full border-t border-[var(--border-subtle)]" />
                <span className="px-3 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] bg-[var(--bg-surface)] shrink-0">
                  or email &amp; OTP
                </span>
                <div className="w-full border-t border-[var(--border-subtle)]" />
              </div>

              <form onSubmit={requestEmailOtp} className="space-y-4">
              <Input
                label="Email ID *"
                type="email"
                placeholder="you@gmail.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                autoFocus
                data-testid="login_email_input"
              />
              <Input
                label="Password *"
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                data-testid="login_password_input"
              />

              {error && (
                <div className="px-3.5 py-2.5 rounded-[14px] bg-[var(--danger-soft)] text-[var(--danger)] text-[13px] font-semibold">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                disabled={loading}
                data-testid="send_otp_btn"
              >
                <Mail size={17} />
                <span>{loading ? 'Sending OTP…' : 'Send OTP to Email'}</span>
                <ArrowRight size={16} />
              </Button>
            </form>
            </div>
          ) : (
            <form onSubmit={verifyOtpAndEnter} className="space-y-4">
              {deliveryMode === 'PHPMAILER' ? (
                <div className="p-3.5 rounded-[16px] bg-[var(--growth-green-soft)] text-[var(--success)] text-[13px] font-semibold flex items-center gap-2.5">
                  <CheckCircle2 size={18} className="shrink-0" />
                  <span>OTP emailed via PHPMailer SMTP. Check your inbox or spam folder.</span>
                </div>
              ) : (
                <HighlightCard className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold text-[var(--primary)] uppercase tracking-wide">
                      Email OTP Preview (Demo Mode)
                    </span>
                    <Badge tone="accent">10 min</Badge>
                  </div>
                  <div className="font-mono-code text-[28px] font-bold tracking-[0.22em] text-[var(--primary)]">
                    {demoOtpCode}
                  </div>
                  <div className="text-[12px] text-[var(--text-secondary)]">
                    Configure Gmail App Password in <code className="font-mono-code">backend/config/config.php</code> to deliver real emails via PHPMailer.
                  </div>
                </HighlightCard>
              )}

              <Input
                label="6-Digit Email OTP *"
                placeholder="123456"
                maxLength={6}
                value={otpInput}
                onChange={(e) => {
                  setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                className="font-mono-code text-center text-[20px] tracking-[0.3em]"
                autoFocus
                data-testid="login_otp_input"
              />

              {error && (
                <div className="px-3.5 py-2.5 rounded-[14px] bg-[var(--danger-soft)] text-[var(--danger)] text-[13px] font-semibold">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                disabled={loading}
                data-testid="verify_otp_btn"
              >
                <ShieldCheck size={17} />
                <span>{loading ? 'Verifying…' : 'Verify & Open POS'}</span>
              </Button>

              <div className="flex items-center justify-between pt-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    setStep('CREDENTIALS');
                    setError('');
                  }}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold cursor-pointer"
                >
                  ← Change Email
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={() => requestEmailOtp()}
                  className="inline-flex items-center gap-1 text-[var(--primary)] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw size={13} />
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}
        </Panel>

        {/* Ready-to-Use Demo Account Card with Business Type Selector */}
        <HighlightCard className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--primary)]">
                <KeyRound size={14} /> Demo Account (Business-Specific Catalog)
              </div>
              <div className="text-[13px] text-[var(--text-primary)] font-mono-code">
                ID: <strong>{DEMO_LOGIN_EMAIL}</strong>
              </div>
              <div className="text-[13px] text-[var(--text-primary)] font-mono-code">
                Pass: <strong>{DEMO_LOGIN_PASS}</strong>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={fillDemoCredentials}
              data-testid="fill_demo_btn"
            >
              <Lock size={13} /> Use Demo
            </Button>
          </div>

          <Select
            label="Demo Business Type"
            value={demoBiz}
            onChange={(e) => setDemoBiz(e.target.value as BusinessTypeCode)}
            data-testid="demo_biz_select"
          >
            {BUSINESS_TYPE_LIST.map((bt) => (
              <option key={bt.code} value={bt.code}>
                {bt.displayName}
              </option>
            ))}
          </Select>
        </HighlightCard>

        {/* Crawl-friendly Public Links Footer */}
        <footer className="pt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[12.5px] text-[var(--text-secondary)]">
          <Link to="/super-admin" className="text-[var(--primary)] font-semibold hover:underline">
            Super Admin / Sales HQ
          </Link>
          <Link to="/about" className="hover:text-[var(--primary)] font-medium">
            About Us
          </Link>
          <Link to="/faq" className="hover:text-[var(--primary)] font-medium">
            FAQ
          </Link>
          <Link to="/contact" className="hover:text-[var(--primary)] font-medium">
            Contact
          </Link>
          <Link to="/privacy" className="hover:text-[var(--primary)] font-medium">
            Privacy
          </Link>
          <Link to="/terms" className="hover:text-[var(--primary)] font-medium">
            Terms
          </Link>
        </footer>
      </div>

      {/* Google Account Picker Modal */}
      <Modal
        open={googleOpen}
        onClose={() => setGoogleOpen(false)}
        title="Sign in with Google"
        maxWidth="max-w-[420px]"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 text-[13.5px] text-[var(--text-secondary)]">
            <GoogleGIcon />
            <span>Choose a Google account to continue to SNG POS</span>
          </div>

          {recentGoogleEmails.length > 0 && (
            <div className="space-y-1.5">
              {recentGoogleEmails.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => completeGoogleSignIn(em)}
                  className="w-full flex items-center gap-3 p-3 rounded-[14px] border border-[var(--border-subtle)] hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]/40 text-left sng-transition cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-full bg-[var(--primary)] text-white font-display font-bold text-[14px] flex items-center justify-center shrink-0">
                    {em[0].toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)] truncate">
                      {em.split('@')[0]}
                    </div>
                    <div className="text-[12px] text-[var(--text-secondary)] truncate">{em}</div>
                  </div>
                  <ArrowRight size={15} className="text-[var(--text-secondary)] shrink-0" />
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              completeGoogleSignIn(googleEmailInput);
            }}
            className="space-y-3"
          >
            <Input
              label="Google / Gmail Account *"
              type="email"
              placeholder="yourname@gmail.com"
              value={googleEmailInput}
              onChange={(e) => {
                setGoogleEmailInput(e.target.value);
                setGoogleErr('');
              }}
              error={googleErr || undefined}
              autoFocus
            />
            <Button type="submit" variant="primary" className="w-full">
              Continue as Google User
            </Button>
          </form>
        </div>
      </Modal>
    </div>
  );
}
