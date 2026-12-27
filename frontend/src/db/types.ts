import type { BarcodePurpose, BarcodeSymbology, PaperLayout } from '../domain/barcode';
import type { BusinessTypeCode } from '../domain/businessTypes';

export type SyncStatus = 'LOCAL_ONLY' | 'PENDING_SYNC' | 'SYNCED' | 'SYNC_ERROR';

export interface BaseEntity {
  id: string;
  shopId: string;
  createdAt: number;
  updatedAt: number;
  syncStatus: SyncStatus;
}

// ─── CORE TABLES (28) ────────────────────────────────────────────────────────

export interface Shop extends BaseEntity {
  name: string;
  businessType: BusinessTypeCode;
  ownerName: string;
  phone: string;
  address: string;
  upiId: string;
  isGstRegistered: boolean;
  gstin: string;
  stateCode: string;
  stateName: string;
  logoDataUrl?: string;
  financialYear: string; // e.g. "2026-27"
  onboardingCompleted: boolean;
  allowNegativeStock: boolean;
  roundOffEnabled: boolean;
  serviceChargeBps: number;
  defaultTaxInclusive: boolean;
  dayCutoffTime: string; // "23:59"
  autoPrintOnSave: boolean;
  autoWhatsAppShare: boolean;
  loyaltyEnabled: boolean;
  loyaltyEarnPaisePerPoint: number;
  loyaltyRedeemPaisePerPoint: number;
  loyaltyMinBillPaise?: number;
  loyaltyMinPointsToRedeem?: number;
  autoDiscountEnabled?: boolean;
  autoDiscountPercent?: number;
  autoDiscountMinBillPaise?: number;
  voiceFeedbackEnabled: boolean;
  voiceRate: number;
  receiptFooter: string;
  receiptShowLogo: boolean;
  receiptShowPhone: boolean;
  receiptShowAddress: boolean;
  receiptShowGstin: boolean;
  receiptShowTaxSplit: boolean;
  receiptShowCustomer: boolean;
  receiptShowHsn: boolean;
  receiptShowMrpSavings: boolean;
  receiptShowUpiQr: boolean;
  receiptShowCashier: boolean;
  receiptPaperSize: '58MM' | '80MM' | 'A4';
}

export type StaffRole = 'OWNER' | 'MANAGER' | 'CASHIER' | 'CAPTAIN' | 'KITCHEN';

export interface User extends BaseEntity {
  name: string;
  phone: string;
  role: StaffRole;
  pinSalt: string;
  pinHash: string;
  maxDiscountPercent: number;
  isActive: boolean;
  failedPinAttempts: number;
  lockedUntilMillis?: number;
}

export interface Device extends BaseEntity {
  name: string;
  billPrefix: string; // e.g. "DEV1"
  lastBillSequence: number;
  isCurrent: boolean;
}

