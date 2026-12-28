import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_SHOP_ID, ensureInitialized } from '../db/database';
import { AppShell } from './AppShell';
import { LoginPage } from '../features/auth/LoginPage';
import { OnboardingPage } from '../features/onboarding/OnboardingPage';
import { useUiStore } from '../store/uiStore';
import { HomePage } from '../features/dashboard/HomePage';
import { BillingPage } from '../features/billing/BillingPage';
import {
  AboutPage,
  AppErrorBoundary,
  ContactPage,
  FaqPage,
  NotFoundPage,
  PrivacyPolicyPage,
  ServerErrorPage,
  TermsPage,
} from '../features/public/PublicPages';

// Code-split secondary & industry routes for fast Core Web Vitals & Lighthouse 95+
const ItemsPage = lazy(() =>
  import('../features/catalog/ItemsPage').then((m) => ({ default: m.ItemsPage }))
);
const InventoryPage = lazy(() =>
  import('../features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const BarcodesPage = lazy(() =>
  import('../features/barcodes/BarcodesPage').then((m) => ({ default: m.BarcodesPage }))
);
const CustomersPage = lazy(() =>
  import('../features/customers/CustomersPage').then((m) => ({ default: m.CustomersPage }))
);
const WhatsAppOffersPage = lazy(() =>
  import('../features/customers/WhatsAppOffersPage').then((m) => ({
    default: m.WhatsAppOffersPage,
  }))
);
const SuppliersPage = lazy(() =>
  import('../features/suppliers/SuppliersPage').then((m) => ({ default: m.SuppliersPage }))
);
const TransactionsPage = lazy(() =>
  import('../features/transactions/TransactionsPage').then((m) => ({
    default: m.TransactionsPage,
  }))
);
const ReportsPage = lazy(() =>
  import('../features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const PrintersPage = lazy(() =>
  import('../features/printers/PrintersPage').then((m) => ({ default: m.PrintersPage }))
);
const StaffPage = lazy(() =>
  import('../features/staff/StaffPage').then((m) => ({ default: m.StaffPage }))
);

const SettingsOverviewPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.SettingsOverviewPage,
  }))
);
const ShopProfileSettingsPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.ShopProfileSettingsPage,
  }))
);
const LoyaltyDiscountsSettingsPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.LoyaltyDiscountsSettingsPage,
  }))
);
const BillingOptionsSettingsPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.BillingOptionsSettingsPage,
  }))
);
const PaymentsGstSettingsPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.PaymentsGstSettingsPage,
  }))
);
const BillDesignSettingsPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.BillDesignSettingsPage,
  }))
);
const IndustryConfigSettingsPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.IndustryConfigSettingsPage,
  }))
);
const AppearanceLanguageSettingsPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.AppearanceLanguageSettingsPage,
  }))
);
const VoiceGuidanceSettingsPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.VoiceGuidanceSettingsPage,
  }))
);
const BackupDataSettingsPage = lazy(() =>
  import('../features/settings/SettingsSubPages').then((m) => ({
    default: m.BackupDataSettingsPage,
  }))
);

const GreetingsPage = lazy(() =>
  import('../features/growth/GrowthPages').then((m) => ({ default: m.GreetingsPage }))
);
const PlanSubscriptionPage = lazy(() =>
  import('../features/growth/GrowthPages').then((m) => ({ default: m.PlanSubscriptionPage }))
);
const ReferralsPage = lazy(() =>
  import('../features/growth/GrowthPages').then((m) => ({ default: m.ReferralsPage }))
);
const HelpSupportPage = lazy(() =>
  import('../features/growth/GrowthPages').then((m) => ({ default: m.HelpSupportPage }))
);
const FeedbackPage = lazy(() =>
  import('../features/growth/GrowthPages').then((m) => ({ default: m.FeedbackPage }))
);

const TablesPage = lazy(() =>
  import('../features/restaurant/RestaurantPages').then((m) => ({ default: m.TablesPage }))
);
const TakeOrderPage = lazy(() =>
  import('../features/restaurant/RestaurantPages').then((m) => ({ default: m.TakeOrderPage }))
);
const KitchenDisplayPage = lazy(() =>
  import('../features/restaurant/RestaurantPages').then((m) => ({
    default: m.KitchenDisplayPage,
  }))
);

const GeneralStoreHub = lazy(() =>
  import('../features/industries/FirstWaveHubs').then((m) => ({ default: m.GeneralStoreHub }))
);
const BakeryHub = lazy(() =>
  import('../features/industries/FirstWaveHubs').then((m) => ({ default: m.BakeryHub }))
);
const SalonHub = lazy(() =>
  import('../features/industries/FirstWaveHubs').then((m) => ({ default: m.SalonHub }))
);
const ElectronicsHub = lazy(() =>
  import('../features/industries/FirstWaveHubs').then((m) => ({ default: m.ElectronicsHub }))
);
const GymHub = lazy(() =>
  import('../features/industries/ExpansionHubs').then((m) => ({ default: m.GymHub }))
);
const JewelleryHub = lazy(() =>
  import('../features/industries/ExpansionHubs').then((m) => ({ default: m.JewelleryHub }))
);
const BooksHub = lazy(() =>
  import('../features/industries/ExpansionHubs').then((m) => ({ default: m.BooksHub }))
);
const FootwearHub = lazy(() =>
  import('../features/industries/ExpansionHubs').then((m) => ({ default: m.FootwearHub }))
);
const FashionHub = lazy(() =>
  import('../features/industries/FashionHub').then((m) => ({ default: m.FashionHub }))
);
const SuperAdminPage = lazy(() =>
  import('../features/superadmin/SuperAdminPage').then((m) => ({ default: m.SuperAdminPage }))
);

