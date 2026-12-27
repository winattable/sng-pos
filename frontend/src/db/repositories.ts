import { db, DEFAULT_SHOP_ID, baseMeta } from './database';
import type * as T from './types';
import { formatBillNumber } from '../domain/billNumber';
import { calculateLineTax, computeRoundOff } from '../domain/gst';
import { getBusinessTypeMeta, type BusinessTypeCode } from '../domain/businessTypes';
import { BUSINESS_DEMO_CATALOGS } from './demoCatalogs';
import { newId, nowMs, todayDateKey } from '../domain/money';
import { computeStockAdjustment, type StockAdjustMode } from '../domain/inventory';

export interface BillCartInputLine {
  itemId?: string;
  itemName: string;
  hsnCode?: string;
  sku?: string;
  quantity: number;
  unit: string;
  unitPricePaise: number;
  mrpPaise: number;
  discountPaise: number;
  gstRateBps: number;
  priceIncludesGst: boolean;
}

export interface CompleteBillInput {
  customerId: string;
  staffId: string;
  lines: BillCartInputLine[];
  billDiscountPaise: number;
  isInterState: boolean;
  payments: Array<{ mode: T.PaymentMode; amountPaise: number; reference?: string }>;
  notes?: string;
  orderId?: string;
  extraDeductionPaise?: number; // e.g. Old Gold / Trade-In deduction
  redeemPoints?: number;
}

export async function logAudit(
  staffId: string,
  staffName: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string
) {
  await db.audit_logs.add({
    ...baseMeta(),
    staffId,
    staffName,
    action,
    entityType,
    entityId,
    details,
  });
}

/**
 * Find an existing customer by ID, phone, or exact name — or automatically create
 * a new CUSTOMER record when a walk-in buyer provides their name/phone during billing.
 */
export async function findOrCreateCustomerForBill(params: {
  customerId?: string;
  name?: string;
  phone?: string;
}): Promise<{ customerId: string; created: boolean; customerName: string }> {
  const cleanName = (params.name || '').trim();
  const cleanPhone = (params.phone || '').trim();
  const phoneDigits = cleanPhone.replace(/\D/g, '').slice(-10);
  const ts = nowMs();

  if (params.customerId && params.customerId !== 'customer_cash_sale') {
    const existing = await db.customers.get(params.customerId);
    if (existing) {
      if (cleanPhone && !existing.phone) {
        await db.customers.update(existing.id, { phone: cleanPhone, updatedAt: ts });
      }
      return { customerId: existing.id, created: false, customerName: existing.name };
    }
  }

  if (!cleanName && !cleanPhone) {
    return { customerId: 'customer_cash_sale', created: false, customerName: 'Cash Sale' };
  }

  const allCustomers = await db.customers
    .filter((c) => (c.partyType === 'CUSTOMER' || c.partyType === 'BOTH') && c.id !== 'customer_cash_sale')
    .toArray();

  if (phoneDigits.length >= 10) {
    const byPhone = allCustomers.find((c) => c.phone.replace(/\D/g, '').slice(-10) === phoneDigits);
    if (byPhone) {
      return { customerId: byPhone.id, created: false, customerName: byPhone.name };
    }
  }

  if (cleanName) {
    const byName = allCustomers.find((c) => c.name.trim().toLowerCase() === cleanName.toLowerCase());
    if (byName) {
      if (cleanPhone && !byName.phone) {
        await db.customers.update(byName.id, { phone: cleanPhone, updatedAt: ts });
      }
      return { customerId: byName.id, created: false, customerName: byName.name };
    }
  }

  const newCust: T.Customer = {
    ...baseMeta(),
    name: cleanName || cleanPhone,
    phone: cleanPhone,
    partyType: 'CUSTOMER',
    gstin: '',
    groupName: 'Regular',
    address: '',
    deliveryAddress: '',
    birthday: '',
    notes: 'Added during billing',
    isStarred: false,
    isRegularTableCustomer: false,
    creditBalancePaise: 0,
    payableBalancePaise: 0,
    loyaltyPoints: 0,
    lastBillAt: ts,
  };
  await db.customers.add(newCust);
  return { customerId: newCust.id, created: true, customerName: newCust.name };
}

/**
 * Atomic checkout transaction:
 * 1. Increments device.lastBillSequence -> sequential invoice number
 * 2. Inserts bills, bill_lines, payments
 * 3. Decrements items.stockQuantity + inserts stock_movements
 * 4. If unpaid/CREDIT balance -> increments customer.creditBalancePaise + inserts credit_entries (DEBIT)
 * 5. Updates open shift expectedCashPaise for CASH payments
 * 6. Closes linked restaurant order & frees dining table if applicable
 */
