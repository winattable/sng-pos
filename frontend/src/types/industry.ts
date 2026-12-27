import { BUSINESS_TYPES, type BusinessTypeCode } from './sng';

// ---------- Industry settings (industry_settings table) ----------

export interface IndustrySettings {
  businessType: BusinessTypeCode;
  gstEnabled: boolean;
  defaultTaxRateBps: number;
  invoiceSeries: string;
  allowNegativeStock: boolean;
  autoPrintReceipt: boolean;
  toggles: Record<string, boolean>;
  numbers: Record<string, number>;
  strings: Record<string, string>;
}

export type IndustrySettingsMap = Partial<Record<BusinessTypeCode, IndustrySettings>>;

export interface ToggleSpec {
  key: string;
  label: string;
  defaultOn: boolean;
}

export interface NumberSpec {
  key: string;
  label: string;
  defaultValue: number;
  min: number;
  max: number;
}

export interface StringSpec {
  key: string;
  label: string;
  defaultValue: string;
  options: string[];
}

export interface IndustrySpec {
  toggles: ToggleSpec[];
  numbers: NumberSpec[];
  strings: StringSpec[];
}

const NO_SPEC: IndustrySpec = { toggles: [], numbers: [], strings: [] };

export const INDUSTRY_SPECS: Record<BusinessTypeCode, IndustrySpec> = {
  RESTAURANT: NO_SPEC,
  FASHION_RETAIL: NO_SPEC,
  GENERAL_STORE: {
    toggles: [
      { key: 'enableBatchExpiry', label: 'Batch & expiry alerts', defaultOn: true },
      { key: 'enableWholesalePricing', label: 'Wholesale pricing', defaultOn: true },
      { key: 'enableCreditUdhaar', label: 'Customer credit (udhaar)', defaultOn: true },
      { key: 'enableMultiUnit', label: 'Multi-unit stock', defaultOn: true },
    ],
    numbers: [
      { key: 'lowStockThreshold', label: 'Low stock threshold', defaultValue: 5, min: 0, max: 1000 },
      { key: 'expiryAlertDays', label: 'Expiry alert days', defaultValue: 30, min: 0, max: 365 },
    ],
    strings: [],
  },
  BAKERY_SWEETS: {
    toggles: [
      { key: 'enableWeightBilling', label: 'Weight billing', defaultOn: true },
      { key: 'enableCustomCakes', label: 'Custom cake orders', defaultOn: true },
      { key: 'enableProductionBatches', label: 'Production batches', defaultOn: true },
      { key: 'enableWastageTracking', label: 'Wastage tracking', defaultOn: true },
      { key: 'enablePreOrders', label: 'Pre-orders', defaultOn: true },
    ],
    numbers: [{ key: 'minAdvancePercent', label: 'Minimum advance %', defaultValue: 30, min: 0, max: 100 }],
    strings: [{ key: 'defaultWeightUnit', label: 'Default weight unit', defaultValue: 'kg', options: ['kg', 'g'] }],
  },
  SALON_SPA: {
    toggles: [
      { key: 'enableAppointments', label: 'Appointments', defaultOn: true },
      { key: 'enableStaffCommission', label: 'Staff commission', defaultOn: true },
      { key: 'enableMemberships', label: 'Memberships', defaultOn: true },
      { key: 'enablePrepaidPackages', label: 'Prepaid packages', defaultOn: true },
      { key: 'enableProductSales', label: 'Product sales', defaultOn: true },
    ],
    numbers: [
      { key: 'defaultSlotMinutes', label: 'Default slot (minutes)', defaultValue: 30, min: 5, max: 240 },
      { key: 'defaultCommissionPercent', label: 'Default commission %', defaultValue: 10, min: 0, max: 100 },
    ],
    strings: [],
  },
  ELECTRONICS_MOBILE: {
    toggles: [
      { key: 'enableImeiTracking', label: 'IMEI / serial tracking', defaultOn: true },
      { key: 'enableWarrantyTracking', label: 'Warranty tracking', defaultOn: true },
      { key: 'enableRepairJobs', label: 'Repair jobs', defaultOn: true },
      { key: 'enableTradeIn', label: 'Old device trade-in', defaultOn: true },
      { key: 'enableEmiTracking', label: 'EMI tracking', defaultOn: true },
    ],
    numbers: [{ key: 'defaultWarrantyMonths', label: 'Default warranty (months)', defaultValue: 12, min: 0, max: 60 }],
    strings: [],
  },
  GYM_FITNESS: {
    toggles: [
      { key: 'enableGymAttendance', label: 'Attendance', defaultOn: true },
      { key: 'enableGymTrainers', label: 'Trainers', defaultOn: true },
      { key: 'enableGymPtServices', label: 'PT services', defaultOn: true },
      { key: 'enableGymFreeze', label: 'Freeze / resume', defaultOn: true },
      { key: 'enableGymLockers', label: 'Lockers', defaultOn: true },
      { key: 'enableGymMerch', label: 'Merchandise', defaultOn: true },
    ],
    numbers: [{ key: 'gymReminderDays', label: 'Expiry reminder days', defaultValue: 7, min: 1, max: 60 }],
    strings: [],
  },
  JEWELLERY: {
    toggles: [
      { key: 'enableJewelHallmark', label: 'Hallmark / HUID', defaultOn: true },
      { key: 'huidMandatory', label: 'HUID mandatory', defaultOn: false },
      { key: 'enableOldGoldExchange', label: 'Old gold exchange', defaultOn: true },
      { key: 'enableJewelCustomOrders', label: 'Custom / repair orders', defaultOn: true },
      { key: 'enableJewelDiamond', label: 'Diamond & stone billing', defaultOn: true },
    ],
    numbers: [
      { key: 'defaultMakingChargeValue', label: 'Default making charge', defaultValue: 12, min: 0, max: 100000 },
      { key: 'defaultWastagePercent', label: 'Default wastage %', defaultValue: 3, min: 0, max: 50 },
    ],
    strings: [
      {
        key: 'defaultMakingChargeType',
        label: 'Making charge type',
        defaultValue: 'PERCENT',
        options: ['PERCENT', 'PER_GRAM', 'FIXED'],
      },
    ],
  },
  BOOKS_STATIONERY: {
    toggles: [
      { key: 'enableBooksIsbn', label: 'ISBN tracking', defaultOn: true },
      { key: 'enableSchoolSets', label: 'School sets', defaultOn: true },
      { key: 'enableInstitutionalOrders', label: 'Institutional orders', defaultOn: true },
      { key: 'enableBooksWholesale', label: 'Wholesale mode', defaultOn: true },
    ],
    numbers: [],
    strings: [{ key: 'defaultAcademicYear', label: 'Academic year', defaultValue: '2026-27', options: ['2025-26', '2026-27', '2027-28'] }],
  },
  FOOTWEAR: {
    toggles: [
      { key: 'enableFootwearHalfSizes', label: 'Half sizes', defaultOn: true },
      { key: 'enableFootwearBarcodes', label: 'Barcode tags', defaultOn: true },
      { key: 'enableFootwearExchanges', label: 'Exchanges', defaultOn: true },
      { key: 'enableFootwearOffers', label: 'Offers', defaultOn: true },
    ],
    numbers: [{ key: 'footwearExchangeWindowDays', label: 'Exchange window (days)', defaultValue: 7, min: 0, max: 90 }],
    strings: [
      { key: 'defaultSizeSystem', label: 'Default size system', defaultValue: 'UK', options: ['UK', 'US', 'EU', 'IN'] },
    ],
  },
};

