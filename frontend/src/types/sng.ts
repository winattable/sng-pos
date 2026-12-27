export type BusinessTypeCode =
  | 'RESTAURANT'
  | 'GENERAL_STORE'
  | 'BAKERY_SWEETS'
  | 'SALON_SPA'
  | 'ELECTRONICS_MOBILE'
  | 'FASHION_RETAIL'
  | 'GYM_FITNESS'
  | 'JEWELLERY'
  | 'BOOKS_STATIONERY'
  | 'FOOTWEAR';

export interface HubTab {
  key: string;
  label: string;
}

export interface BusinessTypeMeta {
  code: BusinessTypeCode;
  displayName: string;
  shortLabel: string;
  tagline: string;
  catalogTitle: string;
  addItemCta: string;
  defaultCategory: string;
  defaultUnit: string;
  usesTablesAndKot: boolean;
  showsDietaryTags: boolean;
  invoiceSeries: string;
  defaultGstBps: number;
  primaryTabLabel: string;
  isCustomIndustryHub: boolean;
  hubPath: string;
  hubTabs: HubTab[];
}

export const BUSINESS_TYPES: Record<BusinessTypeCode, BusinessTypeMeta> = {
  RESTAURANT: {
    code: 'RESTAURANT',
    displayName: 'Restaurant / Cafe / Dhaba',
    shortLabel: 'Restaurant',
    tagline: 'Tables, Takeaway, KOTs, Kitchen Display & Billing',
    catalogTitle: 'Menu',
    addItemCta: 'Add Dish',
    defaultCategory: 'Main Course',
    defaultUnit: 'plate',
    usesTablesAndKot: true,
    showsDietaryTags: true,
    invoiceSeries: 'RST-2627',
    defaultGstBps: 500,
    primaryTabLabel: 'Menu',
    isCustomIndustryHub: false,
    hubPath: '',
    hubTabs: [],
  },
  GENERAL_STORE: {
    code: 'GENERAL_STORE',
    displayName: 'General Store / Kirana & Retail',
    shortLabel: 'General Store',
    tagline: 'Fast counter billing, camera barcodes & stock tracking',
    catalogTitle: 'Items & Inventory',
    addItemCta: 'Add Item',
    defaultCategory: 'Groceries',
    defaultUnit: 'pcs',
    usesTablesAndKot: false,
    showsDietaryTags: false,
    invoiceSeries: 'GS-2627',
    defaultGstBps: 500,
    primaryTabLabel: 'Products',
    isCustomIndustryHub: true,
    hubPath: '/general-store',
    hubTabs: [
      { key: 'products', label: 'Products' },
      { key: 'batches', label: 'Batches & Expiry' },
      { key: 'wholesale', label: 'Wholesale' },
      { key: 'credit', label: 'Credit / Udhaar' },
      { key: 'reports', label: 'Reports' },
    ],
  },
  BAKERY_SWEETS: {
    code: 'BAKERY_SWEETS',
    displayName: 'Bakery / Sweet Shop / Dairy',
    shortLabel: 'Bakery & Sweets',
    tagline: 'Weight & pack billing, veg/egg tags & fast receipts',
    catalogTitle: 'Sweets & Bakery',
    addItemCta: 'Add Product',
    defaultCategory: 'Sweets & Cakes',
    defaultUnit: 'kg',
    usesTablesAndKot: false,
    showsDietaryTags: true,
    invoiceSeries: 'BKR-2627',
    defaultGstBps: 500,
    primaryTabLabel: 'Bakery',
    isCustomIndustryHub: true,
    hubPath: '/bakery',
    hubTabs: [
      { key: 'products', label: 'Bakery' },
      { key: 'weight', label: 'Weight Billing' },
      { key: 'orders', label: 'Custom Orders' },
      { key: 'production', label: 'Production & Wastage' },
      { key: 'reports', label: 'Reports' },
    ],
  },
  SALON_SPA: {
    code: 'SALON_SPA',
    displayName: 'Salon & Spa',
    shortLabel: 'Salon & Spa',
    tagline: 'Service & retail billing, UPI QR & staff tracking',
    catalogTitle: 'Services & Products',
    addItemCta: 'Add Service',
    defaultCategory: 'Hair & Grooming',
    defaultUnit: 'service',
    usesTablesAndKot: false,
    showsDietaryTags: false,
    invoiceSeries: 'SLN-2627',
    defaultGstBps: 1800,
    primaryTabLabel: 'Services',
    isCustomIndustryHub: true,
    hubPath: '/salon',
    hubTabs: [
      { key: 'services', label: 'Services' },
      { key: 'appointments', label: 'Appointments' },
      { key: 'stylists', label: 'Stylists' },
      { key: 'memberships', label: 'Memberships' },
      { key: 'feedback', label: 'Feedback' },
    ],
  },
  ELECTRONICS_MOBILE: {
    code: 'ELECTRONICS_MOBILE',
    displayName: 'Electronics & Mobile',
    shortLabel: 'Electronics & Mobile',
    tagline: 'Accessories, spares, repair bills, barcodes & GST',
    catalogTitle: 'Products & Repairs',
    addItemCta: 'Add Product',
    defaultCategory: 'Accessories',
    defaultUnit: 'pcs',
    usesTablesAndKot: false,
    showsDietaryTags: false,
    invoiceSeries: 'ELC-2627',
    defaultGstBps: 1800,
    primaryTabLabel: 'Devices',
    isCustomIndustryHub: true,
    hubPath: '/electronics',
    hubTabs: [
      { key: 'devices', label: 'Devices' },
      { key: 'serials', label: 'Serial Stock' },
      { key: 'repairs', label: 'Repairs' },
      { key: 'tradeins', label: 'Trade-ins' },
      { key: 'emi', label: 'EMI Plans' },
    ],
  },
  FASHION_RETAIL: {
    code: 'FASHION_RETAIL',
    displayName: 'Fashion Retail',
    shortLabel: 'Fashion Retail',
    tagline: 'Barcode & SKU billing, discounts, GST & customer credit',
    catalogTitle: 'Catalogue',
    addItemCta: 'Add Product',
    defaultCategory: 'Garments',
    defaultUnit: 'pcs',
    usesTablesAndKot: false,
    showsDietaryTags: false,
    invoiceSeries: 'FSH-2627',
    defaultGstBps: 500,
    primaryTabLabel: 'Catalogue',
    isCustomIndustryHub: false,
    hubPath: '',
    hubTabs: [],
  },
  GYM_FITNESS: {
    code: 'GYM_FITNESS',
    displayName: 'Gym & Fitness Centre',
    shortLabel: 'Gym & Fitness',
    tagline: 'Members, plans, attendance, trainers & dues',
    catalogTitle: 'Gym Members',
    addItemCta: 'Add Plan',
    defaultCategory: 'Membership',
    defaultUnit: 'month',
    usesTablesAndKot: false,
    showsDietaryTags: false,
    invoiceSeries: 'GYM-2627',
    defaultGstBps: 1800,
    primaryTabLabel: 'Members',
    isCustomIndustryHub: true,
    hubPath: '/gym',
    hubTabs: [
      { key: 'members', label: 'Members' },
      { key: 'plans', label: 'Plans' },
      { key: 'attendance', label: 'Attendance' },
      { key: 'trainers', label: 'Trainers' },
      { key: 'services', label: 'Services & Reports' },
    ],
  },
  JEWELLERY: {
    code: 'JEWELLERY',
    displayName: 'Jewellery Store',
    shortLabel: 'Jewellery Store',
    tagline: 'Metal rates, making charges, old gold & orders',
    catalogTitle: 'Jewellery Stock',
    addItemCta: 'Add Item',
    defaultCategory: 'Ring',
    defaultUnit: 'pcs',
    usesTablesAndKot: false,
    showsDietaryTags: false,
    invoiceSeries: 'JWL-2627',
    defaultGstBps: 300,
    primaryTabLabel: 'Jewellery',
    isCustomIndustryHub: true,
    hubPath: '/jewellery',
    hubTabs: [
      { key: 'inventory', label: 'Inventory' },
      { key: 'rates', label: 'Rates & Calc' },
      { key: 'exchanges', label: 'Old Gold' },
      { key: 'orders', label: 'Orders' },
      { key: 'reports', label: 'Reports' },
    ],
  },
  BOOKS_STATIONERY: {
    code: 'BOOKS_STATIONERY',
    displayName: 'Books & Stationery',
    shortLabel: 'Books & Stationery',
    tagline: 'Books, school sets, bulk orders & reservations',
    catalogTitle: 'Books & Items',
    addItemCta: 'Add Book',
    defaultCategory: 'Book',
    defaultUnit: 'pcs',
    usesTablesAndKot: false,
    showsDietaryTags: false,
    invoiceSeries: 'BKS-2627',
    defaultGstBps: 0,
    primaryTabLabel: 'Books',
    isCustomIndustryHub: true,
    hubPath: '/books',
    hubTabs: [
      { key: 'products', label: 'Books & Items' },
      { key: 'sets', label: 'School Sets' },
      { key: 'bulk', label: 'Bulk Orders' },
      { key: 'reservations', label: 'Reservations' },
      { key: 'reports', label: 'Reports' },
    ],
  },
  FOOTWEAR: {
    code: 'FOOTWEAR',
    displayName: 'Footwear Store',
    shortLabel: 'Footwear Store',
    tagline: 'Size-colour stock, exchanges, offers & reports',
    catalogTitle: 'Footwear Catalogue',
    addItemCta: 'Add Pair',
    defaultCategory: 'Sneakers',
    defaultUnit: 'pair',
    usesTablesAndKot: false,
    showsDietaryTags: false,
    invoiceSeries: 'FTW-2627',
    defaultGstBps: 1200,
    primaryTabLabel: 'Footwear',
    isCustomIndustryHub: true,
    hubPath: '/footwear',
    hubTabs: [
      { key: 'catalog', label: 'Catalog & Sizes' },
      { key: 'exchanges', label: 'Exchanges' },
      { key: 'offers', label: 'Offers' },
      { key: 'reports', label: 'Reports' },
    ],
  },
};

