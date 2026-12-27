import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, baseMeta, ensureInitialized } from '../../db/database';
import {
  addStockFromBarcodePrint,
  adjustItemStock,
  completeBill,
  ensureItemForBarcode,
  loadDemoSample,
  voidBill,
} from '../../db/repositories';
import {
  computeItemStockValuePaise,
  isLowStockItem,
  isStockableBarcodePurpose,
} from '../inventory';
import type { Item } from '../../db/types';

async function seedTestItem(overrides: Partial<Item> = {}): Promise<Item> {
  const item: Item = {
    ...baseMeta(),
    name: 'Test Basmati Rice',
    categoryId: '',
    categoryName: 'Groceries',
    salePricePaise: 15000,
    mrpPaise: 16000,
    costPricePaise: 12000,
    priceIncludesGst: true,
    gstRateBps: 500,
    hsnCode: '1006',
    sku: 'TEST-01',
    barcode: 'PRD-100001',
    unit: 'pkt',
    stockQuantity: 20,
    lowStockAlert: 5,
    dietaryType: 'VEG',
    isFavourite: false,
    isAvailable: true,
    ...overrides,
  };
  await db.items.add(item);
  return item;
}

describe('SNG POS Inventory & Auto Stock Deduction', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await ensureInitialized();
  });

  it('1. Completing a bill deducts the exact sold qty and writes a SALE movement', async () => {
    const item = await seedTestItem({ stockQuantity: 20 });

    const bill = await completeBill({
      customerId: 'customer_cash_sale',
      staffId: 'user_owner',
      lines: [
        {
          itemId: item.id,
          itemName: item.name,
          quantity: 3,
          unit: item.unit,
          unitPricePaise: item.salePricePaise,
          mrpPaise: item.mrpPaise,
          discountPaise: 0,
          gstRateBps: item.gstRateBps,
          priceIncludesGst: true,
        },
      ],
      billDiscountPaise: 0,
      isInterState: false,
      payments: [{ mode: 'CASH', amountPaise: 45000 }],
    });

    const updated = await db.items.get(item.id);
    expect(updated?.stockQuantity).toBe(17);

    const moves = await db.stock_movements.where('itemId').equals(item.id).toArray();
    expect(moves).toHaveLength(1);
    expect(moves[0].movementType).toBe('SALE');
    expect(moves[0].quantityDelta).toBe(-3);
    expect(moves[0].balanceAfter).toBe(17);
    expect(moves[0].referenceId).toBe(bill.billNumber);
  });

  it('2. Cancelling a bill restores the exact qty and writes a CANCEL movement', async () => {
    const item = await seedTestItem({ stockQuantity: 15 });

    const bill = await completeBill({
      customerId: 'customer_cash_sale',
      staffId: 'user_owner',
      lines: [
        {
          itemId: item.id,
          itemName: item.name,
          quantity: 4,
          unit: item.unit,
          unitPricePaise: item.salePricePaise,
          mrpPaise: item.mrpPaise,
          discountPaise: 0,
          gstRateBps: item.gstRateBps,
          priceIncludesGst: true,
        },
      ],
      billDiscountPaise: 0,
      isInterState: false,
      payments: [{ mode: 'CASH', amountPaise: 60000 }],
    });

    expect((await db.items.get(item.id))?.stockQuantity).toBe(11);

    await voidBill(bill.id, 'Customer cancelled', true, 'user_owner');

    expect((await db.items.get(item.id))?.stockQuantity).toBe(15);
    const moves = await db.stock_movements.where('itemId').equals(item.id).toArray();
    const cancelMove = moves.find((m) => m.movementType === 'CANCEL');
    expect(cancelMove).toBeDefined();
    expect(cancelMove?.quantityDelta).toBe(4);
    expect(cancelMove?.balanceAfter).toBe(15);
  });

  it('3. Setting exact stock (= Set Exact) updates stockQuantity and records signed delta in STOCK_COUNT', async () => {
    const item = await seedTestItem({ stockQuantity: 18 });

    const res = await adjustItemStock({
      itemId: item.id,
      mode: 'SET',
      quantity: 25,
    });

    expect(res.nextQty).toBe(25);
    expect(res.delta).toBe(7);
    expect((await db.items.get(item.id))?.stockQuantity).toBe(25);

    const moves = await db.stock_movements.where('itemId').equals(item.id).toArray();
    expect(moves).toHaveLength(1);
    expect(moves[0].movementType).toBe('STOCK_COUNT');
    expect(moves[0].quantityDelta).toBe(7);
    expect(moves[0].balanceAfter).toBe(25);
    expect(moves[0].reason).toBe('Set count from 18 to 25');
  });

  it('4. Low-stock filter returns items where lowStockAlert > 0 && stockQuantity <= lowStockAlert', () => {
    const items = [
      { isAvailable: true, lowStockAlert: 5, stockQuantity: 5, costPricePaise: 1000, salePricePaise: 1500 },
      { isAvailable: true, lowStockAlert: 5, stockQuantity: 2, costPricePaise: 0, salePricePaise: 2000 },
      { isAvailable: true, lowStockAlert: 5, stockQuantity: 8, costPricePaise: 1000, salePricePaise: 1500 },
      { isAvailable: true, lowStockAlert: 0, stockQuantity: 0, costPricePaise: 1000, salePricePaise: 1500 },
      { isAvailable: false, lowStockAlert: 5, stockQuantity: 1, costPricePaise: 1000, salePricePaise: 1500 },
    ];

    const low = items.filter((i) => isLowStockItem(i));
    expect(low).toHaveLength(2);
    expect(computeItemStockValuePaise(items[0])).toBe(5000);
    expect(computeItemStockValuePaise(items[1])).toBe(4000); // falls back to salePricePaise
  });

  it('5. Demo catalog loads business-specific items for each business type without leaking General Store items', async () => {
    await loadDemoSample('JEWELLERY');
    const jewelCatalog = await db.items.toArray();
    expect(jewelCatalog.some((i) => i.name.includes('22K Gold'))).toBe(true);
    expect(jewelCatalog.some((i) => i.name.includes('Basmati Rice'))).toBe(false);

    await loadDemoSample('RESTAURANT');
    const restCatalog = await db.items.toArray();
    expect(restCatalog.some((i) => i.name.includes('Masala Dosa'))).toBe(true);
    expect(restCatalog.some((i) => i.name.includes('22K Gold'))).toBe(false);
  });

  it('6. Barcode-to-Inventory: creating a stockable "Blue Shirt" barcode creates 1 item with 0 stock & links it', async () => {
    expect(isStockableBarcodePurpose('PRODUCT_ITEM')).toBe(true);
    expect(isStockableBarcodePurpose('BATCH_EXPIRY')).toBe(true);
    expect(isStockableBarcodePurpose('SIZE_COLOUR_TAG')).toBe(true);
    expect(isStockableBarcodePurpose('JEWELLERY_PIECE')).toBe(true);

    const ensured = await ensureItemForBarcode({
      name: 'Blue Shirt',
      barcode: 'PRD-BLUE-001',
      pricePaise: 79900,
      mrpPaise: 99900,
      skuOrTag: 'SHIRT-BLU-L',
    });

    expect(ensured.created).toBe(true);
    expect(ensured.item.name).toBe('Blue Shirt');
    expect(ensured.item.categoryName).toBe('General');
    expect(ensured.item.stockQuantity).toBe(0);
    expect(ensured.item.barcode).toBe('PRD-BLUE-001');
    expect(ensured.item.sku).toBe('SHIRT-BLU-L');

    // Re-calling with same barcode links existing item without creating a duplicate
    const second = await ensureItemForBarcode({
      name: 'Blue Shirt',
      barcode: 'PRD-BLUE-001',
      pricePaise: 79900,
    });
    expect(second.created).toBe(false);
    expect(second.item.id).toBe(ensured.item.id);
    expect((await db.items.toArray()).filter((i) => i.barcode === 'PRD-BLUE-001')).toHaveLength(1);
  });

  it('7. Barcode-to-Inventory: printing 100 then 50 copies accumulates on the same item to 150 with BARCODE_PRINT movements', async () => {
    const savedBc = {
      ...baseMeta(),
      purpose: 'PRODUCT_ITEM' as const,
      symbology: 'CODE_128' as const,
      codeValue: 'PRD-BLUE-100',
      title: 'Blue Shirt',
      skuOrTag: 'BLU-100',
      extraLine: '',
      pricePaise: 79900,
      mrpPaise: 99900,
      paperLayout: 'ROLL_50X25MM' as const,
      showShopName: true,
      showPrice: true,
      showMrp: true,
      showCodeText: true,
      showPurposeBadge: true,
    };
    await db.saved_barcodes.add(savedBc);

    // First print: 100 copies
    const first = await addStockFromBarcodePrint({
      savedBarcodeId: savedBc.id,
      name: savedBc.title,
      barcode: savedBc.codeValue,
      pricePaise: savedBc.pricePaise,
      mrpPaise: savedBc.mrpPaise,
      skuOrTag: savedBc.skuOrTag,
      printedCopies: 100,
    });

    expect(first.item.stockQuantity).toBe(100);
    const updatedBc = await db.saved_barcodes.get(savedBc.id);
    expect(updatedBc?.linkedItemId).toBe(first.item.id);

    // Second print: 50 more copies
    const second = await addStockFromBarcodePrint({
      savedBarcodeId: savedBc.id,
      linkedItemId: updatedBc?.linkedItemId,
      name: savedBc.title,
      barcode: savedBc.codeValue,
      pricePaise: savedBc.pricePaise,
      printedCopies: 50,
    });

    expect(second.item.id).toBe(first.item.id);
    expect(second.item.stockQuantity).toBe(150);
    expect((await db.items.toArray()).filter((i) => i.barcode === 'PRD-BLUE-100')).toHaveLength(1);

    const moves = (await db.stock_movements.where('itemId').equals(first.item.id).toArray()).sort(
      (a, b) => a.balanceAfter - b.balanceAfter
    );
    expect(moves).toHaveLength(2);
    expect(moves[0].movementType).toBe('BARCODE_PRINT');
    expect(moves[0].quantityDelta).toBe(100);
    expect(moves[0].reason).toBe('Printed 100 barcode labels');
    expect(moves[1].movementType).toBe('BARCODE_PRINT');
    expect(moves[1].quantityDelta).toBe(50);
    expect(moves[1].reason).toBe('Printed 50 barcode labels');
  });

  it('8. Barcode-to-Inventory: non-stockable purposes default OFF and never auto-create', () => {
    expect(isStockableBarcodePurpose('MEMBER_QR_ID')).toBe(false);
    expect(isStockableBarcodePurpose('SHELF_BIN')).toBe(false);
    expect(isStockableBarcodePurpose('SHELF_BIN_LABEL')).toBe(false);
    expect(isStockableBarcodePurpose('CUSTOM')).toBe(false);
  });

  it('9. Loyalty Points: redeeming coins deducts bill amount and earns new points on net paid total', async () => {
    await db.shops.update('shop_default', {
      loyaltyEnabled: true,
      loyaltyEarnPaisePerPoint: 10000, // ₹100 = 1 pt
      loyaltyRedeemPaisePerPoint: 100, // 1 pt = ₹1
      loyaltyMinBillPaise: 10000,
    });

    const cust = {
      ...baseMeta(),
      name: 'Aarav Kulkarni',
      phone: '9820112233',
      partyType: 'CUSTOMER' as const,
      gstin: '',
      groupName: 'Regular',
      address: '',
      deliveryAddress: '',
      birthday: '',
      notes: '',
      isStarred: false,
      isRegularTableCustomer: false,
      creditBalancePaise: 0,
      payableBalancePaise: 0,
      loyaltyPoints: 150,
    };
    await db.customers.add(cust);
    const item = await seedTestItem({ name: 'Blue Shirt', salePricePaise: 79900, stockQuantity: 10 });

    // Redeem 50 pts (-₹50) on ₹799 bill -> net ₹749 -> earns floor(749/100) = 7 pts -> 150 - 50 + 7 = 107 pts
    const bill = await completeBill({
      customerId: cust.id,
      staffId: 'user_owner',
      lines: [
        {
          itemId: item.id,
          itemName: item.name,
          quantity: 1,
          unit: 'pcs',
          unitPricePaise: 79900,
          mrpPaise: 99900,
          discountPaise: 0,
          gstRateBps: 500,
          priceIncludesGst: true,
        },
      ],
      billDiscountPaise: 5000, // 50 pts × ₹1
      redeemPoints: 50,
      isInterState: false,
      payments: [{ mode: 'UPI', amountPaise: 74900 }],
    });

    expect(bill.grandTotalPaise).toBe(74900);
    const updatedCust = await db.customers.get(cust.id);
    expect(updatedCust?.loyaltyPoints).toBe(107);
  });
});