export function makeDefaultIndustrySettings(
  businessType: BusinessTypeCode,
  overrides?: Partial<IndustrySettings>
): IndustrySettings {
  const meta = BUSINESS_TYPES[businessType];
  const spec = INDUSTRY_SPECS[businessType] ?? NO_SPEC;
  const toggles: Record<string, boolean> = {};
  for (const t of spec.toggles) toggles[t.key] = t.defaultOn;
  const numbers: Record<string, number> = {};
  for (const n of spec.numbers) numbers[n.key] = n.defaultValue;
  const strings: Record<string, string> = {};
  for (const s of spec.strings) strings[s.key] = s.defaultValue;
  return {
    businessType,
    gstEnabled: true,
    defaultTaxRateBps: meta.defaultGstBps,
    invoiceSeries: meta.invoiceSeries,
    allowNegativeStock: false,
    autoPrintReceipt: false,
    toggles,
    numbers,
    strings,
    ...overrides,
    // Merge nested maps so older saved data keeps defaults for new keys.
    ...(overrides?.toggles ? { toggles: { ...toggles, ...overrides.toggles } } : {}),
    ...(overrides?.numbers ? { numbers: { ...numbers, ...overrides.numbers } } : {}),
    ...(overrides?.strings ? { strings: { ...strings, ...overrides.strings } } : {}),
  };
}