export const BUSINESS_TYPE_ALIASES: Record<string, BusinessTypeCode> = {
  '': 'RESTAURANT',
  PHARMACY: 'GENERAL_STORE',
  CLOTHING_BOUTIQUE: 'FASHION_RETAIL',
  CLOTHING: 'FASHION_RETAIL',
  BOUTIQUE: 'FASHION_RETAIL',
  GYM: 'GYM_FITNESS',
  FITNESS: 'GYM_FITNESS',
  GOLD: 'JEWELLERY',
  JEWELRY: 'JEWELLERY',
  JEWELLERY_STORE: 'JEWELLERY',
  BOOKS: 'BOOKS_STATIONERY',
  STATIONERY: 'BOOKS_STATIONERY',
  SHOES: 'FOOTWEAR',
  FOOTWEAR_STORE: 'FOOTWEAR',
};

export function normalizeBusinessType(code: string | undefined | null): BusinessTypeCode {
  if (code && code in BUSINESS_TYPES) return code as BusinessTypeCode;
  if (code && code in BUSINESS_TYPE_ALIASES) return BUSINESS_TYPE_ALIASES[code];
  return 'RESTAURANT';
}

export const CUSTOM_INDUSTRY_HUB_CODES: BusinessTypeCode[] = (Object.keys(BUSINESS_TYPES) as BusinessTypeCode[]).filter(
  (c) => BUSINESS_TYPES[c].isCustomIndustryHub
);