export async function completeBill(input: CompleteBillInput): Promise<T.Bill> {
  if (input.lines.length === 0) {
    throw new Error('Add at least one item to complete the bill.');
  }

  return db.transaction(
    'rw',
    [
      db.shops,
      db.devices,
      db.users,
      db.customers,
      db.items,
      db.bills,
      db.bill_lines,
      db.payments,
      db.stock_movements,
      db.credit_entries,
      db.shifts,
      db.orders,
      db.dining_tables,
    ],
    async () => {
      const shop = await db.shops.get(DEFAULT_SHOP_ID);
      if (!shop) throw new Error('Shop not initialized.');

      const device =
        (await db.devices.where('isCurrent').equals(1 as unknown as number).first()) ||
        (await db.devices.toCollection().first());
      if (!device) throw new Error('Device not initialized.');

      const staff = (await db.users.get(input.staffId)) || (await db.users.get('user_owner'));
      const customer =
        (await db.customers.get(input.customerId)) || (await db.customers.get('customer_cash_sale'));
      if (!customer) throw new Error('Customer not found.');

      // Validate stock if allowNegativeStock is false
      for (const line of input.lines) {
        if (line.itemId && !shop.allowNegativeStock) {
          const item = await db.items.get(line.itemId);
          if (item && item.stockQuantity < line.quantity) {
            throw new Error(
              `Insufficient stock for ${item.name} (Available: ${item.stockQuantity}, Requested: ${line.quantity}).`
            );
          }
        }
      }

      const nextSeq = device.lastBillSequence + 1;
      const meta = getBusinessTypeMeta(shop.businessType);
      const billNumber = formatBillNumber(meta.invoiceSeries, shop.financialYear, nextSeq);

      const ts = nowMs();
      const billId = newId();

      let subtotalPaise = 0;
      let totalTaxable = 0;
      let totalCgst = 0;
      let totalSgst = 0;
      let totalIgst = 0;
      let totalTax = 0;
      let linesGrossTotal = 0;

      const billLines: T.BillLine[] = [];

      for (const l of input.lines) {
        const gross = Math.max(0, Math.round(l.unitPricePaise * l.quantity) - Math.max(0, l.discountPaise));
        subtotalPaise += Math.round(l.unitPricePaise * l.quantity);
        const effGst = shop.isGstRegistered ? l.gstRateBps : 0;
        const taxCalc = calculateLineTax(gross, effGst, l.priceIncludesGst, input.isInterState);

        totalTaxable += taxCalc.taxablePaise;
        totalCgst += taxCalc.cgstPaise;
        totalSgst += taxCalc.sgstPaise;
        totalIgst += taxCalc.igstPaise;
        totalTax += taxCalc.taxPaise;
        linesGrossTotal += taxCalc.totalPaise;

        billLines.push({
          ...baseMeta(),
          billId,
          itemId: l.itemId,
          itemName: l.itemName,
          hsnCode: l.hsnCode,
          sku: l.sku,
          quantity: l.quantity,
          unit: l.unit || 'pcs',
          unitPricePaise: l.unitPricePaise,
          mrpPaise: l.mrpPaise || l.unitPricePaise,
          discountPaise: l.discountPaise,
          taxablePaise: taxCalc.taxablePaise,
          gstRateBps: effGst,
          taxPaise: taxCalc.taxPaise,
          lineTotalPaise: taxCalc.totalPaise,
        });
      }

      const discountPaise = Math.max(0, input.billDiscountPaise);
      const extraDeduct = Math.max(0, input.extraDeductionPaise || 0);
      const afterDiscount = Math.max(0, linesGrossTotal - discountPaise - extraDeduct);
      const serviceChargePaise =
        shop.serviceChargeBps > 0 ? Math.floor((afterDiscount * shop.serviceChargeBps) / 10000) : 0;
      const preRound = afterDiscount + serviceChargePaise;
      const { roundOffPaise, roundedPaise } = computeRoundOff(preRound, shop.roundOffEnabled);

      const nonCreditPayments = input.payments.filter((p) => p.mode !== 'CREDIT' && p.amountPaise > 0);
      const paidPaise = nonCreditPayments.reduce((s, p) => s + p.amountPaise, 0);
      const appliedPaid = Math.min(paidPaise, roundedPaise);
      const balancePaise = Math.max(0, roundedPaise - appliedPaid);

      if (balancePaise > 0 && customer.id === 'customer_cash_sale') {
        throw new Error('Select a named customer to put a balance on Credit (Udhaar).');
      }

      const status: T.BillStatus =
        balancePaise === 0 ? 'PAID' : appliedPaid > 0 ? 'PARTIAL' : 'UNPAID';

      const modes = new Set<string>();
      for (const p of nonCreditPayments) modes.add(p.mode);
      if (balancePaise > 0) modes.add('CREDIT');
      const paymentSummary = Array.from(modes).join(' + ') || 'CASH';

      const bill: T.Bill = {
        id: billId,
        shopId: DEFAULT_SHOP_ID,
        createdAt: ts,
        updatedAt: ts,
        syncStatus: 'LOCAL_ONLY',
        billNumber,
        orderId: input.orderId,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone || undefined,
        staffId: staff?.id || 'user_owner',
        staffName: staff?.name || 'Owner',
        subtotalPaise,
        discountPaise,
        serviceChargePaise,
        taxablePaise: totalTaxable,
        cgstPaise: totalCgst,
        sgstPaise: totalSgst,
        igstPaise: totalIgst,
        taxPaise: totalTax,
        roundOffPaise,
        grandTotalPaise: roundedPaise,
        paidPaise: appliedPaid,
        balancePaise,
        paymentSummary,
        status,
        notes: input.notes,
        isInterState: input.isInterState,
      };

      await db.devices.update(device.id, { lastBillSequence: nextSeq, updatedAt: ts });
      await db.bills.add(bill);
      await db.bill_lines.bulkAdd(billLines);

      const paymentRecords: T.Payment[] = nonCreditPayments.map((p) => ({
        ...baseMeta(),
        billId,
        mode: p.mode,
        amountPaise: p.amountPaise,
        reference: p.reference,
      }));
      if (paymentRecords.length > 0) {
        await db.payments.bulkAdd(paymentRecords);
      }

      // Decrement inventory & write stock_movements
      for (const l of input.lines) {
        if (!l.itemId) continue;
        const item = await db.items.get(l.itemId);
        if (!item) continue;
        const nextQty = item.stockQuantity - l.quantity;
        await db.items.update(item.id, { stockQuantity: nextQty, updatedAt: ts });
        await db.stock_movements.add({
          ...baseMeta(),
          itemId: item.id,
          itemName: item.name,
          movementType: 'SALE',
          quantityDelta: -l.quantity,
          balanceAfter: nextQty,
          referenceId: billNumber,
          reason: `Sold on ${billNumber}`,
        });
      }

      // Update customer lastBillAt, Udhaar balance, and Loyalty points
      const customerUpdates: Partial<T.Customer> = { lastBillAt: ts, updatedAt: ts };
      if (balancePaise > 0) {
        customerUpdates.creditBalancePaise = customer.creditBalancePaise + balancePaise;
        await db.credit_entries.add({
          ...baseMeta(),
          customerId: customer.id,
          customerName: customer.name,
          entryType: 'DEBIT',
          amountPaise: balancePaise,
          billId,
          note: `Unpaid balance on ${billNumber}`,
        });
      }
      if (customer.id !== 'customer_cash_sale') {
        const redeemed = Math.max(0, Math.min(customer.loyaltyPoints, Math.trunc(input.redeemPoints || 0)));
        const earned =
          shop.loyaltyEnabled &&
          shop.loyaltyEarnPaisePerPoint > 0 &&
          roundedPaise >= (shop.loyaltyMinBillPaise ?? 0)
            ? Math.floor(roundedPaise / shop.loyaltyEarnPaisePerPoint)
            : 0;
        if (redeemed > 0 || earned > 0) {
          customerUpdates.loyaltyPoints = Math.max(0, customer.loyaltyPoints - redeemed + earned);
        }
      }
      await db.customers.update(customer.id, customerUpdates);

      // Update open shift expectedCashPaise for Cash collected (capped at bill amount to ignore returned change)
      const cashRaw = nonCreditPayments
        .filter((p) => p.mode === 'CASH')
        .reduce((s, p) => s + p.amountPaise, 0);
      const nonCash = paidPaise - cashRaw;
      const effectiveCash = Math.max(0, Math.min(cashRaw, roundedPaise - nonCash));
      if (effectiveCash > 0) {
        const openShift = await db.shifts.where('status').equals('OPEN').first();
        if (openShift) {
          await db.shifts.update(openShift.id, {
            expectedCashPaise: openShift.expectedCashPaise + effectiveCash,
            updatedAt: ts,
          });
        }
      }

      // Close linked restaurant order & free dining table
      if (input.orderId) {
        const order = await db.orders.get(input.orderId);
        if (order) {
          await db.orders.update(order.id, { status: 'BILLED', updatedAt: ts });
          if (order.tableId) {
            await db.dining_tables.update(order.tableId, {
              status: 'FREE',
              activeOrderId: undefined,
              guestCount: undefined,
              openedAt: undefined,
              updatedAt: ts,
            });
          }
        }
      }

      return bill;
    }
  );
}

/**
 * Atomic Customer Udhaar Collection:
 * Decrements creditBalancePaise, inserts credit_entries (COLLECTION),
 * increments open shift expectedCashPaise if paymentMode === 'CASH'.
 */
export async function collectCustomerUdhaar(params: {
  customerId: string;
  amountPaise: number;
  paymentMode: T.PaymentMode;
  note?: string;
}): Promise<void> {
  if (params.amountPaise <= 0) throw new Error('Enter an amount greater than 0.');
  await db.transaction('rw', [db.customers, db.credit_entries, db.shifts], async () => {
    const c = await db.customers.get(params.customerId);
    if (!c) throw new Error('Customer not found.');
    const ts = nowMs();
    const nextBalance = Math.max(0, c.creditBalancePaise - params.amountPaise);
    await db.customers.update(c.id, { creditBalancePaise: nextBalance, updatedAt: ts });
    await db.credit_entries.add({
      ...baseMeta(),
      customerId: c.id,
      customerName: c.name,
      entryType: 'COLLECTION',
      amountPaise: params.amountPaise,
      paymentMode: params.paymentMode,
      note: params.note || 'Udhaar collected',
    });
    if (params.paymentMode === 'CASH') {
      const openShift = await db.shifts.where('status').equals('OPEN').first();
      if (openShift) {
        await db.shifts.update(openShift.id, {
          expectedCashPaise: openShift.expectedCashPaise + params.amountPaise,
          updatedAt: ts,
        });
      }
    }
  });
}

/**
 * Atomic Supplier Payment:
 * Decrements payableBalancePaise, inserts credit_entries (SUPPLIER_PAYMENT),
 * decrements open shift expectedCashPaise if paymentMode === 'CASH'.
 */
export async function recordSupplierPayment(params: {
  supplierId: string;
  amountPaise: number;
  paymentMode: T.PaymentMode;
  reference?: string;
  note?: string;
}): Promise<void> {
  if (params.amountPaise <= 0) throw new Error('Enter an amount greater than 0.');
  await db.transaction('rw', [db.customers, db.credit_entries, db.shifts], async () => {
    const s = await db.customers.get(params.supplierId);
    if (!s) throw new Error('Supplier not found.');
    const ts = nowMs();
    const nextPayable = Math.max(0, s.payableBalancePaise - params.amountPaise);
    await db.customers.update(s.id, { payableBalancePaise: nextPayable, updatedAt: ts });
    await db.credit_entries.add({
      ...baseMeta(),
      customerId: s.id,
      customerName: s.name,
      entryType: 'SUPPLIER_PAYMENT',
      amountPaise: params.amountPaise,
      paymentMode: params.paymentMode,
      reference: params.reference,
      note: params.note || 'Supplier payment',
    });
    if (params.paymentMode === 'CASH') {
      const openShift = await db.shifts.where('status').equals('OPEN').first();
      if (openShift) {
        await db.shifts.update(openShift.id, {
          expectedCashPaise: Math.max(0, openShift.expectedCashPaise - params.amountPaise),
          updatedAt: ts,
        });
      }
    }
  });
}

