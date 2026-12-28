import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Mail,
  Plus,
  MapPin,
  Lock,
  ExternalLink,
  CheckCircle2,
  Send,
  LogOut,
  Building2,
  Crown,
  KeyRound,
  UserCheck,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react';
import { db, DEFAULT_SHOP_ID } from '../../db/database';
import { loadDemoSample } from '../../db/repositories';
import {
  BUSINESS_TYPE_LIST,
  getBusinessTypeMeta,
  type BusinessTypeCode,
} from '../../domain/businessTypes';
import { formatDate, formatInr, nowMs } from '../../domain/money';
import { createYearlySubscription, saveSubscription, type PlanTier } from '../../domain/subscription';
import { usePageSeo } from '../../domain/seo';
import { useUiStore } from '../../store/uiStore';
import {
  Badge,
  Button,
  EmptyState,
  FilterPill,
  HighlightCard,
  Input,
  Modal,
  Panel,
  SearchField,
  SegmentedTabs,
  Select,
} from '../../components/ui';

export interface OnboardedMerchant {
  id: string;
  shopName: string;
  ownerName: string;
  email: string;
  phone: string;
  businessType: BusinessTypeCode;
  location: string;
  plan: PlanTier;
  dealAmountInr: number;
  notes?: string;
  onboardedAt: number;
  renewalAt: number;
  adminAccessState: 'SETUP_ACCESS' | 'HANDED_OVER';
  handedOverAt?: number | null;
}

interface SmtpState {
  configured: boolean;
  host: string;
  port: number;
  encryption: 'tls' | 'ssl';
  username: string;
  from_name: string;
  has_password: boolean;
}

const ADMIN_TOKEN_KEY = 'sng_super_admin_token_v1';
const LOCAL_MERCHANTS_KEY = 'sng_super_admin_merchants_local_v1';
const LOCAL_SMTP_KEY = 'sng_super_admin_smtp_local_v1';
const DEFAULT_ADMIN_EMAIL = 'admin@sngpos.in';
const DEFAULT_ADMIN_PASS = 'SngAdmin@2026';

