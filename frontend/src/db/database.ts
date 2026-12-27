import Dexie, { type Table } from 'dexie';
import { newId, nowMs } from '../domain/money';
import type * as T from './types';

export const DEFAULT_SHOP_ID = 'shop_default';

/**
 * SNG POS v11 Offline-First Database
 * Complete 80-table schema mirroring SNG Native Android Room v9 + saved_barcodes library.
 */
export class SngPosDb extends Dexie {
  // Core (28)
  shops!: Table<T.Shop, string>;
  users!: Table<T.User, string>;
  devices!: Table<T.Device, string>;
  categories!: Table<T.Category, string>;
  items!: Table<T.Item, string>;
  tax_rates!: Table<T.TaxRate, string>;
  dining_areas!: Table<T.DiningArea, string>;
  dining_tables!: Table<T.DiningTable, string>;
  orders!: Table<T.Order, string>;
  order_items!: Table<T.OrderItem, string>;
  kots!: Table<T.Kot, string>;
  bills!: Table<T.Bill, string>;
  bill_lines!: Table<T.BillLine, string>;
  payments!: Table<T.Payment, string>;
  customers!: Table<T.Customer, string>;
  credit_entries!: Table<T.CreditEntry, string>;
  stock_movements!: Table<T.StockMovement, string>;
  expenses!: Table<T.Expense, string>;
  shifts!: Table<T.Shift, string>;
  printers!: Table<T.PrinterConfig, string>;
  print_jobs!: Table<T.PrintJob, string>;
  audit_logs!: Table<T.AuditLog, string>;
  purchases!: Table<T.Purchase, string>;
  purchase_lines!: Table<T.PurchaseLine, string>;
  returns!: Table<T.ReturnRecord, string>;
  estimates!: Table<T.Estimate, string>;
  money_transactions!: Table<T.MoneyTransaction, string>;
  feedback_tickets!: Table<T.FeedbackTicket, string>;

  // Saved Barcodes (+1 client library)
  saved_barcodes!: Table<T.SavedBarcode, string>;

  // Fashion Suite (20)
  fashion_store_settings!: Table<T.FashionStoreSettings, string>;
  attribute_groups!: Table<T.AttributeGroup, string>;
  fashion_styles!: Table<T.FashionStyle, string>;
  fashion_variants!: Table<T.FashionVariant, string>;
  garment_tax_rules!: Table<T.GarmentTaxRule, string>;
  fashion_draft_bills!: Table<T.FashionDraftBill, string>;
  fashion_invoice_templates!: Table<T.FashionInvoiceTemplate, string>;
  fashion_return_exchanges!: Table<T.FashionReturnExchange, string>;
  fashion_return_exchange_lines!: Table<T.FashionReturnExchangeLine, string>;
  store_credit_ledger!: Table<T.StoreCreditLedger, string>;
  stock_count_sessions!: Table<T.StockCountSession, string>;
  stock_count_lines!: Table<T.StockCountLine, string>;
  outlet_stock_transfers!: Table<T.OutletStockTransfer, string>;
  fashion_schemes!: Table<T.FashionScheme, string>;
  loyalty_settings!: Table<T.LoyaltySettings, string>;
  loyalty_ledger!: Table<T.LoyaltyLedger, string>;
  fashion_alteration_jobs!: Table<T.FashionAlterationJob, string>;
  fashion_online_store_settings!: Table<T.FashionOnlineStoreSettings, string>;
  fashion_online_orders!: Table<T.FashionOnlineOrder, string>;
  fashion_online_order_lines!: Table<T.FashionOnlineOrderLine, string>;