export type UserRole = 'OWNER' | 'MANAGER' | 'CASHIER' | 'CAPTAIN' | 'KITCHEN';
export type HqRole = 'FOUNDER' | 'CO_FOUNDER' | 'SUPPORT_OPS' | 'FINANCE_OPS';

export interface StaffPermissions {
  viewSalesTotals: boolean;
  viewReports: boolean;
  viewTransactions: boolean;
  viewCustomers: boolean;
  manageItems: boolean;
  applyDiscounts: boolean;
  manageLoyalty: boolean;
  accessIndustryHub: boolean;
  manageSettings: boolean;
}

export const STAFF_PERMISSION_META: { key: keyof StaffPermissions; label: string; desc: string }[] = [
  { key: 'viewSalesTotals', label: 'Sales Totals & Revenue', desc: 'See today’s ₹ totals, charts, and bill amounts' },
  { key: 'viewReports', label: 'Reports & Analytics', desc: 'View Day Book, GST, P&L & stock reports' },
  { key: 'viewTransactions', label: 'Past Bills & Expenses', desc: 'Browse sales history, purchases & money ledger' },
  { key: 'viewCustomers', label: 'Customers & Parties', desc: 'See customer phone numbers & udhaar balances' },
  { key: 'manageItems', label: 'Items & Inventory', desc: 'Add/edit items, prices, stock & CSV import' },
  { key: 'applyDiscounts', label: 'Apply Discounts & Voids', desc: 'Give bill discounts up to their discount cap' },
  { key: 'manageLoyalty', label: 'Loyalty Points', desc: 'View, earn & redeem customer loyalty points' },
  { key: 'accessIndustryHub', label: 'Business Hub / Tables', desc: 'Access Fashion, Gym, Jewellery, Tables, etc.' },
  { key: 'manageSettings', label: 'Shop Admin & Settings', desc: 'Edit shop profile, printers, staff & config' },
];