/**
 * Atomic Purchase Stock-In:
 * Inserts purchase + purchase_lines, increments item stock + stock_movements,
 * adds unpaid balance to supplier payableBalancePaise, adjusts shift cash if Cash paid.
 */
export async function recordPurchase(params: {
  supplierId: string;
  lines: Array<{ itemId?: string; itemName: string; quantity: number; costPaise: number; gstRateBps: number }>;
  paidPaise: number;
  paymentMode: T.PaymentMode;
  note?: string;
}): Promise<T.Purchase> {
  if (params.lines.length === 0) throw new Error('Add at least one item.');
  return db.transaction(
    'rw',
    [db.purchases, db.purchase_lines, db.items, db.stock_movements, db.customers, db.credit_entries, db.shifts],
    async () => {
      const supplier = await db.customers.get(params.supplierId);
      if (!supplier) throw new Error('Select a supplier.');
      const ts = nowMs();
      const purchaseId = newId();
      const count = await db.purchases.count();
      const purchaseNumber = `PO-${String(count + 1).padStart(4, '0')}`;

      let subtotal = 0;
      let tax = 0;
      const pLines: T.PurchaseLine[] = [];

      for (const l of params.lines) {
        const base = Math.round(l.costPaise * l.quantity);
        const t = Math.floor((base * l.gstRateBps) / 10000);
        subtotal += base;
        tax += t;
        pLines.push({
          ...baseMeta(),
          purchaseId,
          itemId: l.itemId,
          itemName: l.itemName,
          quantity: l.quantity,
          costPaise: l.costPaise,
          gstRateBps: l.gstRateBps,
          lineTotalPaise: base + t,
        });
      }

      const grandTotal = subtotal + tax;
      const paid = Math.min(Math.max(0, params.paidPaise), grandTotal);
      const balance = Math.max(0, grandTotal - paid);
      const status: T.Purchase['status'] = balance === 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'CREDIT';

      const purchase: T.Purchase = {
        ...baseMeta(),
        id: purchaseId,
        purchaseNumber,
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierGstin: supplier.gstin,
        subtotalPaise: subtotal,
        taxPaise: tax,
        grandTotalPaise: grandTotal,
        paidPaise: paid,
        balancePaise: balance,
        paymentMode: params.paymentMode,
        status,
        note: params.note,
      };

      await db.purchases.add(purchase);
      await db.purchase_lines.bulkAdd(pLines);

      for (const l of params.lines) {
        if (!l.itemId) continue;
        const item = await db.items.get(l.itemId);
        if (!item) continue;
        const nextQty = item.stockQuantity + l.quantity;
        await db.items.update(item.id, { stockQuantity: nextQty, costPricePaise: l.costPaise, updatedAt: ts });
        await db.stock_movements.add({
          ...baseMeta(),
          itemId: item.id,
          itemName: item.name,
          movementType: 'PURCHASE',
          quantityDelta: l.quantity,
          balanceAfter: nextQty,
          referenceId: purchaseId,
          reason: `Purchase ${purchaseNumber}`,
        });
      }

      if (balance > 0) {
        await db.customers.update(supplier.id, {
          payableBalancePaise: supplier.payableBalancePaise + balance,
          updatedAt: ts,
        });
        await db.credit_entries.add({
          ...baseMeta(),
          customerId: supplier.id,
          customerName: supplier.name,
          entryType: 'SUPPLIER_CREDIT',
          amountPaise: balance,
          purchaseId,
          note: `Unpaid balance on ${purchaseNumber}`,
        });
      }

      if (paid > 0 && params.paymentMode === 'CASH') {
        const openShift = await db.shifts.where('status').equals('OPEN').first();
        if (openShift) {
          await db.shifts.update(openShift.id, {
            expectedCashPaise: Math.max(0, openShift.expectedCashPaise - paid),
            updatedAt: ts,
          });
        }
      }

      return purchase;
    }
  );
}

/**
 * Atomic Void Bill with optional stock restoration + audit log.
 */
export async function voidBill(billId: string, reason: string, restoreStock: boolean, staffId: string) {
  await db.transaction(
    'rw',
    [db.bills, db.bill_lines, db.items, db.stock_movements, db.audit_logs, db.users],
    async () => {
      const bill = await db.bills.get(billId);
      if (!bill || bill.status === 'VOID') return;
      const staff = await db.users.get(staffId);
      const ts = nowMs();
      await db.bills.update(billId, { status: 'VOID', voidReason: reason, updatedAt: ts });
      if (restoreStock) {
        const lines = await db.bill_lines.where('billId').equals(billId).toArray();
        for (const l of lines) {
          if (!l.itemId) continue;
          const item = await db.items.get(l.itemId);
          if (!item) continue;
          const nextQty = item.stockQuantity + l.quantity;
          await db.items.update(item.id, { stockQuantity: nextQty, updatedAt: ts });
          await db.stock_movements.add({
            ...baseMeta(),
            itemId: item.id,
            itemName: item.name,
            movementType: 'CANCEL',
            quantityDelta: l.quantity,
            balanceAfter: nextQty,
            referenceId: bill.billNumber,
            reason: `Cancelled ${bill.billNumber}: ${reason}`,
          });
        }
      }
      await db.audit_logs.add({
        ...baseMeta(),
        staffId: staff?.id || staffId,
        staffName: staff?.name || 'Owner',
        action: 'VOID_BILL',
        entityType: 'bill',
        entityId: billId,
        details: `Voided ${bill.billNumber} (${reason})`,
      });
    }
  );
}

function inferFashionMeta(name: string): { category: string; imageUrl: string } {
  const n = name.toLowerCase();
  if (n.includes('t-shirt') || n.includes('tshirt') || n.includes('tee')) return { category: 'T-Shirt', imageUrl: 'tshirt-white.jpg' };
  if (n.includes('polo')) return { category: 'Polo', imageUrl: 'polo.jpg' };
  if (n.includes('formal shirt')) return { category: 'Shirt', imageUrl: 'shirt-formal.jpg' };
  if (n.includes('shirt')) return { category: 'Shirt', imageUrl: 'shirt-plaid.jpg' };
  if (n.includes('jeans') || n.includes('denim')) return { category: 'Jeans', imageUrl: 'jeans-blue.jpg' };
  if (n.includes('shoe') || n.includes('sneaker')) return { category: 'Shoes', imageUrl: 'shoes-casual.jpg' };
  if (n.includes('sandal') || n.includes('slipper')) return { category: 'Sandal', imageUrl: 'sandals.jpg' };
  if (n.includes('jacket') || n.includes('blazer') || n.includes('coat')) return { category: 'Jacket', imageUrl: 'jacket-leather.jpg' };
  if (n.includes('sweatshirt') || n.includes('hoodie')) return { category: 'Sweatshirt', imageUrl: 'sweatshirt.jpg' };
  if (n.includes('track')) return { category: 'Track Suit', imageUrl: 'tracksuit.jpg' };
  if (n.includes('kurti') || n.includes('saree') || n.includes('lehenga')) return { category: 'Shirt', imageUrl: 'kurti.jpg' };
  return { category: 'Shirt', imageUrl: 'shirt-plaid.jpg' };
}