// ---------- Hub entity types ----------

export type HubBase = { id: string; shopId: string; createdAt: number; updatedAt: number };

// Gym
export interface GymPlanEntity extends HubBase {
  name: string;
  durationDays: number;
  pricePaise: number;
  registrationFeePaise: number;
  description: string;
  facilities: string;
  includesPersonalTraining: boolean;
  maxDiscountPercent: number;
  isActive: boolean;
}
export interface GymTrainerEntity extends HubBase {
  name: string;
  phone: string;
  specialization: string;
  salaryPaise: number;
  commissionPercent: number;
  scheduleNote: string;
  totalSalesPaise: number;
  totalCommissionPaise: number;
  isActive: boolean;
}
export interface GymMemberEntity extends HubBase {
  memberCode: string;
  name: string;
  phone: string;
  emergencyContact: string;
  planId: string;
  planName: string;
  trainerId: string;
  trainerName: string;
  startDateMillis: number;
  endDateMillis: number;
  feePaidPaise: number;
  balancePaise: number;
  isFrozen: boolean;
  lockerNo: string;
  notes: string;
  qrCode: string;
}
export interface GymAttendanceEntity {
  id: string;
  shopId: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  checkInMillis: number;
  checkOutMillis: number | null;
  method: 'MANUAL' | 'QR' | 'BARCODE';
  dateKey: string;
  createdAt: number;
}
export type GymServiceType = 'PT' | 'DIET' | 'ASSESSMENT' | 'YOGA' | 'ZUMBA' | 'CLASS' | 'MERCH';
export interface GymServiceEntity extends HubBase {
  name: string;
  serviceType: GymServiceType;
  trainerName: string;
  sessions: number;
  pricePaise: number;
  soldCount: number;
  isActive: boolean;
}

// Jewellery
export type JewelMetalType = 'GOLD' | 'SILVER' | 'PLATINUM' | 'DIAMOND';
export interface JewelItemEntity extends HubBase {
  sku: string;
  barcode: string;
  name: string;
  category: string;
  metalType: JewelMetalType;
  purity: string;
  grossWeightMg: number;
  stoneWeightMg: number;
  netWeightMg: number;
  stoneDetails: string;
  makingChargeType: 'PERCENT' | 'PER_GRAM' | 'FIXED';
  makingChargeValue: number;
  wastagePercent: number;
  stoneChargePaise: number;
  additionalChargePaise: number;
  huidNumber: string;
  hallmarkCertified: boolean;
  supplierName: string;
  purchaseCostPaise: number;
  status: 'IN_STOCK' | 'SOLD' | 'RESERVED' | 'DAMAGED';
}
export interface JewelMetalRateEntity {
  id: string;
  shopId: string;
  metalType: JewelMetalType;
  purity: string;
  ratePerGramPaise: number;
  effectiveAtMillis: number;
  notes: string;
  createdAt: number;
}
export interface JewelExchangeEntity {
  id: string;
  shopId: string;
  customerName: string;
  customerPhone: string;
  metalType: JewelMetalType;
  purity: string;
  grossWeightMg: number;
  stoneDeductionMg: number;
  netWeightMg: number;
  exchangeRatePerGramPaise: number;
  valuationPaise: number;
  linkedInvoiceNo: string;
  note: string;
  createdAt: number;
}
export interface JewelOrderEntity extends HubBase {
  orderType: 'CUSTOM' | 'REPAIR' | 'POLISH' | 'CLEANING';
  customerName: string;
  customerPhone: string;
  itemDescription: string;
  targetMetalPurity: string;
  estWeightMg: number;
  estTotalPaise: number;
  advancePaise: number;
  balancePaise: number;
  dueDateMillis: number;
  status: 'BOOKED' | 'IN_PROGRESS' | 'READY' | 'DELIVERED';
}

