import { useEffect, useState } from 'react';

/**
 * SNG POS Yearly Subscription & Strict Plan Feature-Gating Engine
 *
 * Plans:
 * - BASIC  (₹5,000 – ₹6,000 · Annual Renewal ₹2,000): Single Access Panel, 1 Device, Core Billing & Inventory
 * - SILVER (₹7,000 – ₹8,000 · 1-Yr ₹3,000 / 2-Yr ₹5,000): + Dual Access Panel (2 devices/staff), Owner's Private Panel (Reports, Money In/Out, Expenses, Shifts, WhatsApp Offers, Greetings), Loyalty Card
 * - GOLD   (₹10,000 – ₹11,000 · 1-Yr ₹4,000 / 2-Yr ₹6,000 / 3-Yr ₹10,000): + Barcode Printing Software, Unlimited Multi-Device & Staff Access
 */

export type PlanTier = 'BASIC' | 'SILVER' | 'GOLD';

export interface PlanEntitlements {
  tier: PlanTier;
  name: string;
  priceRange: string;
  renewalLabel: string;
  maxDevices: number; // 1 for BASIC, 2 for SILVER, 999 for GOLD
  maxStaff: number; // 1 for BASIC, 2 for SILVER, 999 for GOLD
  hasOwnerPrivatePanel: boolean; // Reports, Money In/Out, Expenses, Shifts, WhatsApp Offers, Greetings
  hasLoyaltyCard: boolean; // /settings/loyalty + POS loyalty coin redemption
  hasBarcodeSoftware: boolean; // /barcodes + hang-tag printing
  hasDualOrMultiAccess: boolean; // /staff + /devices
  features: string[];
}

export interface SubscriptionRecord {
  plan: PlanTier;
  startedAt: number;
  expiresAt: number;
  durationYears: number;
}

export const SALES_WHATSAPP_NUMBER = '917385629784';
export const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;
export const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const SUB_STORAGE_KEY = 'sng_pos_subscription_v11';
const REFERRALS_STORAGE_KEY = 'sng_pos_referrals_v11';

export interface ReferralRewardRecord {
  id: string;
  friendName: string;
  planBought: PlanTier;
  rewardDays: number;
  createdAt: number;
}

export const PLAN_CATALOG: Record<PlanTier, PlanEntitlements> = {
  BASIC: {
    tier: 'BASIC',
    name: 'Basic Plan',
    priceRange: '₹5,000 – ₹6,000',
    renewalLabel: 'Annual Renewal: ₹2,000',
    maxDevices: 1,
    maxStaff: 1,
    hasOwnerPrivatePanel: false,
    hasLoyaltyCard: false,
    hasBarcodeSoftware: false,
    hasDualOrMultiAccess: false,
    features: [
      'POS Billing Machine, Type-C Cable & Adapter',
      'Billing and Receipt Software',
      'One-Year Warranty',
      'Single Access Panel',
      'Only One Device Supported',
      'Annual Renewal: ₹2,000',
    ],
  },
  SILVER: {
    tier: 'SILVER',
    name: 'Silver Plan',
    priceRange: '₹7,000 – ₹8,000',
    renewalLabel: '1-Yr: ₹3,000 · 2-Yr: ₹5,000',
    maxDevices: 2,
    maxStaff: 2,
    hasOwnerPrivatePanel: true,
    hasLoyaltyCard: true,
    hasBarcodeSoftware: false,
    hasDualOrMultiAccess: true,
    features: [
      'POS Billing Machine, Type-C Cable, Adapter & Machine Cover',
      'Billing and Receipt Software + One-Year Warranty',
      'Dual Access Panel (up to 2 devices/staff)',
      "Owner's Private Panel (Reports, Profit, Money In/Out, Offers)",
      'Loyalty Card & Points Included',
      '1-Yr Renewal: ₹3,000 · 2-Yr Renewal: ₹5,000',
    ],
  },
  GOLD: {
    tier: 'GOLD',
    name: 'Gold Plan',
    priceRange: '₹10,000 – ₹11,000',
    renewalLabel: '1-Yr: ₹4,000 · 2-Yr: ₹6,000 · 3-Yr: ₹10,000',
    maxDevices: 999,
    maxStaff: 999,
    hasOwnerPrivatePanel: true,
    hasLoyaltyCard: true,
    hasBarcodeSoftware: true,
    hasDualOrMultiAccess: true,
    features: [
      'POS Billing Machine, Type-C Cable, Adapter & Machine Cover',
      'Billing, Receipt & Barcode Printing Software',
      'One-Year Warranty + Loyalty Card Included',
      "Owner's Private Panel & Multiple Device Access",
      '1-Yr: ₹4,000 · 2-Yr: ₹6,000 · 3-Yr: ₹10,000',
    ],
  },
};

export const PLAN_LIST: PlanEntitlements[] = [
  PLAN_CATALOG.BASIC,
  PLAN_CATALOG.SILVER,
  PLAN_CATALOG.GOLD,
];

export function createYearlySubscription(
  plan: PlanTier,
  now = Date.now(),
  durationYears = 1
): SubscriptionRecord {
  const yrs = Math.max(1, Math.min(3, Math.round(durationYears)));
  return {
    plan,
    startedAt: now,
    expiresAt: now + yrs * ONE_YEAR_MS,
    durationYears: yrs,
  };
}