export async function syncItemToFashionVariantIfNeeded(item: T.Item): Promise<void> {
  const shop = await db.shops.get(DEFAULT_SHOP_ID);
  if (shop?.businessType !== 'FASHION_RETAIL') return;

  const ts = nowMs();
  const variants = await db.fashion_variants.toArray();
  const existing = variants.find(
    (v) =>
      (item.barcode && v.barcode.trim() === item.barcode.trim()) ||
      v.styleName.trim().toLowerCase() === item.name.trim().toLowerCase()
  );

  if (existing) {
    await db.fashion_variants.update(existing.id, {
      stockQty: item.stockQuantity,
      salePaise: item.salePricePaise || existing.salePaise,
      mrpPaise: item.mrpPaise || existing.mrpPaise,
      barcode: item.barcode || existing.barcode,
      imageUrl: item.photoDataUrl || existing.imageUrl,
      updatedAt: ts,
    });
    return;
  }

  const inferred = inferFashionMeta(item.name);
  const resolvedImg = item.photoDataUrl || inferred.imageUrl;
  const styleId = baseMeta().id;
  await db.fashion_styles.add({
    ...baseMeta(),
    id: styleId,
    styleCode: item.sku || `FSH-${ts.toString().slice(-4)}`,
    name: item.name,
    brand: 'SNG Studio',
    category: inferred.category,
    fabric: 'Cotton Blend',
    hsnCode: item.hsnCode || '6205',
    mrpPaise: item.mrpPaise || item.salePricePaise,
    salePaise: item.salePricePaise,
    costPaise: item.costPricePaise || 0,
    imageUrl: resolvedImg,
  });
  await db.fashion_variants.add({
    ...baseMeta(),
    styleId,
    styleName: item.name,
    category: inferred.category,
    imageUrl: resolvedImg,
    size: 'L',
    colour: 'Standard',
    fit: 'Regular',
    sku: item.sku || `SKU-${ts.toString().slice(-4)}`,
    barcode: item.barcode,
    mrpPaise: item.mrpPaise || item.salePricePaise,
    salePaise: item.salePricePaise,
    stockQty: item.stockQuantity,
    reorderLevel: item.lowStockAlert || 3,
  });
}

/**
 * Ensure an Inventory item exists for a barcode.
 * 1. If linkedItemId matches an existing item, updates its barcode if non-empty & changed.
 * 2. Else if an active item already has the exact same trimmed barcode, links & returns it (no duplicates).
 * 3. Else creates a new item in category "General" with stockQuantity = 0.
 */
export async function ensureItemForBarcode(params: {
  linkedItemId?: string;
  name: string;
  barcode: string;
  pricePaise: number;
  mrpPaise?: number;
  skuOrTag?: string;
  unit?: string;
}): Promise<{ item: T.Item; created: boolean }> {
  const trimmedBarcode = params.barcode.trim();
  const cleanName = params.name.trim() || 'Unnamed Item';
  const unit = params.unit?.trim() || 'pcs';
  const ts = nowMs();

  const result = await db.transaction('rw', [db.items, db.categories, db.shops], async () => {
    if (params.linkedItemId) {
      const existingById = await db.items.get(params.linkedItemId);
      if (existingById) {
        if (trimmedBarcode && existingById.barcode !== trimmedBarcode) {
          await db.items.update(existingById.id, { barcode: trimmedBarcode, updatedAt: ts });
          return { item: { ...existingById, barcode: trimmedBarcode, updatedAt: ts }, created: false };
        }
        return { item: existingById, created: false };
      }
    }

    if (trimmedBarcode) {
      const activeItems = await db.items.filter((it) => it.isAvailable !== false).toArray();
      const matched = activeItems.find((it) => it.barcode.trim() === trimmedBarcode);
      if (matched) {
        return { item: matched, created: false };
      }
    }

    // Ensure "General" category exists
    const allCats = await db.categories.toArray();
    let generalCat = allCats.find((c) => c.name.trim().toLowerCase() === 'general');
    if (!generalCat) {
      generalCat = {
        ...baseMeta(),
        name: 'General',
        sortOrder: allCats.length,
        isActive: true,
      };
      await db.categories.add(generalCat);
    }

    const shop = await db.shops.get(DEFAULT_SHOP_ID);
    const fashionPhoto =
      shop?.businessType === 'FASHION_RETAIL'
        ? `${import.meta.env.BASE_URL}images/clothes/${inferFashionMeta(cleanName).imageUrl}`
        : undefined;

    const newItem: T.Item = {
      ...baseMeta(),
      name: cleanName,
      categoryId: generalCat.id,
      categoryName: generalCat.name,
      salePricePaise: Math.max(0, params.pricePaise || 0),
      mrpPaise: Math.max(0, params.mrpPaise || params.pricePaise || 0),
      costPricePaise: 0,
      priceIncludesGst: true,
      gstRateBps: 500,
      hsnCode: '',
      sku: params.skuOrTag?.trim() || '',
      barcode: trimmedBarcode,
      unit,
      stockQuantity: 0,
      lowStockAlert: 5,
      dietaryType: 'NONE',
      isFavourite: false,
      isAvailable: true,
      photoDataUrl: fashionPhoto,
    };
    await db.items.add(newItem);
    return { item: newItem, created: true };
  });

  await syncItemToFashionVariantIfNeeded(result.item);
  return result;
}

/**
 * Atomic stock addition when barcode labels are printed.
 * Calls ensureItemForBarcode first, increments stock by printedCopies,
 * logs a BARCODE_PRINT stock movement, and persists linkedItemId on the saved barcode.
 */
export async function addStockFromBarcodePrint(params: {
  savedBarcodeId?: string;
  linkedItemId?: string;
  name: string;
  barcode: string;
  pricePaise: number;
  mrpPaise?: number;
  skuOrTag?: string;
  unit?: string;
  printedCopies: number;
}): Promise<{ item: T.Item; created: boolean; addedQty: number }> {
  const copies = Math.max(0, Math.floor(params.printedCopies || 0));
  const trimmedBarcode = params.barcode.trim();

  const ensured = await ensureItemForBarcode({
    linkedItemId: params.linkedItemId,
    name: params.name,
    barcode: trimmedBarcode,
    pricePaise: params.pricePaise,
    mrpPaise: params.mrpPaise,
    skuOrTag: params.skuOrTag,
    unit: params.unit,
  });

  const result = await db.transaction(
    'rw',
    [db.items, db.stock_movements, db.saved_barcodes],
    async () => {
      const ts = nowMs();
      const fresh = (await db.items.get(ensured.item.id)) || ensured.item;
      let updatedItem = fresh;

      if (copies > 0) {
        const nextQty = Number((fresh.stockQuantity + copies).toFixed(3));
        await db.items.update(fresh.id, { stockQuantity: nextQty, updatedAt: ts });
        updatedItem = { ...fresh, stockQuantity: nextQty, updatedAt: ts };

        await db.stock_movements.add({
          ...baseMeta(),
          itemId: fresh.id,
          itemName: fresh.name,
          movementType: 'BARCODE_PRINT',
          quantityDelta: copies,
          balanceAfter: nextQty,
          referenceId: trimmedBarcode,
          reason: `Printed ${copies} barcode ${copies === 1 ? 'label' : 'labels'}`,
        });
      }

      if (params.savedBarcodeId) {
        await db.saved_barcodes.update(params.savedBarcodeId, {
          linkedItemId: updatedItem.id,
          updatedAt: ts,
        });
      }

      return { item: updatedItem, created: ensured.created, addedQty: copies };
    }
  );

  await syncItemToFashionVariantIfNeeded(result.item);
  return result;
}

/**
 * Atomic Manual Stock Adjustment (+ Add / - Deduct / = Set Exact).
 */
export async function adjustItemStock(params: {
  itemId: string;
  mode: StockAdjustMode;
  quantity: number;
  note?: string;
}): Promise<{ itemName: string; unit: string; nextQty: number; delta: number }> {
  return db.transaction('rw', [db.items, db.stock_movements], async () => {
    const item = await db.items.get(params.itemId);
    if (!item) throw new Error('Item not found.');
    const adj = computeStockAdjustment(item.stockQuantity, params.mode, params.quantity, params.note);
    const ts = nowMs();
    await db.items.update(item.id, { stockQuantity: adj.nextQty, updatedAt: ts });
    await db.stock_movements.add({
      ...baseMeta(),
      itemId: item.id,
      itemName: item.name,
      movementType: adj.movementType,
      quantityDelta: adj.delta,
      balanceAfter: adj.nextQty,
      reason: adj.note,
    });
    return { itemName: item.name, unit: item.unit, nextQty: adj.nextQty, delta: adj.delta };
  });
}

/**
 * Atomic Sale Return / Purchase Return with Stock Movement.
 */
