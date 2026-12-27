import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_SHOP_ID, ensureInitialized } from '../db/database';
import { AppShell } from './AppShell';
import { LoginPage } from '../features/auth/LoginPage';
import { OnboardingPage } from '../features/onboarding/OnboardingPage';
import { useUiStore } from '../store/uiStore';
import { HomePage } from '../features/dashboard/HomePage';
import { BillingPage } from '../features/billing/BillingPage';
import { ItemsPage } from '../features/catalog/ItemsPage';
import { InventoryPage } from '../features/inventory/InventoryPage';
import { BarcodesPage } from '../features/barcodes/BarcodesPage';
import { CustomersPage } from '../features/customers/CustomersPage';
import { WhatsAppOffersPage } from '../features/customers/WhatsAppOffersPage';
import { SuppliersPage } from '../features/suppliers/SuppliersPage';
import { TransactionsPage } from '../features/transactions/TransactionsPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { PrintersPage } from '../features/printers/PrintersPage';
import { StaffPage } from '../features/staff/StaffPage';
import {
  AppearanceLanguageSettingsPage,
  BackupDataSettingsPage,
  BillDesignSettingsPage,
  BillingOptionsSettingsPage,
  DiagnosticsSettingsPage,
  IndustryConfigSettingsPage,
  LoyaltyDiscountsSettingsPage,
  PaymentsGstSettingsPage,
  SettingsOverviewPage,
  ShopProfileSettingsPage,
  VoiceGuidanceSettingsPage,
} from '../features/settings/SettingsSubPages';
import {
  ActiveDevicesPage,
  FeedbackPage,
  GreetingsPage,
  HelpSupportPage,
  PlanSubscriptionPage,
  ReferralsPage,
} from '../features/growth/GrowthPages';
import { KitchenDisplayPage, TablesPage, TakeOrderPage } from '../features/restaurant/RestaurantPages';
import { BakeryHub, ElectronicsHub, GeneralStoreHub, SalonHub } from '../features/industries/FirstWaveHubs';
import { BooksHub, FootwearHub, GymHub, JewelleryHub } from '../features/industries/ExpansionHubs';
import { FashionHub } from '../features/industries/FashionHub';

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
    <BrowserRouter basename={base === '/' ? undefined : base.replace(/\/$/, '')}>
      <BootGate>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/onboarding"
            element={
              <RequireAuth>
                <OnboardingPage />
              </RequireAuth>
            }
          />
          <Route
            element={
              <RequireOnboarding>
                <AppShell />
              </RequireOnboarding>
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
            <Route path="/settings/diagnostics" element={<DiagnosticsSettingsPage />} />
            <Route path="/industry-config" element={<IndustryConfigSettingsPage />} />

            {/* More Tools & Help/Feedback Routes */}
            <Route path="/greetings" element={<GreetingsPage />} />
            <Route path="/premium" element={<PlanSubscriptionPage />} />
            <Route path="/devices" element={<ActiveDevicesPage />} />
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

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BootGate>
    </BrowserRouter>
  );
}
