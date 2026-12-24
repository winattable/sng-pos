/**
 * Jewellery pricing calculator (PRD v9 section 6.2).
 * Weights are integer milligrams. Money is integer paise. GST is basis points.
 */

export interface JewelleryCalcInput {
  grossWeightMg: number;
  stoneWeightMg: number;
  ratePerGramPaise: number;
  wastagePercent: number;
  makingChargeType: 'PERCENT' | 'PER_GRAM' | 'FIXED';
  makingChargeValue: number;
  stoneChargePaise: number;
  additionalChargePaise: number;
  gstRateBps: number;
}

export interface JewelleryCalcResult {
  netWeightMg: number;
  metalValue: number;
  wastage: number;
  makingCharge: number;
  taxable: number;
  gst: number;
  total: number;
}

const toInt = (n: number): number => (Number.isFinite(n) ? Math.trunc(n) : 0);

export function computeJewelleryBreakdown(input: JewelleryCalcInput): JewelleryCalcResult {
  const grossWeightMg = Math.max(0, toInt(input.grossWeightMg));
  const stoneWeightMg = Math.max(0, toInt(input.stoneWeightMg));
  const netWeightMg = Math.max(0, grossWeightMg - stoneWeightMg);
  const rate = Math.max(0, toInt(input.ratePerGramPaise));

  // BigInt keeps the weight x rate product exact for large bars.
  const metalValue = Number((BigInt(netWeightMg) * BigInt(rate)) / 1000n);

  const wastagePercent = Math.max(0, toInt(input.wastagePercent));
  const wastage = Number((BigInt(metalValue) * BigInt(wastagePercent)) / 100n);

  const makingValue = Math.max(0, toInt(input.makingChargeValue));
  let makingCharge = 0;
  if (input.makingChargeType === 'FIXED') {
    makingCharge = makingValue;
  } else if (input.makingChargeType === 'PER_GRAM') {
    makingCharge = Number((BigInt(netWeightMg) * BigInt(makingValue)) / 1000n);
  } else {
    makingCharge = Number((BigInt(metalValue) * BigInt(makingValue)) / 100n);
  }

  const stoneCharge = Math.max(0, toInt(input.stoneChargePaise));
  const additional = Math.max(0, toInt(input.additionalChargePaise));
  const taxable = Math.max(0, metalValue + wastage + makingCharge + stoneCharge + additional);
  const gstBps = Math.max(0, toInt(input.gstRateBps));
  const gst = Number((BigInt(taxable) * BigInt(gstBps)) / 10000n);

  return {
    netWeightMg,
    metalValue,
    wastage,
    makingCharge,
    taxable,
    gst,
    total: taxable + gst,
  };
}

/** Convert a decimal gram string like "4.525" to integer milligrams (4525). */
export function gramsInputToMg(input: string | number): number {
  const n = typeof input === 'number' ? input : parseFloat(input || '0');
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 1000);
}

export function formatMg(mg: number): string {
  return `${(mg / 1000).toFixed(3)} g`;
}