export async function recordReturnWithStock(params: {
  returnType: 'SALE_RETURN' | 'PURCHASE_RETURN';
  partyId: string;
  partyName: string;
  itemId?: string;
  quantity: number;
  totalPaise: number;
  refundMode: T.PaymentMode;
  restockItems: boolean;
  reason: string;
}): Promise<T.ReturnRecord> {
  return db.transaction('rw', [db.returns, db.items, db.stock_movements], async () => {
    const isSale = params.returnType === 'SALE_RETURN';
    const count = await db.returns.count();
    const returnNumber = `${isSale ? 'SR' : 'PR'}-${String(count + 1).padStart(4, '0')}`;
    const ts = nowMs();

    const record: T.ReturnRecord = {
      ...baseMeta(),
      returnType: params.returnType,
      returnNumber,
      partyId: params.partyId || 'customer_cash_sale',
      partyName: params.partyName || 'Walk-in',
      totalPaise: params.totalPaise,
      refundMode: params.refundMode,
      restockItems: params.restockItems,
      reason: params.reason || 'Return',
      linesJson: JSON.stringify([{ itemId: params.itemId, quantity: params.quantity }]),
    };

    await db.returns.add(record);

    if (params.itemId && params.quantity > 0 && (params.restockItems || !isSale)) {
      const item = await db.items.get(params.itemId);
      if (item) {
        const delta = isSale ? params.quantity : -params.quantity;
        const nextQty = Math.max(0, Number((item.stockQuantity + delta).toFixed(3)));
        await db.items.update(item.id, { stockQuantity: nextQty, updatedAt: ts });
        await db.stock_movements.add({
          ...baseMeta(),
          itemId: item.id,
          itemName: item.name,
          movementType: isSale ? 'SALE_RETURN' : 'PURCHASE_RETURN',
          quantityDelta: delta,
          balanceAfter: nextQty,
          referenceId: returnNumber,
          reason: `${isSale ? 'Sale return' : 'Purchase return'} ${returnNumber}: ${params.reason || 'Return'}`,
        });
      }
    }

    return record;
  });
}

/**
 * Atomic Gym Member Registration (creates member + bill + payment when paidPaise > 0).
 */
export async function registerGymMember(params: {
  name: string;
  phone: string;
  emergencyContact: string;
  planId: string;
  trainerId?: string;
  paidPaise: number;
  paymentMode: T.PaymentMode;
  lockerNo?: string;
  notes?: string;
  staffId: string;
}): Promise<T.GymMember> {
  return db.transaction(
    'rw',
    [db.gym_plans, db.gym_trainers, db.gym_members, db.shops, db.devices, db.bills, db.bill_lines, db.payments, db.shifts],
    async () => {
      const plan = await db.gym_plans.get(params.planId);
      if (!plan) throw new Error('Select a valid gym plan.');
      const trainer = params.trainerId ? await db.gym_trainers.get(params.trainerId) : undefined;
      const count = await db.gym_members.count();
      const memberCode = `MEM-${String(count + 101).padStart(4, '0')}`;
      const startMillis = nowMs();
      const endMillis = startMillis + plan.durationDays * 86400000;
      const totalFee = plan.pricePaise + plan.registrationFeePaise;
      const balancePaise = Math.max(0, totalFee - params.paidPaise);

      const member: T.GymMember = {
        ...baseMeta(),
        memberCode,
        name: params.name.trim(),
        phone: params.phone.trim(),
        emergencyContact: params.emergencyContact.trim(),
        planId: plan.id,
        planName: plan.name,
        trainerId: trainer?.id,
        trainerName: trainer?.name,
        startMillis,
        endMillis,
        feePaidPaise: params.paidPaise,
        balancePaise,
        lockerNo: params.lockerNo || '',
        notes: params.notes || '',
        qrCode: memberCode,
        isFrozen: false,
      };

      await db.gym_members.add(member);

      if (params.paidPaise > 0) {
        const shop = await db.shops.get(DEFAULT_SHOP_ID);
        const device = await db.devices.toCollection().first();
        if (shop && device) {
          const nextSeq = device.lastBillSequence + 1;
          const meta = getBusinessTypeMeta(shop.businessType);
          const billNumber = formatBillNumber(meta.invoiceSeries, shop.financialYear, nextSeq);
          const billId = newId();
          await db.devices.update(device.id, { lastBillSequence: nextSeq, updatedAt: startMillis });
          await db.bills.add({
            ...baseMeta(),
            id: billId,
            billNumber,
            customerId: 'customer_cash_sale',
            customerName: member.name,
            customerPhone: member.phone,
            staffId: params.staffId,
            staffName: 'Owner',
            subtotalPaise: totalFee,
            discountPaise: 0,
            serviceChargePaise: 0,
            taxablePaise: params.paidPaise,
            cgstPaise: 0,
            sgstPaise: 0,
            igstPaise: 0,
            taxPaise: 0,
            roundOffPaise: 0,
            grandTotalPaise: params.paidPaise,
            paidPaise: params.paidPaise,
            balancePaise: 0,
            paymentSummary: params.paymentMode,
            status: 'PAID',
            isInterState: false,
          });
          await db.bill_lines.add({
            ...baseMeta(),
            billId,
            itemName: `Gym Plan: ${plan.name} (${member.memberCode})`,
            quantity: 1,
            unit: 'plan',
            unitPricePaise: params.paidPaise,
            mrpPaise: totalFee,
            discountPaise: 0,
            taxablePaise: params.paidPaise,
            gstRateBps: 0,
            taxPaise: 0,
            lineTotalPaise: params.paidPaise,
          });
          await db.payments.add({
            ...baseMeta(),
            billId,
            mode: params.paymentMode,
            amountPaise: params.paidPaise,
          });
          if (params.paymentMode === 'CASH') {
            const openShift = await db.shifts.where('status').equals('OPEN').first();
            if (openShift) {
              await db.shifts.update(openShift.id, {
                expectedCashPaise: openShift.expectedCashPaise + params.paidPaise,
                updatedAt: startMillis,
              });
            }
          }
        }
      }

      return member;
    }
  );
}

/**
 * Gym Attendance Check-In with Duplicate Same-Day Open Check-In Guard.
 */
export async function checkInGymMember(
  memberId: string,
  method: 'MANUAL' | 'QR' | 'BARCODE' = 'MANUAL'
): Promise<{ ok: boolean; message: string }> {
  const member = await db.gym_members.get(memberId);
  if (!member) return { ok: false, message: 'Member not found.' };
  const dateKey = todayDateKey();
  const todays = await db.gym_attendance
    .where('memberId')
    .equals(memberId)
    .filter((a) => a.dateKey === dateKey && !a.checkOutMillis)
    .toArray();
  if (todays.length > 0) {
    return { ok: false, message: `${member.name} is already checked in` };
  }
  await db.gym_attendance.add({
    ...baseMeta(),
    memberId: member.id,
    memberName: member.name,
    memberCode: member.memberCode,
    dateKey,
    checkInMillis: nowMs(),
    method,
  });
  return { ok: true, message: `${member.name} checked in` };
}

/**
 * Atomic Footwear Exchange / Return:
 * Always increments restockVariantId (+1), and when exchangeType !== 'RETURN',
 * decrements deductVariantId (-1, clamped >= 0).
 */
export async function recordFootwearExchange(params: {
  exchangeType: T.FwExchange['exchangeType'];
  customerName: string;
  restockVariantId: string;
  deductVariantId?: string;
  priceDiffPaise: number;
  note?: string;
}): Promise<T.FwExchange> {
  return db.transaction('rw', [db.fw_variants, db.fw_exchanges], async () => {
    const restock = await db.fw_variants.get(params.restockVariantId);
    if (!restock) throw new Error('Returned variant not found.');
    const ts = nowMs();

    await db.fw_variants.update(restock.id, {
      stockQty: restock.stockQty + 1,
      updatedAt: ts,
    });

    let deductLabel: string | undefined;
    if (params.exchangeType !== 'RETURN' && params.deductVariantId) {
      const deduct = await db.fw_variants.get(params.deductVariantId);
      if (!deduct) throw new Error('Replacement variant not found.');
      await db.fw_variants.update(deduct.id, {
        stockQty: Math.max(0, deduct.stockQty - 1),
        updatedAt: ts,
      });
      deductLabel = `${deduct.sizeSystem} ${deduct.sizeLabel} · ${deduct.colour}`;
    }

    const record: T.FwExchange = {
      ...baseMeta(),
      exchangeType: params.exchangeType,
      customerName: params.customerName.trim() || 'Walk-in',
      restockVariantId: restock.id,
      restockLabel: `${restock.sizeSystem} ${restock.sizeLabel} · ${restock.colour}`,
      deductVariantId: params.exchangeType !== 'RETURN' ? params.deductVariantId : undefined,
      deductLabel,
      priceDiffPaise: params.priceDiffPaise,
      note: params.note || '',
    };

    await db.fw_exchanges.add(record);
    return record;
  });
}

