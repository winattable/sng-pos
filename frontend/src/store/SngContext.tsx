import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  BillEntity,
  BillLineEntity,
  BroadcastNotice,
  CategoryEntity,
  CreditEntryEntity,
  CustomerEntity,
  DeviceEntity,
  DiningAreaEntity,
  DiningTableEntity,
  FeedbackTicket,
  GlobalConfigState,
  HqTenantShop,
  ItemEntity,
  KotEntity,
  LedgerTransaction,
  LoyaltyPointTransaction,
  LoyaltyProgramSettings,
  PaymentEntity,
  PlatformAdmin,
  PlatformAuditLog,
  PrinterEntity,
  PrintJobEntity,
  PromoCoupon,
  ShiftEntity,
  ShopAuditLog,
  ShopEntity,
  StaffPermissions,
  SubscriptionPlan,
  UserEntity,
  BusinessTypeCode,
} from '../types/sng';
import { BUSINESS_TYPES, makeDefaultPermissionsForRole, normalizeBusinessType } from '../types/sng';
import {
  emptyIndustryData,
  makeDefaultIndustrySettings,
  type IndustryDataState,
  type IndustrySettings,
  type IndustrySettingsMap,
} from '../types/industry';
import { makeDefaultFashionData } from '../types/fashionSeed';
import { makePopulatedIndustryData } from '../data/industrySeed';
import {
  initialBillLines,
  initialBills,
  initialBroadcasts,
  initialCategories,
  initialCoupons,
  initialCreditEntries,
  initialCustomers,
  initialDevices,
  initialDiningAreas,
  initialGlobalConfig,
  initialHqTenants,
  initialItems,
  initialKots,
  initialLedgerTransactions,
  initialPayments,
  initialPlatformAdmins,
  initialPlatformAuditLogs,
  initialPrinters,
  initialPrintJobs,
  initialShifts,
  initialShop,
  initialShopAuditLogs,
  initialStaff,
  initialTables,
  initialTickets,
  initialPlans,
} from './seedData';
import { newUuid } from '../utils/money';

export type PortalMode = 'MERCHANT' | 'ADMIN' | 'HQ';

export interface SngPersistedState {
  shop: ShopEntity;
  staff: UserEntity[];
  activeUserId: string;
  devices: DeviceEntity[];
  categories: CategoryEntity[];
  items: ItemEntity[];
  diningAreas: DiningAreaEntity[];
  tables: DiningTableEntity[];
  kots: KotEntity[];
  bills: BillEntity[];
  billLines: BillLineEntity[];
  payments: PaymentEntity[];
  customers: CustomerEntity[];
  creditEntries: CreditEntryEntity[];
  ledgerTransactions: LedgerTransaction[];
  shifts: ShiftEntity[];
  printers: PrinterEntity[];
  printJobs: PrintJobEntity[];
  shopAuditLogs: ShopAuditLog[];
  // HQ Super Admin State
  activeHqAdminId: string;
  platformAdmins: PlatformAdmin[];
  plans: SubscriptionPlan[];
  hqTenants: HqTenantShop[];
  coupons: PromoCoupon[];
  tickets: FeedbackTicket[];
  broadcasts: BroadcastNotice[];
  globalConfig: GlobalConfigState;
  platformAuditLogs: PlatformAuditLog[];
  // UI Preferences
  isMerchantAuthenticated: boolean;
  hideDashboardAmounts: boolean;
  darkMode: boolean;
  density: 'comfortable' | 'compact';
  isOnline: boolean;
  lastSyncedAt: number;
  impersonatingShopId: string | null;
  preImpersonationShop: ShopEntity | null;
  // Industry expansion (v9)
  industrySettings: IndustrySettingsMap;
  industryData: IndustryDataState;
  onboarded: boolean;
  // Universal Loyalty Point System (all 10 business categories)
  loyaltySettings: LoyaltyProgramSettings;
  loyaltyTransactions: LoyaltyPointTransaction[];
}

const STORAGE_KEY = 'sng_pos_platform_state_v2';

function buildInitialState(): SngPersistedState {
  return {
    shop: initialShop,
    staff: initialStaff,
    activeUserId: initialStaff[0].id,
    devices: initialDevices,
    categories: initialCategories,
    items: initialItems,
    diningAreas: initialDiningAreas,
    tables: initialTables,
    kots: initialKots,
    bills: initialBills,
    billLines: initialBillLines,
    payments: initialPayments,
    customers: initialCustomers,
    creditEntries: initialCreditEntries,
    ledgerTransactions: initialLedgerTransactions,
    shifts: initialShifts,
    printers: initialPrinters,
    printJobs: initialPrintJobs,
    shopAuditLogs: initialShopAuditLogs,
    activeHqAdminId: initialPlatformAdmins[0].id,
    platformAdmins: initialPlatformAdmins,
    plans: initialPlans,
    hqTenants: initialHqTenants,
    coupons: initialCoupons,
    tickets: initialTickets,
    broadcasts: initialBroadcasts,
    globalConfig: initialGlobalConfig,
    platformAuditLogs: initialPlatformAuditLogs,
    isMerchantAuthenticated: false,
    hideDashboardAmounts: false,
    darkMode: false,
    density: 'comfortable',
    isOnline: true,
    lastSyncedAt: Date.now() - 4000,
    impersonatingShopId: null,
    preImpersonationShop: null,
    industrySettings: {},
    industryData: makePopulatedIndustryData(initialShop.id),
    onboarded: true,
    loyaltySettings: {
      enabled: true,
      pointsPer100Inr: 2,
      redeemPaisePerPoint: 100, // 1 pt = ₹1
      minRedeemPoints: 10,
    },
    loyaltyTransactions: [
      {
        id: 'loy-seed-1',
        shopId: initialShop.id,
        customerId: initialCustomers[1]?.id ?? null,
        customerName: initialCustomers[1]?.name ?? 'Sneha Kulkarni',
        customerPhone: initialCustomers[1]?.phone ?? '+91 98221 04512',
        billId: null,
        pointsDelta: 85,
        note: 'Welcome & purchase loyalty points',
        createdAt: Date.now() - 3 * 86400000,
      },
      {
        id: 'loy-seed-2',
        shopId: initialShop.id,
        customerId: initialCustomers[2]?.id ?? null,
        customerName: initialCustomers[2]?.name ?? 'Rohan Deshmukh',
        customerPhone: initialCustomers[2]?.phone ?? '+91 98501 23490',
        billId: null,
        pointsDelta: 42,
        note: 'Earned on repeat visits',
        createdAt: Date.now() - 86400000,
      },
    ],
  };
}

