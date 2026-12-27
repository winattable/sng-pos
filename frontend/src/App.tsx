import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { QrCode, X } from 'lucide-react';
import { SngProvider, useSng } from './store/SngContext';
import { AppShell } from './components/AppShell';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { HomePage } from './pages/merchant/HomePage';
import { BillingPage } from './pages/merchant/BillingPage';
import { ItemsPage } from './pages/merchant/ItemsPage';
import { CustomersPage } from './pages/merchant/CustomersPage';
import { SuppliersPage } from './pages/merchant/SuppliersPage';
import { BarcodeStudioPage } from './pages/merchant/BarcodeStudioPage';
import { TablesPage } from './pages/merchant/TablesPage';
import { KitchenPage } from './pages/merchant/KitchenPage';
import { TransactionsPage } from './pages/merchant/TransactionsPage';
import { ReportsPage } from './pages/merchant/ReportsPage';
import { MorePage } from './pages/merchant/MorePage';
import { LoyaltyPage } from './pages/merchant/LoyaltyPage';
import { hasPerm, type StaffPermissions } from './types/sng';
import { BillViewPage } from './components/ReceiptModal';
import { IndustryHubPage } from './pages/industry/IndustryHubPage';
import { IndustryConfigPage } from './pages/industry/IndustryConfigPage';
import { OnboardingPage } from './pages/onboarding/OnboardingPage';
import { FashionSuitePage } from './pages/fashion/FashionSuitePage';
import {
  AdminBillingPage,
  AdminDataPage,
  AdminDevicesPage,
  AdminPlanPage,
  AdminPrintersPage,
  AdminShopPage,
  AdminStaffPage,
} from './pages/admin/AdminPages';
import { formatPaise } from './utils/money';

const BarcodeScannerModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { state } = useSng();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const match = code.trim()
    ? state.items.find(
        (i) =>
          i.barcode.toLowerCase() === code.trim().toLowerCase() ||
          i.itemCode.toLowerCase() === code.trim().toLowerCase()
      )
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] p-5 space-y-4 shadow-2xl sng-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode size={20} className="text-[var(--sng-primary)]" />
            <h3 className="text-[18px] font-bold">Scan Barcode / QR</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="rounded-[18px] bg-[var(--sng-surface-muted)] border border-dashed border-[var(--sng-highlight-border)] p-6 text-center space-y-2">
          <QrCode size={40} className="mx-auto text-[var(--sng-primary)]" />
          <div className="text-[13.5px] font-semibold">USB / Bluetooth scanner ready</div>
          <div className="text-[12px] text-[var(--sng-text-secondary)]">
            Point a hardware scanner or type a barcode below (e.g. <code>8901001</code>).
          </div>
        </div>
        <input
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Barcode or item code (e.g. 8901001)"
          className="w-full rounded-xl border border-[var(--sng-border)] px-3.5 py-2.5 text-[14.5px] bg-[var(--sng-surface)] outline-none focus:border-[var(--sng-primary)]"
        />
        {match ? (
          <div className="rounded-xl bg-[var(--sng-success-soft)] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-[var(--sng-success)] truncate">{match.name}</div>
              <div className="text-[12px] text-[var(--sng-text-secondary)]">
                {formatPaise(match.pricePaise)} · Stock: {match.stockQuantity} {match.unit}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(`/billing/new?add=${encodeURIComponent(match.id)}`);
              }}
              className="px-3 py-1.5 rounded-full bg-[var(--sng-primary)] text-white text-[12.5px] font-bold cursor-pointer shrink-0"
            >
              Bill Now
            </button>
          </div>
        ) : (
          code.trim() && (
            <div className="text-[12.5px] text-[var(--sng-danger)] font-semibold">
              No item matched &ldquo;{code.trim()}&rdquo;
            </div>
          )
        )}
      </div>
    </div>
  );
};

const ProtectedPage: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state } = useSng();
  if (!state.isMerchantAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const RestrictedNotice: React.FC<{ label?: string }> = ({ label = 'this section' }) => {
  const navigate = useNavigate();
  return (
    <div className="max-w-[460px] mx-auto my-12 sng-card p-6 text-center space-y-3">
      <div className="text-[20px] font-bold">Access Restricted</div>
      <p className="text-[14px] text-[var(--sng-text-secondary)]">
        The shop owner has hidden <strong>{label}</strong> from your staff login.
        Ask the owner to enable it in Staff &amp; Visibility Controls if you need access.
      </p>
      <button
        type="button"
        onClick={() => navigate('/dashboard')}
        className="sng-primary-btn px-6 cursor-pointer"
      >
        Back to Home
      </button>
    </div>
  );
};

const ProtectedShell: React.FC<{
  children: React.ReactNode;
  perm?: keyof StaffPermissions;
  permLabel?: string;
}> = ({ children, perm, permLabel }) => {
  const { state, currentUser } = useSng();
  const [scannerOpen, setScannerOpen] = useState(false);

  if (!state.isMerchantAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AppShell onOpenScanner={() => setScannerOpen(true)}>
      {perm && !hasPerm(currentUser, perm) ? <RestrictedNotice label={permLabel} /> : children}
      {scannerOpen && <BarcodeScannerModal onClose={() => setScannerOpen(false)} />}
    </AppShell>
  );
};

const DemoAutoLogin: React.FC = () => {
  const { loginDemoShop } = useSng();
  const navigate = useNavigate();

  useEffect(() => {
    loginDemoShop('OWNER');
    navigate('/dashboard', { replace: true });
  }, [loginDemoShop, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--sng-bg)] text-[var(--sng-text-primary)]">
      <div className="sng-card p-6 text-center space-y-2">
        <div className="text-[16px] font-bold">Opening sample shop…</div>
        <div className="text-[13px] text-[var(--sng-text-secondary)]">Signing you in as Owner</div>
      </div>
    </div>
  );
};

