import type { Item, StockMovementType } from '../db/types';
import type { BarcodePurpose } from './barcode';

export type StockAdjustMode = 'ADD' | 'DEDUCT' | 'SET';

const STOCKABLE_BARCODE_PURPOSES = new Set<string>([
  'PRODUCT_ITEM',
  'BATCH_EXPIRY',
  'SIZE_COLOUR_TAG',
  'SIZE_COLOUR_VARIANT',
  'JEWELLERY_PIECE',
  'JEWELLERY_TAG',
]);

/**
 * Stockable barcode purposes auto-create an Inventory item on save
 * and default the "Add copies to inventory" toggle ON during printing.
 * Non-stockable purposes (MEMBER_QR_ID, SHELF_BIN / SHELF_BIN_LABEL, CUSTOM)
 * never auto-create items and default the toggle OFF.
 */
export function isStockableBarcodePurpose(purpose: BarcodePurpose | string): boolean {
  return STOCKABLE_BARCODE_PURPOSES.has(purpose);
}

export function isLowStockItem(item: Pick<Item, 'lowStockAlert' | 'stockQuantity' | 'isAvailable'>): boolean {
  return item.isAvailable && item.lowStockAlert > 0 && item.stockQuantity <= item.lowStockAlert;
}

export function isOutOfStockItem(item: Pick<Item, 'stockQuantity' | 'isAvailable'>): boolean {
  return item.isAvailable && item.stockQuantity <= 0;
}

export function computeItemStockValuePaise(
  item: Pick<Item, 'stockQuantity' | 'costPricePaise' | 'salePricePaise'>
): number {
  const qty = Math.max(0, item.stockQuantity);
  const unitVal = item.costPricePaise > 0 ? item.costPricePaise : item.salePricePaise;
  return Math.round(qty * unitVal);
}

export function computeStockAdjustment(
  currentQty: number,
  mode: StockAdjustMode,
  rawQty: number,
  customNote?: string
): {
  nextQty: number;
  delta: number;
  movementType: StockMovementType;
  note: string;
} {
  const safeCurrent = Number.isFinite(currentQty) ? currentQty : 0;
  const safeInput = Number.isFinite(rawQty) ? Math.max(0, rawQty) : 0;

  if (mode === 'ADD') {
    const nextQty = Number((safeCurrent + safeInput).toFixed(3));
    return {
      nextQty,
      delta: Number((nextQty - safeCurrent).toFixed(3)),
      movementType: 'ADJUST_ADD',
      note: customNote?.trim() || `Added ${safeInput}`,
    };
  }

  if (mode === 'DEDUCT') {
    const nextQty = Number(Math.max(0, safeCurrent - safeInput).toFixed(3));
    return {
      nextQty,
      delta: Number((nextQty - safeCurrent).toFixed(3)),
      movementType: 'ADJUST_REMOVE',
      note: customNote?.trim() || `Deducted ${safeInput}`,
    };
  }

  // SET EXACT
  const nextQty = Number(safeInput.toFixed(3));
  return {
    nextQty,
    delta: Number((nextQty - safeCurrent).toFixed(3)),
    movementType: 'STOCK_COUNT',
    note: customNote?.trim() || `Set count from ${safeCurrent} to ${nextQty}`,
  };
}