function loadState(): SngPersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<SngPersistedState>;
    const base = buildInitialState();
    const merged = { ...base, ...parsed } as SngPersistedState;

    // Migrate old business type codes (v8 -> v9).
    merged.shop = { ...merged.shop, businessType: normalizeBusinessType(merged.shop?.businessType) };
    merged.hqTenants = (merged.hqTenants || base.hqTenants).map((t) => ({
      ...t,
      businessType: normalizeBusinessType(t.businessType),
    }));

    // Fill missing or empty hub tables so every one of the 10 businesses has live working data.
    const populatedDefaults = makePopulatedIndustryData(merged.shop.id);
    const defaultFashion = populatedDefaults.fashion || makeDefaultFashionData(merged.shop.id);
    const savedInd = parsed.industryData || ({} as Partial<IndustryDataState>);
    const pickList = <T,>(savedArr: T[] | undefined, fallbackArr: T[]): T[] =>
      Array.isArray(savedArr) && savedArr.length > 0 ? savedArr : fallbackArr;
    const savedFashion = savedInd.fashion;
    merged.industryData = {
      ...emptyIndustryData(),
      ...savedInd,
      gsBatches: pickList(savedInd.gsBatches, populatedDefaults.gsBatches),
      bakeryCustomOrders: pickList(savedInd.bakeryCustomOrders, populatedDefaults.bakeryCustomOrders),
      bakeryProductionBatches: pickList(savedInd.bakeryProductionBatches, populatedDefaults.bakeryProductionBatches),
      bakeryWastageLogs: pickList(savedInd.bakeryWastageLogs, populatedDefaults.bakeryWastageLogs),
      salonServices: pickList(savedInd.salonServices, populatedDefaults.salonServices),
      salonStylists: pickList(savedInd.salonStylists, populatedDefaults.salonStylists),
      salonAppointments: pickList(savedInd.salonAppointments, populatedDefaults.salonAppointments),
      salonMemberships: pickList(savedInd.salonMemberships, populatedDefaults.salonMemberships),
      salonFeedback: pickList(savedInd.salonFeedback, populatedDefaults.salonFeedback),
      elecProducts: pickList(savedInd.elecProducts, populatedDefaults.elecProducts),
      elecSerials: pickList(savedInd.elecSerials, populatedDefaults.elecSerials),
      elecRepairs: pickList(savedInd.elecRepairs, populatedDefaults.elecRepairs),
      elecTradeIns: pickList(savedInd.elecTradeIns, populatedDefaults.elecTradeIns),
      elecEmiPlans: pickList(savedInd.elecEmiPlans, populatedDefaults.elecEmiPlans),
      gymPlans: pickList(savedInd.gymPlans, populatedDefaults.gymPlans),
      gymTrainers: pickList(savedInd.gymTrainers, populatedDefaults.gymTrainers),
      gymMembers: pickList(savedInd.gymMembers, populatedDefaults.gymMembers),
      gymAttendance: pickList(savedInd.gymAttendance, populatedDefaults.gymAttendance),
      gymServices: pickList(savedInd.gymServices, populatedDefaults.gymServices),
      jewelMetalRates: pickList(savedInd.jewelMetalRates, populatedDefaults.jewelMetalRates),
      jewelItems: pickList(savedInd.jewelItems, populatedDefaults.jewelItems),
      jewelExchanges: pickList(savedInd.jewelExchanges, populatedDefaults.jewelExchanges),
      jewelOrders: pickList(savedInd.jewelOrders, populatedDefaults.jewelOrders),
      bookProducts: pickList(savedInd.bookProducts, populatedDefaults.bookProducts),
      bookBundles: pickList(savedInd.bookBundles, populatedDefaults.bookBundles),
      bookBulkOrders: pickList(savedInd.bookBulkOrders, populatedDefaults.bookBulkOrders),
      bookReservations: pickList(savedInd.bookReservations, populatedDefaults.bookReservations),
      fwProducts: pickList(savedInd.fwProducts, populatedDefaults.fwProducts),
      fwVariants: pickList(savedInd.fwVariants, populatedDefaults.fwVariants),
      fwExchanges: pickList(savedInd.fwExchanges, populatedDefaults.fwExchanges),
      fwOffers: pickList(savedInd.fwOffers, populatedDefaults.fwOffers),
      fashion: savedFashion
        ? {
            ...savedFashion,
            styles: savedFashion.styles.map((st) => {
              if (st.imageUrl) return st;
              const match = defaultFashion.styles.find((d) => d.id === st.id);
              return match?.imageUrl ? { ...st, imageUrl: match.imageUrl } : st;
            }),
          }
        : defaultFashion,
    };
    const settingsMap: IndustrySettingsMap = { ...(parsed.industrySettings || {}) };
    const currentType = merged.shop.businessType;
    settingsMap[currentType] = makeDefaultIndustrySettings(currentType, settingsMap[currentType]);
    merged.industrySettings = settingsMap;
    if (typeof parsed.onboarded !== 'boolean') merged.onboarded = true;
    merged.loyaltySettings = {
      ...base.loyaltySettings,
      ...(parsed.loyaltySettings || {}),
    };
    merged.loyaltyTransactions = Array.isArray(parsed.loyaltyTransactions)
      ? parsed.loyaltyTransactions
      : base.loyaltyTransactions;
    // Ensure non-owner staff always have explicit permission defaults on load
    merged.staff = (merged.staff || base.staff).map((u) => ({
      ...u,
      permissions: u.permissions ?? makeDefaultPermissionsForRole(u.role),
    }));
    return merged;
  } catch {
    return buildInitialState();
  }
}

export interface CompleteOnboardingInput {
  businessType: BusinessTypeCode;
  shopName: string;
  ownerName?: string;
  phone?: string;
  address?: string;
  upiId?: string;
  gstin?: string;
  isGstRegistered?: boolean;
  logoUrl?: string;
  languageCode?: ShopEntity['languageCode'];
  modules?: Record<string, boolean>;
}

export interface CreateBillInput {
  customerId: string | null;
  customerName: string;
  orderType: 'COUNTER' | 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  tableLabel?: string;
  tableId?: string | null;
  lines: {
    itemId: string;
    itemName: string;
    quantity: number;
    unitPricePaise: number;
    gstRateBasisPoints: number;
    taxPaise: number;
    lineTotalPaise: number;
  }[];
  subtotalPaise: number;
  discountPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  roundOffPaise: number;
  totalPaise: number;
  paymentMethod: 'CASH' | 'UPI' | 'CARD' | 'CREDIT' | 'SPLIT';
  tenderedPaise: number;
  referenceNote: string;
  status?: 'PAID' | 'DRAFT';
  invoiceSeries?: string;
  skipAutoLoyalty?: boolean;
  loyaltyRedeemedPoints?: number;
}

interface SngContextValue {
  state: SngPersistedState;
  currentUser: UserEntity;
  currentHqAdmin: PlatformAdmin;
  toggleHideAmounts: () => void;
  toggleDarkMode: () => void;
  toggleDensity: () => void;
  toggleOnline: () => void;
  triggerSyncNow: () => void;
  switchStaffUser: (userId: string) => void;
  loginMerchant: (
    phoneInput: string,
    pin: string,
    loginType?: 'ANY' | 'OWNER' | 'STAFF'
  ) => { ok: boolean; error?: string };
  loginWithGmail: (input: {
    email: string;
    shopName?: string;
    ownerName?: string;
    businessType?: ShopEntity['businessType'];
    isSignup?: boolean;
  }) => { ok: boolean; error?: string; isNewShop?: boolean };
  loginDemoShop: (role?: 'OWNER' | 'CASHIER') => void;
  registerMerchant: (input: {
    shopName: string;
    ownerName: string;
    email?: string;
    phone?: string;
    pin?: string;
    businessType: ShopEntity['businessType'];
  }) => { ok: boolean; error?: string };
  logoutMerchant: () => void;
  // Onboarding & industry expansion (v9)
  completeOnboarding: (input: CompleteOnboardingInput) => void;
  switchBusinessType: (businessType: BusinessTypeCode) => void;
  updateIndustrySettings: (businessType: BusinessTypeCode, patch: Partial<IndustrySettings>) => void;
  updateIndustryData: (updater: (data: IndustryDataState) => IndustryDataState) => void;
  // Universal Loyalty Point System
  updateLoyaltySettings: (patch: Partial<LoyaltyProgramSettings>) => void;
  addLoyaltyPoints: (input: {
    customerId?: string | null;
    customerName: string;
    customerPhone?: string;
    billId?: string | null;
    pointsDelta: number;
    note: string;
  }) => void;
  getCustomerLoyaltyPoints: (customerId?: string | null, phone?: string, name?: string) => number;
  // Billing & POS
  createBill: (input: CreateBillInput) => BillEntity;
  voidBill: (billId: string, reason: string) => void;
  // Items & Categories
  upsertItem: (item: Partial<ItemEntity> & { name: string; pricePaise: number }) => void;
  toggleItemActive: (itemId: string, next: boolean) => void;
  toggleItemFavorite: (itemId: string) => void;
  adjustItemStock: (itemId: string, delta: number) => void;
  bulkUpsertItems: (rows: Partial<ItemEntity>[]) => number;
  upsertCategory: (name: string, kotStation?: string, id?: string) => void;
  // Customers, Suppliers & Ledger
  upsertCustomer: (cust: Partial<CustomerEntity> & { name: string }) => void;
  toggleCustomerFavorite: (customerId: string) => void;
  recordPartyPayment: (
    customerId: string,
    amountPaise: number,
    type: 'COLLECTION' | 'CHARGE' | 'SUPPLIER_PAYMENT',
    note: string,
    mode?: 'CASH' | 'UPI' | 'CARD' | 'BANK' | 'CHEQUE'
  ) => void;
  // Restaurant Floor & Kitchen
  advanceKotStatus: (kotId: string) => void;
  createKotForTable: (tableId: string, items: { itemName: string; quantity: number; notes?: string }[]) => void;
  updateTableStatus: (tableId: string, status: DiningTableEntity['status']) => void;
  // Transactions & Shifts
  addLedgerTransaction: (tx: Omit<LedgerTransaction, 'id' | 'shopId' | 'createdAt'>) => void;
  convertEstimateToBill: (estimateId: string) => BillEntity | null;
  closeCurrentShift: (closingCashPaise: number) => void;
  // Shop Admin Actions
  updateShopProfile: (patch: Partial<ShopEntity>) => void;
  upsertStaff: (staff: Partial<UserEntity> & { name: string; phone: string; role: UserEntity['role'] }) => void;
  renameDevice: (deviceId: string, name: string) => void;
  revokeDevice: (deviceId: string) => void;
  retryFailedPrintJobs: () => void;
  simulateFailedPrintJob: () => void;
  upsertPrinter: (printer: Partial<PrinterEntity> & { name: string }) => void;
  // HQ Super Admin Actions
  switchHqAdmin: (adminId: string) => void;
  hqUpdateTenantStatus: (shopId: string, status: 'ACTIVE' | 'SUSPENDED', reason: string) => void;
  hqExtendTrialOrPlan: (shopId: string, planCode: string, addDays: number, reason: string) => void;
  hqToggleShopFeature: (shopId: string, featureKey: string, enabled: boolean) => void;
  hqImpersonateShop: (shopId: string) => void;
  hqExitImpersonation: () => void;
  hqUpdateGlobalConfig: (patch: Partial<GlobalConfigState>) => void;
  hqUpdateTicketStatus: (ticketId: string, status: FeedbackTicket['status'], notes: string) => void;
  hqCreateBroadcast: (notice: Omit<BroadcastNotice, 'id'>) => void;
  hqToggleBroadcast: (id: string) => void;
  hqUpsertPlan: (plan: SubscriptionPlan) => void;
  hqCreateCoupon: (coupon: Omit<PromoCoupon, 'id' | 'usedCount'>) => void;
  resetDemoData: () => void;
}