export function makeDefaultPermissionsForRole(role: UserRole): StaffPermissions {
  if (role === 'OWNER') {
    return {
      viewSalesTotals: true,
      viewReports: true,
      viewTransactions: true,
      viewCustomers: true,
      manageItems: true,
      applyDiscounts: true,
      manageLoyalty: true,
      accessIndustryHub: true,
      manageSettings: true,
    };
  }
  if (role === 'MANAGER') {
    return {
      viewSalesTotals: true,
      viewReports: true,
      viewTransactions: true,
      viewCustomers: true,
      manageItems: true,
      applyDiscounts: true,
      manageLoyalty: true,
      accessIndustryHub: true,
      manageSettings: false,
    };
  }
  if (role === 'CASHIER') {
    return {
      viewSalesTotals: false,
      viewReports: false,
      viewTransactions: false,
      viewCustomers: true,
      manageItems: false,
      applyDiscounts: true,
      manageLoyalty: true,
      accessIndustryHub: true,
      manageSettings: false,
    };
  }
  if (role === 'CAPTAIN') {
    return {
      viewSalesTotals: false,
      viewReports: false,
      viewTransactions: false,
      viewCustomers: false,
      manageItems: false,
      applyDiscounts: false,
      manageLoyalty: false,
      accessIndustryHub: true,
      manageSettings: false,
    };
  }
  // KITCHEN
  return {
    viewSalesTotals: false,
    viewReports: false,
    viewTransactions: false,
    viewCustomers: false,
    manageItems: false,
    applyDiscounts: false,
    manageLoyalty: false,
    accessIndustryHub: true,
    manageSettings: false,
  };
}

export function resolveUserPermissions(user: UserEntity | undefined): StaffPermissions {
  if (!user) return makeDefaultPermissionsForRole('CASHIER');
  if (user.role === 'OWNER') return makeDefaultPermissionsForRole('OWNER');
  return { ...makeDefaultPermissionsForRole(user.role), ...(user.permissions || {}) };
}

export function hasPerm(user: UserEntity | undefined, key: keyof StaffPermissions): boolean {
  if (!user) return false;
  if (user.role === 'OWNER') return true;
  return !!resolveUserPermissions(user)[key];
}

export interface LoyaltyProgramSettings {
  enabled: boolean;
  pointsPer100Inr: number;
  redeemPaisePerPoint: number;
  minRedeemPoints: number;
}

export interface LoyaltyPointTransaction {
  id: string;
  shopId: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  billId: string | null;
  pointsDelta: number; // + earned/added, - redeemed
  note: string;
  createdAt: number;
}