export interface Category extends BaseEntity {
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export type DietaryType = 'NONE' | 'VEG' | 'NON_VEG' | 'EGG';

export interface Item extends BaseEntity {
  name: string;
  categoryId: string;
  categoryName: string;
  salePricePaise: number;
  mrpPaise: number;
  costPricePaise: number;
  priceIncludesGst: boolean;
  gstRateBps: number;
  hsnCode: string;
  sku: string;
  barcode: string;
  unit: string;
  stockQuantity: number;
  lowStockAlert: number;
  dietaryType: DietaryType;
  isFavourite: boolean;
  isAvailable: boolean;
  photoDataUrl?: string;
}

export interface TaxRate extends BaseEntity {
  name: string;
  rateBps: number;
  isDefault: boolean;
}

export interface DiningArea extends BaseEntity {
  name: string;
  sortOrder: number;
}

export type TableStatus = 'FREE' | 'OCCUPIED' | 'BILLED';

export interface DiningTable extends BaseEntity {
  areaId: string;
  name: string;
  capacity: number;
  status: TableStatus;
  activeOrderId?: string;
  guestCount?: number;
  openedAt?: number;
}

export type OrderStatus = 'OPEN' | 'BILLED' | 'CANCELLED';

export interface Order extends BaseEntity {
  tableId?: string;
  tableName?: string;
  orderType: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  customerId?: string;
  customerName?: string;
  status: OrderStatus;
  notes?: string;
  totalPaise: number;
}

export interface OrderItem extends BaseEntity {
  orderId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  sentQty: number;
  unitPricePaise: number;
  gstRateBps: number;
  kitchenNote?: string;
}

export type KotStatus = 'NEW' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';

export interface Kot extends BaseEntity {
  kotNumber: number;
  orderId: string;
  tableName: string;
  kotType: 'KOT' | 'KOT_CANCEL';
  status: KotStatus;
  cancelReason?: string;
  linesJson: string; // JSON array of { itemName, qty, note }
}

export type BillStatus = 'PAID' | 'PARTIAL' | 'UNPAID' | 'VOID';

export interface Bill extends BaseEntity {
  billNumber: string;
  orderId?: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  staffId: string;
  staffName: string;
  subtotalPaise: number;
  discountPaise: number;
  serviceChargePaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  paidPaise: number;
  balancePaise: number;
  paymentSummary: string; // e.g. "CASH", "UPI", "CASH + UPI", "CREDIT"
  status: BillStatus;
  notes?: string;
  voidReason?: string;
  isInterState: boolean;
}

export interface BillLine extends BaseEntity {
  billId: string;
  itemId?: string;
  itemName: string;
  hsnCode?: string;
  sku?: string;
  quantity: number;
  unit: string;
  unitPricePaise: number;
  mrpPaise: number;
  discountPaise: number;
  taxablePaise: number;
  gstRateBps: number;
  taxPaise: number;
  lineTotalPaise: number;
}

export type PaymentMode = 'CASH' | 'UPI' | 'CARD' | 'CREDIT' | 'BANK' | 'CHEQUE';

export interface Payment extends BaseEntity {
  billId: string;
  mode: PaymentMode;
  amountPaise: number;
  reference?: string;
}

export type PartyType = 'CUSTOMER' | 'SUPPLIER' | 'BOTH';

export interface Customer extends BaseEntity {
  name: string;
  phone: string;
  partyType: PartyType;
  gstin: string;
  groupName: string;
  address: string;
  deliveryAddress: string;
  birthday: string; // DD/MM
  notes: string;
  isStarred: boolean;
  isRegularTableCustomer: boolean;
  creditBalancePaise: number;  // Customer owes shop (Receivable)
  payableBalancePaise: number; // Shop owes supplier (Payable)
  loyaltyPoints: number;
  lastBillAt?: number;
}

export type CreditEntryType = 'DEBIT' | 'COLLECTION' | 'SUPPLIER_CREDIT' | 'SUPPLIER_PAYMENT';

export interface CreditEntry extends BaseEntity {
  customerId: string;
  customerName: string;
  entryType: CreditEntryType;
  amountPaise: number;
  paymentMode?: PaymentMode;
  reference?: string;
  billId?: string;
  purchaseId?: string;
  note?: string;
}

export type StockMovementType =
  | 'SALE'
  | 'CANCEL'
  | 'SALE_RETURN'
  | 'PURCHASE'
  | 'PURCHASE_RETURN'
  | 'BARCODE_PRINT'
  | 'ADJUST_ADD'
  | 'ADJUST_REMOVE'
  | 'STOCK_COUNT'
  | 'RETURN'
  | 'ADJUST_IN'
  | 'ADJUST_OUT'
  | 'SET_EXACT'
  | 'VOID_RESTORE';

export interface StockMovement extends BaseEntity {
  itemId: string;
  itemName: string;
  movementType: StockMovementType;
  quantityDelta: number;
  balanceAfter: number;
  reason?: string;
  referenceId?: string;
}

export interface Expense extends BaseEntity {
  category: string;
  amountPaise: number;
  paymentMode: PaymentMode;
  dateMillis: number;
  note: string;
  staffId?: string;
}

export interface Shift extends BaseEntity {
  staffId: string;
  staffName: string;
  openedAt: number;
  closedAt?: number;
  openingCashPaise: number;
  expectedCashPaise: number;
  actualCashPaise?: number;
  variancePaise?: number;
  status: 'OPEN' | 'CLOSED';
  notes?: string;
}

export interface PrinterConfig extends BaseEntity {
  name: string;
  connectionType: 'SYSTEM_PRINT' | 'USB' | 'BLUETOOTH' | 'LAN_TCP';
  address: string;
  paperWidthMm: 58 | 80;
  role: 'RECEIPT' | 'KOT' | 'BOTH';
  currencyPrefix: string;
  isDefault: boolean;
}

export interface PrintJob extends BaseEntity {
  printerId?: string;
  printerName: string;
  jobType: 'RECEIPT' | 'KOT' | 'BARCODE' | 'SHIFT_REPORT';
  referenceNo: string;
  status: 'PENDING' | 'PRINTED' | 'FAILED';
  previewText: string;
  errorMessage?: string;
}

export interface AuditLog extends BaseEntity {
  staffId: string;
  staffName: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
}

export interface Purchase extends BaseEntity {
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  supplierGstin?: string;
  subtotalPaise: number;
  taxPaise: number;
  grandTotalPaise: number;
  paidPaise: number;
  balancePaise: number;
  paymentMode: PaymentMode;
  status: 'PAID' | 'PARTIAL' | 'CREDIT';
  note?: string;
}

export interface PurchaseLine extends BaseEntity {
  purchaseId: string;
  itemId?: string;
  itemName: string;
  quantity: number;
  costPaise: number;
  gstRateBps: number;
  lineTotalPaise: number;
}

export interface ReturnRecord extends BaseEntity {
  returnType: 'SALE_RETURN' | 'PURCHASE_RETURN';
  returnNumber: string;
  originalRefId?: string;
  partyId: string;
  partyName: string;
  totalPaise: number;
  refundMode: PaymentMode;
  restockItems: boolean;
  reason: string;
  linesJson: string;
}

export interface Estimate extends BaseEntity {
  estimateNumber: string;
  customerId: string;
  customerName: string;
  validUntilMillis: number;
  grandTotalPaise: number;
  status: 'OPEN' | 'CONVERTED' | 'EXPIRED';
  convertedBillId?: string;
  note?: string;
  linesJson: string;
}

export interface MoneyTransaction extends BaseEntity {
  direction: 'IN' | 'OUT';
  partyId?: string;
  partyName: string;
  amountPaise: number;
  paymentMode: PaymentMode;
  reference: string;
  note: string;
  dateMillis: number;
}

export interface FeedbackTicket extends BaseEntity {
  subject: string;
  message: string;
  contactPhone?: string;
  status: 'SAVED_LOCALLY' | 'SUBMITTED';
}

// ─── SAVED BARCODES (+1 CLIENT TABLE) ────────────────────────────────────────

export interface SavedBarcode extends BaseEntity {
  purpose: BarcodePurpose;
  symbology: BarcodeSymbology;
  codeValue: string;
  title: string;
  skuOrTag: string;
  extraLine: string;
  pricePaise: number;
  mrpPaise: number;
  paperLayout: PaperLayout;
  linkedItemId?: string;
  showShopName: boolean;
  showPrice: boolean;
  showMrp: boolean;
  showDiscount?: boolean;
  showCodeText: boolean;
  showPurposeBadge: boolean;
  barcodeWidthPct?: number;
  barcodeHeightPx?: number;
  customWidthMm?: number;
  customHeightMm?: number;
}

// ─── FIRST-WAVE INDUSTRY HUBS (15) ───────────────────────────────────────────

export interface IndustrySettings extends BaseEntity {
  businessType: BusinessTypeCode;
  gstEnabled: boolean;
  defaultTaxRateBps: number;
  invoiceSeries: string;
  allowNegativeStock: boolean;
  autoPrintReceipt: boolean;
  // Flexible config map persisted alongside typed defaults
  config: Record<string, boolean | number | string>;
}

export interface GsBatch extends BaseEntity {
  itemId?: string;
  itemName: string;
  batchCode: string;
  unit: string;
  expiryMillis: number;
  mrpPaise: number;
  retailPaise: number;
  wholesalePaise: number;
  barcode: string;
  stockQty: number;
}

export interface BakeryCustomOrder extends BaseEntity {
  customerName: string;
  customerPhone: string;
  pickupMillis: number;
  flavour: string;
  weightLabel: string;
  layers: number;
  isEggless: boolean;
  messageOnCake: string;
  totalPaise: number;
  advancePaise: number;
  balancePaise: number;
  status: 'BOOKED' | 'BAKING' | 'READY' | 'DELIVERED';
}

export interface BakeryProductionBatch extends BaseEntity {
  itemName: string;
  batchDateMillis: number;
  quantityProduced: number;
  unit: string;
  costPaise: number;
  note?: string;
}

export interface BakeryWastageLog extends BaseEntity {
  itemName: string;
  quantity: number;
  unit: string;
  lossPaise: number;
  reason: string;
}

export interface SalonService extends BaseEntity {
  name: string;
  kind: 'SERVICE' | 'PRODUCT';
  durationMinutes: number;
  pricePaise: number;
  gstRateBps: number;
  isActive: boolean;
}

export interface SalonStylist extends BaseEntity {
  name: string;
  phone: string;
  specialization: string;
  commissionPercent: number;
  isActive: boolean;
}

export interface SalonAppointment extends BaseEntity {
  customerName: string;
  customerPhone: string;
  serviceId?: string;
  serviceName: string;
  stylistId?: string;
  stylistName: string;
  scheduledMillis: number;
  pricePaise: number;
  status: 'BOOKED' | 'IN_CHAIR' | 'DONE' | 'CANCELLED';
}

export interface SalonMembership extends BaseEntity {
  customerName: string;
  customerPhone: string;
  planName: string;
  totalSessions: number;
  remainingSessions: number;
  pricePaise: number;
  validUntilMillis: number;
}

export interface SalonFeedback extends BaseEntity {
  customerName: string;
  stylistName: string;
  rating: number;
  comment: string;
}

export interface ElecProduct extends BaseEntity {
  brand: string;
  model: string;
  category: string;
  salePricePaise: number;
  mrpPaise: number;
  gstRateBps: number;
  warrantyMonths: number;
}

export interface ElecSerial extends BaseEntity {
  productId: string;
  productName: string;
  imeiOrSerial: string;
  status: 'IN_STOCK' | 'SOLD' | 'WARRANTY';
  warrantyMonths: number;
  soldBillId?: string;
}

export interface ElecRepair extends BaseEntity {
  jobNumber: string;
  customerName: string;
  customerPhone: string;
  deviceModel: string;
  imei?: string;
  issue: string;
  diagnosis?: string;
  estimatedPaise: number;
  advancePaise: number;
  status: 'RECEIVED' | 'DIAGNOSING' | 'READY' | 'DELIVERED';
}

export interface ElecTradeIn extends BaseEntity {
  customerName: string;
  deviceModel: string;
  imei: string;
  condition: string;
  exchangeValuePaise: number;
  appliedBillId?: string;
}

export interface ElecEmiPlan extends BaseEntity {
  customerName: string;
  customerPhone: string;
  deviceName: string;
  totalPaise: number;
  downPaymentPaise: number;
  installmentsTotal: number;
  installmentsPaid: number;
  monthlyEmiPaise: number;
  status: 'ACTIVE' | 'COMPLETED';
}

// ─── EXPANSION INDUSTRY HUBS (17) ────────────────────────────────────────────

export interface GymPlan extends BaseEntity {
  name: string;
  durationDays: number;
  pricePaise: number;
  registrationFeePaise: number;
  facilities: string;
  includesPt: boolean;
  maxDiscountPercent: number;
  isActive: boolean;
}

export interface GymTrainer extends BaseEntity {
  name: string;
  phone: string;
  specialization: string;
  salaryPaise: number;
  commissionPercent: number;
  schedule: string;
  totalSalesPaise: number;
}

export interface GymMember extends BaseEntity {
  memberCode: string;
  name: string;
  phone: string;
  emergencyContact: string;
  planId: string;
  planName: string;
  trainerId?: string;
  trainerName?: string;
  startMillis: number;
  endMillis: number;
  feePaidPaise: number;
  balancePaise: number;
  lockerNo: string;
  notes: string;
  qrCode: string;
  isFrozen: boolean;
}

export interface GymAttendance extends BaseEntity {
  memberId: string;
  memberName: string;
  memberCode: string;
  dateKey: string; // yyyy-MM-dd
  checkInMillis: number;
  checkOutMillis?: number;
  method: 'MANUAL' | 'QR' | 'BARCODE';
}

export interface GymService extends BaseEntity {
  name: string;
  category: 'PT' | 'DIET' | 'ASSESSMENT' | 'YOGA' | 'ZUMBA' | 'CLASS' | 'MERCH';
  pricePaise: number;
  gstRateBps: number;
}

export interface JewelMetalRate extends BaseEntity {
  metalType: 'GOLD' | 'SILVER' | 'PLATINUM' | 'DIAMOND';
  purity: '24K' | '22K' | '18K' | '14K' | '999' | '925';
  ratePerGramPaise: number;
}

export interface JewelItem extends BaseEntity {
  name: string;
  sku: string;
  barcode: string;
  metalType: 'GOLD' | 'SILVER' | 'PLATINUM' | 'DIAMOND';
  purity: '24K' | '22K' | '18K' | '14K' | '999' | '925';
  grossWeightMg: number;
  stoneWeightMg: number;
  netWeightMg: number;
  stoneDetails: string;
  stoneChargePaise: number;
  makingChargeType: 'FIXED' | 'PER_GRAM' | 'PERCENT';
  makingChargeValue: number;
  wastagePercent: number;
  huid: string;
  isHallmarked: boolean;
  purchaseCostPaise: number;
  status: 'IN_STOCK' | 'SOLD' | 'RESERVED' | 'DAMAGED';
}

export interface JewelExchange extends BaseEntity {
  customerName: string;
  metalType: 'GOLD' | 'SILVER';
  purity: string;
  grossWeightMg: number;
  stoneDeductionMg: number;
  netWeightMg: number;
  ratePerGramPaise: number;
  valuationPaise: number;
  appliedBillId?: string;
}

export interface JewelOrder extends BaseEntity {
  orderType: 'CUSTOM' | 'REPAIR' | 'POLISH' | 'CLEANING';
  customerName: string;
  customerPhone: string;
  description: string;
  estimatedTotalPaise: number;
  advancePaise: number;
  balancePaise: number;
  dueDateMillis: number;
  status: 'BOOKED' | 'IN_PROGRESS' | 'READY' | 'DELIVERED';
}

export interface BookProduct extends BaseEntity {
  title: string;
  productType: 'BOOK' | 'NOTEBOOK' | 'PEN_PENCIL' | 'SCHOOL_STAT' | 'OFFICE_STAT' | 'ART' | 'EXAM_PREP' | 'OTHER';
  isbn: string;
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
  purchasePaise: number;
  retailPaise: number;
  wholesalePaise: number;
  gstRateBps: number;
  stockQty: number;
  lowStockAlert: number;
}

export interface BookBundle extends BaseEntity {
  name: string;
  schoolName: string;
  board: string;
  classGrade: string;
  academicYear: string;
  itemsSummary: string;
  bundlePricePaise: number;
  stockSets: number;
}

export interface BookBulkOrder extends BaseEntity {
  institutionName: string;
  institutionType: 'SCHOOL' | 'COLLEGE' | 'COACHING' | 'OFFICE';
  contactPhone: string;
  summary: string;
  totalPaise: number;
  advancePaise: number;
  balancePaise: number;
  status: 'QUOTED' | 'CONFIRMED' | 'DISPATCHED' | 'DELIVERED';
}

export interface BookReservation extends BaseEntity {
  customerName: string;
  customerPhone: string;
  bookTitle: string;
  quantity: number;
  status: 'RESERVED' | 'NOTIFIED' | 'FULFILLED';
}

export interface FwProduct extends BaseEntity {
  brand: string;
  model: string;
  sku: string;
  category: string;
  gender: 'Men' | 'Women' | 'Kids' | 'Unisex';
  material: string;
  purchasePaise: number;
  mrpPaise: number;
  salePaise: number;
  gstRateBps: number;
}

export interface FwVariant extends BaseEntity {
  productId: string;
  sizeSystem: 'UK' | 'US' | 'EU' | 'IN';
  sizeLabel: string; // e.g. "7", "7.5", "8.5"
  colour: string;
  barcode: string;
  stockQty: number;
  lowStockAlert: number;
}

export interface FwExchange extends BaseEntity {
  exchangeType: 'SIZE_EXCHANGE' | 'COLOUR_EXCHANGE' | 'MODEL_EXCHANGE' | 'RETURN';
  customerName: string;
  restockVariantId: string;
  restockLabel: string;
  deductVariantId?: string;
  deductLabel?: string;
  priceDiffPaise: number;
  note: string;
}

export interface FwOffer extends BaseEntity {
  name: string;
  offerType: 'BOGO' | 'B2G1' | 'PERCENT' | 'FIXED' | 'COMBO';
  value: number;
  scope: 'ALL' | 'BRAND' | 'CATEGORY';
  scopeValue: string;
  isActive: boolean;
}

// ─── FASHION RETAIL SUITE (20 TABLES) ────────────────────────────────────────

export interface FashionStoreSettings extends BaseEntity {
  defaultSizeSystem: string;
  enableAlterations: boolean;
  enableOnlineCatalogue: boolean;
  enableStoreCredit: boolean;
  enableLoyalty: boolean;
}

export interface AttributeGroup extends BaseEntity {
  name: string; // Size, Colour, Fit, Fabric
  valuesCsv: string;
}

export interface FashionStyle extends BaseEntity {
  styleCode: string;
  name: string;
  brand: string;
  category: string;
  fabric: string;
  hsnCode: string;
  mrpPaise: number;
  salePaise: number;
  costPaise: number;
  imageUrl?: string;
}

export interface FashionVariant extends BaseEntity {
  styleId: string;
  styleName: string;
  category?: string;
  imageUrl?: string;
  size: string;
  colour: string;
  fit: string;
  sku: string;
  barcode: string;
  mrpPaise: number;
  salePaise: number;
  stockQty: number;
  reorderLevel: number;
}

export interface GarmentTaxRule extends BaseEntity {
  name: string;
  maxPricePaise: number; // e.g. 100000 (₹1,000) -> 500 bps, above -> 1200/1800 bps
  gstRateBps: number;
  effectiveFromMillis: number;
}

export interface FashionDraftBill extends BaseEntity {
  label: string;
  customerName: string;
  linesJson: string;
  totalPaise: number;
}

export interface FashionInvoiceTemplate extends BaseEntity {
  name: string;
  paperSize: '58MM' | '80MM' | 'A4';
  showSizeColour: boolean;
  showHsn: boolean;
  footerNote: string;
  isDefault: boolean;
}

export interface FashionReturnExchange extends BaseEntity {
  customerName: string;
  type: 'RETURN' | 'EXCHANGE';
  totalPaise: number;
  storeCreditIssuedPaise: number;
  note: string;
}

export interface FashionReturnExchangeLine extends BaseEntity {
  returnExchangeId: string;
  variantId: string;
  label: string;
  quantity: number;
  amountPaise: number;
}

export interface StoreCreditLedger extends BaseEntity {
  customerId: string;
  customerName: string;
  deltaPaise: number;
  balanceAfterPaise: number;
  note: string;
}

export interface StockCountSession extends BaseEntity {
  name: string;
  status: 'OPEN' | 'COMPLETED';
  countedItems: number;
  varianceCount: number;
}

export interface StockCountLine extends BaseEntity {
  sessionId: string;
  variantId: string;
  label: string;
  expectedQty: number;
  countedQty: number;
}

export interface OutletStockTransfer extends BaseEntity {
  fromOutlet: string;
  toOutlet: string;
  variantLabel: string;
  quantity: number;
  status: 'PENDING' | 'DISPATCHED' | 'RECEIVED';
}

export interface FashionScheme extends BaseEntity {
  name: string;
  schemeType: 'BUY_X_GET_Y' | 'BILL_VALUE' | 'FLAT_PERCENT';
  ruleSummary: string;
  isActive: boolean;
}

export interface LoyaltySettings extends BaseEntity {
  isEnabled: boolean;
  earnPointsPer100Rs: number;
  paisePerPoint: number;
}

export interface LoyaltyLedger extends BaseEntity {
  customerId: string;
  customerName: string;
  pointsDelta: number;
  balanceAfter: number;
  note: string;
}

export interface FashionAlterationJob extends BaseEntity {
  customerName: string;
  customerPhone: string;
  garmentLabel: string;
  instructions: string;
  chargesPaise: number;
  dueDateMillis: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'READY' | 'DELIVERED';
}

export interface FashionOnlineStoreSettings extends BaseEntity {
  storeSlug: string;
  isPublished: boolean;
  whatsappNumber: string;
  bannerText: string;
}

export interface FashionOnlineOrder extends BaseEntity {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalPaise: number;
  status: 'NEW' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED';
}

export interface FashionOnlineOrderLine extends BaseEntity {
  onlineOrderId: string;
  variantLabel: string;
  quantity: number;
  pricePaise: number;
}
