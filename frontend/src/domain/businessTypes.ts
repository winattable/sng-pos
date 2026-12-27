import type { BarcodePurpose } from './barcode';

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

export interface HubTabDef {
  key: string;
  label: string;
}

export interface BusinessTypeDef {
  code: BusinessTypeCode;
  displayName: string;
  shortName: string;
  tagline: string;
  series: string;
  defaultGstBps: number;
  hubTabLabel: string;
  hubPath: string;
  isCustomHub: boolean;
  usesDietaryTags: boolean;
  usesTablesAndKot: boolean;
  defaultUnit: string;
  shopPlaceholder: string;
  defaultBarcodePurpose: BarcodePurpose;
  hubTabs: HubTabDef[];
  configToggles: { key: string; label: string; defaultOn: boolean }[];
}

export const BUSINESS_TYPES: Record<BusinessTypeCode, BusinessTypeDef> = {
  RESTAURANT: {
    code: 'RESTAURANT',
    displayName: 'Restaurant / Cafe / Dhaba',
    shortName: 'Restaurant',
    tagline: 'Tables, KOT, kitchen display & dine-in billing',
    series: 'RST-2627',
    defaultGstBps: 500,
    hubTabLabel: 'Menu',
    hubPath: '/items',
    isCustomHub: false,
    usesDietaryTags: true,
    usesTablesAndKot: true,
    defaultUnit: 'plate',
    shopPlaceholder: 'e.g. Shree Sai Cafe & Kitchen',
    defaultBarcodePurpose: 'PRODUCT_ITEM',
    hubTabs: [],
    configToggles: [],
  },
  GENERAL_STORE: {
    code: 'GENERAL_STORE',
    displayName: 'General Store / Kirana & Retail',
    shortName: 'General Store',
    tagline: 'Batches, expiry alerts, wholesale & barcode billing',
    series: 'GS-2627',
    defaultGstBps: 500,
    hubTabLabel: 'Products',
    hubPath: '/general-store',
    isCustomHub: true,
    usesDietaryTags: false,
    usesTablesAndKot: false,
    defaultUnit: 'pcs',
    shopPlaceholder: 'e.g. Patel Kirana & Supermart',
    defaultBarcodePurpose: 'BATCH_EXPIRY',
    hubTabs: [
      { key: 'products', label: 'Products & Batches' },
      { key: 'expiry', label: 'Expiry Alerts' },
      { key: 'wholesale', label: 'Wholesale' },
      { key: 'reports', label: 'Reports' },
    ],
    configToggles: [
      { key: 'enableBatchExpiry', label: 'Batch & Expiry Tracking', defaultOn: true },
      { key: 'enableWholesalePricing', label: 'Wholesale Pricing', defaultOn: true },
      { key: 'enableCreditUdhaar', label: 'Credit / Udhaar', defaultOn: true },
      { key: 'enableMultiUnit', label: 'Multi-Unit Support', defaultOn: true },
    ],
  },
  BAKERY_SWEETS: {
    code: 'BAKERY_SWEETS',
    displayName: 'Bakery / Sweet Shop / Dairy',
    shortName: 'Bakery & Sweets',
    tagline: 'Weight billing, custom cakes, production & wastage',
    series: 'BKR-2627',
    defaultGstBps: 500,
    hubTabLabel: 'Bakery',
    hubPath: '/bakery',
    isCustomHub: true,
    usesDietaryTags: true,
    usesTablesAndKot: false,
    defaultUnit: 'kg',
    shopPlaceholder: 'e.g. Sweet Haven Bakery',
    defaultBarcodePurpose: 'BATCH_EXPIRY',
    hubTabs: [
      { key: 'counter', label: 'Counter' },
      { key: 'cakes', label: 'Custom Cakes' },
      { key: 'production', label: 'Production' },
      { key: 'wastage', label: 'Wastage' },
      { key: 'reports', label: 'Reports' },
    ],
    configToggles: [
      { key: 'enableWeightBilling', label: 'Weight Billing (250g–2kg)', defaultOn: true },
      { key: 'enableCustomCakes', label: 'Custom Cake Pre-Orders', defaultOn: true },
      { key: 'enableProductionBatches', label: 'Production Batches', defaultOn: true },
      { key: 'enableWastageTracking', label: 'Wastage Tracking', defaultOn: true },
    ],
  },
  SALON_SPA: {
    code: 'SALON_SPA',
    displayName: 'Salon & Spa',
    shortName: 'Salon & Spa',
    tagline: 'Services, appointments, stylists & memberships',
    series: 'SLN-2627',
    defaultGstBps: 1800,
    hubTabLabel: 'Services',
    hubPath: '/salon',
    isCustomHub: true,
    usesDietaryTags: false,
    usesTablesAndKot: false,
    defaultUnit: 'service',
    shopPlaceholder: 'e.g. Glow Studio Salon & Spa',
    defaultBarcodePurpose: 'MEMBER_QR_ID',
    hubTabs: [
      { key: 'services', label: 'Services' },
      { key: 'appointments', label: 'Appointments' },
      { key: 'stylists', label: 'Stylists' },
      { key: 'memberships', label: 'Memberships' },
      { key: 'reports', label: 'Reports' },
    ],
    configToggles: [
      { key: 'enableAppointments', label: 'Appointments & Walk-ins', defaultOn: true },
      { key: 'enableStaffCommission', label: 'Stylist Commissions', defaultOn: true },
      { key: 'enableMemberships', label: 'Prepaid Memberships', defaultOn: true },
      { key: 'enableProductSales', label: 'Retail Product Sales', defaultOn: true },
    ],
  },
  ELECTRONICS_MOBILE: {
    code: 'ELECTRONICS_MOBILE',
    displayName: 'Electronics & Mobile',
    shortName: 'Electronics & Mobile',
    tagline: 'IMEI serials, repair job sheets, trade-in & EMI',
    series: 'ELC-2627',
    defaultGstBps: 1800,
    hubTabLabel: 'Devices',
    hubPath: '/electronics',
    isCustomHub: true,
    usesDietaryTags: false,
    usesTablesAndKot: false,
    defaultUnit: 'pcs',
    shopPlaceholder: 'e.g. Metro Mobile & Electronics',
    defaultBarcodePurpose: 'PRODUCT_ITEM',
    hubTabs: [
      { key: 'devices', label: 'Devices & IMEI' },
      { key: 'repairs', label: 'Repairs' },
      { key: 'tradein', label: 'Trade-In' },
      { key: 'emi', label: 'EMI' },
      { key: 'reports', label: 'Reports' },
    ],
    configToggles: [
      { key: 'enableImeiTracking', label: 'IMEI / Serial Tracking', defaultOn: true },
      { key: 'enableWarrantyTracking', label: 'Warranty Tracking', defaultOn: true },
      { key: 'enableRepairJobs', label: 'Repair Job Sheets', defaultOn: true },
      { key: 'enableTradeIn', label: 'Old Device Trade-In', defaultOn: true },
      { key: 'enableEmiTracking', label: 'EMI Plans', defaultOn: true },
    ],
  },
  FASHION_RETAIL: {
    code: 'FASHION_RETAIL',
    displayName: 'Fashion Retail',
    shortName: 'Fashion Retail',
    tagline: 'Size/colour matrix, GST slabs, schemes & alterations',
    series: 'FSH-2627',
    defaultGstBps: 500,
    hubTabLabel: 'Catalogue',
    hubPath: '/fashion/catalogue',
    isCustomHub: false,
    usesDietaryTags: false,
    usesTablesAndKot: false,
    defaultUnit: 'pcs',
    shopPlaceholder: 'e.g. Trendz Fashion Boutique',
    defaultBarcodePurpose: 'SIZE_COLOUR_TAG',
    hubTabs: [],
    configToggles: [],
  },
  GYM_FITNESS: {
    code: 'GYM_FITNESS',
    displayName: 'Gym & Fitness Centre',
    shortName: 'Gym & Fitness',
    tagline: 'Members, plans, QR attendance, trainers & dues',
    series: 'GYM-2627',
    defaultGstBps: 1800,
    hubTabLabel: 'Members',
    hubPath: '/gym',
    isCustomHub: true,
    usesDietaryTags: false,
    usesTablesAndKot: false,
    defaultUnit: 'month',
    shopPlaceholder: 'e.g. IronCore Fitness Club',
    defaultBarcodePurpose: 'MEMBER_QR_ID',
    hubTabs: [
      { key: 'members', label: 'Members' },
      { key: 'plans', label: 'Plans' },
      { key: 'attendance', label: 'Attendance' },
      { key: 'trainers', label: 'Trainers' },
      { key: 'services', label: 'Services & Reports' },
    ],
    configToggles: [
      { key: 'enableGymAttendance', label: 'Daily Attendance Check-In', defaultOn: true },
      { key: 'enableGymTrainers', label: 'Trainers & Commissions', defaultOn: true },
      { key: 'enableGymPtServices', label: 'PT & Class Services', defaultOn: true },
      { key: 'enableGymFreeze', label: 'Membership Freeze', defaultOn: true },
    ],
  },
  JEWELLERY: {
    code: 'JEWELLERY',
    displayName: 'Jewellery Store',
    shortName: 'Jewellery Store',
    tagline: 'Exact mg weights, metal rates, old gold & HUID',
    series: 'JWL-2627',
    defaultGstBps: 300,
    hubTabLabel: 'Jewellery',
    hubPath: '/jewellery',
    isCustomHub: true,
    usesDietaryTags: false,
    usesTablesAndKot: false,
    defaultUnit: 'pcs',
    shopPlaceholder: 'e.g. Shree Laxmi Jewellers',
    defaultBarcodePurpose: 'JEWELLERY_PIECE',
    hubTabs: [
      { key: 'inventory', label: 'Inventory' },
      { key: 'rates', label: 'Rates & Calc' },
      { key: 'oldgold', label: 'Old Gold' },
      { key: 'orders', label: 'Orders' },
      { key: 'reports', label: 'Reports' },
    ],
    configToggles: [
      { key: 'enableJewelHallmark', label: 'Hallmark & HUID', defaultOn: true },
      { key: 'enableOldGoldExchange', label: 'Old Gold Exchange', defaultOn: true },
      { key: 'enableJewelCustomOrders', label: 'Custom & Repair Orders', defaultOn: true },
      { key: 'enableJewelDiamond', label: 'Diamond & Stone Charges', defaultOn: true },
    ],
  },
  BOOKS_STATIONERY: {
    code: 'BOOKS_STATIONERY',
    displayName: 'Books & Stationery',
    shortName: 'Books & Stationery',
    tagline: 'ISBN books, school sets, bulk orders & reservations',
    series: 'BKS-2627',
    defaultGstBps: 0,
    hubTabLabel: 'Books',
    hubPath: '/books',
    isCustomHub: true,
    usesDietaryTags: false,
    usesTablesAndKot: false,
    defaultUnit: 'pcs',
    shopPlaceholder: 'e.g. Vidya Book Depot',
    defaultBarcodePurpose: 'PRODUCT_ITEM',
    hubTabs: [
      { key: 'products', label: 'Books & Items' },
      { key: 'sets', label: 'School Sets' },
      { key: 'bulk', label: 'Bulk Orders' },
      { key: 'reservations', label: 'Reservations' },
      { key: 'reports', label: 'Reports' },
    ],
    configToggles: [
      { key: 'enableBooksIsbn', label: 'ISBN Tracking', defaultOn: true },
      { key: 'enableSchoolSets', label: 'School Book Sets', defaultOn: true },
      { key: 'enableInstitutionalOrders', label: 'Bulk School Orders', defaultOn: true },
      { key: 'enableBooksWholesale', label: 'Wholesale Pricing', defaultOn: true },
    ],
  },
  FOOTWEAR: {
    code: 'FOOTWEAR',
    displayName: 'Footwear Store',
    shortName: 'Footwear Store',
    tagline: 'Size variants (half sizes), exchanges & offers',
    series: 'FTW-2627',
    defaultGstBps: 1200,
    hubTabLabel: 'Footwear',
    hubPath: '/footwear',
    isCustomHub: true,
    usesDietaryTags: false,
    usesTablesAndKot: false,
    defaultUnit: 'pair',
    shopPlaceholder: 'e.g. StepUp Shoe Mart',
    defaultBarcodePurpose: 'SIZE_COLOUR_TAG',
    hubTabs: [
      { key: 'catalog', label: 'Catalog & Sizes' },
      { key: 'exchanges', label: 'Exchanges' },
      { key: 'offers', label: 'Offers' },
      { key: 'reports', label: 'Reports' },
    ],
    configToggles: [
      { key: 'enableFootwearHalfSizes', label: 'Half Sizes (7.5, 8.5)', defaultOn: true },
      { key: 'enableFootwearBarcodes', label: 'Box Barcode Tags', defaultOn: true },
      { key: 'enableFootwearExchanges', label: 'Atomic Size Exchanges', defaultOn: true },
      { key: 'enableFootwearOffers', label: 'Offers & Promos', defaultOn: true },
    ],
  },
};