  // First-Wave Hubs (15)
  industry_settings!: Table<T.IndustrySettings, string>;
  gs_batches!: Table<T.GsBatch, string>;
  bakery_custom_orders!: Table<T.BakeryCustomOrder, string>;
  bakery_production_batches!: Table<T.BakeryProductionBatch, string>;
  bakery_wastage_logs!: Table<T.BakeryWastageLog, string>;
  salon_services!: Table<T.SalonService, string>;
  salon_stylists!: Table<T.SalonStylist, string>;
  salon_appointments!: Table<T.SalonAppointment, string>;
  salon_memberships!: Table<T.SalonMembership, string>;
  salon_feedback!: Table<T.SalonFeedback, string>;
  elec_products!: Table<T.ElecProduct, string>;
  elec_serials!: Table<T.ElecSerial, string>;
  elec_repairs!: Table<T.ElecRepair, string>;
  elec_trade_ins!: Table<T.ElecTradeIn, string>;
  elec_emi_plans!: Table<T.ElecEmiPlan, string>;

  // Expansion Hubs (17)
  gym_plans!: Table<T.GymPlan, string>;
  gym_trainers!: Table<T.GymTrainer, string>;
  gym_members!: Table<T.GymMember, string>;
  gym_attendance!: Table<T.GymAttendance, string>;
  gym_services!: Table<T.GymService, string>;
  jewel_metal_rates!: Table<T.JewelMetalRate, string>;
  jewel_items!: Table<T.JewelItem, string>;
  jewel_exchanges!: Table<T.JewelExchange, string>;
  jewel_orders!: Table<T.JewelOrder, string>;
  book_products!: Table<T.BookProduct, string>;
  book_bundles!: Table<T.BookBundle, string>;
  book_bulk_orders!: Table<T.BookBulkOrder, string>;
  book_reservations!: Table<T.BookReservation, string>;
  fw_products!: Table<T.FwProduct, string>;
  fw_variants!: Table<T.FwVariant, string>;
  fw_exchanges!: Table<T.FwExchange, string>;
  fw_offers!: Table<T.FwOffer, string>;