// Books & Stationery
export type BookProductType =
  | 'BOOK'
  | 'NOTEBOOK'
  | 'PEN_PENCIL'
  | 'SCHOOL_STAT'
  | 'OFFICE_STAT'
  | 'ART'
  | 'EXAM_PREP'
  | 'OTHER';
export interface BookProductEntity extends HubBase {
  productType: BookProductType;
  sku: string;
  barcode: string;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  edition: string;
  language: string;
  subject: string;
  classGrade: string;
  board: string;
  schoolName: string;
  academicYear: string;
  medium: string;
  supplierName: string;
  purchasePaise: number;
  retailPaise: number;
  wholesalePaise: number;
  gstRateBps: number;
  stockQty: number;
  lowStockAlert: number;
  isActive: boolean;
}
export interface BookBundleEntity extends HubBase {
  name: string;
  schoolName: string;
  board: string;
  classGrade: string;
  academicYear: string;
  itemSummary: string;
  bundlePricePaise: number;
  stockSets: number;
  isActive: boolean;
}
export interface BookBulkOrderEntity extends HubBase {
  institutionName: string;
  contactPerson: string;
  phone: string;
  orderType: 'SCHOOL' | 'COLLEGE' | 'COACHING' | 'OFFICE';
  itemsSummary: string;
  totalPaise: number;
  advancePaise: number;
  balancePaise: number;
  deliveryDateMillis: number;
  status: 'QUOTED' | 'CONFIRMED' | 'DISPATCHED' | 'DELIVERED';
}
export interface BookReservationEntity extends HubBase {
  customerName: string;
  phone: string;
  bookTitle: string;
  isbn: string;
  qty: number;
  expectedDateMillis: number;
  status: 'RESERVED' | 'NOTIFIED' | 'FULFILLED';
}

// Footwear
export interface FwProductEntity extends HubBase {
  brand: string;
  modelName: string;
  sku: string;
  category: string;
  gender: 'Men' | 'Women' | 'Kids' | 'Unisex';
  collection: string;
  material: string;
  description: string;
  purchasePaise: number;
  mrpPaise: number;
  salePaise: number;
  gstRateBps: number;
  isActive: boolean;
}
export interface FwVariantEntity extends HubBase {
  productId: string;
  sizeSystem: 'UK' | 'US' | 'EU' | 'IN';
  sizeLabel: string;
  colour: string;
  materialVariant: string;
  barcode: string;
  stockQty: number;
  lowStockAlert: number;
  isActive: boolean;
}
export interface FwExchangeEntity {
  id: string;
  shopId: string;
  originalBillNo: string;
  customerName: string;
  customerPhone: string;
  exchangeType: 'SIZE_EXCHANGE' | 'COLOUR_EXCHANGE' | 'MODEL_EXCHANGE' | 'RETURN';
  oldVariantLabel: string;
  newVariantLabel: string;
  priceDiffPaise: number;
  reason: string;
  restockVariantId: string;
  deductVariantId: string;
  createdAt: number;
}
export interface FwOfferEntity extends HubBase {
  title: string;
  offerType: 'BOGO' | 'B2G1' | 'PERCENT' | 'FIXED' | 'COMBO';
  targetScope: 'ALL' | 'BRAND' | 'CATEGORY';
  targetValue: string;
  discountValue: number;
  isActive: boolean;
}

