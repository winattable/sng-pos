import { beforeEach, describe, expect, it } from 'vitest';
import { normalizeWhatsAppPhone, renderOfferTemplate } from '../whatsapp';
import {
  getDefaultVisibilityForRole,
  getStaffVisibility,
  saveStaffVisibility,
  summarizeVisibility,
} from '../staffVisibility';
import {
  ONE_MONTH_MS,
  ONE_YEAR_MS,
  buildPlanWhatsAppUrl,
  createYearlySubscription,
  getDaysRemaining,
  isRouteAllowedForPlan,
  isSubscriptionExpired,
  loadReferralRewards,
  recordReferralConversion,
  saveSubscription,
} from '../subscription';

// Simple in-memory localStorage mock for Node Vitest environment
const memoryStore = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => memoryStore.get(k) ?? null,
      setItem: (k: string, v: string) => memoryStore.set(k, v),
      removeItem: (k: string) => memoryStore.delete(k),
      clear: () => memoryStore.clear(),
    },
    configurable: true,
  });
}

describe('WhatsApp Bulk Offers & Staff Visibility', () => {
  beforeEach(() => {
    memoryStore.clear();
  });

  it('1. normalizes WhatsApp phone numbers and renders {name}/{shop} templates', () => {
    expect(normalizeWhatsAppPhone('98765 43210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('09876543210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('+91-98765-43210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('12345')).toBeNull();

    const rendered = renderOfferTemplate(
      'Hi {name}! Special offer at {shop}.',
      'Aarav',
      'SNG Demo Mart'
    );
    expect(rendered).toBe('Hi Aarav! Special offer at SNG Demo Mart.');
  });

  it('2. applies StaffVisibility presets per role, persists custom overrides per userId, and locks OWNER to full access', () => {
    const cashierPreset = getDefaultVisibilityForRole('CASHIER');
    expect(cashierPreset.canBill).toBe(true);
    expect(cashierPreset.canViewBarcodes).toBe(false);
    expect(cashierPreset.canViewCustomers).toBe(false);
    expect(cashierPreset.canViewSuppliers).toBe(false);
    expect(cashierPreset.canViewReports).toBe(false);
    expect(cashierPreset.canManageSettings).toBe(false);

    const managerPreset = getDefaultVisibilityForRole('MANAGER');
    expect(managerPreset.canViewReports).toBe(true);
    expect(managerPreset.canManageSettings).toBe(false);

    // Save custom override for a specific cashier
    saveStaffVisibility('user_cashier_1', { ...cashierPreset, canViewInventory: true });
    const loaded = getStaffVisibility('user_cashier_1', 'CASHIER');
    expect(loaded.canViewInventory).toBe(true);
    expect(loaded.canViewSuppliers).toBe(false);
    expect(summarizeVisibility('CASHIER', loaded)).toContain('Billing');
    expect(summarizeVisibility('CASHIER', loaded)).toContain('Inventory');

    // OWNER always retains full access even if someone writes a restrictive override
    saveStaffVisibility('user_owner', { ...cashierPreset, canBill: false, canManageSettings: false });
    const ownerVis = getStaffVisibility('user_owner', 'OWNER');
    expect(ownerVis.canBill).toBe(true);
    expect(ownerVis.canManageSettings).toBe(true);
    expect(summarizeVisibility('OWNER', ownerVis)).toBe('All screens visible');
  });

  it('3. hides disabled sidebar sections for a restricted staff member', () => {
    const vis = getStaffVisibility('user_kitchen_1', 'KITCHEN');
    expect(vis.canBill).toBe(false);
    expect(vis.canViewInventory).toBe(false);
    expect(vis.canViewBarcodes).toBe(false);
    expect(vis.canViewCustomers).toBe(false);
    expect(vis.canViewSuppliers).toBe(false);
    expect(vis.canViewReports).toBe(false);
    expect(vis.canViewExpenses).toBe(false);
    expect(vis.canManageSettings).toBe(false);
    expect(summarizeVisibility('KITCHEN', vis)).toBe('Kitchen & Orders only');
  });

  it('4. enforces strict plan feature gating, exact 1-year expiry, and WhatsApp checkout (+91 73856 29784)', () => {
    // BASIC blocks Barcodes, Loyalty, Reports, Money In/Out, Staff, Devices, WhatsApp Offers
    expect(isRouteAllowedForPlan('/new-bill', 'BASIC')).toBe(true);
    expect(isRouteAllowedForPlan('/barcodes', 'BASIC')).toBe(false);
    expect(isRouteAllowedForPlan('/settings/loyalty', 'BASIC')).toBe(false);
    expect(isRouteAllowedForPlan('/reports', 'BASIC')).toBe(false);
    expect(isRouteAllowedForPlan('/staff', 'BASIC')).toBe(false);
    expect(isRouteAllowedForPlan('/transactions/money-in', 'BASIC')).toBe(false);

    // SILVER unlocks Loyalty, Reports, Money In/Out, Staff, Devices — still blocks Barcodes
    expect(isRouteAllowedForPlan('/settings/loyalty', 'SILVER')).toBe(true);
    expect(isRouteAllowedForPlan('/reports', 'SILVER')).toBe(true);
    expect(isRouteAllowedForPlan('/staff', 'SILVER')).toBe(true);
    expect(isRouteAllowedForPlan('/barcodes', 'SILVER')).toBe(false);

    // GOLD unlocks everything including Barcodes
    expect(isRouteAllowedForPlan('/barcodes', 'GOLD')).toBe(true);

    // Exact 1-year subscription expiry
    const t0 = Date.UTC(2026, 0, 1, 10, 0, 0);
    const sub = createYearlySubscription('GOLD', t0, 1);
    expect(isSubscriptionExpired(sub, t0 + ONE_YEAR_MS - 1)).toBe(false);
    expect(getDaysRemaining(sub, t0 + ONE_YEAR_MS - 1)).toBe(1);
    expect(isSubscriptionExpired(sub, t0 + ONE_YEAR_MS)).toBe(true);
    expect(getDaysRemaining(sub, t0 + ONE_YEAR_MS)).toBe(0);

    // WhatsApp checkout URL points to +91 73856 29784 with pre-filled professional message
    const url = buildPlanWhatsAppUrl({ plan: 'GOLD', shopName: 'Trendz Fashion Studio' });
    expect(url).toContain('https://wa.me/917385629784?text=');
    expect(decodeURIComponent(url)).toContain('Gold Plan');
    expect(decodeURIComponent(url)).toContain('Trendz Fashion Studio');

    // Referral conversion adds +1 Month FREE (+30 days)
    saveSubscription(sub);
    const conv = recordReferralConversion({ friendName: 'Sharma Menswear', planBought: 'BASIC' });
    expect(conv.subscription.expiresAt).toBe(sub.expiresAt + ONE_MONTH_MS);
    expect(loadReferralRewards()).toHaveLength(1);
    expect(loadReferralRewards()[0].friendName).toBe('Sharma Menswear');
  });
});