export function loadSubscription(now = Date.now()): SubscriptionRecord {
  try {
    const raw = localStorage.getItem(SUB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SubscriptionRecord>;
      if (
        parsed &&
        (parsed.plan === 'BASIC' || parsed.plan === 'SILVER' || parsed.plan === 'GOLD') &&
        typeof parsed.startedAt === 'number' &&
        typeof parsed.expiresAt === 'number'
      ) {
        return {
          plan: parsed.plan,
          startedAt: parsed.startedAt,
          expiresAt: parsed.expiresAt,
          durationYears: parsed.durationYears || 1,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  const initial = createYearlySubscription('GOLD', now, 1);
  saveSubscription(initial);
  return initial;
}

export function saveSubscription(record: SubscriptionRecord): void {
  try {
    localStorage.setItem(SUB_STORAGE_KEY, JSON.stringify(record));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sng-subscription-changed', { detail: record }));
    }
  } catch {
    // ignore
  }
}

export function isSubscriptionExpired(sub: SubscriptionRecord, now = Date.now()): boolean {
  return now >= sub.expiresAt;
}

export function getDaysRemaining(sub: SubscriptionRecord, now = Date.now()): number {
  const diff = sub.expiresAt - now;
  if (diff <= 0) return 0;
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

export function getPlanEntitlements(plan: PlanTier): PlanEntitlements {
  return PLAN_CATALOG[plan] || PLAN_CATALOG.BASIC;
}

/**
 * Strict route-level access check for the active plan.
 * Returns null if allowed, or the minimum required PlanTier if blocked.
 */
export function requiredPlanForRoute(pathname: string): PlanTier | null {
  if (pathname === '/barcodes' || pathname.startsWith('/barcodes/')) {
    return 'GOLD';
  }
  if (
    pathname === '/settings/loyalty' ||
    pathname === '/reports' ||
    pathname.startsWith('/reports/') ||
    pathname === '/transactions/money-in' ||
    pathname === '/transactions/money-out' ||
    pathname === '/transactions/expense' ||
    pathname === '/whatsapp-offers' ||
    pathname === '/greetings' ||
    pathname === '/staff'
  ) {
    return 'SILVER';
  }
  return null;
}

const PLAN_RANK: Record<PlanTier, number> = { BASIC: 1, SILVER: 2, GOLD: 3 };

export function isRouteAllowedForPlan(pathname: string, plan: PlanTier): boolean {
  const required = requiredPlanForRoute(pathname);
  if (!required) return true;
  return PLAN_RANK[plan] >= PLAN_RANK[required];
}

export function buildPlanWhatsAppUrl(params: {
  plan: PlanTier;
  shopName?: string;
  isRenewal?: boolean;
  durationYears?: number;
}): string {
  const meta = PLAN_CATALOG[params.plan];
  const yrs = params.durationYears || 1;
  const shopPart = params.shopName?.trim() ? ` for my business "${params.shopName.trim()}"` : '';
  const text = params.isRenewal
    ? `Hello SNG POS Team, I would like to renew my ${meta.name} (${yrs}-Year Subscription, ${meta.renewalLabel})${shopPart}. Please share the payment details and activation steps.`
    : `Hello SNG POS Team, I would like to purchase the ${meta.name} (${meta.priceRange}, 1-Year Subscription)${shopPart}. Please share more details and payment options.`;
  return `https://wa.me/${SALES_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export function useSubscription() {
  const [sub, setSub] = useState<SubscriptionRecord>(() => loadSubscription());
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const onChanged = () => {
      setSub(loadSubscription());
      setNow(Date.now());
    };
    window.addEventListener('sng-subscription-changed', onChanged);
    window.addEventListener('storage', onChanged);
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => {
      window.removeEventListener('sng-subscription-changed', onChanged);
      window.removeEventListener('storage', onChanged);
      window.clearInterval(timer);
    };
  }, []);

  const expired = isSubscriptionExpired(sub, now);
  const daysRemaining = getDaysRemaining(sub, now);
  const entitlements = getPlanEntitlements(sub.plan);

  const selectPlan = (plan: PlanTier, durationYears = 1) => {
    const next = createYearlySubscription(plan, Date.now(), durationYears);
    saveSubscription(next);
    setSub(next);
    setNow(Date.now());
  };

  const addFreeMonth = () => {
    const current = loadSubscription();
    const base = Math.max(Date.now(), current.expiresAt);
    const next: SubscriptionRecord = {
      ...current,
      expiresAt: base + ONE_MONTH_MS,
    };
    saveSubscription(next);
    setSub(next);
    setNow(Date.now());
    return next;
  };

  return {
    sub,
    expired,
    daysRemaining,
    entitlements,
    selectPlan,
    addFreeMonth,
  };
}

export function loadReferralRewards(): ReferralRewardRecord[] {
  try {
    const raw = localStorage.getItem(REFERRALS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as ReferralRewardRecord[];
  } catch {
    // ignore
  }
  return [];
}

export function recordReferralConversion(params: {
  friendName: string;
  planBought: PlanTier;
}): { reward: ReferralRewardRecord; subscription: SubscriptionRecord } {
  const current = loadSubscription();
  const base = Math.max(Date.now(), current.expiresAt);
  const nextSub: SubscriptionRecord = {
    ...current,
    expiresAt: base + ONE_MONTH_MS,
  };
  saveSubscription(nextSub);

  const reward: ReferralRewardRecord = {
    id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    friendName: params.friendName.trim() || 'Referred Shopkeeper',
    planBought: params.planBought,
    rewardDays: 30,
    createdAt: Date.now(),
  };
  const existing = loadReferralRewards();
  const updated = [reward, ...existing];
  try {
    localStorage.setItem(REFERRALS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return { reward, subscription: nextSub };
}