  constructor() {
    super('sng_pos_v11');
    this.version(1).stores({
      // Core (28)
      shops: 'id, businessType',
      users: 'id, shopId, role, isActive',
      devices: 'id, shopId, billPrefix, isCurrent',
      categories: 'id, shopId, name, sortOrder',
      items: 'id, shopId, categoryId, name, barcode, sku, isAvailable, isFavourite',
      tax_rates: 'id, shopId, rateBps',
      dining_areas: 'id, shopId, sortOrder',
      dining_tables: 'id, shopId, areaId, status',
      orders: 'id, shopId, tableId, status, createdAt',
      order_items: 'id, shopId, orderId, itemId',
      kots: 'id, shopId, orderId, status, createdAt',
      bills: 'id, shopId, billNumber, customerId, staffId, status, createdAt',
      bill_lines: 'id, shopId, billId, itemId',
      payments: 'id, shopId, billId, mode, createdAt',
      customers: 'id, shopId, name, phone, partyType, gstin, isStarred',
      credit_entries: 'id, shopId, customerId, entryType, createdAt',
      stock_movements: 'id, shopId, itemId, movementType, createdAt',
      expenses: 'id, shopId, category, dateMillis',
      shifts: 'id, shopId, status, openedAt',
      printers: 'id, shopId, role, isDefault',
      print_jobs: 'id, shopId, status, createdAt',
      audit_logs: 'id, shopId, staffId, entityType, createdAt',
      purchases: 'id, shopId, supplierId, status, createdAt',
      purchase_lines: 'id, shopId, purchaseId, itemId',
      returns: 'id, shopId, returnType, partyId, createdAt',
      estimates: 'id, shopId, customerId, status, createdAt',
      money_transactions: 'id, shopId, direction, partyId, dateMillis',
      feedback_tickets: 'id, shopId, status, createdAt',

      // Saved Barcodes (+1)
      saved_barcodes: 'id, shopId, purpose, symbology, codeValue, linkedItemId, createdAt',

      // Fashion Suite (20)
      fashion_store_settings: 'id, shopId',
      attribute_groups: 'id, shopId, name',
      fashion_styles: 'id, shopId, styleCode, category',
      fashion_variants: 'id, shopId, styleId, barcode, sku',
      garment_tax_rules: 'id, shopId, maxPricePaise',
      fashion_draft_bills: 'id, shopId, createdAt',
      fashion_invoice_templates: 'id, shopId, isDefault',
      fashion_return_exchanges: 'id, shopId, createdAt',
      fashion_return_exchange_lines: 'id, shopId, returnExchangeId',
      store_credit_ledger: 'id, shopId, customerId, createdAt',
      stock_count_sessions: 'id, shopId, status, createdAt',
      stock_count_lines: 'id, shopId, sessionId, variantId',
      outlet_stock_transfers: 'id, shopId, status, createdAt',
      fashion_schemes: 'id, shopId, isActive',
      loyalty_settings: 'id, shopId',
      loyalty_ledger: 'id, shopId, customerId, createdAt',
      fashion_alteration_jobs: 'id, shopId, status, dueDateMillis',
      fashion_online_store_settings: 'id, shopId',
      fashion_online_orders: 'id, shopId, status, createdAt',
      fashion_online_order_lines: 'id, shopId, onlineOrderId',

      // First-Wave Hubs (15)
      industry_settings: 'id, &[shopId+businessType]',
      gs_batches: 'id, shopId, itemId, batchCode, expiryMillis, barcode',
      bakery_custom_orders: 'id, shopId, status, pickupMillis',
      bakery_production_batches: 'id, shopId, batchDateMillis',
      bakery_wastage_logs: 'id, shopId, createdAt',
      salon_services: 'id, shopId, kind, isActive',
      salon_stylists: 'id, shopId, isActive',
      salon_appointments: 'id, shopId, status, scheduledMillis',
      salon_memberships: 'id, shopId, validUntilMillis',
      salon_feedback: 'id, shopId, createdAt',
      elec_products: 'id, shopId, brand, category',
      elec_serials: 'id, shopId, productId, imeiOrSerial, status',
      elec_repairs: 'id, shopId, status, createdAt',
      elec_trade_ins: 'id, shopId, createdAt',
      elec_emi_plans: 'id, shopId, status',

      // Expansion Hubs (17)
      gym_plans: 'id, shopId, isActive',
      gym_trainers: 'id, shopId',
      gym_members: 'id, shopId, memberCode, phone, planId, endMillis',
      gym_attendance: 'id, shopId, memberId, dateKey, checkInMillis',
      gym_services: 'id, shopId, category',
      jewel_metal_rates: 'id, shopId, [metalType+purity]',
      jewel_items: 'id, shopId, sku, barcode, metalType, status',
      jewel_exchanges: 'id, shopId, createdAt',
      jewel_orders: 'id, shopId, status, dueDateMillis',
      book_products: 'id, shopId, productType, isbn, title',
      book_bundles: 'id, shopId, schoolName, classGrade',
      book_bulk_orders: 'id, shopId, status, createdAt',
      book_reservations: 'id, shopId, status, createdAt',
      fw_products: 'id, shopId, brand, sku',
      fw_variants: 'id, shopId, productId, barcode, sizeLabel',
      fw_exchanges: 'id, shopId, exchangeType, createdAt',
      fw_offers: 'id, shopId, isActive',
    });
  }
}

export const db = new SngPosDb();