// First-wave hubs: General Store, Bakery, Salon, Electronics
export interface GsBatchEntity {
  id: string;
  shopId: string;
  itemName: string;
  batchNo: string;
  qty: number;
  unit: string;
  expiryDateMillis: number;
  createdAt: number;
}
export interface BakeryCustomOrderEntity extends HubBase {
  customerName: string;
  customerPhone: string;
  cakeType: string;
  flavour: string;
  weightKg: number;
  eggless: boolean;
  layers: number;
  message: string;
  estPricePaise: number;
  advancePaise: number;
  dueDateMillis: number;
  status: 'BOOKED' | 'READY' | 'DELIVERED' | 'CANCELLED';
}
export interface BakeryProductionBatchEntity {
  id: string;
  shopId: string;
  productName: string;
  qtyProduced: number;
  unit: string;
  productionDateMillis: number;
  notes: string;
  createdAt: number;
}
export interface BakeryWastageLogEntity {
  id: string;
  shopId: string;
  productName: string;
  qty: number;
  unit: string;
  reason: string;
  lossPaise: number;
  createdAt: number;
}
export interface SalonServiceEntity extends HubBase {
  name: string;
  category: string;
  pricePaise: number;
  durationMin: number;
  isActive: boolean;
}
export interface SalonStylistEntity extends HubBase {
  name: string;
  phone: string;
  specialization: string;
  commissionPercent: number;
  isActive: boolean;
}
export interface SalonAppointmentEntity extends HubBase {
  customerName: string;
  customerPhone: string;
  serviceName: string;
  stylistName: string;
  startMillis: number;
  status: 'BOOKED' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED';
  notes: string;
}
export interface SalonMembershipEntity extends HubBase {
  customerName: string;
  customerPhone: string;
  packageName: string;
  totalSessions: number;
  usedSessions: number;
  amountPaise: number;
  expiresAtMillis: number;
}
export interface SalonFeedbackEntity {
  id: string;
  shopId: string;
  customerName: string;
  rating: number;
  comment: string;
  stylistName: string;
  createdAt: number;
}
export interface ElecProductEntity extends HubBase {
  name: string;
  brand: string;
  category: string;
  modelNo: string;
  pricePaise: number;
  gstRateBps: number;
  warrantyMonths: number;
  isActive: boolean;
}
export interface ElecSerialEntity extends HubBase {
  productId: string;
  productName: string;
  imeiOrSerial: string;
  status: 'IN_STOCK' | 'SOLD' | 'RETURNED';
  warrantyEndMillis: number;
}
export interface ElecRepairEntity extends HubBase {
  customerName: string;
  customerPhone: string;
  deviceName: string;
  imeiOrSerial: string;
  issue: string;
  estPaise: number;
  advancePaise: number;
  status: 'RECEIVED' | 'IN_PROGRESS' | 'READY' | 'DELIVERED';
}
export interface ElecTradeInEntity {
  id: string;
  shopId: string;
  customerName: string;
  customerPhone: string;
  oldDevice: string;
  condition: string;
  valuationPaise: number;
  newProductName: string;
  createdAt: number;
}
export interface ElecEmiPlanEntity extends HubBase {
  customerName: string;
  customerPhone: string;
  productName: string;
  totalPaise: number;
  downPaymentPaise: number;
  months: number;
  monthlyPaise: number;
  status: 'ACTIVE' | 'CLOSED';
}

// ---------- Fashion Retail Suite (20 tables — PRD §7 & §8.1) ----------