export const ALL_BUSINESS_TYPES = Object.keys(BUSINESS_TYPES) as BusinessTypeCode[];

const LEGACY_ALIASES: Record<string, BusinessTypeCode> = {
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

export function normalizeBusinessType(code?: string | null): BusinessTypeCode {
  if (code && code in BUSINESS_TYPES) return code as BusinessTypeCode;
  if (code && code in LEGACY_ALIASES) return LEGACY_ALIASES[code];
  return 'RESTAURANT';
}

export const resolveBusinessTypeCode = normalizeBusinessType;

export interface BusinessTypeMeta extends BusinessTypeDef {
  invoiceSeries: string;
  hubRoute: string;
  hasCustomHub: boolean;
  placeholderShopName: string;
}

export function getBusinessTypeMeta(code?: string | null): BusinessTypeMeta {
  const def = BUSINESS_TYPES[normalizeBusinessType(code)];
  return {
    ...def,
    invoiceSeries: def.series,
    hubRoute: def.hubPath,
    hasCustomHub: def.isCustomHub,
    placeholderShopName: def.shopPlaceholder,
  };
}

export const BUSINESS_TYPE_LIST: BusinessTypeMeta[] = ALL_BUSINESS_TYPES.map((c) =>
  getBusinessTypeMeta(c)
);

export interface IndustryConfigField {
  key: string;
  label: string;
  type: 'boolean' | 'number' | 'string' | 'select';
  defaultValue: boolean | number | string;
  min?: number;
  max?: number;
  options?: string[];
}

export function getIndustryConfigFields(code: BusinessTypeCode): IndustryConfigField[] {
  const def = BUSINESS_TYPES[code];
  const toggles: IndustryConfigField[] = def.configToggles.map((t) => ({
    key: t.key,
    label: t.label,
    type: 'boolean',
    defaultValue: t.defaultOn,
  }));
  const extras: Partial<Record<BusinessTypeCode, IndustryConfigField[]>> = {
    RESTAURANT: [
      { key: 'enableKotAutoPrint', label: 'Auto-Print KOT on Send', type: 'boolean', defaultValue: true },
      { key: 'enableTableMerge', label: 'Allow Table Move & Merge', type: 'boolean', defaultValue: true },
      { key: 'defaultServiceChargePercent', label: 'Default Service Charge %', type: 'number', defaultValue: 0, min: 0, max: 20 },
    ],
    FASHION_RETAIL: [
      { key: 'defaultSizeSystem', label: 'Default Garment Size System', type: 'select', defaultValue: 'S-XXL', options: ['S-XXL', 'UK', 'US', 'EU'] },
      { key: 'autoGarmentGstSlabs', label: 'Auto-Apply Garment GST Slabs (5% ≤ ₹1,000 / 12% > ₹1,000)', type: 'boolean', defaultValue: true },
      { key: 'showProductPhotosOnCounter', label: 'Show Garment Photos on Counter POS', type: 'boolean', defaultValue: true },
      { key: 'enableAlterations', label: 'Enable Tailoring & Alteration Jobs', type: 'boolean', defaultValue: true },
      { key: 'exchangeWindowDays', label: 'Exchange / Return Window (days)', type: 'number', defaultValue: 7, min: 0, max: 90 },
    ],
    GENERAL_STORE: [
      { key: 'lowStockThreshold', label: 'Low Stock Threshold', type: 'number', defaultValue: 5, min: 0, max: 1000 },
      { key: 'expiryAlertDays', label: 'Expiry Alert Days', type: 'number', defaultValue: 30, min: 1, max: 365 },
    ],
    BAKERY_SWEETS: [
      { key: 'defaultWeightUnit', label: 'Default Weight Unit', type: 'select', defaultValue: 'kg', options: ['kg', 'g', 'pcs'] },
      { key: 'minAdvancePercent', label: 'Min Cake Advance %', type: 'number', defaultValue: 30, min: 0, max: 100 },
    ],
    SALON_SPA: [
      { key: 'defaultSlotMinutes', label: 'Default Slot (mins)', type: 'number', defaultValue: 30, min: 5, max: 240 },
      { key: 'defaultCommissionPercent', label: 'Default Stylist Commission %', type: 'number', defaultValue: 10, min: 0, max: 100 },
    ],
    ELECTRONICS_MOBILE: [
      { key: 'defaultWarrantyMonths', label: 'Default Warranty (months)', type: 'number', defaultValue: 12, min: 0, max: 60 },
    ],
    GYM_FITNESS: [
      { key: 'gymReminderDays', label: 'Expiry Reminder Days', type: 'number', defaultValue: 7, min: 1, max: 60 },
    ],
    JEWELLERY: [
      { key: 'defaultMakingChargeType', label: 'Default Making Type', type: 'select', defaultValue: 'PERCENT', options: ['PERCENT', 'PER_GRAM', 'FIXED'] },
      { key: 'defaultMakingChargeValue', label: 'Default Making Value', type: 'number', defaultValue: 12, min: 0, max: 100000 },
      { key: 'defaultWastagePercent', label: 'Default Wastage %', type: 'number', defaultValue: 3, min: 0, max: 50 },
    ],
    BOOKS_STATIONERY: [
      { key: 'defaultAcademicYear', label: 'Default Academic Year', type: 'string', defaultValue: '2026-27' },
    ],
    FOOTWEAR: [
      { key: 'defaultSizeSystem', label: 'Default Size System', type: 'select', defaultValue: 'UK', options: ['UK', 'US', 'EU', 'IN'] },
      { key: 'footwearExchangeWindowDays', label: 'Exchange Window (days)', type: 'number', defaultValue: 7, min: 0, max: 90 },
    ],
  };
  return [...toggles, ...(extras[code] || [])];
}