const AppRoutes: React.FC = () => (
  <Routes>
    {/* Public Website Pages (No Founder login shown anywhere!) */}
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/demo" element={<DemoAutoLogin />} />

    {/* Protected 4-Step Onboarding Wizard */}
    <Route path="/onboarding" element={<ProtectedPage><OnboardingPage /></ProtectedPage>} />

    {/* Protected Merchant Web App + Shop Admin */}
    <Route path="/dashboard" element={<ProtectedShell><HomePage /></ProtectedShell>} />
    <Route path="/new-bill" element={<ProtectedShell><BillingPage /></ProtectedShell>} />
    <Route path="/billing/new" element={<ProtectedShell><BillingPage /></ProtectedShell>} />
    <Route path="/billing/order/:id" element={<ProtectedShell><BillingPage /></ProtectedShell>} />
    <Route path="/bills/:billId" element={<ProtectedShell><BillViewPage /></ProtectedShell>} />
    <Route path="/items" element={<ProtectedShell perm="manageItems" permLabel="Items & Inventory"><ItemsPage /></ProtectedShell>} />
    <Route path="/items/import" element={<ProtectedShell perm="manageItems" permLabel="CSV Bulk Import"><ItemsPage initialImportOpen /></ProtectedShell>} />
    <Route path="/customers" element={<ProtectedShell perm="viewCustomers" permLabel="Customers"><CustomersPage /></ProtectedShell>} />
    <Route path="/suppliers" element={<ProtectedShell perm="viewCustomers" permLabel="Suppliers"><SuppliersPage /></ProtectedShell>} />
    <Route path="/barcode-studio" element={<ProtectedShell><BarcodeStudioPage /></ProtectedShell>} />
    <Route path="/printers" element={<Navigate to="/admin/printers" replace />} />
    <Route path="/settings" element={<Navigate to="/admin/shop" replace />} />
    <Route path="/loyalty" element={<ProtectedShell perm="manageLoyalty" permLabel="Loyalty Points"><LoyaltyPage /></ProtectedShell>} />
    <Route path="/tables" element={<ProtectedShell perm="accessIndustryHub" permLabel="Tables & Floor"><TablesPage /></ProtectedShell>} />
    <Route path="/kitchen" element={<ProtectedShell perm="accessIndustryHub" permLabel="Kitchen KOT"><KitchenPage /></ProtectedShell>} />
    <Route path="/transactions/:kind" element={<ProtectedShell perm="viewTransactions" permLabel="Past Bills & Ledger"><TransactionsPage /></ProtectedShell>} />
    <Route path="/transactions" element={<Navigate to="/transactions/SALE" replace />} />
    <Route path="/reports" element={<ProtectedShell perm="viewReports" permLabel="Reports & Analytics"><ReportsPage /></ProtectedShell>} />
    <Route path="/more" element={<ProtectedShell><MorePage /></ProtectedShell>} />

    {/* Shared Industry Config & 8 Custom Industry Hubs (?tab=0..4) */}
    <Route path="/industry-config" element={<ProtectedShell perm="manageSettings" permLabel="Business Configuration"><IndustryConfigPage /></ProtectedShell>} />
    <Route path="/general-store" element={<ProtectedShell perm="accessIndustryHub" permLabel="General Store Hub"><IndustryHubPage businessType="GENERAL_STORE" /></ProtectedShell>} />
    <Route path="/bakery" element={<ProtectedShell perm="accessIndustryHub" permLabel="Bakery Hub"><IndustryHubPage businessType="BAKERY_SWEETS" /></ProtectedShell>} />
    <Route path="/salon" element={<ProtectedShell perm="accessIndustryHub" permLabel="Salon & Spa Hub"><IndustryHubPage businessType="SALON_SPA" /></ProtectedShell>} />
    <Route path="/electronics" element={<ProtectedShell perm="accessIndustryHub" permLabel="Electronics Hub"><IndustryHubPage businessType="ELECTRONICS_MOBILE" /></ProtectedShell>} />
    <Route path="/gym" element={<ProtectedShell perm="accessIndustryHub" permLabel="Gym & Fitness Hub"><IndustryHubPage businessType="GYM_FITNESS" /></ProtectedShell>} />
    <Route path="/jewellery" element={<ProtectedShell perm="accessIndustryHub" permLabel="Jewellery Hub"><IndustryHubPage businessType="JEWELLERY" /></ProtectedShell>} />
    <Route path="/books" element={<ProtectedShell perm="accessIndustryHub" permLabel="Books & Stationery Hub"><IndustryHubPage businessType="BOOKS_STATIONERY" /></ProtectedShell>} />
    <Route path="/footwear" element={<ProtectedShell perm="accessIndustryHub" permLabel="Footwear Hub"><IndustryHubPage businessType="FOOTWEAR" /></ProtectedShell>} />

    {/* Fashion Retail Suite */}
    <Route path="/fashion" element={<Navigate to="/fashion/catalogue" replace />} />
    <Route path="/fashion/catalogue" element={<ProtectedShell perm="accessIndustryHub" permLabel="Fashion Catalogue"><FashionSuitePage section="catalogue" /></ProtectedShell>} />
    <Route path="/fashion/billing" element={<ProtectedShell><FashionSuitePage section="billing" /></ProtectedShell>} />
    <Route path="/fashion/settings" element={<ProtectedShell perm="manageSettings" permLabel="Fashion Settings"><FashionSuitePage section="settings" /></ProtectedShell>} />
    <Route path="/fashion/tax-slabs" element={<ProtectedShell perm="manageSettings" permLabel="Fashion Tax Slabs"><FashionSuitePage section="tax-slabs" /></ProtectedShell>} />
    <Route path="/fashion/returns" element={<ProtectedShell perm="accessIndustryHub" permLabel="Fashion Returns"><FashionSuitePage section="returns" /></ProtectedShell>} />
    <Route path="/fashion/stock-count" element={<ProtectedShell perm="manageItems" permLabel="Stock Count"><FashionSuitePage section="stock-count" /></ProtectedShell>} />
    <Route path="/fashion/schemes" element={<ProtectedShell perm="manageSettings" permLabel="Fashion Schemes"><FashionSuitePage section="schemes" /></ProtectedShell>} />
    <Route path="/fashion/loyalty" element={<ProtectedShell perm="manageLoyalty" permLabel="Fashion Loyalty"><FashionSuitePage section="loyalty" /></ProtectedShell>} />
    <Route path="/fashion/credit" element={<ProtectedShell perm="viewCustomers" permLabel="Store Credit"><FashionSuitePage section="credit" /></ProtectedShell>} />
    <Route path="/fashion/alterations" element={<ProtectedShell perm="accessIndustryHub" permLabel="Alterations"><FashionSuitePage section="alterations" /></ProtectedShell>} />
    <Route path="/fashion/online-store" element={<ProtectedShell perm="accessIndustryHub" permLabel="Online Store"><FashionSuitePage section="online-store" /></ProtectedShell>} />
    <Route path="/fashion/reports" element={<ProtectedShell perm="viewReports" permLabel="Fashion Reports"><FashionSuitePage section="reports" /></ProtectedShell>} />
    <Route path="/fashion/analytics" element={<ProtectedShell perm="viewReports" permLabel="Fashion Analytics"><FashionSuitePage section="analytics" /></ProtectedShell>} />

    {/* Shop Admin Panel (Owner / Permitted Staff only) */}
    <Route path="/admin" element={<Navigate to="/admin/shop" replace />} />
    <Route path="/admin/shop" element={<ProtectedShell perm="manageSettings" permLabel="Shop Settings"><AdminShopPage /></ProtectedShell>} />
    <Route path="/admin/staff" element={<ProtectedShell perm="manageSettings" permLabel="Staff & Visibility"><AdminStaffPage /></ProtectedShell>} />
    <Route path="/admin/devices" element={<ProtectedShell perm="manageSettings" permLabel="Active Devices"><AdminDevicesPage /></ProtectedShell>} />
    <Route path="/admin/billing" element={<ProtectedShell perm="manageSettings" permLabel="Billing Settings"><AdminBillingPage /></ProtectedShell>} />
    <Route path="/admin/receipt" element={<ProtectedShell perm="manageSettings" permLabel="Receipt Designer"><AdminBillingPage /></ProtectedShell>} />
    <Route path="/admin/printers" element={<ProtectedShell perm="manageSettings" permLabel="Printers"><AdminPrintersPage /></ProtectedShell>} />
    <Route path="/admin/plan" element={<ProtectedShell perm="manageSettings" permLabel="Account Status"><AdminPlanPage /></ProtectedShell>} />
    <Route path="/admin/data" element={<ProtectedShell perm="manageSettings" permLabel="Backup & Audit Log"><AdminDataPage /></ProtectedShell>} />
    <Route path="/admin/audit" element={<ProtectedShell perm="manageSettings" permLabel="Audit Log"><AdminDataPage /></ProtectedShell>} />

    {/* Fallback */}
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export function App() {
  return (
    <SngProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AppRoutes />
      </BrowserRouter>
    </SngProvider>
  );
}

export default App;
