/**
 * Exact integer Jewellery Pricing Calculator (PRD v11 §6.6).
 * Weights: integer milligrams (1 g = 1,000 mg).
 * Money: integer paise (1 INR = 100 paise).
 * GST: integer basis points (300 bps = 3%).
 * Uses BigInt for intermediate multiplications to guarantee zero overflow/float drift.
 */

export type MakingChargeType = 'FIXED' | 'PER_GRAM' | 'PERCENT';

export interface JewelleryCalcInput {
  grossWeightMg: number;
  stoneWeightMg: number;
  ratePerGramPaise: number;
  wastagePercent: number;
  makingChargeType: MakingChargeType;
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
  metalValuePaise: number;
  wastagePaise: number;
  makingChargePaise: number;
  taxablePaise: number;
  gstPaise: number;
  totalPaise: number;
}

const toInt = (n: number): number => (Number.isFinite(n) ? Math.trunc(n) : 0);

export function calculateJewelleryPrice(input: JewelleryCalcInput): JewelleryCalcResult {
  const grossWeightMg = Math.max(0, toInt(input.grossWeightMg));
  const stoneWeightMg = Math.max(0, toInt(input.stoneWeightMg));
  const netWeightMg = Math.max(0, grossWeightMg - stoneWeightMg);
  const ratePerGram = Math.max(0, toInt(input.ratePerGramPaise));

  const metalValue = Number((BigInt(netWeightMg) * BigInt(ratePerGram)) / 1000n);
  const wastagePct = Math.max(0, toInt(input.wastagePercent));
  const wastage = Number((BigInt(metalValue) * BigInt(wastagePct)) / 100n);

  const mcVal = Math.max(0, toInt(input.makingChargeValue));
  let makingCharge = 0;
  if (input.makingChargeType === 'FIXED') {
    makingCharge = mcVal;
  } else if (input.makingChargeType === 'PER_GRAM') {
    makingCharge = Number((BigInt(netWeightMg) * BigInt(mcVal)) / 1000n);
  } else {
    makingCharge = Number((BigInt(metalValue) * BigInt(mcVal)) / 100n);
  }

  const stoneCharge = Math.max(0, toInt(input.stoneChargePaise));
  const additional = Math.max(0, toInt(input.additionalChargePaise));
  const taxable = Math.max(0, metalValue + wastage + makingCharge + stoneCharge + additional);
  const gstBps = Math.max(0, toInt(input.gstRateBps));
  const gst = Number((BigInt(taxable) * BigInt(gstBps)) / 10000n);

  const total = taxable + gst;
  return {
    netWeightMg,
    metalValue,
    wastage,
    makingCharge,
    taxable,
    gst,
    total,
    metalValuePaise: metalValue,
    wastagePaise: wastage,
    makingChargePaise: makingCharge,
    taxablePaise: taxable,
    gstPaise: gst,
    totalPaise: total,
  };
}

export function gramsToMg(input: string | number): number {
  const n = typeof input === 'number' ? input : Number.parseFloat(input || '0');
  return Number.isFinite(n) ? Math.round(n * 1000) : 0;
}

export function formatMg(mg: number): string {
  const safe = Number.isFinite(mg) ? Math.trunc(mg) : 0;
  return `${(safe / 1000).toFixed(3)} g`;
}