export interface ShopEntity {
  id: string;
  shopId: string;
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  businessType: BusinessTypeCode;
  gstin: string;
  fssaiNumber: string;
  isGstRegistered: boolean;
  upiId: string;
  logoUrl: string;
  receiptFooter: string;
  currencyCode: string;
  languageCode: 'en' | 'hi' | 'mr';
  invoicePrefix: string;
  nextInvoiceSeq: number;
  paperWidthMm: 58 | 80;
  status: 'ACTIVE' | 'SUSPENDED';
  suspensionReason: string;
  receiptShowLogo: boolean;
  receiptShowGstin: boolean;
  receiptShowUpiQr: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface UserEntity {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
  pin: string;
  maxDiscountPercent: number;
  permissions?: Partial<StaffPermissions>;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DeviceEntity {
  id: string;
  shopId: string;
  deviceName: string;
  platform: 'ANDROID' | 'WEB';
  osVersion: string;
  appVersion: string;
  billPrefix: string;
  lastBillSequence: number;
  financialYear: string;
  pendingSyncCount: number;
  lastSeenAt: number;
  isOnline: boolean;
  isRevoked: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CategoryEntity {
  id: string;
  shopId: string;
  name: string;
  sortOrder: number;
  kotStation: string;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ItemEntity {
  id: string;
  shopId: string;
  categoryId: string;
  name: string;
  pricePaise: number;
  priceIncludesGst: boolean;
  gstRateBasisPoints: number;
  unit: string;
  barcode: string;
  dietaryType: 'VEG' | 'NON_VEG' | 'EGG' | 'NONE';
  photoUri: string;
  costPricePaise: number;
  mrpPaise: number;
  hsnCode: string;
  itemCode: string;
  stockQuantity: number;
  lowStockAlert: number;
  isFavorite: boolean;
  isAvailable: boolean;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DiningAreaEntity {
  id: string;
  shopId: string;
  name: string;
  sortOrder: number;
}

export interface DiningTableEntity {
  id: string;
  shopId: string;
  diningAreaId: string;
  label: string;
  seats: number;
  shape: 'SQUARE' | 'ROUND' | 'RECTANGLE';
  status: 'FREE' | 'RUNNING' | 'BILL_PRINTED' | 'RESERVED';
  activeOrderId: string | null;
  updatedAt: number;
}

export interface OrderEntity {
  id: string;
  shopId: string;
  tableId: string | null;
  orderType: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' | 'COUNTER';
  status: 'OPEN' | 'BILLED' | 'CANCELLED';
  acceptanceStatus: 'NEW' | 'ACCEPTED' | 'REJECTED';
  captainUserId: string;
  customerId: string | null;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface OrderItemEntity {
  id: string;
  shopId: string;
  orderId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unitPricePaise: number;
  notes: string;
  kotId: string | null;
  kitchenStatus: 'PENDING' | 'COOKING' | 'READY' | 'SERVED' | 'CANCELLED';
  createdAt: number;
}

export interface KotEntity {
  id: string;
  shopId: string;
  orderId: string;
  kotNumber: number;
  tableLabel: string;
  captainName: string;
  isCancellationTicket: boolean;
  status: 'NEW' | 'COOKING' | 'READY' | 'SERVED';
  items: { itemName: string; quantity: number; notes?: string }[];
  createdAt: number;
  updatedAt: number;
}

export interface BillEntity {
  id: string;
  shopId: string;
  billNumber: string;
  financialYear: string;
  orderId: string | null;
  tableLabel: string;
  cashierUserId: string;
  customerId: string | null;
  customerName: string;
  orderType: 'COUNTER' | 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  subtotalPaise: number;
  discountPaise: number;
  serviceChargePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  roundOffPaise: number;
  totalPaise: number;
  status: 'DRAFT' | 'PAID' | 'CANCELLED';
  cancelReason: string;
  createdAt: number;
  updatedAt: number;
}

export interface BillLineEntity {
  id: string;
  shopId: string;
  billId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unitPricePaise: number;
  gstRateBasisPoints: number;
  taxPaise: number;
  lineTotalPaise: number;
}

export interface PaymentEntity {
  id: string;
  shopId: string;
  billId: string;
  method: 'CASH' | 'UPI' | 'CARD' | 'CREDIT' | 'SPLIT';
  amountPaise: number;
  tenderedPaise: number;
  changePaise: number;
  referenceNote: string;
  createdAt: number;
}

export interface CustomerEntity {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  creditBalancePaise: number; // Receivable from customer
  payableBalancePaise: number; // Payable to supplier
  partyType: 'CUSTOMER' | 'SUPPLIER' | 'BOTH';
  category: string;
  billingAddress: string;
  gstin: string;
  birthday?: string; // DD/MM
  isRegularTableCustomer?: boolean;
  isFavorite: boolean;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface CreditEntryEntity {
  id: string;
  shopId: string;
  customerId: string;
  billId: string | null;
  type: 'CHARGE' | 'COLLECTION' | 'SUPPLIER_PAYMENT';
  mode?: 'CASH' | 'UPI' | 'CARD' | 'BANK' | 'CHEQUE';
  amountPaise: number;
  note: string;
  createdAt: number;
}

export type TransactionKind =
  | 'SALE'
  | 'SALE_RETURN'
  | 'PURCHASE'
  | 'PURCHASE_RETURN'
  | 'ESTIMATE'
  | 'EXPENSE'
  | 'MONEY_IN'
  | 'MONEY_OUT';

export interface LedgerTransaction {
  id: string;
  shopId: string;
  kind: TransactionKind;
  refNumber: string;
  partyId: string | null;
  partyName: string;
  partyPhone?: string;
  amountPaise: number;
  paidPaise?: number;
  mode: 'CASH' | 'UPI' | 'BANK' | 'CARD' | 'CREDIT' | 'CHEQUE';
  status: string;
  note: string;
  itemsSummary?: string;
  convertedBillId?: string | null;
  dateMillis: number;
  createdAt: number;
}

export interface ShiftEntity {
  id: string;
  shopId: string;
  userId: string;
  userName: string;
  openingCashPaise: number;
  expectedCashPaise: number;
  closingCashPaise: number | null;
  differencePaise: number | null;
  openedAt: number;
  closedAt: number | null;
}

export interface PrinterEntity {
  id: string;
  shopId: string;
  name: string;
  connectionType: 'BLUETOOTH' | 'USB' | 'TCP' | 'BLE';
  address: string;
  tcpPort: number;
  paperWidthMm: 58 | 80;
  role: 'RECEIPT' | 'KITCHEN' | 'BOTH';
  kotStations: string[];
  autoCut: boolean;
  isDefault: boolean;
  isVerified: boolean;
  lastUsedAt: number;
}

export interface PrintJobEntity {
  id: string;
  shopId: string;
  printerId: string;
  printerName: string;
  jobType: 'TEST_PAGE' | 'RECEIPT' | 'KOT';
  title: string;
  status: 'PENDING' | 'PRINTING' | 'PRINTED' | 'FAILED';
  errorReason: string;
  createdAt: number;
}

export interface ShopAuditLog {
  id: string;
  shopId: string;
  actorUserId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: number;
}

export interface FeedbackTicket {
  id: string;
  shopId: string;
  shopName: string;
  ownerPhone: string;
  category: 'ISSUE' | 'FEEDBACK';
  title: string;
  description: string;
  appVersion: string;
  deviceInfo: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  internalNotes: string;
  createdAt: number;
  updatedAt: number;
}

// HQ Super Admin Types
export interface PlatformAdmin {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: HqRole;
  totpEnabled: boolean;
  isActive: boolean;
  lastLoginAt: number;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  priceMonthlyPaise: number;
  priceYearlyPaise: number;
  maxDevices: number;
  maxStaff: number;
  maxItems: number;
  cloudSyncEnabled: boolean;
  webAccessEnabled: boolean;
  restaurantModeEnabled: boolean;
  whatsappBillsEnabled: boolean;
  isActive: boolean;
}

export interface HqTenantShop {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  city: string;
  businessType: BusinessTypeCode;
  status: 'ACTIVE' | 'SUSPENDED';
  suspensionReason: string;
  planCode: string;
  planName: string;
  subStatus: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'EXPIRED' | 'SUSPENDED';
  billingCycle: 'MONTHLY' | 'YEARLY';
  subEndsAt: number;
  deviceCount: number;
  totalBills: number;
  todaySalesPaise: number;
  lastSyncAt: number;
  featureOverrides: Record<string, boolean>;
  createdAt: number;
}

export interface PromoCoupon {
  id: string;
  code: string;
  discountType: 'PERCENT' | 'FLAT_PAISE';
  discountValue: number;
  maxUses: number;
  usedCount: number;
  expiresAt: number;
  isActive: boolean;
}

export interface BroadcastNotice {
  id: string;
  title: string;
  message: string;
  targetSegment: 'ALL' | 'TRIAL' | 'RESTAURANT' | 'PAID';
  ctaLabel: string;
  ctaUrl: string;
  startsAt: number;
  endsAt: number;
  isActive: boolean;
}

export interface PlatformAuditLog {
  id: string;
  adminId: string;
  adminName: string;
  adminRole: HqRole;
  action: string;
  targetShopId: string | null;
  targetShopName?: string;
  beforeJson: string | null;
  afterJson: string | null;
  ipAddress: string;
  createdAt: number;
}

export interface GlobalConfigState {
  latestVersionCode: number;
  latestVersionName: string;
  minSupportedVersionCode: number;
  releaseNotes: string;
  maintenanceEnabled: boolean;
  maintenanceBanner: string;
  featureRollouts: Record<string, number>;
}