const SngContext = createContext<SngContextValue | null>(null);

export const SngProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SngPersistedState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.darkMode ? 'dark' : 'light');
  }, [state.darkMode]);

  const currentUser =
    state.staff.find((u) => u.id === state.activeUserId) ?? state.staff[0];
  const currentHqAdmin =
    state.platformAdmins.find((a) => a.id === state.activeHqAdminId) ?? state.platformAdmins[0];

  const appendShopAudit = (
    prev: SngPersistedState,
    action: string,
    entityType: string,
    entityId: string,
    details: string
  ): ShopAuditLog[] => [
    {
      id: newUuid(),
      shopId: prev.shop.id,
      actorUserId: currentUser.id,
      actorName: currentUser.name,
      action,
      entityType,
      entityId,
      details,
      createdAt: Date.now(),
    },
    ...prev.shopAuditLogs,
  ];

  const appendPlatformAudit = (
    prev: SngPersistedState,
    action: string,
    targetShopId: string | null,
    targetShopName: string | undefined,
    beforeObj: unknown,
    afterObj: unknown
  ): PlatformAuditLog[] => [
    {
      id: newUuid(),
      adminId: currentHqAdmin.id,
      adminName: currentHqAdmin.name,
      adminRole: currentHqAdmin.role,
      action,
      targetShopId,
      targetShopName,
      beforeJson: beforeObj !== null ? JSON.stringify(beforeObj) : null,
      afterJson: afterObj !== null ? JSON.stringify(afterObj) : null,
      ipAddress: '103.88.45.210',
      createdAt: Date.now(),
    },
    ...prev.platformAuditLogs,
  ];

  const createBill = (input: CreateBillInput): BillEntity => {
    const now = Date.now();
    const billId = newUuid();
    const seq = state.shop.nextInvoiceSeq;
    const billNumber = `${input.invoiceSeries || state.shop.invoicePrefix}-${seq}`;

    const newBill: BillEntity = {
      id: billId,
      shopId: state.shop.id,
      billNumber,
      financialYear: '2026-27',
      orderId: null,
      tableLabel: input.tableLabel ?? '',
      cashierUserId: currentUser.id,
      customerId: input.customerId,
      customerName: input.customerName || 'Cash Sale',
      orderType: input.orderType,
      subtotalPaise: input.subtotalPaise,
      discountPaise: input.discountPaise,
      serviceChargePaise: 0,
      cgstPaise: input.cgstPaise,
      sgstPaise: input.sgstPaise,
      igstPaise: 0,
      roundOffPaise: input.roundOffPaise,
      totalPaise: input.totalPaise,
      status: input.status ?? 'PAID',
      cancelReason: '',
      createdAt: now,
      updatedAt: now,
    };

    const newLines: BillLineEntity[] = input.lines.map((l) => ({
      id: newUuid(),
      shopId: state.shop.id,
      billId,
      itemId: l.itemId,
      itemName: l.itemName,
      quantity: l.quantity,
      unitPricePaise: l.unitPricePaise,
      gstRateBasisPoints: l.gstRateBasisPoints,
      taxPaise: l.taxPaise,
      lineTotalPaise: l.lineTotalPaise,
    }));

    const change = Math.max(0, input.tenderedPaise - input.totalPaise);
    const newPayment: PaymentEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      billId,
      method: input.paymentMethod,
      amountPaise: input.totalPaise,
      tenderedPaise: input.tenderedPaise || input.totalPaise,
      changePaise: input.paymentMethod === 'CASH' ? change : 0,
      referenceNote: input.referenceNote,
      createdAt: now,
    };

    setState((prev) => {
      const updatedItems = prev.items.map((it) => {
        const line = input.lines.find((l) => l.itemId === it.id);
        if (!line) return it;
        return {
          ...it,
          stockQuantity: Math.max(0, Number((it.stockQuantity - line.quantity).toFixed(2))),
          updatedAt: now,
        };
      });

      let updatedCustomers = prev.customers;
      let updatedCredits = prev.creditEntries;
      if (input.paymentMethod === 'CREDIT' && input.customerId) {
        updatedCustomers = prev.customers.map((c) =>
          c.id === input.customerId
            ? { ...c, creditBalancePaise: c.creditBalancePaise + input.totalPaise, updatedAt: now }
            : c
        );
        updatedCredits = [
          {
            id: newUuid(),
            shopId: prev.shop.id,
            customerId: input.customerId,
            billId,
            type: 'CHARGE',
            amountPaise: input.totalPaise,
            note: `Credit bill ${billNumber}`,
            createdAt: now,
          },
          ...prev.creditEntries,
        ];
      }

      const updatedTables = input.tableId
        ? prev.tables.map((t) =>
            t.id === input.tableId ? { ...t, status: 'FREE' as const, activeOrderId: null, updatedAt: now } : t
          )
        : prev.tables;

      const defaultPrinter = prev.printers.find((p) => p.isDefault) ?? prev.printers[0];
      const newPrintJob: PrintJobEntity | null = defaultPrinter
        ? {
            id: newUuid(),
            shopId: prev.shop.id,
            printerId: defaultPrinter.id,
            printerName: defaultPrinter.name,
            jobType: 'RECEIPT',
            title: `Receipt ${billNumber}`,
            status: 'PRINTED',
            errorReason: '',
            createdAt: now,
          }
        : null;

      // Universal Loyalty Points: redeem + auto-earn for named customers across ALL 10 industries
      const newLoyaltyEntries: LoyaltyPointTransaction[] = [];
      const custNameClean = (input.customerName || '').trim();
      const custObj = input.customerId ? prev.customers.find((c) => c.id === input.customerId) : undefined;
      const isNamedCustomer =
        !!custNameClean &&
        custNameClean.toLowerCase() !== 'cash sale' &&
        custNameClean.toLowerCase() !== 'walk-in customer';

      if (input.loyaltyRedeemedPoints && input.loyaltyRedeemedPoints > 0 && isNamedCustomer) {
        newLoyaltyEntries.push({
          id: newUuid(),
          shopId: prev.shop.id,
          customerId: input.customerId,
          customerName: custNameClean,
          customerPhone: custObj?.phone || '',
          billId,
          pointsDelta: -Math.abs(Math.round(input.loyaltyRedeemedPoints)),
          note: `Redeemed on ${billNumber}`,
          createdAt: now,
        });
      }
      if (
        !input.skipAutoLoyalty &&
        prev.loyaltySettings.enabled &&
        prev.loyaltySettings.pointsPer100Inr > 0 &&
        isNamedCustomer &&
        input.totalPaise >= 10000
      ) {
        const earned = Math.floor((input.totalPaise / 10000) * prev.loyaltySettings.pointsPer100Inr);
        if (earned > 0) {
          newLoyaltyEntries.push({
            id: newUuid(),
            shopId: prev.shop.id,
            customerId: input.customerId,
            customerName: custNameClean,
            customerPhone: custObj?.phone || '',
            billId,
            pointsDelta: earned,
            note: `Earned on ${billNumber}`,
            createdAt: now,
          });
        }
      }

      return {
        ...prev,
        shop: { ...prev.shop, nextInvoiceSeq: seq + 1, updatedAt: now },
        bills: [newBill, ...prev.bills],
        billLines: [...newLines, ...prev.billLines],
        payments: [newPayment, ...prev.payments],
        items: updatedItems,
        customers: updatedCustomers,
        creditEntries: updatedCredits,
        tables: updatedTables,
        printJobs: newPrintJob ? [newPrintJob, ...prev.printJobs] : prev.printJobs,
        loyaltyTransactions:
          newLoyaltyEntries.length > 0
            ? [...newLoyaltyEntries, ...prev.loyaltyTransactions]
            : prev.loyaltyTransactions,
        lastSyncedAt: prev.isOnline ? now : prev.lastSyncedAt,
      };
    });

    return newBill;
  };

  const voidBill = (billId: string, reason: string) => {
    const now = Date.now();
    setState((prev) => {
      const target = prev.bills.find((b) => b.id === billId);
      if (!target || target.status === 'CANCELLED') return prev;

      // Put stock back for every line on the bill.
      const lines = prev.billLines.filter((l) => l.billId === billId);
      const qtyByItem = new Map<string, number>();
      for (const l of lines) {
        qtyByItem.set(l.itemId, (qtyByItem.get(l.itemId) || 0) + l.quantity);
      }
      const restoredItems = prev.items.map((it) => {
        const qty = qtyByItem.get(it.id);
        if (!qty) return it;
        return {
          ...it,
          stockQuantity: Number((it.stockQuantity + qty).toFixed(2)),
          updatedAt: now,
        };
      });

      // Remove the credit balance if the bill was paid on credit.
      const creditPayment = prev.payments.find((p) => p.billId === billId && p.method === 'CREDIT');
      let updatedCustomers = prev.customers;
      let updatedCredits = prev.creditEntries;
      if (creditPayment && target.customerId) {
        updatedCustomers = prev.customers.map((c) =>
          c.id === target.customerId
            ? {
                ...c,
                creditBalancePaise: Math.max(0, c.creditBalancePaise - creditPayment.amountPaise),
                updatedAt: now,
              }
            : c
        );
        updatedCredits = [
          {
            id: newUuid(),
            shopId: prev.shop.id,
            customerId: target.customerId,
            billId,
            type: 'COLLECTION' as const,
            amountPaise: creditPayment.amountPaise,
            note: `Voided credit bill ${target.billNumber}`,
            createdAt: now,
          },
          ...prev.creditEntries,
        ];
      }

      return {
        ...prev,
        items: restoredItems,
        customers: updatedCustomers,
        creditEntries: updatedCredits,
        bills: prev.bills.map((b) =>
          b.id === billId ? { ...b, status: 'CANCELLED', cancelReason: reason || 'Voided by staff', updatedAt: now } : b
        ),
        shopAuditLogs: appendShopAudit(prev, 'BILL_VOIDED', 'bills', billId, `Voided ${target.billNumber}: ${reason || 'No reason'}`),
      };
    });
  };

  const upsertItem = (item: Partial<ItemEntity> & { name: string; pricePaise: number }) => {
    const now = Date.now();
    setState((prev) => {
      const existing = item.id ? prev.items.find((i) => i.id === item.id) : null;
      if (existing) {
        return {
          ...prev,
          items: prev.items.map((i) => (i.id === existing.id ? { ...i, ...item, updatedAt: now } : i)),
          shopAuditLogs: appendShopAudit(prev, 'ITEM_UPDATED', 'items', existing.id, `Updated ${item.name}`),
        };
      }
      const created: ItemEntity = {
        id: newUuid(),
        shopId: prev.shop.id,
        categoryId: item.categoryId || prev.categories[0]?.id || '',
        name: item.name,
        pricePaise: item.pricePaise,
        priceIncludesGst: item.priceIncludesGst ?? true,
        gstRateBasisPoints: item.gstRateBasisPoints ?? 500,
        unit: item.unit || 'pcs',
        barcode: item.barcode || '',
        dietaryType: item.dietaryType || 'VEG',
        photoUri: item.photoUri || '',
        costPricePaise: item.costPricePaise ?? 0,
        mrpPaise: item.mrpPaise ?? item.pricePaise,
        hsnCode: item.hsnCode || '',
        itemCode: item.itemCode || '',
        stockQuantity: item.stockQuantity ?? 50,
        lowStockAlert: item.lowStockAlert ?? 10,
        isFavorite: item.isFavorite ?? false,
        isAvailable: item.isAvailable ?? true,
        isActive: item.isActive ?? true,
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...prev,
        items: [created, ...prev.items],
        shopAuditLogs: appendShopAudit(prev, 'ITEM_CREATED', 'items', created.id, `Added ${created.name}`),
      };
    });
  };

  const toggleItemActive = (itemId: string, next: boolean) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.id === itemId ? { ...i, isActive: next, updatedAt: Date.now() } : i)),
    }));
  };

  const toggleItemFavorite = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.id === itemId ? { ...i, isFavorite: !i.isFavorite, updatedAt: Date.now() } : i)),
    }));
  };

  const adjustItemStock = (itemId: string, delta: number) => {
    setState((prev) => {
      const target = prev.items.find((i) => i.id === itemId);
      if (!target) return prev;
      const nextStock = Math.max(0, Number((target.stockQuantity + delta).toFixed(2)));
      return {
        ...prev,
        items: prev.items.map((i) => (i.id === itemId ? { ...i, stockQuantity: nextStock, updatedAt: Date.now() } : i)),
        shopAuditLogs: appendShopAudit(prev, 'STOCK_ADJUSTED', 'items', itemId, `${target.name}: ${delta >= 0 ? '+' : ''}${delta} (new: ${nextStock})`),
      };
    });
  };

  const bulkUpsertItems = (rows: Partial<ItemEntity>[]): number => {
    const now = Date.now();
    let count = 0;
    setState((prev) => {
      const nextItems = [...prev.items];
      for (const r of rows) {
        if (!r.name?.trim()) continue;
        count++;
        const idx = nextItems.findIndex((i) => i.name.toLowerCase() === r.name!.trim().toLowerCase());
        if (idx >= 0) {
          nextItems[idx] = { ...nextItems[idx], ...r, updatedAt: now };
        } else {
          nextItems.unshift({
            id: newUuid(),
            shopId: prev.shop.id,
            categoryId: r.categoryId || prev.categories[0]?.id || '',
            name: r.name.trim(),
            pricePaise: r.pricePaise ?? 0,
            priceIncludesGst: true,
            gstRateBasisPoints: r.gstRateBasisPoints ?? 500,
            unit: r.unit || 'pcs',
            barcode: r.barcode || '',
            dietaryType: r.dietaryType || 'VEG',
            photoUri: '',
            costPricePaise: r.costPricePaise ?? 0,
            mrpPaise: r.mrpPaise ?? r.pricePaise ?? 0,
            hsnCode: r.hsnCode || '',
            itemCode: r.itemCode || '',
            stockQuantity: r.stockQuantity ?? 25,
            lowStockAlert: r.lowStockAlert ?? 5,
            isFavorite: false,
            isAvailable: true,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
      return {
        ...prev,
        items: nextItems,
        shopAuditLogs: appendShopAudit(prev, 'CSV_BULK_IMPORT', 'items', 'bulk', `Imported/updated ${count} items via CSV`),
      };
    });
    return count;
  };

  const upsertCategory = (name: string, kotStation = 'KITCHEN', id?: string) => {
    const now = Date.now();
    setState((prev) => {
      if (id) {
        return {
          ...prev,
          categories: prev.categories.map((c) => (c.id === id ? { ...c, name, kotStation, updatedAt: now } : c)),
        };
      }
      const created: CategoryEntity = {
        id: newUuid(),
        shopId: prev.shop.id,
        name,
        sortOrder: prev.categories.length + 1,
        kotStation,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      return { ...prev, categories: [...prev.categories, created] };
    });
  };

  const upsertCustomer = (cust: Partial<CustomerEntity> & { name: string }) => {
    const now = Date.now();
    setState((prev) => {
      if (cust.id) {
        return {
          ...prev,
          customers: prev.customers.map((c) => (c.id === cust.id ? { ...c, ...cust, updatedAt: now } : c)),
        };
      }
      const created: CustomerEntity = {
        id: newUuid(),
        shopId: prev.shop.id,
        name: cust.name,
        phone: cust.phone || '',
        creditBalancePaise: cust.creditBalancePaise ?? 0,
        payableBalancePaise: cust.payableBalancePaise ?? 0,
        partyType: cust.partyType || 'CUSTOMER',
        category: cust.category || 'General',
        billingAddress: cust.billingAddress || '',
        gstin: cust.gstin || '',
        birthday: cust.birthday || '',
        isRegularTableCustomer: cust.isRegularTableCustomer ?? false,
        isFavorite: cust.isFavorite ?? false,
        notes: cust.notes || '',
        createdAt: now,
        updatedAt: now,
      };
      return { ...prev, customers: [created, ...prev.customers] };
    });
  };

  const toggleCustomerFavorite = (customerId: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === customerId ? { ...c, isFavorite: !c.isFavorite, updatedAt: now } : c
      ),
    }));
  };

  const recordPartyPayment = (
    customerId: string,
    amountPaise: number,
    type: 'COLLECTION' | 'CHARGE' | 'SUPPLIER_PAYMENT',
    note: string,
    mode: 'CASH' | 'UPI' | 'CARD' | 'BANK' | 'CHEQUE' = 'CASH'
  ) => {
    const now = Date.now();
    setState((prev) => {
      const cust = prev.customers.find((c) => c.id === customerId);
      if (!cust) return prev;
      const effectiveType: CreditEntryEntity['type'] =
        type === 'COLLECTION' && cust.partyType === 'SUPPLIER' ? 'SUPPLIER_PAYMENT' : type;
      const entry: CreditEntryEntity = {
        id: newUuid(),
        shopId: prev.shop.id,
        customerId,
        billId: null,
        type: effectiveType,
        mode,
        amountPaise,
        note:
          note ||
          (effectiveType === 'SUPPLIER_PAYMENT'
            ? `Paid to vendor (${mode})`
            : effectiveType === 'COLLECTION'
            ? `Collected (${mode})`
            : 'Credit added'),
        createdAt: now,
      };
      const updatedCustomers = prev.customers.map((c) => {
        if (c.id !== customerId) return c;
        if (effectiveType === 'SUPPLIER_PAYMENT') {
          return {
            ...c,
            payableBalancePaise: Math.max(0, c.payableBalancePaise - amountPaise),
            updatedAt: now,
          };
        }
        return {
          ...c,
          creditBalancePaise:
            effectiveType === 'COLLECTION'
              ? Math.max(0, c.creditBalancePaise - amountPaise)
              : c.creditBalancePaise + amountPaise,
          updatedAt: now,
        };
      });
      // Atomically adjust open shift expected cash when payment mode is CASH
      const updatedShifts =
        mode === 'CASH' && (effectiveType === 'COLLECTION' || effectiveType === 'SUPPLIER_PAYMENT')
          ? prev.shifts.map((s) =>
              s.closedAt === null
                ? {
                    ...s,
                    expectedCashPaise: Math.max(
                      0,
                      s.expectedCashPaise +
                        (effectiveType === 'COLLECTION' ? amountPaise : -amountPaise)
                    ),
                  }
                : s
            )
          : prev.shifts;
      return {
        ...prev,
        customers: updatedCustomers,
        creditEntries: [entry, ...prev.creditEntries],
        shifts: updatedShifts,
      };
    });
  };

  const advanceKotStatus = (kotId: string) => {
    const flow: Record<KotEntity['status'], KotEntity['status']> = {
      NEW: 'COOKING',
      COOKING: 'READY',
      READY: 'SERVED',
      SERVED: 'SERVED',
    };
    setState((prev) => ({
      ...prev,
      kots: prev.kots.map((k) => (k.id === kotId ? { ...k, status: flow[k.status], updatedAt: Date.now() } : k)),
    }));
  };

  const createKotForTable = (
    tableId: string,
    items: { itemName: string; quantity: number; notes?: string }[]
  ) => {
    const now = Date.now();
    setState((prev) => {
      const tbl = prev.tables.find((t) => t.id === tableId);
      if (!tbl || items.length === 0) return prev;
      const nextKotNum = prev.kots.reduce((m, k) => Math.max(m, k.kotNumber), 40) + 1;
      const kot: KotEntity = {
        id: newUuid(),
        shopId: prev.shop.id,
        orderId: tbl.activeOrderId || newUuid(),
        kotNumber: nextKotNum,
        tableLabel: tbl.label,
        captainName: currentUser.name,
        isCancellationTicket: false,
        status: 'NEW',
        items,
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...prev,
        kots: [kot, ...prev.kots],
        tables: prev.tables.map((t) =>
          t.id === tableId ? { ...t, status: 'RUNNING', activeOrderId: kot.orderId, updatedAt: now } : t
        ),
      };
    });
  };

  const updateTableStatus = (tableId: string, status: DiningTableEntity['status']) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === tableId
          ? { ...t, status, activeOrderId: status === 'FREE' ? null : t.activeOrderId, updatedAt: Date.now() }
          : t
      ),
    }));
  };

  const addLedgerTransaction = (tx: Omit<LedgerTransaction, 'id' | 'shopId' | 'createdAt'>) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      ledgerTransactions: [{ ...tx, id: newUuid(), shopId: prev.shop.id, createdAt: now }, ...prev.ledgerTransactions],
    }));
  };

  const convertEstimateToBill = (estimateId: string): BillEntity | null => {
    const est = state.ledgerTransactions.find((t) => t.id === estimateId && t.kind === 'ESTIMATE');
    if (!est || est.convertedBillId) return null;
    const tax = Math.round(est.amountPaise * 0.05);
    const sub = est.amountPaise - tax;
    const bill = createBill({
      customerId: est.partyId,
      customerName: est.partyName,
      orderType: 'COUNTER',
      lines: [
        {
          itemId: state.items[0]?.id || 'est-item',
          itemName: est.itemsSummary || est.note || 'Estimate Conversion',
          quantity: 1,
          unitPricePaise: est.amountPaise,
          gstRateBasisPoints: 500,
          taxPaise: tax,
          lineTotalPaise: est.amountPaise,
        },
      ],
      subtotalPaise: sub,
      discountPaise: 0,
      cgstPaise: Math.floor(tax / 2),
      sgstPaise: Math.ceil(tax / 2),
      roundOffPaise: 0,
      totalPaise: est.amountPaise,
      paymentMethod: 'UPI',
      tenderedPaise: est.amountPaise,
      referenceNote: `Converted from ${est.refNumber}`,
    });
    setState((prev) => ({
      ...prev,
      ledgerTransactions: prev.ledgerTransactions.map((t) =>
        t.id === estimateId ? { ...t, status: 'CONVERTED', convertedBillId: bill.id } : t
      ),
    }));
    return bill;
  };

  const closeCurrentShift = (closingCashPaise: number) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      shifts: prev.shifts.map((s) =>
        s.closedAt === null
          ? {
              ...s,
              closingCashPaise,
              differencePaise: closingCashPaise - s.expectedCashPaise,
              closedAt: now,
            }
          : s
      ),
      shopAuditLogs: appendShopAudit(prev, 'SHIFT_CLOSED', 'shifts', 'current', `Closed register with ₹${(closingCashPaise / 100).toFixed(2)}`),
    }));
  };

  const updateShopProfile = (patch: Partial<ShopEntity>) => {
    setState((prev) => ({
      ...prev,
      shop: { ...prev.shop, ...patch, updatedAt: Date.now() },
      shopAuditLogs: appendShopAudit(prev, 'SHOP_PROFILE_UPDATED', 'shops', prev.shop.id, 'Updated shop profile / receipt config'),
    }));
  };

  const upsertStaff = (staffInput: Partial<UserEntity> & { name: string; phone: string; role: UserEntity['role'] }) => {
    const now = Date.now();
    setState((prev) => {
      if (staffInput.id) {
        return {
          ...prev,
          staff: prev.staff.map((u) => (u.id === staffInput.id ? { ...u, ...staffInput, updatedAt: now } : u)),
          shopAuditLogs: appendShopAudit(prev, 'STAFF_UPDATED', 'users', staffInput.id, `Updated staff ${staffInput.name} (${staffInput.role})`),
        };
      }
      const created: UserEntity = {
        id: newUuid(),
        shopId: prev.shop.id,
        name: staffInput.name,
        phone: staffInput.phone,
        email: staffInput.email || '',
        role: staffInput.role,
        pin: staffInput.pin || '1111',
        maxDiscountPercent: staffInput.maxDiscountPercent ?? (staffInput.role === 'CASHIER' ? 10 : 100),
        permissions: staffInput.permissions ?? makeDefaultPermissionsForRole(staffInput.role),
        isActive: staffInput.isActive ?? true,
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...prev,
        staff: [...prev.staff, created],
        shopAuditLogs: appendShopAudit(prev, 'STAFF_CREATED', 'users', created.id, `Added ${created.name} as ${created.role}`),
      };
    });
  };

  const renameDevice = (deviceId: string, name: string) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, deviceName: name, updatedAt: Date.now() } : d)),
    }));
  };

  const revokeDevice = (deviceId: string) => {
    setState((prev) => {
      const target = prev.devices.find((d) => d.id === deviceId);
      return {
        ...prev,
        devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, isRevoked: true, isOnline: false, updatedAt: Date.now() } : d)),
        shopAuditLogs: appendShopAudit(prev, 'DEVICE_REVOKED', 'devices', deviceId, `Revoked ${target?.deviceName || deviceId}`),
      };
    });
  };

  const retryFailedPrintJobs = () => {
    setState((prev) => ({
      ...prev,
      printJobs: prev.printJobs.map((j) => (j.status === 'FAILED' ? { ...j, status: 'PRINTED', errorReason: '' } : j)),
    }));
  };

  const simulateFailedPrintJob = () => {
    setState((prev) => ({
      ...prev,
      printJobs: [
        {
          id: newUuid(),
          shopId: prev.shop.id,
          printerId: prev.printers[0]?.id || 'prt-1',
          printerName: prev.printers[0]?.name || 'Counter Printer',
          jobType: 'RECEIPT',
          title: `Receipt SNG-${prev.shop.nextInvoiceSeq - 1}`,
          status: 'FAILED',
          errorReason: 'Bluetooth paper cover open',
          createdAt: Date.now(),
        },
        ...prev.printJobs,
      ],
    }));
  };

  const upsertPrinter = (printer: Partial<PrinterEntity> & { name: string }) => {
    setState((prev) => {
      if (printer.id) {
        return {
          ...prev,
          printers: prev.printers.map((p) => (p.id === printer.id ? { ...p, ...printer } : p)),
        };
      }
      const created: PrinterEntity = {
        id: newUuid(),
        shopId: prev.shop.id,
        name: printer.name,
        connectionType: printer.connectionType || 'BLUETOOTH',
        address: printer.address || '00:11:22:33:44:55',
        tcpPort: printer.tcpPort || 9100,
        paperWidthMm: printer.paperWidthMm || 58,
        role: printer.role || 'RECEIPT',
        kotStations: printer.kotStations || [],
        autoCut: printer.autoCut ?? true,
        isDefault: printer.isDefault ?? false,
        isVerified: true,
        lastUsedAt: Date.now(),
      };
      return { ...prev, printers: [...prev.printers, created] };
    });
  };

  // HQ Actions
  const hqUpdateTenantStatus = (shopId: string, status: 'ACTIVE' | 'SUSPENDED', reason: string) => {
    setState((prev) => {
      const target = prev.hqTenants.find((t) => t.id === shopId);
      if (!target) return prev;
      return {
        ...prev,
        hqTenants: prev.hqTenants.map((t) =>
          t.id === shopId
            ? { ...t, status, suspensionReason: reason, subStatus: status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE' }
            : t
        ),
        platformAuditLogs: appendPlatformAudit(
          prev,
          status === 'SUSPENDED' ? 'SHOP_SUSPENDED' : 'SHOP_ACTIVATED',
          shopId,
          target.name,
          { status: target.status },
          { status, reason }
        ),
      };
    });
  };

  const hqExtendTrialOrPlan = (shopId: string, planCode: string, addDays: number, reason: string) => {
    setState((prev) => {
      const target = prev.hqTenants.find((t) => t.id === shopId);
      const plan = prev.plans.find((p) => p.code === planCode);
      if (!target || !plan) return prev;
      const baseEnd = Math.max(Date.now(), target.subEndsAt);
      const nextEnd = baseEnd + addDays * 24 * 60 * 60 * 1000;
      return {
        ...prev,
        hqTenants: prev.hqTenants.map((t) =>
          t.id === shopId
            ? {
                ...t,
                planCode: plan.code,
                planName: plan.name,
                subStatus: plan.priceMonthlyPaise > 0 && addDays >= 30 ? 'ACTIVE' : 'TRIAL',
                subEndsAt: nextEnd,
              }
            : t
        ),
        platformAuditLogs: appendPlatformAudit(
          prev,
          'SUBSCRIPTION_OVERRIDE',
          shopId,
          target.name,
          { planCode: target.planCode, subEndsAt: target.subEndsAt },
          { planCode, addDays, reason }
        ),
      };
    });
  };

  const hqToggleShopFeature = (shopId: string, featureKey: string, enabled: boolean) => {
    setState((prev) => {
      const target = prev.hqTenants.find((t) => t.id === shopId);
      if (!target) return prev;
      return {
        ...prev,
        hqTenants: prev.hqTenants.map((t) =>
          t.id === shopId
            ? { ...t, featureOverrides: { ...t.featureOverrides, [featureKey]: enabled } }
            : t
        ),
        platformAuditLogs: appendPlatformAudit(
          prev,
          'SHOP_FEATURE_OVERRIDE',
          shopId,
          target.name,
          { [featureKey]: target.featureOverrides[featureKey] ?? false },
          { [featureKey]: enabled }
        ),
      };
    });
  };

  const hqImpersonateShop = (shopId: string) => {
    setState((prev) => {
      const target = prev.hqTenants.find((t) => t.id === shopId);
      if (!target) return prev;
      return {
        ...prev,
        impersonatingShopId: shopId,
        // Save the real shop once, so leaving support mode restores it.
        preImpersonationShop: prev.impersonatingShopId ? prev.preImpersonationShop : prev.shop,
        shop: {
          ...prev.shop,
          name: target.name,
          ownerName: target.ownerName,
          phone: target.phone,
          email: target.email,
          businessType: target.businessType,
        },
        platformAuditLogs: appendPlatformAudit(
          prev,
          'IMPERSONATION_STARTED',
          shopId,
          target.name,
          null,
          { mode: 'SUPPORT_MODE' }
        ),
      };
    });
  };

  const hqExitImpersonation = () => {
    setState((prev) => ({
      ...prev,
      impersonatingShopId: null,
      shop: prev.preImpersonationShop ?? prev.shop,
      preImpersonationShop: null,
    }));
  };

  const hqUpdateGlobalConfig = (patch: Partial<GlobalConfigState>) => {
    setState((prev) => {
      const nextCfg = { ...prev.globalConfig, ...patch };
      return {
        ...prev,
        globalConfig: nextCfg,
        platformAuditLogs: appendPlatformAudit(
          prev,
          'GLOBAL_CONFIG_UPDATED',
          null,
          undefined,
          prev.globalConfig,
          nextCfg
        ),
      };
    });
  };

  const hqUpdateTicketStatus = (ticketId: string, status: FeedbackTicket['status'], notes: string) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId ? { ...t, status, internalNotes: notes, updatedAt: Date.now() } : t
      ),
      platformAuditLogs: appendPlatformAudit(prev, 'SUPPORT_TICKET_UPDATED', null, undefined, null, { ticketId, status }),
    }));
  };

  const hqCreateBroadcast = (notice: Omit<BroadcastNotice, 'id'>) => {
    setState((prev) => ({
      ...prev,
      broadcasts: [{ ...notice, id: newUuid() }, ...prev.broadcasts],
      platformAuditLogs: appendPlatformAudit(prev, 'BROADCAST_CREATED', null, undefined, null, notice),
    }));
  };

  const hqToggleBroadcast = (id: string) => {
    setState((prev) => ({
      ...prev,
      broadcasts: prev.broadcasts.map((b) => (b.id === id ? { ...b, isActive: !b.isActive } : b)),
    }));
  };

  const hqUpsertPlan = (plan: SubscriptionPlan) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === plan.id ? plan : p)),
      platformAuditLogs: appendPlatformAudit(prev, 'PLAN_UPDATED', null, undefined, null, plan),
    }));
  };

  const hqCreateCoupon = (coupon: Omit<PromoCoupon, 'id' | 'usedCount'>) => {
    setState((prev) => ({
      ...prev,
      coupons: [{ ...coupon, id: newUuid(), usedCount: 0 }, ...prev.coupons],
      platformAuditLogs: appendPlatformAudit(prev, 'COUPON_CREATED', null, undefined, null, coupon),
    }));
  };

  const loginMerchant = (
    phoneInput: string,
    pinInput: string,
    loginType: 'ANY' | 'OWNER' | 'STAFF' = 'ANY'
  ): { ok: boolean; error?: string } => {
    const cleanPhone = phoneInput.replace(/\D/g, '').slice(-10);
    const cleanPin = pinInput.trim();
    if (cleanPhone.length < 10) {
      return { ok: false, error: 'Please enter a valid 10-digit mobile number.' };
    }
    if (cleanPin.length < 4) {
      return { ok: false, error: 'Please enter your 4-digit PIN.' };
    }
    const user = state.staff.find(
      (u) => u.isActive && u.phone.replace(/\D/g, '').slice(-10) === cleanPhone && u.pin === cleanPin
    );
    if (!user) {
      return { ok: false, error: 'Invalid mobile number or PIN.' };
    }
    if (loginType === 'OWNER' && user.role !== 'OWNER') {
      return { ok: false, error: 'This account is a Staff login. Please switch to the Staff Login tab.' };
    }
    if (loginType === 'STAFF' && user.role === 'OWNER') {
      return { ok: false, error: 'This is an Owner account. Please switch to the Owner Login tab.' };
    }
    setState((prev) => ({
      ...prev,
      activeUserId: user.id,
      isMerchantAuthenticated: true,
      lastSyncedAt: Date.now(),
    }));
    return { ok: true };
  };

  const loginWithGmail = (input: {
    email: string;
    shopName?: string;
    ownerName?: string;
    businessType?: ShopEntity['businessType'];
    isSignup?: boolean;
  }): { ok: boolean; error?: string; isNewShop?: boolean } => {
    const cleanEmail = input.email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Please enter a valid Gmail address (e.g. yourshop@gmail.com).' };
    }
    const existing = state.staff.find(
      (u) => u.isActive && u.email && u.email.toLowerCase() === cleanEmail
    );
    if (existing && !input.isSignup) {
      setState((prev) => ({
        ...prev,
        activeUserId: existing.id,
        isMerchantAuthenticated: true,
        lastSyncedAt: Date.now(),
      }));
      return { ok: true, isNewShop: false };
    }

    const now = Date.now();
    const derivedName =
      input.ownerName?.trim() ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

    if (input.isSignup) {
      if (!input.shopName?.trim()) {
        return { ok: false, error: 'Please enter your shop or business name.' };
      }
      const nextType = input.businessType || state.shop.businessType;
      const meta = BUSINESS_TYPES[nextType];
      const newOwner: UserEntity = {
        id: newUuid(),
        shopId: state.shop.id,
        name: derivedName,
        phone: '',
        email: cleanEmail,
        role: 'OWNER',
        pin: '1234',
        maxDiscountPercent: 100,
        permissions: makeDefaultPermissionsForRole('OWNER'),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        shop: {
          ...prev.shop,
          name: input.shopName!.trim(),
          ownerName: derivedName,
          email: cleanEmail,
          businessType: nextType,
          invoicePrefix: meta.invoiceSeries,
          updatedAt: now,
        },
        staff: [newOwner, ...prev.staff.filter((u) => u.role !== 'OWNER')],
        activeUserId: newOwner.id,
        isMerchantAuthenticated: true,
        onboarded: false,
        lastSyncedAt: now,
      }));
      return { ok: true, isNewShop: true };
    }

    // Instant Gmail sign-in into active shop owner profile (no phone number needed)
    const owner = state.staff.find((u) => u.role === 'OWNER') || state.staff[0];
    setState((prev) => ({
      ...prev,
      shop: { ...prev.shop, email: cleanEmail, updatedAt: now },
      staff: prev.staff.map((u) =>
        u.id === owner.id ? { ...u, email: cleanEmail, updatedAt: now } : u
      ),
      activeUserId: owner.id,
      isMerchantAuthenticated: true,
      lastSyncedAt: now,
    }));
    return { ok: true, isNewShop: false };
  };

  const registerMerchant = (input: {
    shopName: string;
    ownerName: string;
    email?: string;
    phone?: string;
    pin?: string;
    businessType: ShopEntity['businessType'];
  }): { ok: boolean; error?: string } => {
    const cleanEmail = (input.email || '').trim().toLowerCase();
    const cleanPhone = (input.phone || '').replace(/\D/g, '').slice(-10);
    if (!input.shopName.trim() || !input.ownerName.trim()) {
      return { ok: false, error: 'Shop name and owner name are required.' };
    }
    if (!cleanEmail && cleanPhone.length < 10) {
      return { ok: false, error: 'Please enter a valid Gmail address.' };
    }
    const cleanPin = (input.pin || '1234').trim() || '1234';
    const now = Date.now();
    const formattedPhone =
      cleanPhone.length === 10 ? `+91 ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)}` : '';
    const newOwner: UserEntity = {
      id: newUuid(),
      shopId: state.shop.id,
      name: input.ownerName.trim(),
      phone: formattedPhone,
      email: cleanEmail,
      role: 'OWNER',
      pin: cleanPin,
      maxDiscountPercent: 100,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      shop: {
        ...prev.shop,
        name: input.shopName.trim(),
        ownerName: input.ownerName.trim(),
        phone: formattedPhone,
        businessType: input.businessType,
        updatedAt: now,
      },
      staff: [newOwner, ...prev.staff.filter((u) => u.phone.replace(/\D/g, '').slice(-10) !== cleanPhone)],
      activeUserId: newOwner.id,
      isMerchantAuthenticated: true,
      onboarded: false,
      industrySettings: {
        ...prev.industrySettings,
        [input.businessType]: makeDefaultIndustrySettings(input.businessType, prev.industrySettings[input.businessType]),
      },
      lastSyncedAt: now,
    }));
    return { ok: true };
  };

  const switchBusinessType = (businessType: BusinessTypeCode) => {
    const now = Date.now();
    const bt = normalizeBusinessType(businessType);
    const meta = BUSINESS_TYPES[bt];
    setState((prev) => {
      const existing = prev.industrySettings[bt];
      const settings = makeDefaultIndustrySettings(bt, existing);
      return {
        ...prev,
        shop: {
          ...prev.shop,
          businessType: bt,
          invoicePrefix: meta.invoiceSeries,
          updatedAt: now,
        },
        industrySettings: {
          ...prev.industrySettings,
          [bt]: settings,
        },
      };
    });
  };

  const completeOnboarding = (input: CompleteOnboardingInput) => {
    const now = Date.now();
    setState((prev) => {
      const bt = normalizeBusinessType(input.businessType);
      const meta = BUSINESS_TYPES[bt];
      const shopName = input.shopName.trim() || prev.shop.name;
      const existing = prev.industrySettings[bt];
      const settings = makeDefaultIndustrySettings(bt, {
        ...existing,
        invoiceSeries: existing?.invoiceSeries || meta.invoiceSeries,
        toggles: { ...(existing?.toggles || {}), ...(input.modules || {}) },
      });
      const prefix = settings.invoiceSeries.replace(/-\d+$/, '');
      return {
        ...prev,
        onboarded: true,
        shop: {
          ...prev.shop,
          name: shopName,
          businessType: bt,
          invoicePrefix: prefix || prev.shop.invoicePrefix,
          ownerName: input.ownerName?.trim() || prev.shop.ownerName,
          phone: input.phone?.trim() || prev.shop.phone,
          address: input.address?.trim() ?? prev.shop.address,
          upiId: input.upiId?.trim() ?? prev.shop.upiId,
          gstin: input.gstin?.trim() ?? prev.shop.gstin,
          isGstRegistered: input.isGstRegistered ?? prev.shop.isGstRegistered,
          logoUrl: input.logoUrl ?? prev.shop.logoUrl,
          languageCode: input.languageCode || prev.shop.languageCode,
          updatedAt: now,
        },
        industrySettings: { ...prev.industrySettings, [bt]: settings },
        shopAuditLogs: appendShopAudit(
          prev,
          'ONBOARDING_COMPLETED',
          'shops',
          prev.shop.id,
          `Set up ${meta.displayName} shop: ${shopName}`
        ),
      };
    });
  };

  const updateIndustrySettings = (businessType: BusinessTypeCode, patch: Partial<IndustrySettings>) => {
    const now = Date.now();
    setState((prev) => {
      const current = makeDefaultIndustrySettings(businessType, prev.industrySettings[businessType]);
      const next = makeDefaultIndustrySettings(businessType, {
        ...current,
        ...patch,
        toggles: { ...current.toggles, ...(patch.toggles || {}) },
        numbers: { ...current.numbers, ...(patch.numbers || {}) },
        strings: { ...current.strings, ...(patch.strings || {}) },
      });
      const prefix = next.invoiceSeries.replace(/-\d+$/, '');
      const isCurrentShop = prev.shop.businessType === businessType;
      return {
        ...prev,
        industrySettings: { ...prev.industrySettings, [businessType]: next },
        shop: isCurrentShop
          ? {
              ...prev.shop,
              isGstRegistered: next.gstEnabled,
              invoicePrefix: prefix || prev.shop.invoicePrefix,
              updatedAt: now,
            }
          : prev.shop,
        shopAuditLogs: appendShopAudit(
          prev,
          'INDUSTRY_SETTINGS_UPDATED',
          'industry_settings',
          businessType,
          `Updated ${BUSINESS_TYPES[businessType]?.shortLabel ?? businessType} settings`
        ),
      };
    });
  };

  const updateIndustryData = (updater: (data: IndustryDataState) => IndustryDataState) => {
    setState((prev) => ({ ...prev, industryData: updater(prev.industryData) }));
  };

  const updateLoyaltySettings = (patch: Partial<LoyaltyProgramSettings>) => {
    setState((prev) => ({
      ...prev,
      loyaltySettings: { ...prev.loyaltySettings, ...patch },
      shopAuditLogs: appendShopAudit(prev, 'LOYALTY_SETTINGS_UPDATED', 'loyalty', prev.shop.id, 'Updated loyalty program rules'),
    }));
  };

  const addLoyaltyPoints = (input: {
    customerId?: string | null;
    customerName: string;
    customerPhone?: string;
    billId?: string | null;
    pointsDelta: number;
    note: string;
  }) => {
    const delta = Math.round(input.pointsDelta);
    if (!input.customerName.trim() || delta === 0) return;
    setState((prev) => ({
      ...prev,
      loyaltyTransactions: [
        {
          id: newUuid(),
          shopId: prev.shop.id,
          customerId: input.customerId ?? null,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone?.trim() || '',
          billId: input.billId ?? null,
          pointsDelta: delta,
          note: input.note.trim() || (delta > 0 ? 'Points added' : 'Points redeemed'),
          createdAt: Date.now(),
        },
        ...prev.loyaltyTransactions,
      ],
    }));
  };

  const getCustomerLoyaltyPoints = (customerId?: string | null, phone?: string, name?: string): number => {
    const cleanPhone = (phone || '').replace(/\D/g, '').slice(-10);
    const cleanName = (name || '').trim().toLowerCase();
    return state.loyaltyTransactions
      .filter((t) => {
        if (customerId && t.customerId === customerId) return true;
        if (cleanPhone && t.customerPhone.replace(/\D/g, '').slice(-10) === cleanPhone) return true;
        if (cleanName && t.customerName.trim().toLowerCase() === cleanName) return true;
        return false;
      })
      .reduce((sum, t) => sum + t.pointsDelta, 0);
  };

  const loginDemoShop = useCallback((role: 'OWNER' | 'CASHIER' = 'OWNER') => {
    setState((prev) => ({
      ...prev,
      activeUserId: prev.staff.find((u) => u.role === role && u.isActive)?.id ?? prev.staff[0].id,
      isMerchantAuthenticated: true,
      lastSyncedAt: Date.now(),
    }));
  }, []);

  const logoutMerchant = () => {
    setState((prev) => ({ ...prev, isMerchantAuthenticated: false, impersonatingShopId: null }));
  };

  return (
    <SngContext.Provider
      value={{
        state,
        currentUser,
        currentHqAdmin,
        toggleHideAmounts: () => setState((p) => ({ ...p, hideDashboardAmounts: !p.hideDashboardAmounts })),
        toggleDarkMode: () => setState((p) => ({ ...p, darkMode: !p.darkMode })),
        toggleDensity: () =>
          setState((p) => ({
            ...p,
            density: p.density === 'compact' ? 'comfortable' : 'compact',
          })),
        toggleOnline: () => setState((p) => ({ ...p, isOnline: !p.isOnline })),
        triggerSyncNow: () => setState((p) => ({ ...p, lastSyncedAt: Date.now(), isOnline: true })),
        switchStaffUser: (userId) => setState((p) => ({ ...p, activeUserId: userId })),
        loginMerchant,
        loginWithGmail,
        loginDemoShop,
        registerMerchant,
        logoutMerchant,
        completeOnboarding,
        switchBusinessType,
        updateIndustrySettings,
        updateIndustryData,
        updateLoyaltySettings,
        addLoyaltyPoints,
        getCustomerLoyaltyPoints,
        createBill,
        voidBill,
        upsertItem,
        toggleItemActive,
        toggleItemFavorite,
        adjustItemStock,
        bulkUpsertItems,
        upsertCategory,
        upsertCustomer,
        toggleCustomerFavorite,
        recordPartyPayment,
        advanceKotStatus,
        createKotForTable,
        updateTableStatus,
        addLedgerTransaction,
        convertEstimateToBill,
        closeCurrentShift,
        updateShopProfile,
        upsertStaff,
        renameDevice,
        revokeDevice,
        retryFailedPrintJobs,
        simulateFailedPrintJob,
        upsertPrinter,
        switchHqAdmin: (adminId) => setState((p) => ({ ...p, activeHqAdminId: adminId })),
        hqUpdateTenantStatus,
        hqExtendTrialOrPlan,
        hqToggleShopFeature,
        hqImpersonateShop,
        hqExitImpersonation,
        hqUpdateGlobalConfig,
        hqUpdateTicketStatus,
        hqCreateBroadcast,
        hqToggleBroadcast,
        hqUpsertPlan,
        hqCreateCoupon,
        resetDemoData: () => setState(buildInitialState()),
      }}
    >
      {children}
    </SngContext.Provider>
  );
};

export function useSng(): SngContextValue {
  const ctx = useContext(SngContext);
  if (!ctx) throw new Error('useSng must be used inside SngProvider');
  return ctx;
}