export interface FashionStoreSettings {
  invoicePrefix: string;
  autoBarcode: boolean;
  allowNegativeStock: boolean;
  exchangeWindowDays: number;
  defaultSizeGroup: string;
  receiptFooter: string;
  activeTemplateId: string;
  taxInclusive: boolean;
}

export interface FashionAttributeGroup {
  id: string;
  name: string;
  values: string[];
}

export interface FashionStyleEntity extends HubBase {
  sku: string;
  name: string;
  brand: string;
  category: string;
  gender: 'Men' | 'Women' | 'Kids' | 'Unisex';
  fabric: string;
  season: string;
  hsnCode: string;
  purchasePaise: number;
  mrpPaise: number;
  salePaise: number;
  imageUrl?: string;
  isActive: boolean;
}

export interface FashionVariantEntity extends HubBase {
  styleId: string;
  size: string;
  colour: string;
  barcode: string;
  stockQty: number;
  lowStockAlert: number;
  isActive: boolean;
}

export interface GarmentTaxRule {
  id: string;
  name: string;
  hsnCode: string;
  thresholdPaise: number;
  belowRateBps: number;
  aboveRateBps: number;
  isActive: boolean;
}

export interface FashionCartLine {
  variantId: string;
  styleId: string;
  styleName: string;
  size: string;
  colour: string;
  barcode: string;
  qty: number;
  unitPricePaise: number;
  gstRateBps: number;
}

export interface FashionDraftBill {
  id: string;
  label: string;
  customerName: string;
  customerPhone: string;
  lines: FashionCartLine[];
  schemeId: string;
  createdAt: number;
}

export interface FashionInvoiceTemplate {
  id: string;
  name: string;
  paper: '58mm' | '80mm' | 'A4';
  showGstBreakup: boolean;
  showSizeColour: boolean;
  showLoyalty: boolean;
}

export interface FashionReturnExchange {
  id: string;
  originalBillNo: string;
  customerName: string;
  customerPhone: string;
  kind: 'RETURN' | 'SIZE_EXCHANGE' | 'COLOUR_EXCHANGE';
  returnedVariantId: string;
  returnedLabel: string;
  replacementVariantId: string;
  replacementLabel: string;
  qty: number;
  priceDiffPaise: number; // + collect, - refund
  refundMode: 'STORE_CREDIT' | 'CASH' | 'UPI';
  reason: string;
  createdAt: number;
}

export interface StoreCreditEntry {
  id: string;
  customerName: string;
  customerPhone: string;
  deltaPaise: number; // + issued, - redeemed
  note: string;
  createdAt: number;
}

export interface StockCountLine {
  variantId: string;
  label: string;
  expectedQty: number;
  countedQty: number;
}

export interface StockCountSession {
  id: string;
  title: string;
  status: 'OPEN' | 'APPLIED';
  lines: StockCountLine[];
  createdAt: number;
  appliedAt: number | null;
}

export interface OutletStockTransfer {
  id: string;
  fromOutlet: string;
  toOutlet: string;
  variantLabel: string;
  qty: number;
  status: 'PENDING' | 'IN_TRANSIT' | 'RECEIVED';
  createdAt: number;
}

export interface FashionScheme {
  id: string;
  name: string;
  schemeType: 'PERCENT' | 'FLAT_PAISE' | 'BOGO';
  value: number; // percent or paise
  minBillPaise: number;
  isActive: boolean;
  usedCount: number;
}

export interface LoyaltySettings {
  enabled: boolean;
  pointsPer100Inr: number;
  redeemPaisePerPoint: number;
  minRedeemPoints: number;
}

export interface LoyaltyLedgerEntry {
  id: string;
  customerName: string;
  customerPhone: string;
  pointsDelta: number;
  note: string;
  createdAt: number;
}

export interface FashionAlterationJob {
  id: string;
  customerName: string;
  customerPhone: string;
  garmentLabel: string;
  instructions: string;
  tailorName: string;
  chargePaise: number;
  dueDateMillis: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'READY' | 'DELIVERED';
  createdAt: number;
}