function loadLocalMerchants(): OnboardedMerchant[] {
  try {
    const raw = localStorage.getItem(LOCAL_MERCHANTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

function saveLocalMerchants(list: OnboardedMerchant[]) {
  try {
    localStorage.setItem(LOCAL_MERCHANTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function SuperAdminPage() {
  usePageSeo({
    title: 'Super Admin & Sales Dashboard — SNG POS',
    description: 'SNG POS Super Admin Sales Dashboard, Client Onboarding, and Gmail SMTP Configuration.',
    path: '/super-admin',
    noIndex: true,
  });

  const navigate = useNavigate();
  const loginWithEmail = useUiStore((s) => s.loginWithEmail);
  const pushToast = useUiStore((s) => s.pushToast);

  const [adminToken, setAdminToken] = useState<string>(
    () => localStorage.getItem(ADMIN_TOKEN_KEY) || ''
  );
  const [adminEmail, setAdminEmail] = useState(DEFAULT_ADMIN_EMAIL);
  const [loginEmail, setLoginEmail] = useState(DEFAULT_ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [backendMode, setBackendMode] = useState<'PHP_LIVE' | 'LOCAL_OFFLINE'>('PHP_LIVE');

  const [tab, setTab] = useState<'SALES' | 'GMAIL'>('SALES');
  const [merchants, setMerchants] = useState<OnboardedMerchant[]>(loadLocalMerchants);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SETUP_ACCESS' | 'HANDED_OVER' | PlanTier>('ALL');

  // Gmail SMTP settings
  const [smtp, setSmtp] = useState<SmtpState>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_SMTP_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      configured: false,
      host: 'smtp.gmail.com',
      port: 587,
      encryption: 'tls',
      username: '',
      from_name: 'SNG POS Security',
      has_password: false,
    };
  });
  const [smtpUsername, setSmtpUsername] = useState(smtp.username);
  const [smtpPassword, setSmtpPassword] = useState('');
  const [smtpFromName, setSmtpFromName] = useState(smtp.from_name || 'SNG POS Security');
  const [smtpHost, setSmtpHost] = useState(smtp.host || 'smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState(String(smtp.port || 587));
  const [smtpEncryption, setSmtpEncryption] = useState<'tls' | 'ssl'>(smtp.encryption || 'tls');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [savingSmtp, setSavingSmtp] = useState(false);

  // Test OTP email
  const [testEmailTo, setTestEmailTo] = useState('');
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // Onboard New Client Modal
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [obShopName, setObShopName] = useState('');
  const [obOwnerName, setObOwnerName] = useState('');
  const [obEmail, setObEmail] = useState('');
  const [obPassword, setObPassword] = useState('');
  const [obPhone, setObPhone] = useState('');
  const [obBusinessType, setObBusinessType] = useState<BusinessTypeCode>('FASHION_RETAIL');
  const [obLocation, setObLocation] = useState('');
  const [obPlan, setObPlan] = useState<PlanTier>('GOLD');
  const [obDealAmount, setObDealAmount] = useState('10500');
  const [obNotes, setObNotes] = useState('');
  const [obBusy, setObBusy] = useState(false);

  // Handover / Revoke Access confirmation modal
  const [revokeTarget, setRevokeTarget] = useState<OnboardedMerchant | null>(null);

  const callSuperAdminApi = async (payload: Record<string, unknown>) => {
    const res = await fetch('/backend/public/super-admin-api.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      throw new Error('NO_PHP_BACKEND');
    }
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      throw new Error(json?.error || `Request failed (${res.status})`);
    }
    return json.data;
  };

  const fetchState = async (token: string) => {
    try {
      const data = await callSuperAdminApi({ action: 'get_state', admin_token: token });
      setBackendMode('PHP_LIVE');
      if (data.admin_email) setAdminEmail(data.admin_email);
      if (data.smtp) {
        setSmtp(data.smtp);
        setSmtpUsername(data.smtp.username || '');
        setSmtpFromName(data.smtp.from_name || 'SNG POS Security');
        setSmtpHost(data.smtp.host || 'smtp.gmail.com');
        setSmtpPort(String(data.smtp.port || 587));
        setSmtpEncryption(data.smtp.encryption === 'ssl' ? 'ssl' : 'tls');
      }
      if (Array.isArray(data.merchants)) {
        setMerchants(data.merchants);
        saveLocalMerchants(data.merchants);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'NO_PHP_BACKEND') {
        setBackendMode('LOCAL_OFFLINE');
      } else if (msg.toLowerCase().includes('expired') || msg.includes('401')) {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        setAdminToken('');
      }
    }
  };

  useEffect(() => {
    if (adminToken) {
      fetchState(adminToken);
    }
  }, [adminToken]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    setLoginBusy(true);
    try {
      const data = await callSuperAdminApi({
        action: 'admin_login',
        email: loginEmail.trim().toLowerCase(),
        password: loginPassword,
      });
      setBackendMode('PHP_LIVE');
      localStorage.setItem(ADMIN_TOKEN_KEY, data.admin_token);
      setAdminToken(data.admin_token);
      setAdminEmail(data.admin_email || loginEmail.trim().toLowerCase());
      pushToast({ message: 'Signed in to Super Admin HQ.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (msg === 'NO_PHP_BACKEND') {
        // Offline / GitHub Pages fallback
        if (
          loginEmail.trim().toLowerCase() === DEFAULT_ADMIN_EMAIL &&
          loginPassword === DEFAULT_ADMIN_PASS
        ) {
          setBackendMode('LOCAL_OFFLINE');
          localStorage.setItem(ADMIN_TOKEN_KEY, 'local-super-admin');
          setAdminToken('local-super-admin');
          setAdminEmail(DEFAULT_ADMIN_EMAIL);
          pushToast({ message: 'Signed in to Super Admin (Local mode).' });
        } else {
          setLoginErr(`Use ${DEFAULT_ADMIN_EMAIL} / ${DEFAULT_ADMIN_PASS} in offline mode.`);
        }
      } else {
        setLoginErr(msg);
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSmtp(true);
    setTestResult(null);
    try {
      const data = await callSuperAdminApi({
        action: 'save_smtp',
        admin_token: adminToken,
        username: smtpUsername.trim(),
        password: smtpPassword.trim(),
        from_name: smtpFromName.trim(),
        host: smtpHost.trim(),
        port: Number(smtpPort) || 587,
        encryption: smtpEncryption,
        new_admin_email: newAdminEmail.trim(),
        new_admin_password: newAdminPassword,
      });
      if (data.admin_token) {
        localStorage.setItem(ADMIN_TOKEN_KEY, data.admin_token);
        setAdminToken(data.admin_token);
      }
      if (data.admin_email) setAdminEmail(data.admin_email);
      setSmtpPassword('');
      setNewAdminPassword('');
      await fetchState(data.admin_token || adminToken);
      pushToast({ message: 'Gmail SMTP settings saved to server (config.php updated).' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save SMTP settings';
      if (msg === 'NO_PHP_BACKEND') {
        const nextSmtp: SmtpState = {
          configured: Boolean(smtpUsername.trim() && smtpPassword.trim()),
          host: smtpHost.trim() || 'smtp.gmail.com',
          port: Number(smtpPort) || 587,
          encryption: smtpEncryption,
          username: smtpUsername.trim(),
          from_name: smtpFromName.trim() || 'SNG POS Security',
          has_password: Boolean(smtpPassword.trim()),
        };
        setSmtp(nextSmtp);
        localStorage.setItem(LOCAL_SMTP_KEY, JSON.stringify(nextSmtp));
        pushToast({
          message: 'Saved locally. Open http://sng.unaux.com/super-admin to write to live PHP server.',
          tone: 'warning',
        });
      } else {
        pushToast({ message: msg, tone: 'danger' });
      }
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleTestSmtp = async () => {
    if (!testEmailTo.trim()) {
      pushToast({ message: 'Enter a recipient Gmail to test.', tone: 'warning' });
      return;
    }
    setTestingSmtp(true);
    setTestResult(null);
    try {
      await callSuperAdminApi({
        action: 'test_smtp',
        admin_token: adminToken,
        to_email: testEmailTo.trim(),
      });
      setTestResult({
        ok: true,
        msg: `Test 6-digit OTP email sent successfully to ${testEmailTo.trim()} via PHPMailer!`,
      });
      pushToast({ message: `Test OTP sent to ${testEmailTo.trim()}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send test email.';
      setTestResult({ ok: false, msg });
    } finally {
      setTestingSmtp(false);
    }
  };

  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obShopName.trim() || !obOwnerName.trim() || !obEmail.trim() || obPassword.length < 4) {
      pushToast({ message: 'Fill Shop Name, Owner Name, Client Gmail, and Password.', tone: 'warning' });
      return;
    }
    setObBusy(true);
    const payload = {
      action: 'onboard_merchant',
      admin_token: adminToken,
      shopName: obShopName.trim(),
      ownerName: obOwnerName.trim(),
      email: obEmail.trim().toLowerCase(),
      password: obPassword,
      phone: obPhone.trim(),
      businessType: obBusinessType,
      location: obLocation.trim() || 'India',
      plan: obPlan,
      dealAmountInr: Math.max(0, Number(obDealAmount) || 0),
      notes: obNotes.trim(),
    };
    try {
      const data = await callSuperAdminApi(payload);
      if (Array.isArray(data.merchants)) {
        setMerchants(data.merchants);
        saveLocalMerchants(data.merchants);
      }
      pushToast({ message: `Onboarded "${obShopName.trim()}"! Setup access is active.` });
      setOnboardOpen(false);
      setObShopName('');
      setObOwnerName('');
      setObEmail('');
      setObPassword('');
      setObPhone('');
      setObLocation('');
      setObNotes('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'NO_PHP_BACKEND') {
        const t = nowMs();
        const localRec: OnboardedMerchant = {
          id: `m_${t}`,
          shopName: payload.shopName,
          ownerName: payload.ownerName,
          email: payload.email,
          phone: payload.phone,
          businessType: payload.businessType,
          location: payload.location,
          plan: payload.plan,
          dealAmountInr: payload.dealAmountInr,
          notes: payload.notes,
          onboardedAt: t,
          renewalAt: t + 365 * 24 * 60 * 60 * 1000,
          adminAccessState: 'SETUP_ACCESS',
          handedOverAt: null,
        };
        const next = [localRec, ...merchants];
        setMerchants(next);
        saveLocalMerchants(next);
        setOnboardOpen(false);
        pushToast({ message: `Onboarded "${payload.shopName}" locally.` });
      } else {
        pushToast({ message: msg || 'Onboarding failed', tone: 'danger' });
      }
    } finally {
      setObBusy(false);
    }
  };

  const handleOpenForSetup = async (m: OnboardedMerchant) => {
    if (m.adminAccessState !== 'SETUP_ACCESS') {
      pushToast({
        message: 'Access permanently removed. You cannot open this client shop.',
        tone: 'danger',
      });
      return;
    }
    // Load the client's business category starter catalog & configure their shop profile & plan
    await loadDemoSample(m.businessType);
    await db.shops.update(DEFAULT_SHOP_ID, {
      name: m.shopName,
      ownerName: m.ownerName,
      phone: m.phone,
      address: m.location,
      businessType: m.businessType,
      onboardingCompleted: true,
      updatedAt: nowMs(),
    });
    saveSubscription(createYearlySubscription(m.plan, m.onboardedAt, 1));
    loginWithEmail(m.email);
    pushToast({
      message: `Opened "${m.shopName}" in Setup Mode. Configure their items/printers, then return to /super-admin to Remove Your Access.`,
    });
    navigate('/');
  };

  const confirmRevokeAccess = async () => {
    if (!revokeTarget) return;
    try {
      const data = await callSuperAdminApi({
        action: 'revoke_access',
        admin_token: adminToken,
        merchant_id: revokeTarget.id,
      });
      if (Array.isArray(data.merchants)) {
        setMerchants(data.merchants);
        saveLocalMerchants(data.merchants);
      }
    } catch {
      const next: OnboardedMerchant[] = merchants.map((x) =>
        x.id === revokeTarget.id
          ? { ...x, adminAccessState: 'HANDED_OVER', handedOverAt: nowMs() }
          : x
      );
      setMerchants(next);
      saveLocalMerchants(next);
    }
    pushToast({
      message: `Your access to "${revokeTarget.shopName}" has been permanently removed. Only onboarding & sales info remains visible.`,
    });
    setRevokeTarget(null);
  };

  const stats = useMemo(() => {
    const totalRevenueInr = merchants.reduce((s, m) => s + (m.dealAmountInr || 0), 0);
    const handedOverCount = merchants.filter((m) => m.adminAccessState === 'HANDED_OVER').length;
    const setupActiveCount = merchants.filter((m) => m.adminAccessState === 'SETUP_ACCESS').length;
    const goldCount = merchants.filter((m) => m.plan === 'GOLD').length;
    const silverCount = merchants.filter((m) => m.plan === 'SILVER').length;
    const basicCount = merchants.filter((m) => m.plan === 'BASIC').length;
    return {
      totalCount: merchants.length,
      totalRevenueInr,
      handedOverCount,
      setupActiveCount,
      goldCount,
      silverCount,
      basicCount,
    };
  }, [merchants]);

  const filteredMerchants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return merchants.filter((m) => {
      if (statusFilter === 'SETUP_ACCESS' && m.adminAccessState !== 'SETUP_ACCESS') return false;
      if (statusFilter === 'HANDED_OVER' && m.adminAccessState !== 'HANDED_OVER') return false;
      if (
        (statusFilter === 'BASIC' || statusFilter === 'SILVER' || statusFilter === 'GOLD') &&
        m.plan !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.shopName.toLowerCase().includes(q) ||
        m.ownerName.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q)
      );
    });
  }, [merchants, search, statusFilter]);

  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-4">
        <div className="w-full max-w-[440px] space-y-4">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[var(--primary)] text-white font-brand text-[18px] shadow-[0_6px_20px_rgba(21,96,224,0.28)] mb-2">
              SNG
            </div>
            <h1 className="font-display text-[24px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              Super Admin · Sales HQ
            </h1>
            <p className="text-[13.5px] text-[var(--text-secondary)]">
              Configure Gmail OTP delivery, onboard new shops, and track sales without accessing private merchant data.
            </p>
          </div>

          <Panel className="p-6">
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <Input
                label="Super Admin Email"
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
              <Input
                label="Password"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter Super Admin password"
                required
              />
              {loginErr && (
                <div className="p-3 rounded-[12px] bg-[var(--danger-soft)] text-[var(--danger)] text-[13px] font-semibold">
                  {loginErr}
                </div>
              )}
              <Button type="submit" variant="primary" className="w-full" disabled={loginBusy}>
                <ShieldCheck size={16} /> {loginBusy ? 'Signing in…' : 'Sign In to Super Admin'}
              </Button>
            </form>
          </Panel>

          <HighlightCard className="p-4 flex items-center justify-between gap-3">
            <div className="text-[12.5px] space-y-0.5">
              <div className="font-bold text-[var(--primary)]">Default Super Admin Login</div>
              <div className="font-mono-code text-[var(--text-primary)]">{DEFAULT_ADMIN_EMAIL}</div>
              <div className="font-mono-code text-[var(--text-secondary)]">{DEFAULT_ADMIN_PASS}</div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setLoginEmail(DEFAULT_ADMIN_EMAIL);
                setLoginPassword(DEFAULT_ADMIN_PASS);
              }}
            >
              <KeyRound size={13} /> Fill
            </Button>
          </HighlightCard>

          <div className="text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-secondary)] hover:text-[var(--primary)]"
            >
              <ArrowLeft size={14} /> Back to Shop Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-b border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[var(--primary)] text-white font-brand text-[13px] flex items-center justify-center shrink-0">
              SNG
            </div>
            <div className="min-w-0">
              <div className="font-display text-[17px] font-bold truncate">
                SNG Super Admin · Sales HQ
              </div>
              <div className="text-[12px] text-[var(--text-secondary)] truncate">
                {adminEmail} ·{' '}
                {backendMode === 'PHP_LIVE' ? 'Live PHP Server' : 'Local Mode'} ·{' '}
                {smtp.configured ? 'Gmail SMTP Ready' : 'Gmail SMTP Not Set'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => setOnboardOpen(true)}
              data-testid="superadmin_onboard_btn"
            >
              <Plus size={15} /> Onboard Shop
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                localStorage.removeItem(ADMIN_TOKEN_KEY);
                setAdminToken('');
              }}
            >
              <LogOut size={14} /> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'SALES', label: `Sales & Onboarded Shops (${merchants.length})` },
            {
              value: 'GMAIL',
              label: `Gmail SMTP & Admin Setup ${smtp.configured ? '(Active)' : '(Setup Needed)'}`,
            },
          ]}
        />

        {tab === 'SALES' ? (
          <div className="space-y-5">
            {/* Sales & Onboarding KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <HighlightCard className="p-5">
                <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  Total Onboarding Sales
                </div>
                <div className="font-display text-[26px] font-bold text-[var(--growth-green)] tabular-nums mt-1">
                  {formatInr(stats.totalRevenueInr * 100)}
                </div>
                <div className="text-[11.5px] text-[var(--text-secondary)] mt-1">
                  Gold: {stats.goldCount} · Silver: {stats.silverCount} · Basic: {stats.basicCount}
                </div>
              </HighlightCard>

              <Panel className="p-5">
                <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  Total Shops Onboarded
                </div>
                <div className="font-display text-[26px] font-bold text-[var(--text-primary)] tabular-nums mt-1">
                  {stats.totalCount}
                </div>
                <div className="text-[11.5px] text-[var(--text-secondary)] mt-1">
                  Across all 10 business types
                </div>
              </Panel>

              <Panel className="p-5">
                <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  Handed Over (Private)
                </div>
                <div className="font-display text-[26px] font-bold text-[var(--growth-green)] tabular-nums mt-1">
                  {stats.handedOverCount}
                </div>
                <div className="text-[11.5px] text-[var(--text-secondary)] mt-1">
                  Zero admin access to shop data
                </div>
              </Panel>

              <Panel className="p-5">
                <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  Setup Mode Active
                </div>
                <div className="font-display text-[26px] font-bold text-[var(--warning)] tabular-nums mt-1">
                  {stats.setupActiveCount}
                </div>
                <div className="text-[11.5px] text-[var(--text-secondary)] mt-1">
                  Pending handover to owner
                </div>
              </Panel>
            </div>

            {/* Privacy Guarantee Banner */}
            <div className="p-4 rounded-[18px] bg-[var(--primary-soft)]/60 border border-[var(--highlight-border)] flex items-start gap-3 text-[13px] text-[var(--text-primary)]">
              <ShieldCheck size={19} className="text-[var(--primary)] shrink-0 mt-0.5" />
              <div>
                <strong>Privacy-First Onboarding:</strong> While a shop is in{' '}
                <strong>Setup Mode</strong>, you can open it to add items, barcodes, and printer
                settings. Once you click <strong>Remove My Access (Hand Over)</strong>, your access
                is permanently revoked — you cannot view their bills, sales, or customers, and only
                their onboarding &amp; sales record stays on this dashboard.
              </div>
            </div>

            {/* Search & Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SearchField
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by shop name, owner, city/location, Gmail, or phone…"
                className="max-w-md"
              />
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    ['ALL', 'All'],
                    ['SETUP_ACCESS', 'Setup Active'],
                    ['HANDED_OVER', 'Handed Over'],
                    ['GOLD', 'Gold'],
                    ['SILVER', 'Silver'],
                    ['BASIC', 'Basic'],
                  ] as const
                ).map(([val, lbl]) => (
                  <FilterPill
                    key={val}
                    active={statusFilter === val}
                    onClick={() => setStatusFilter(val)}
                  >
                    {lbl}
                  </FilterPill>
                ))}
              </div>
            </div>

            {/* Onboarded Clients Table */}
            <Panel className="overflow-hidden">
              {filteredMerchants.length === 0 ? (
                <EmptyState
                  icon={<Building2 size={20} />}
                  title="No onboarded shops yet"
                  description="Click 'Onboard Shop' to create a client's Gmail login, set up their POS, and track your sales."
                  action={
                    <Button variant="primary" size="sm" onClick={() => setOnboardOpen(true)}>
                      <Plus size={14} /> Onboard First Shop
                    </Button>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="sng-table">
                    <thead>
                      <tr>
                        <th>Shop &amp; Owner</th>
                        <th>Location</th>
                        <th>Client Gmail &amp; Phone</th>
                        <th>Plan &amp; Deal</th>
                        <th>Onboarded / Renewal</th>
                        <th className="text-right">Access &amp; Handover</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMerchants.map((m) => {
                        const biz = getBusinessTypeMeta(m.businessType);
                        const handedOver = m.adminAccessState === 'HANDED_OVER';
                        return (
                          <tr key={m.id}>
                            <td>
                              <div className="font-bold text-[14px] text-[var(--text-primary)]">
                                {m.shopName}
                              </div>
                              <div className="text-[12px] text-[var(--text-secondary)] flex items-center gap-1.5 mt-0.5">
                                <span>{m.ownerName}</span>
                                <span>·</span>
                                <Badge tone="accent">{biz.shortName}</Badge>
                              </div>
                            </td>
                            <td className="text-[13px]">
                              <span className="inline-flex items-center gap-1 text-[var(--text-primary)] font-medium">
                                <MapPin size={13} className="text-[var(--primary)] shrink-0" />
                                {m.location}
                              </span>
                            </td>
                            <td>
                              <div className="font-mono-code text-[12px] text-[var(--text-primary)]">
                                {m.email}
                              </div>
                              {m.phone && (
                                <div className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                                  {m.phone}
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <Badge tone={m.plan === 'GOLD' ? 'positive' : 'accent'}>
                                  <Crown size={11} className="mr-0.5" /> {m.plan}
                                </Badge>
                              </div>
                              <div className="font-display font-bold text-[13.5px] text-[var(--growth-green)] tabular-nums mt-0.5">
                                {formatInr(m.dealAmountInr * 100)}
                              </div>
                            </td>
                            <td className="text-[12.5px] tabular-nums whitespace-nowrap">
                              <div className="text-[var(--text-primary)] font-medium">
                                {formatDate(m.onboardedAt)}
                              </div>
                              <div className="text-[var(--text-secondary)]">
                                Renew: {formatDate(m.renewalAt)}
                              </div>
                            </td>
                            <td className="text-right whitespace-nowrap">
                              {handedOver ? (
                                <div className="inline-flex flex-col items-end gap-0.5">
                                  <Badge tone="positive">
                                    <Lock size={11} className="mr-1" /> Handed Over · Private
                                  </Badge>
                                  {m.handedOverAt && (
                                    <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                                      Locked {formatDate(m.handedOverAt)}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => handleOpenForSetup(m)}
                                  >
                                    <ExternalLink size={13} /> Open &amp; Setup
                                  </Button>
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    onClick={() => setRevokeTarget(m)}
                                  >
                                    <Lock size={13} /> Remove My Access
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        ) : (
          /* Tab 2: Gmail SMTP & Super Admin Credentials */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel className="p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                    <Mail size={19} />
                  </div>
                  <div>
                    <h2 className="font-display text-[17px] font-bold">
                      Gmail SMTP Setup (PHPMailer)
                    </h2>
                    <p className="text-[12.5px] text-[var(--text-secondary)]">
                      Saves directly to <code>backend/config/config.php</code> for real OTP emails.
                    </p>
                  </div>
                </div>
                <Badge tone={smtp.configured ? 'positive' : 'warning'}>
                  {smtp.configured ? 'Configured' : 'Not Configured'}
                </Badge>
              </div>

              <div className="p-3.5 rounded-[14px] bg-[var(--bg-muted)] text-[12.5px] text-[var(--text-secondary)] space-y-1">
                <div className="font-bold text-[var(--text-primary)]">
                  How to get your 16-character Gmail App Password:
                </div>
                <div>1. Open Google Account → Security → turn ON 2-Step Verification.</div>
                <div>2. Search &ldquo;App passwords&rdquo; → create one named &ldquo;SNG POS&rdquo;.</div>
                <div>3. Paste your Gmail address + that 16-char password below and click Save.</div>
              </div>

              <form onSubmit={handleSaveSmtp} className="space-y-3.5">
                <Input
                  label="Sender Gmail Address *"
                  type="email"
                  placeholder="yourshop@gmail.com"
                  value={smtpUsername}
                  onChange={(e) => setSmtpUsername(e.target.value)}
                  required
                />
                <Input
                  label={
                    smtp.has_password
                      ? 'Gmail App Password (leave blank to keep saved)'
                      : '16-Character Gmail App Password *'
                  }
                  type="password"
                  placeholder="xxxx xxxx xxxx xxxx"
                  value={smtpPassword}
                  onChange={(e) => setSmtpPassword(e.target.value)}
                />
                <Input
                  label="Sender Display Name"
                  value={smtpFromName}
                  onChange={(e) => setSmtpFromName(e.target.value)}
                />
                <div className="grid grid-cols-3 gap-2.5">
                  <Input
                    label="SMTP Host"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                  />
                  <Input
                    label="Port"
                    type="number"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                  />
                  <Select
                    label="Encryption"
                    value={smtpEncryption}
                    onChange={(e) => setSmtpEncryption(e.target.value as 'tls' | 'ssl')}
                  >
                    <option value="tls">TLS (587)</option>
                    <option value="ssl">SSL (465)</option>
                  </Select>
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
                  <div className="text-[12.5px] font-bold text-[var(--text-secondary)]">
                    Optional: Change Super Admin Login
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Input
                      label="New Super Admin Email"
                      type="email"
                      placeholder={adminEmail}
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                    />
                    <Input
                      label="New Super Admin Password"
                      type="password"
                      placeholder="Min 6 characters"
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" variant="primary" className="w-full" disabled={savingSmtp}>
                  <CheckCircle2 size={15} />{' '}
                  {savingSmtp ? 'Saving to Server…' : 'Save Gmail SMTP Settings'}
                </Button>
              </form>
            </Panel>

            <Panel className="p-6 space-y-4 h-fit">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-[var(--growth-green-soft)] text-[var(--growth-green)] flex items-center justify-center">
                  <Send size={18} />
                </div>
                <div>
                  <h2 className="font-display text-[17px] font-bold">Test Live Gmail OTP</h2>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    Send a real 6-digit OTP email right now to verify PHPMailer delivery.
                  </p>
                </div>
              </div>

              <Input
                label="Recipient Gmail Address"
                type="email"
                placeholder="test-inbox@gmail.com"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
              />

              <Button
                type="button"
                variant="primary"
                className="w-full"
                disabled={testingSmtp}
                onClick={handleTestSmtp}
              >
                <Send size={15} /> {testingSmtp ? 'Sending Test OTP…' : 'Send Test OTP Email'}
              </Button>

              {testResult && (
                <div
                  className={`p-3.5 rounded-[14px] text-[13px] font-semibold border ${
                    testResult.ok
                      ? 'bg-[var(--growth-green-soft)]/50 border-[var(--growth-green)]/40 text-[var(--growth-green)]'
                      : 'bg-[var(--danger-soft)] border-[var(--danger)]/40 text-[var(--danger)]'
                  }`}
                >
                  {testResult.msg}
                </div>
              )}
            </Panel>
          </div>
        )}
      </main>

      {/* Onboard New Shop Modal */}
      <Modal
        open={onboardOpen}
        onClose={() => setOnboardOpen(false)}
        title="Onboard New Shop / Client"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOnboardOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={obBusy}
              onClick={handleOnboardSubmit}
              data-testid="confirm_onboard_btn"
            >
              <UserCheck size={15} /> {obBusy ? 'Onboarding…' : 'Create Client & Start Setup'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleOnboardSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Shop / Business Name *"
              placeholder="e.g. Royal Men's Wear"
              value={obShopName}
              onChange={(e) => setObShopName(e.target.value)}
              required
            />
            <Input
              label="Owner Name *"
              placeholder="e.g. Vikram Patil"
              value={obOwnerName}
              onChange={(e) => setObOwnerName(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Client Gmail ID *"
              type="email"
              placeholder="owner@gmail.com"
              value={obEmail}
              onChange={(e) => setObEmail(e.target.value)}
              required
            />
            <Input
              label="Client Login Password *"
              type="text"
              placeholder="Min 4 chars"
              value={obPassword}
              onChange={(e) => setObPassword(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Phone Number"
              placeholder="9876543210"
              value={obPhone}
              onChange={(e) => setObPhone(e.target.value)}
            />
            <Input
              label="Location (City / Area) *"
              placeholder="e.g. Pune, Maharashtra"
              value={obLocation}
              onChange={(e) => setObLocation(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Business Type"
              value={obBusinessType}
              onChange={(e) => setObBusinessType(e.target.value as BusinessTypeCode)}
            >
              {BUSINESS_TYPE_LIST.map((bt) => (
                <option key={bt.code} value={bt.code}>
                  {bt.shortName}
                </option>
              ))}
            </Select>
            <Select
              label="Yearly Plan"
              value={obPlan}
              onChange={(e) => {
                const next = e.target.value as PlanTier;
                setObPlan(next);
                setObDealAmount(next === 'BASIC' ? '5500' : next === 'SILVER' ? '7500' : '10500');
              }}
            >
              <option value="BASIC">Basic (₹5k–₹6k)</option>
              <option value="SILVER">Silver (₹7k–₹8k)</option>
              <option value="GOLD">Gold (₹10k–₹11k)</option>
            </Select>
            <Input
              label="Deal Value (₹)"
              type="number"
              value={obDealAmount}
              onChange={(e) => setObDealAmount(e.target.value)}
            />
          </div>
          <Input
            label="Onboarding Notes (optional)"
            placeholder="Hardware delivered, thermal printer connected, etc."
            value={obNotes}
            onChange={(e) => setObNotes(e.target.value)}
          />
        </form>
      </Modal>

      {/* Permanent Revoke Access / Hand Over Confirmation Modal */}
      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={`Remove Your Access · ${revokeTarget?.shopName || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRevokeTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmRevokeAccess}>
              <Lock size={14} /> Permanently Hand Over &amp; Lock Access
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-[13.5px] text-[var(--text-secondary)]">
          <div className="p-3.5 rounded-[14px] bg-[var(--warning-soft)] text-[var(--warning)] flex items-start gap-2.5 font-semibold">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <span>This action permanently removes your Super Admin access to this client&apos;s POS.</span>
          </div>
          <p>
            After handover, you will <strong>no longer be able to open</strong>{' '}
            <strong>{revokeTarget?.shopName}</strong> or view any of their bills, sales, inventory,
            or customer activity.
          </p>
          <p>
            You will still see their <strong>Sales &amp; Onboarding record</strong> here (Shop Name,
            Owner, Location, Plan, Deal Value, and Onboarding/Renewal Dates).
          </p>
        </div>
      </Modal>
    </div>
  );
}