/**
 * Export entire 81-table IndexedDB database to JSON string for local backup.
 */
export async function exportFullDatabaseJson(): Promise<string> {
  const payload: Record<string, unknown[]> = {};
  for (const table of db.tables) {
    payload[table.name] = await table.toArray();
  }
  return JSON.stringify(
    {
      schema: 'sng_pos_v11',
      exportedAt: new Date().toISOString(),
      tableCount: db.tables.length,
      tables: payload,
    },
    null,
    2
  );
}

/**
 * Import/Restore full JSON backup into IndexedDB.
 */
export async function importFullDatabaseJson(rawJson: string): Promise<{ tablesRestored: number; rowsRestored: number }> {
  const parsed = JSON.parse(rawJson);
  if (!parsed || parsed.schema !== 'sng_pos_v11' || typeof parsed.tables !== 'object') {
    throw new Error('Invalid SNG POS v11 backup file.');
  }
  let tablesRestored = 0;
  let rowsRestored = 0;
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      const rows = parsed.tables[table.name];
      if (Array.isArray(rows)) {
        await table.clear();
        if (rows.length > 0) {
          await table.bulkPut(rows);
          rowsRestored += rows.length;
        }
        tablesRestored += 1;
      }
    }
  });
  return { tablesRestored, rowsRestored };
}

/**
 * Business-specific Demo Catalog Loader.
 * Loads authentic categories, items, barcodes, customers, suppliers, and hub records
 * tailored to the exact selected businessType (all 10 businesses).
 */