export interface FashionOnlineStoreSettings {
  storeSlug: string;
  isLive: boolean;
  whatsappPhone: string;
  deliveryChargePaise: number;
  freeDeliveryAbovePaise: number;
}

export interface FashionOnlineOrder {
  id: string;
  orderNo: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  totalPaise: number;
  status: 'NEW' | 'PACKED' | 'SHIPPED' | 'DELIVERED';
  billed: boolean;
  createdAt: number;
}

export interface FashionDataState {
  settings: FashionStoreSettings;
  attributeGroups: FashionAttributeGroup[];
  styles: FashionStyleEntity[];
  variants: FashionVariantEntity[];
  taxRules: GarmentTaxRule[];
  draftBills: FashionDraftBill[];
  invoiceTemplates: FashionInvoiceTemplate[];
  returns: FashionReturnExchange[];
  storeCredit: StoreCreditEntry[];
  stockCounts: StockCountSession[];
  transfers: OutletStockTransfer[];
  schemes: FashionScheme[];
  loyaltySettings: LoyaltySettings;
  loyaltyLedger: LoyaltyLedgerEntry[];
  alterations: FashionAlterationJob[];
  onlineSettings: FashionOnlineStoreSettings;
  onlineOrders: FashionOnlineOrder[];
}

export interface IndustryDataState {
  gymMembers: GymMemberEntity[];
  gymPlans: GymPlanEntity[];
  gymAttendance: GymAttendanceEntity[];
  gymTrainers: GymTrainerEntity[];
  gymServices: GymServiceEntity[];
  jewelItems: JewelItemEntity[];
  jewelMetalRates: JewelMetalRateEntity[];
  jewelExchanges: JewelExchangeEntity[];
  jewelOrders: JewelOrderEntity[];
  bookProducts: BookProductEntity[];
  bookBundles: BookBundleEntity[];
  bookBulkOrders: BookBulkOrderEntity[];
  bookReservations: BookReservationEntity[];
  fwProducts: FwProductEntity[];
  fwVariants: FwVariantEntity[];
  fwExchanges: FwExchangeEntity[];
  fwOffers: FwOfferEntity[];
  gsBatches: GsBatchEntity[];
  bakeryCustomOrders: BakeryCustomOrderEntity[];
  bakeryProductionBatches: BakeryProductionBatchEntity[];
  bakeryWastageLogs: BakeryWastageLogEntity[];
  salonServices: SalonServiceEntity[];
  salonStylists: SalonStylistEntity[];
  salonAppointments: SalonAppointmentEntity[];
  salonMemberships: SalonMembershipEntity[];
  salonFeedback: SalonFeedbackEntity[];
  elecProducts: ElecProductEntity[];
  elecSerials: ElecSerialEntity[];
  elecRepairs: ElecRepairEntity[];
  elecTradeIns: ElecTradeInEntity[];
  elecEmiPlans: ElecEmiPlanEntity[];
  fashion?: FashionDataState;
}

export function emptyIndustryData(): IndustryDataState {
  return {
    gymMembers: [],
    gymPlans: [],
    gymAttendance: [],
    gymTrainers: [],
    gymServices: [],
    jewelItems: [],
    jewelMetalRates: [],
    jewelExchanges: [],
    jewelOrders: [],
    bookProducts: [],
    bookBundles: [],
    bookBulkOrders: [],
    bookReservations: [],
    fwProducts: [],
    fwVariants: [],
    fwExchanges: [],
    fwOffers: [],
    gsBatches: [],
    bakeryCustomOrders: [],
    bakeryProductionBatches: [],
    bakeryWastageLogs: [],
    salonServices: [],
    salonStylists: [],
    salonAppointments: [],
    salonMemberships: [],
    salonFeedback: [],
    elecProducts: [],
    elecSerials: [],
    elecRepairs: [],
    elecTradeIns: [],
    elecEmiPlans: [],
  };
}