function RouteFallback() {
  return (
    <div className="py-16 flex items-center justify-center text-[13px] text-[var(--text-secondary)]">
      Loading…
    </div>
  );
}

function BootGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    ensureInitialized().then(() => setReady(true));
  }, []);

  const shop = useLiveQuery(() => (ready ? db.shops.get(DEFAULT_SHOP_ID) : undefined), [ready]);

  if (!ready || !shop) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center text-[13px] text-[var(--text-secondary)]">
        Loading SNG POS…
      </div>
    );
  }

  return <>{children}</>;
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const authEmail = useUiStore((s) => s.authEmail);
  if (!authEmail) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequireOnboarding({ children }: { children: React.ReactNode }) {
  const authEmail = useUiStore((s) => s.authEmail);
  const shop = useLiveQuery(() => db.shops.get(DEFAULT_SHOP_ID));
  if (!authEmail) {
    return <Navigate to="/login" replace />;
  }
  if (!shop) return null;
  if (!shop.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

export function AppRouter() {
  const base = import.meta.env.BASE_URL || '/';
  return (
    <AppErrorBoundary>
      <BrowserRouter basename={base === '/' ? undefined : base.replace(/\/$/, '')}>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* Public SEO, Legal & Error Pages (crawlable without login) */}
            <Route path="/about" element={<AboutPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/500" element={<ServerErrorPage />} />
            <Route path="/404" element={<NotFoundPage />} />

            {/* Super Admin Sales HQ & Gmail SMTP Panel */}
            <Route
              path="/super-admin"
              element={
                <BootGate>
                  <SuperAdminPage />
                </BootGate>
              }
            />

            {/* Auth & POS App */}
            <Route
              path="/login"
              element={
                <BootGate>
                  <LoginPage />
                </BootGate>
              }
            />
            <Route
              path="/onboarding"
              element={
                <BootGate>
                  <RequireAuth>
                    <OnboardingPage />
                  </RequireAuth>
                </BootGate>
              }
            />
            <Route
              element={
                <BootGate>
                  <RequireOnboarding>
                    <AppShell />
                  </RequireOnboarding>
                </BootGate>
              }
            >
              <Route path="/" element={<HomePage />} />
              <Route path="/new-bill" element={<BillingPage />} />
              <Route path="/new-bill/:orderId" element={<BillingPage />} />
              <Route path="/items" element={<ItemsPage />} />
              <Route path="/items/low-stock" element={<InventoryPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/inventory/low-stock" element={<InventoryPage />} />
              <Route path="/barcodes" element={<BarcodesPage />} />
              <Route path="/barcode-studio" element={<Navigate to="/barcodes" replace />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/whatsapp-offers" element={<WhatsAppOffersPage />} />
              <Route path="/suppliers" element={<SuppliersPage />} />
              <Route path="/transactions/:kind" element={<TransactionsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/reports/:reportType" element={<ReportsPage />} />
              <Route path="/printers" element={<PrintersPage />} />
              <Route path="/staff" element={<StaffPage />} />

              {/* Dedicated Settings Routes */}
              <Route path="/settings" element={<SettingsOverviewPage />} />
              <Route path="/settings/profile" element={<ShopProfileSettingsPage />} />
              <Route path="/settings/loyalty" element={<LoyaltyDiscountsSettingsPage />} />
              <Route path="/settings/billing" element={<BillingOptionsSettingsPage />} />
              <Route path="/settings/payments-gst" element={<PaymentsGstSettingsPage />} />
              <Route path="/settings/bill-design" element={<BillDesignSettingsPage />} />
              <Route path="/settings/industry-config" element={<IndustryConfigSettingsPage />} />
              <Route path="/settings/appearance" element={<AppearanceLanguageSettingsPage />} />
              <Route path="/settings/voice" element={<VoiceGuidanceSettingsPage />} />
              <Route path="/settings/data" element={<BackupDataSettingsPage />} />
              <Route path="/settings/diagnostics" element={<Navigate to="/settings" replace />} />
              <Route path="/industry-config" element={<IndustryConfigSettingsPage />} />

              {/* More Tools & Help/Feedback Routes */}
              <Route path="/greetings" element={<GreetingsPage />} />
              <Route path="/premium" element={<PlanSubscriptionPage />} />
              <Route path="/devices" element={<Navigate to="/" replace />} />
              <Route path="/referrals" element={<ReferralsPage />} />
              <Route path="/help" element={<HelpSupportPage />} />
              <Route path="/feedback" element={<FeedbackPage />} />

              {/* Restaurant */}
              <Route path="/tables" element={<TablesPage />} />
              <Route path="/order/:orderId" element={<TakeOrderPage />} />
              <Route path="/kitchen" element={<KitchenDisplayPage />} />

              {/* Industry Hubs */}
              <Route path="/general-store" element={<GeneralStoreHub />} />
              <Route path="/bakery" element={<BakeryHub />} />
              <Route path="/salon" element={<SalonHub />} />
              <Route path="/electronics" element={<ElectronicsHub />} />
              <Route path="/gym" element={<GymHub />} />
              <Route path="/jewellery" element={<JewelleryHub />} />
              <Route path="/books" element={<BooksHub />} />
              <Route path="/footwear" element={<FootwearHub />} />
              <Route path="/fashion/*" element={<FashionHub />} />
            </Route>

            {/* Custom 404 Not Found Page */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