export async function loadDemoSample(businessType?: BusinessTypeCode): Promise<void> {
  const ts = nowMs();
  const currentShop = await db.shops.get(DEFAULT_SHOP_ID);
  const targetBiz: BusinessTypeCode = businessType || currentShop?.businessType || 'GENERAL_STORE';
  const pack = BUSINESS_DEMO_CATALOGS[targetBiz] || BUSINESS_DEMO_CATALOGS.GENERAL_STORE;
  const bizMeta = getBusinessTypeMeta(targetBiz);

  await db.transaction(
    'rw',
    [
      db.shops,
      db.devices,
      db.categories,
      db.items,
      db.customers,
      db.saved_barcodes,
      db.bills,
      db.bill_lines,
      db.payments,
      db.stock_movements,
      db.returns,
      db.estimates,
      db.purchases,
      db.purchase_lines,
      db.money_transactions,
      db.fashion_styles,
      db.fashion_variants,
      db.fashion_alteration_jobs,
      db.dining_areas,
      db.dining_tables,
      db.gs_batches,
      db.bakery_custom_orders,
      db.salon_appointments,
      db.elec_serials,
      db.gym_plans,
      db.jewel_items,
      db.book_products,
      db.fw_products,
      db.fw_variants,
    ],
    async () => {
      await db.shops.update(DEFAULT_SHOP_ID, {
        name: pack.shopName,
        businessType: targetBiz,
        ownerName: pack.ownerName,
        phone: currentShop?.phone || '9820012345',
        address: currentShop?.address || 'MG Road, Pune 411001',
        upiId: pack.upiId,
        gstin: currentShop?.gstin || '27AABCS1429B1ZB',
        loyaltyEnabled: currentShop?.loyaltyEnabled ?? true,
        loyaltyEarnPaisePerPoint: currentShop?.loyaltyEarnPaisePerPoint || 10000,
        loyaltyRedeemPaisePerPoint: currentShop?.loyaltyRedeemPaisePerPoint || 100,
        loyaltyMinPointsToRedeem: currentShop?.loyaltyMinPointsToRedeem ?? 1,
        onboardingCompleted: true,
        updatedAt: ts,
      });

      // Clear cross-business transactional & industry tables so switching demo businesses is 100% isolated
      await Promise.all([
        db.categories.clear(),
        db.items.clear(),
        db.saved_barcodes.clear(),
        db.bills.clear(),
        db.bill_lines.clear(),
        db.payments.clear(),
        db.stock_movements.clear(),
        db.returns.clear(),
        db.estimates.clear(),
        db.purchases.clear(),
        db.purchase_lines.clear(),
        db.money_transactions.clear(),
        db.fashion_styles.clear(),
        db.fashion_variants.clear(),
        db.fashion_alteration_jobs.clear(),
      ]);
      const allDevices = await db.devices.toArray();
      for (const dev of allDevices) {
        await db.devices.update(dev.id, { lastBillSequence: 0, updatedAt: ts });
      }

      const catRecords = pack.categories.map((catName, idx) => ({
        ...baseMeta(),
        name: catName,
        sortOrder: idx + 1,
        isActive: true,
      }));
      await db.categories.bulkPut(catRecords);
      const catByName = new Map(catRecords.map((c) => [c.name, c.id]));

      const demoItems: T.Item[] = pack.items.map((seed) => ({
        ...baseMeta(),
        name: seed.name,
        categoryId: catByName.get(seed.category) || catRecords[0]?.id || '',
        categoryName: seed.category,
        salePricePaise: seed.salePricePaise,
        mrpPaise: seed.mrpPaise,
        costPricePaise: seed.costPricePaise,
        priceIncludesGst: true,
        gstRateBps: seed.gstRateBps,
        hsnCode: seed.hsnCode,
        sku: seed.sku,
        barcode: seed.barcode,
        unit: seed.unit,
        stockQuantity: seed.stockQuantity,
        lowStockAlert: seed.lowStockAlert,
        dietaryType: seed.dietaryType || 'NONE',
        isFavourite: Boolean(seed.isFavourite),
        isAvailable: true,
        photoDataUrl: seed.photoDataUrl,
      }));
      await db.items.bulkPut(demoItems);

      // Seed 24 months of realistic past sales history (1 to 24 months ago — keeps Today's Sales clean)
      const nowDate = new Date();
      const seriesPrefix = bizMeta.invoiceSeries.split('-')[0] || 'SNG';
      const historicalBills: T.Bill[] = [];
      const historicalLines: T.BillLine[] = [];
      const historicalPayments: T.Payment[] = [];
      const sampleCustomers = [
        { id: 'customer_cash_sale', name: 'Cash Sale' },
        { id: 'customer_cash_sale', name: 'Aarav Kulkarni' },
        { id: 'customer_cash_sale', name: 'Sneha Deshmukh' },
      ];
      const modes: T.PaymentMode[] = ['UPI', 'CASH', 'CARD'];

      for (let monthsAgo = 1; monthsAgo <= 24; monthsAgo++) {
        const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - monthsAgo, 14, 15, 30, 0);
        const billTs = d.getTime();
        const itemA = demoItems[monthsAgo % demoItems.length];
        const itemB = demoItems[(monthsAgo + 2) % demoItems.length];
        if (!itemA || !itemB) continue;

        // Slight organic upward growth over the past 24 months
        const qtyA = 2 + (monthsAgo % 3) + (monthsAgo <= 12 ? 1 : 0);
        const qtyB = 1 + ((monthsAgo + 1) % 3);
        const amtA = itemA.salePricePaise * qtyA;
        const amtB = itemB.salePricePaise * qtyB;
        const totalGross = amtA + amtB;
        const gstBps = itemA.gstRateBps || bizMeta.defaultGstBps;
        const taxablePaise = Math.round((totalGross * 10000) / (10000 + gstBps));
        const taxPaise = totalGross - taxablePaise;
        const cgstPaise = Math.floor(taxPaise / 2);
        const sgstPaise = taxPaise - cgstPaise;
        const payMode = modes[monthsAgo % modes.length];
        const cust = sampleCustomers[monthsAgo % sampleCustomers.length];
        const fyYear = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
        const fyStr = `${fyYear}-${String((fyYear + 1) % 100).padStart(2, '0')}`;
        const billNumber = `${seriesPrefix}/${fyStr}/${String(100 + (25 - monthsAgo)).padStart(4, '0')}`;
        const billId = baseMeta().id;

        historicalBills.push({
          id: billId,
          shopId: DEFAULT_SHOP_ID,
          createdAt: billTs,
          updatedAt: billTs,
          syncStatus: 'LOCAL_ONLY',
          billNumber,
          customerId: cust.id,
          customerName: cust.name,
          staffId: 'user_owner',
          staffName: pack.ownerName,
          subtotalPaise: totalGross,
          discountPaise: 0,
          serviceChargePaise: 0,
          taxablePaise,
          cgstPaise,
          sgstPaise,
          igstPaise: 0,
          taxPaise,
          roundOffPaise: 0,
          grandTotalPaise: totalGross,
          paidPaise: totalGross,
          balancePaise: 0,
          paymentSummary: payMode,
          status: 'PAID',
          notes: 'Historical 2-year record',
          isInterState: false,
        });

        historicalLines.push(
          {
            ...baseMeta(),
            createdAt: billTs,
            updatedAt: billTs,
            billId,
            itemId: itemA.id,
            itemName: itemA.name,
            hsnCode: itemA.hsnCode,
            sku: itemA.sku,
            quantity: qtyA,
            unit: itemA.unit,
            unitPricePaise: itemA.salePricePaise,
            mrpPaise: itemA.mrpPaise,
            discountPaise: 0,
            gstRateBps: itemA.gstRateBps,
            taxablePaise: Math.round((amtA * 10000) / (10000 + itemA.gstRateBps)),
            taxPaise: amtA - Math.round((amtA * 10000) / (10000 + itemA.gstRateBps)),
            lineTotalPaise: amtA,
          },
          {
            ...baseMeta(),
            createdAt: billTs,
            updatedAt: billTs,
            billId,
            itemId: itemB.id,
            itemName: itemB.name,
            hsnCode: itemB.hsnCode,
            sku: itemB.sku,
            quantity: qtyB,
            unit: itemB.unit,
            unitPricePaise: itemB.salePricePaise,
            mrpPaise: itemB.mrpPaise,
            discountPaise: 0,
            gstRateBps: itemB.gstRateBps,
            taxablePaise: Math.round((amtB * 10000) / (10000 + itemB.gstRateBps)),
            taxPaise: amtB - Math.round((amtB * 10000) / (10000 + itemB.gstRateBps)),
            lineTotalPaise: amtB,
          }
        );

        historicalPayments.push({
          ...baseMeta(),
          createdAt: billTs,
          updatedAt: billTs,
          billId,
          mode: payMode,
          amountPaise: totalGross,
        });
      }

      if (historicalBills.length > 0) {
        await db.bills.bulkPut(historicalBills);
        await db.bill_lines.bulkPut(historicalLines);
        await db.payments.bulkPut(historicalPayments);
      }

      // Seed 24 months of Money Received (IN) & Money Paid (OUT) history across the past 2 years
      const historicalMoneyTx: T.MoneyTransaction[] = [];
      const inParties = ['Aarav Kulkarni', 'Sneha Deshmukh', 'Counter Collections'];
      const outParties = ['Metro Wholesale Suppliers', 'Apex Packaging & Logistics', 'Store Utilities & Rent'];
      const txModes: T.PaymentMode[] = ['UPI', 'BANK', 'CASH'];
      for (let monthsAgo = 1; monthsAgo <= 24; monthsAgo++) {
        const inDate = new Date(nowDate.getFullYear(), nowDate.getMonth() - monthsAgo, 18, 16, 0, 0).getTime();
        const outDate = new Date(nowDate.getFullYear(), nowDate.getMonth() - monthsAgo, 22, 12, 30, 0).getTime();
        const baseVal = (demoItems[monthsAgo % demoItems.length]?.salePricePaise || 50000) * (2 + (monthsAgo % 4));
        const inAmt = Math.max(150000, baseVal);
        const outAmt = Math.max(100000, Math.round(inAmt * 0.65));

        historicalMoneyTx.push(
          {
            ...baseMeta(),
            createdAt: inDate,
            updatedAt: inDate,
            direction: 'IN',
            partyName: inParties[monthsAgo % inParties.length],
            amountPaise: inAmt,
            paymentMode: txModes[monthsAgo % txModes.length],
            reference: `RCV-${String(25 - monthsAgo).padStart(3, '0')}`,
            note: 'Customer collection / receipt',
            dateMillis: inDate,
          },
          {
            ...baseMeta(),
            createdAt: outDate,
            updatedAt: outDate,
            direction: 'OUT',
            partyName: outParties[monthsAgo % outParties.length],
            amountPaise: outAmt,
            paymentMode: txModes[(monthsAgo + 1) % txModes.length],
            reference: `PAY-${String(25 - monthsAgo).padStart(3, '0')}`,
            note: 'Supplier payout / settlement',
            dateMillis: outDate,
          }
        );
      }
      await db.money_transactions.bulkPut(historicalMoneyTx);

      // Seed 3 business-relevant saved barcodes
      const first = demoItems[0];
      const second = demoItems[1];
      if (first && second) {
        await db.saved_barcodes.bulkPut([
          {
            ...baseMeta(),
            purpose: bizMeta.defaultBarcodePurpose,
            symbology: bizMeta.defaultBarcodePurpose === 'MEMBER_QR_ID' ? 'QR_CODE' : 'CODE_128',
            codeValue: first.barcode,
            title: first.name,
            skuOrTag: first.sku,
            extraLine: `${first.categoryName} · ${first.unit}`,
            pricePaise: first.salePricePaise,
            mrpPaise: first.mrpPaise,
            paperLayout: 'ROLL_50X25MM',
            linkedItemId: first.id,
            showShopName: true,
            showPrice: true,
            showMrp: true,
            showCodeText: true,
            showPurposeBadge: true,
          },
          {
            ...baseMeta(),
            purpose: bizMeta.defaultBarcodePurpose,
            symbology: 'CODE_128',
            codeValue: second.barcode,
            title: second.name,
            skuOrTag: second.sku,
            extraLine: `${second.categoryName} · ${second.unit}`,
            pricePaise: second.salePricePaise,
            mrpPaise: second.mrpPaise,
            paperLayout: 'ROLL_50X25MM',
            linkedItemId: second.id,
            showShopName: true,
            showPrice: true,
            showMrp: true,
            showCodeText: true,
            showPurposeBadge: true,
          },
          {
            ...baseMeta(),
            purpose: 'SHELF_BIN',
            symbology: 'CODE_128',
            codeValue: `SHF-${targetBiz.slice(0, 3)}01`,
            title: pack.shelfBarcodeTitle,
            skuOrTag: 'TAG-01',
            extraLine: pack.shopName,
            pricePaise: 0,
            mrpPaise: 0,
            paperLayout: 'ROLL_40X30MM',
            showShopName: true,
            showPrice: false,
            showMrp: false,
            showCodeText: true,
            showPurposeBadge: true,
          },
        ]);
      }

      // Ensure demo customers & suppliers exist (only add once)
      const custCount = await db.customers.count();
      if (custCount <= 1) {
        await db.customers.bulkPut([
          {
            ...baseMeta(),
            name: 'Aarav Kulkarni',
            phone: '9820112233',
            partyType: 'CUSTOMER',
            gstin: '',
            groupName: 'Regular',
            address: 'MG Road, Pune',
            deliveryAddress: '',
            birthday: '14/08',
            notes: '',
            isStarred: true,
            isRegularTableCustomer: targetBiz === 'RESTAURANT',
            creditBalancePaise: 125000,
            payableBalancePaise: 0,
            loyaltyPoints: 150,
            lastBillAt: ts - 86400000,
          },
          {
            ...baseMeta(),
            name: 'Sneha Deshmukh',
            phone: '9820554433',
            partyType: 'CUSTOMER',
            gstin: '',
            groupName: 'VIP',
            address: 'Kothrud, Pune',
            deliveryAddress: '',
            birthday: '02/11',
            notes: '',
            isStarred: false,
            isRegularTableCustomer: false,
            creditBalancePaise: 42000,
            payableBalancePaise: 0,
            loyaltyPoints: 80,
            lastBillAt: ts - 172800000,
          },
          {
            ...baseMeta(),
            name: 'Deccan Wholesale Traders',
            phone: '9823445566',
            partyType: 'SUPPLIER',
            gstin: '27AABCU9603R1ZM',
            groupName: 'Wholesale',
            address: 'Market Yard, Pune',
            deliveryAddress: '',
            birthday: '',
            notes: 'Net 15 days terms',
            isStarred: true,
            isRegularTableCustomer: false,
            creditBalancePaise: 0,
            payableBalancePaise: 340000,
            loyaltyPoints: 0,
          },
          {
            ...baseMeta(),
            name: 'Sahyadri Distributors',
            phone: '9823778899',
            partyType: 'SUPPLIER',
            gstin: '27AAECS8811K1ZP',
            groupName: 'Distributor',
            address: 'Swargate, Pune',
            deliveryAddress: '',
            birthday: '',
            notes: 'Weekly supply',
            isStarred: false,
            isRegularTableCustomer: false,
            creditBalancePaise: 0,
            payableBalancePaise: 85000,
            loyaltyPoints: 0,
          },
        ]);
      }

      // Seed matching industry hub records
      if (targetBiz === 'RESTAURANT' && (await db.dining_tables.count()) === 0) {
        const hall = { ...baseMeta(), name: 'Main Hall', sortOrder: 1 };
        await db.dining_areas.put(hall);
        await db.dining_tables.bulkPut([
          { ...baseMeta(), areaId: hall.id, name: 'T1', capacity: 4, status: 'FREE' },
          { ...baseMeta(), areaId: hall.id, name: 'T2', capacity: 4, status: 'FREE' },
          { ...baseMeta(), areaId: hall.id, name: 'T3', capacity: 6, status: 'FREE' },
          { ...baseMeta(), areaId: hall.id, name: 'T4', capacity: 2, status: 'FREE' },
        ]);
      } else if (targetBiz === 'GENERAL_STORE' && (await db.gs_batches.count()) === 0) {
        await db.gs_batches.bulkPut([
          { ...baseMeta(), itemName: 'India Gate Basmati Rice 1 kg', batchCode: 'BTH-2601', unit: 'pkt', expiryMillis: ts + 120 * 86400000, mrpPaise: 16500, retailPaise: 14500, wholesalePaise: 13200, barcode: '8901234567890', stockQty: 42 },
          { ...baseMeta(), itemName: 'Amul Salted Butter 100 g', batchCode: 'BTH-2602', unit: 'pkt', expiryMillis: ts + 5 * 86400000, mrpPaise: 6000, retailPaise: 6000, wholesalePaise: 5400, barcode: 'PRD-20260009', stockQty: 5 },
        ]);
      } else if (targetBiz === 'BAKERY_SWEETS' && (await db.bakery_custom_orders.count()) === 0) {
        await db.bakery_custom_orders.add({
          ...baseMeta(),
          customerName: 'Aarav Kulkarni',
          customerPhone: '9820112233',
          pickupMillis: ts + 86400000,
          flavour: 'Belgian Chocolate Truffle',
          weightLabel: '1 kg',
          layers: 2,
          isEggless: true,
          messageOnCake: 'Happy Birthday!',
          totalPaise: 110000,
          advancePaise: 50000,
          balancePaise: 60000,
          status: 'BOOKED',
        });
      } else if (targetBiz === 'SALON_SPA' && (await db.salon_appointments.count()) === 0) {
        await db.salon_appointments.add({
          ...baseMeta(),
          customerName: 'Sneha Deshmukh',
          customerPhone: '9820554433',
          serviceName: 'Keratin Hair Spa Treatment',
          stylistName: 'Riya Sharma',
          scheduledMillis: ts + 3600000,
          pricePaise: 180000,
          status: 'BOOKED',
        });
      } else if (targetBiz === 'ELECTRONICS_MOBILE' && (await db.elec_serials.count()) === 0) {
        await db.elec_serials.bulkPut([
          { ...baseMeta(), productId: '', productName: 'Samsung Galaxy A55 5G', imeiOrSerial: '358240051111110', status: 'IN_STOCK', warrantyMonths: 12 },
          { ...baseMeta(), productId: '', productName: 'Redmi Note 14 Pro 5G', imeiOrSerial: '864920042222221', status: 'IN_STOCK', warrantyMonths: 12 },
        ]);
      } else if (targetBiz === 'GYM_FITNESS' && (await db.gym_plans.count()) === 0) {
        await db.gym_plans.bulkPut([
          { ...baseMeta(), name: 'Monthly Unlimited', durationDays: 30, pricePaise: 150000, registrationFeePaise: 0, facilities: 'Cardio + Weights', includesPt: false, maxDiscountPercent: 10, isActive: true },
          { ...baseMeta(), name: 'Quarterly Transformation', durationDays: 90, pricePaise: 399900, registrationFeePaise: 0, facilities: 'Full Gym + Steam', includesPt: false, maxDiscountPercent: 15, isActive: true },
        ]);
      } else if (targetBiz === 'JEWELLERY' && (await db.jewel_items.count()) === 0) {
        await db.jewel_items.bulkPut([
          { ...baseMeta(), name: '22K Gold Classic Band Ring', sku: 'JWL-001', barcode: 'JWL-7001001', metalType: 'GOLD', purity: '22K', grossWeightMg: 4200, stoneWeightMg: 0, netWeightMg: 4200, stoneDetails: '', stoneChargePaise: 0, makingChargeType: 'PERCENT', makingChargeValue: 12, wastagePercent: 3, huid: 'AB12CD', isHallmarked: true, purchaseCostPaise: 2980000, status: 'IN_STOCK' },
          { ...baseMeta(), name: '22K Gold Temple Necklace', sku: 'JWL-002', barcode: 'JWL-7001002', metalType: 'GOLD', purity: '22K', grossWeightMg: 19200, stoneWeightMg: 700, netWeightMg: 18500, stoneDetails: 'Ruby', stoneChargePaise: 45000, makingChargeType: 'PERCENT', makingChargeValue: 14, wastagePercent: 3, huid: 'XY98ZT', isHallmarked: true, purchaseCostPaise: 13200000, status: 'IN_STOCK' },
        ]);
      } else if (targetBiz === 'BOOKS_STATIONERY' && (await db.book_products.count()) === 0) {
        await db.book_products.bulkPut([
          { ...baseMeta(), title: 'NCERT Mathematics Class 10', productType: 'BOOK', isbn: '9788174506344', author: 'NCERT', publisher: 'NCERT', edition: '2026', language: 'English', subject: 'Maths', classGrade: '10', board: 'CBSE', schoolName: '', academicYear: '2026-27', medium: 'English', purchasePaise: 13200, retailPaise: 16500, wholesalePaise: 14500, gstRateBps: 0, stockQty: 45, lowStockAlert: 10 },
          { ...baseMeta(), title: 'Classmate 200pg Spiral Notebook', productType: 'NOTEBOOK', isbn: '', author: '', publisher: 'ITC', edition: '', language: 'English', subject: '', classGrade: '', board: '', schoolName: '', academicYear: '2026-27', medium: 'English', purchasePaise: 6200, retailPaise: 8500, wholesalePaise: 7200, gstRateBps: 1200, stockQty: 80, lowStockAlert: 15 },
        ]);
      } else if (targetBiz === 'FOOTWEAR' && (await db.fw_products.count()) === 0) {
        const p1 = { ...baseMeta(), brand: 'Nike', model: 'Air Runner', sku: 'FTW-001', category: 'Sports', gender: 'Unisex' as const, material: 'Mesh', purchasePaise: 245000, mrpPaise: 399900, salePaise: 349900, gstRateBps: 1200 };
        await db.fw_products.add(p1);
        await db.fw_variants.bulkPut([
          { ...baseMeta(), productId: p1.id, sizeSystem: 'UK', sizeLabel: '7.5', colour: 'Black', barcode: 'VAR-9001001', stockQty: 6, lowStockAlert: 2 },
          { ...baseMeta(), productId: p1.id, sizeSystem: 'UK', sizeLabel: '8', colour: 'White', barcode: 'VAR-9001002', stockQty: 8, lowStockAlert: 2 },
        ]);
      }
    }
  );
}
