import { db, DEFAULT_SHOP_ID, baseMeta } from './database';
import type * as T from './types';
import { formatBillNumber } from '../domain/billNumber';
import { calculateLineTax, computeRoundOff } from '../domain/gst';
import { getBusinessTypeMeta } from '../domain/businessTypes';
import { newId, nowMs, todayDateKey } from '../domain/money';
import { generateCodeForPurpose } from '../domain/barcode';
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
 * Explicit opt-in Demo Sample Loader (triggered by Demo Login or Settings -> Diagnostics/Setup).
 * Seeds a rich 12-item catalog across 4 categories, 3 saved barcodes, 2 customers, and 2 suppliers.
 */
export async function loadDemoSample(): Promise<void> {
  const ts = nowMs();
  const existingItems = await db.items.count();
  if (existingItems >= 10) return;

  await db.transaction(
    'rw',
    [db.shops, db.categories, db.items, db.customers, db.saved_barcodes, db.dining_areas, db.dining_tables],
    async () => {
      const shop = await db.shops.get(DEFAULT_SHOP_ID);
      if (shop && !shop.onboardingCompleted) {
        await db.shops.update(DEFAULT_SHOP_ID, {
          name: shop.name || 'SNG Demo Mart',
          businessType: shop.businessType || 'GENERAL_STORE',
          ownerName: 'Demo Owner',
          phone: '9820012345',
          address: 'MG Road, Pune 411001',
          upiId: 'sngdemo@upi',
          gstin: '27AABCS1429B1ZB',
          onboardingCompleted: true,
          updatedAt: ts,
        });
      }

      const catGroc = { ...baseMeta(), name: 'Groceries', sortOrder: 1, isActive: true };
      const catBev = { ...baseMeta(), name: 'Beverages', sortOrder: 2, isActive: true };
      const catDairy = { ...baseMeta(), name: 'Dairy & Bakery', sortOrder: 3, isActive: true };
      const catCare = { ...baseMeta(), name: 'Personal Care', sortOrder: 4, isActive: true };
      await db.categories.bulkPut([catGroc, catBev, catDairy, catCare]);

      const demoItems: T.Item[] = [
        {
          ...baseMeta(),
          name: 'India Gate Basmati Rice 1 kg',
          categoryId: catGroc.id,
          categoryName: catGroc.name,
          salePricePaise: 14500,
          mrpPaise: 16500,
          costPricePaise: 11800,
          priceIncludesGst: true,
          gstRateBps: 500,
          hsnCode: '1006',
          sku: 'GRC-001',
          barcode: '8901234567890',
          unit: 'pkt',
          stockQuantity: 42,
          lowStockAlert: 10,
          dietaryType: 'VEG',
          isFavourite: true,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Aashirvaad Whole Wheat Atta 5 kg',
          categoryId: catGroc.id,
          categoryName: catGroc.name,
          salePricePaise: 24500,
          mrpPaise: 27000,
          costPricePaise: 21000,
          priceIncludesGst: true,
          gstRateBps: 500,
          hsnCode: '1101',
          sku: 'GRC-002',
          barcode: 'PRD-20260002',
          unit: 'bag',
          stockQuantity: 28,
          lowStockAlert: 8,
          dietaryType: 'VEG',
          isFavourite: true,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Fortune Sunflower Oil 1 L',
          categoryId: catGroc.id,
          categoryName: catGroc.name,
          salePricePaise: 13800,
          mrpPaise: 15500,
          costPricePaise: 11900,
          priceIncludesGst: true,
          gstRateBps: 500,
          hsnCode: '1512',
          sku: 'GRC-003',
          barcode: 'PRD-20260003',
          unit: 'pkt',
          stockQuantity: 35,
          lowStockAlert: 10,
          dietaryType: 'VEG',
          isFavourite: false,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Tata Salt Iodized 1 kg',
          categoryId: catGroc.id,
          categoryName: catGroc.name,
          salePricePaise: 2800,
          mrpPaise: 2800,
          costPricePaise: 2200,
          priceIncludesGst: true,
          gstRateBps: 0,
          hsnCode: '2501',
          sku: 'GRC-004',
          barcode: 'PRD-20260004',
          unit: 'pkt',
          stockQuantity: 60,
          lowStockAlert: 15,
          dietaryType: 'VEG',
          isFavourite: false,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Madras Filter Coffee 250 g',
          categoryId: catBev.id,
          categoryName: catBev.name,
          salePricePaise: 19500,
          mrpPaise: 21000,
          costPricePaise: 15000,
          priceIncludesGst: true,
          gstRateBps: 500,
          hsnCode: '0901',
          sku: 'BEV-001',
          barcode: generateCodeForPurpose('PRODUCT_ITEM', 'EAN_13'),
          unit: 'pkt',
          stockQuantity: 4,
          lowStockAlert: 8,
          dietaryType: 'VEG',
          isFavourite: true,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Red Label Masala Tea 500 g',
          categoryId: catBev.id,
          categoryName: catBev.name,
          salePricePaise: 26500,
          mrpPaise: 28500,
          costPricePaise: 22500,
          priceIncludesGst: true,
          gstRateBps: 500,
          hsnCode: '0902',
          sku: 'BEV-002',
          barcode: 'PRD-20260006',
          unit: 'pkt',
          stockQuantity: 22,
          lowStockAlert: 6,
          dietaryType: 'VEG',
          isFavourite: true,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Real Mixed Fruit Juice 1 L',
          categoryId: catBev.id,
          categoryName: catBev.name,
          salePricePaise: 12000,
          mrpPaise: 13000,
          costPricePaise: 9600,
          priceIncludesGst: true,
          gstRateBps: 1200,
          hsnCode: '2009',
          sku: 'BEV-003',
          barcode: 'PRD-20260007',
          unit: 'pkt',
          stockQuantity: 18,
          lowStockAlert: 6,
          dietaryType: 'VEG',
          isFavourite: false,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Amul Taaza Toned Milk 1 L',
          categoryId: catDairy.id,
          categoryName: catDairy.name,
          salePricePaise: 7400,
          mrpPaise: 7400,
          costPricePaise: 6600,
          priceIncludesGst: true,
          gstRateBps: 0,
          hsnCode: '0401',
          sku: 'DRY-001',
          barcode: 'PRD-20260008',
          unit: 'pkt',
          stockQuantity: 30,
          lowStockAlert: 10,
          dietaryType: 'VEG',
          isFavourite: true,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Amul Salted Butter 100 g',
          categoryId: catDairy.id,
          categoryName: catDairy.name,
          salePricePaise: 6000,
          mrpPaise: 6000,
          costPricePaise: 5100,
          priceIncludesGst: true,
          gstRateBps: 1200,
          hsnCode: '0405',
          sku: 'DRY-002',
          barcode: 'PRD-20260009',
          unit: 'pkt',
          stockQuantity: 5,
          lowStockAlert: 8,
          dietaryType: 'VEG',
          isFavourite: false,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Britannia Whole Wheat Bread',
          categoryId: catDairy.id,
          categoryName: catDairy.name,
          salePricePaise: 5000,
          mrpPaise: 5000,
          costPricePaise: 4000,
          priceIncludesGst: true,
          gstRateBps: 0,
          hsnCode: '1905',
          sku: 'DRY-003',
          barcode: 'PRD-20260010',
          unit: 'pkt',
          stockQuantity: 14,
          lowStockAlert: 5,
          dietaryType: 'VEG',
          isFavourite: false,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Dove Cream Beauty Bar (3 Pack)',
          categoryId: catCare.id,
          categoryName: catCare.name,
          salePricePaise: 18500,
          mrpPaise: 19900,
          costPricePaise: 14800,
          priceIncludesGst: true,
          gstRateBps: 1800,
          hsnCode: '3401',
          sku: 'PCR-001',
          barcode: 'PRD-20260011',
          unit: 'pkt',
          stockQuantity: 16,
          lowStockAlert: 5,
          dietaryType: 'NONE',
          isFavourite: false,
          isAvailable: true,
        },
        {
          ...baseMeta(),
          name: 'Colgate Strong Teeth 200 g',
          categoryId: catCare.id,
          categoryName: catCare.name,
          salePricePaise: 12500,
          mrpPaise: 13500,
          costPricePaise: 9900,
          priceIncludesGst: true,
          gstRateBps: 1800,
          hsnCode: '3306',
          sku: 'PCR-002',
          barcode: 'PRD-20260012',
          unit: 'pcs',
          stockQuantity: 24,
          lowStockAlert: 6,
          dietaryType: 'NONE',
          isFavourite: false,
          isAvailable: true,
        },
      ];

      await db.items.bulkPut(demoItems);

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
          isRegularTableCustomer: false,
          creditBalancePaise: 125000,
          payableBalancePaise: 0,
          loyaltyPoints: 45,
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
          loyaltyPoints: 18,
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
          name: 'Sahyadri Dairy Distributors',
          phone: '9823778899',
          partyType: 'SUPPLIER',
          gstin: '27AAECS8811K1ZP',
          groupName: 'Dairy',
          address: 'Swargate, Pune',
          deliveryAddress: '',
          birthday: '',
          notes: 'Daily morning delivery',
          isStarred: false,
          isRegularTableCustomer: false,
          creditBalancePaise: 0,
          payableBalancePaise: 85000,
          loyaltyPoints: 0,
        },
      ]);

      await db.saved_barcodes.bulkPut([
        {
          ...baseMeta(),
          purpose: 'PRODUCT_ITEM',
          symbology: 'EAN_13',
          codeValue: demoItems[0].barcode,
          title: demoItems[0].name,
          skuOrTag: demoItems[0].sku,
          extraLine: '1 kg pack',
          pricePaise: demoItems[0].salePricePaise,
          mrpPaise: demoItems[0].mrpPaise,
          paperLayout: 'ROLL_50X25MM',
          linkedItemId: demoItems[0].id,
          showShopName: true,
          showPrice: true,
          showMrp: true,
          showCodeText: true,
          showPurposeBadge: true,
        },
        {
          ...baseMeta(),
          purpose: 'PRODUCT_ITEM',
          symbology: 'CODE_128',
          codeValue: demoItems[1].barcode,
          title: demoItems[1].name,
          skuOrTag: demoItems[1].sku,
          extraLine: '5 kg bag',
          pricePaise: demoItems[1].salePricePaise,
          mrpPaise: demoItems[1].mrpPaise,
          paperLayout: 'ROLL_50X25MM',
          linkedItemId: demoItems[1].id,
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
          codeValue: 'SHF-AISLE02',
          title: 'Aisle 2 · Tea & Coffee',
          skuOrTag: 'RACK-B',
          extraLine: 'Beverages Section',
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

      const hall = { ...baseMeta(), name: 'Main Hall', sortOrder: 1 };
      await db.dining_areas.put(hall);
      await db.dining_tables.bulkPut([
        { ...baseMeta(), areaId: hall.id, name: 'T1', capacity: 4, status: 'FREE' },
        { ...baseMeta(), areaId: hall.id, name: 'T2', capacity: 4, status: 'FREE' },
        { ...baseMeta(), areaId: hall.id, name: 'T3', capacity: 6, status: 'FREE' },
      ]);
    }
  );
}