export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-secure test contexts
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) {
    h ^= data[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function baseMeta(shopId = DEFAULT_SHOP_ID) {
  const ts = nowMs();
  return {
    id: newId(),
    shopId,
    createdAt: ts,
    updatedAt: ts,
    syncStatus: 'LOCAL_ONLY' as const,
  };
}

/**
 * Clean production startup initialization.
 * Strictly NO fake sample items/bills/customers — only shop config, "Cash Sale" walk-in,
 * default GST slabs, DEV1 device, and default Owner user.
 */
export async function ensureInitialized(): Promise<T.Shop> {
  const existing = await db.shops.get(DEFAULT_SHOP_ID);
  if (existing) return existing;

  const ts = nowMs();
  const shop: T.Shop = {
    id: DEFAULT_SHOP_ID,
    shopId: DEFAULT_SHOP_ID,
    createdAt: ts,
    updatedAt: ts,
    syncStatus: 'LOCAL_ONLY',
    name: '',
    businessType: 'GENERAL_STORE',
    ownerName: 'Owner',
    phone: '',
    address: '',
    upiId: '',
    isGstRegistered: true,
    gstin: '',
    stateCode: '27',
    stateName: 'Maharashtra',
    financialYear: '2026-27',
    onboardingCompleted: false,
    allowNegativeStock: false,
    roundOffEnabled: true,
    serviceChargeBps: 0,
    defaultTaxInclusive: true,
    dayCutoffTime: '23:59',
    autoPrintOnSave: false,
    autoWhatsAppShare: false,
    loyaltyEnabled: false,
    loyaltyEarnPaisePerPoint: 10000,
    loyaltyRedeemPaisePerPoint: 100,
    loyaltyMinBillPaise: 10000,
    loyaltyMinPointsToRedeem: 10,
    autoDiscountEnabled: false,
    autoDiscountPercent: 5,
    autoDiscountMinBillPaise: 50000,
    voiceFeedbackEnabled: false,
    voiceRate: 1.0,
    receiptFooter: 'Thank you for shopping with us!',
    receiptShowLogo: true,
    receiptShowPhone: true,
    receiptShowAddress: true,
    receiptShowGstin: true,
    receiptShowTaxSplit: true,
    receiptShowCustomer: true,
    receiptShowHsn: false,
    receiptShowMrpSavings: true,
    receiptShowUpiQr: true,
    receiptShowCashier: true,
    receiptPaperSize: '80MM',
  };

  const salt = newId();
  const ownerPinHash = await hashPin('000000', salt);

  await db.transaction(
    'rw',
    [db.shops, db.customers, db.tax_rates, db.devices, db.users, db.printers],
    async () => {
      await db.shops.put(shop);

      await db.customers.put({
        id: 'customer_cash_sale',
        shopId: DEFAULT_SHOP_ID,
        createdAt: ts,
        updatedAt: ts,
        syncStatus: 'LOCAL_ONLY',
        name: 'Cash Sale',
        phone: '',
        partyType: 'CUSTOMER',
        gstin: '',
        groupName: 'Walk-in',
        address: '',
        deliveryAddress: '',
        birthday: '',
        notes: 'Default walk-in customer',
        isStarred: false,
        isRegularTableCustomer: false,
        creditBalancePaise: 0,
        payableBalancePaise: 0,
        loyaltyPoints: 0,
      });

      const slabs = [0, 300, 500, 1200, 1800, 2800];
      await db.tax_rates.bulkPut(
        slabs.map((bps) => ({
          id: `tax_${bps}`,
          shopId: DEFAULT_SHOP_ID,
          createdAt: ts,
          updatedAt: ts,
          syncStatus: 'LOCAL_ONLY',
          name: `GST ${bps / 100}%`,
          rateBps: bps,
          isDefault: bps === 500,
        }))
      );

      await db.devices.put({
        id: 'device_dev1',
        shopId: DEFAULT_SHOP_ID,
        createdAt: ts,
        updatedAt: ts,
        syncStatus: 'LOCAL_ONLY',
        name: 'Main Counter',
        billPrefix: 'DEV1',
        lastBillSequence: 0,
        isCurrent: true,
      });

      await db.users.put({
        id: 'user_owner',
        shopId: DEFAULT_SHOP_ID,
        createdAt: ts,
        updatedAt: ts,
        syncStatus: 'LOCAL_ONLY',
        name: 'Owner',
        phone: '',
        role: 'OWNER',
        pinSalt: salt,
        pinHash: ownerPinHash,
        maxDiscountPercent: 100,
        isActive: true,
        failedPinAttempts: 0,
      });

      await db.printers.put({
        id: 'printer_system',
        shopId: DEFAULT_SHOP_ID,
        createdAt: ts,
        updatedAt: ts,
        syncStatus: 'LOCAL_ONLY',
        name: 'System Printer (PDF / Thermal)',
        connectionType: 'SYSTEM_PRINT',
        address: 'window.print()',
        paperWidthMm: 80,
        role: 'BOTH',
        currencyPrefix: 'Rs.',
        isDefault: true,
      });
    }
  );

  return shop;
}
