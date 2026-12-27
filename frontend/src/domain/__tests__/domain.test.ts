import { describe, it, expect } from 'vitest';
import { calculateJewelleryPrice, formatMg, gramsToMg } from '../jewelleryCalc';
import { calculateLineTax, computeRoundOff } from '../gst';
import { computeEan13CheckDigit, generateCodeForPurpose, validateBarcodeValue } from '../barcode';
import { formatInr, parseRupeesToPaise } from '../money';
import { resolveBusinessTypeCode } from '../businessTypes';

describe('SNG POS v11 Precision Domain Math', () => {
  it('computes the exact PRD v11 Jewellery test vector (Rs. 81,370 / 8,137,000 paise)', () => {
    const res = calculateJewelleryPrice({
      grossWeightMg: 10500,
      stoneWeightMg: 500,
      ratePerGramPaise: 700000,
      makingChargeType: 'PERCENT',
      makingChargeValue: 10,
      wastagePercent: 2,
      stoneChargePaise: 50000,
      additionalChargePaise: 10000,
      gstRateBps: 300,
    });

    expect(res.netWeightMg).toBe(10000);
    expect(res.metalValuePaise).toBe(7000000);
    expect(res.wastagePaise).toBe(140000);
    expect(res.makingChargePaise).toBe(700000);
    expect(res.taxablePaise).toBe(7900000);
    expect(res.gstPaise).toBe(237000);
    expect(res.totalPaise).toBe(8137000);
    expect(formatInr(res.totalPaise)).toBe('₹81,370');
    expect(formatMg(gramsToMg('8.45'))).toBe('8.450 g');
  });

  it('validates EAN-13 GS1 Modulo-10 check digits and reports exact mismatch error', () => {
    const check = computeEan13CheckDigit('890123456789');
    expect(check).toBe(0);

    const valid12 = validateBarcodeValue('EAN_13', '890123456789');
    expect(valid12.valid).toBe(true);
    expect(valid12.normalized).toBe('8901234567890');

    const bad = validateBarcodeValue('EAN_13', '8901234567899');
    expect(bad.valid).toBe(false);
    expect(bad.error).toBe('Check digit should be 0 (not 9).');

    const gen = generateCodeForPurpose('PRODUCT_ITEM', 'EAN_13');
    expect(gen.startsWith('2001')).toBe(true);
    expect(validateBarcodeValue('EAN_13', gen).valid).toBe(true);
  });

  it('calculates GST exclusive/inclusive and intrastate CGST/SGST split accurately', () => {
    const excl = calculateLineTax(10000, 1800, false, false);
    expect(excl.taxablePaise).toBe(10000);
    expect(excl.taxPaise).toBe(1800);
    expect(excl.cgstPaise).toBe(900);
    expect(excl.sgstPaise).toBe(900);
    expect(excl.totalPaise).toBe(11800);

    const incl = calculateLineTax(10500, 500, true, false);
    expect(incl.taxablePaise).toBe(10000);
    expect(incl.taxPaise).toBe(500);
    expect(incl.totalPaise).toBe(10500);

    const rounded = computeRoundOff(10045, true);
    expect(rounded.roundedPaise).toBe(10000);
    expect(rounded.roundOffPaise).toBe(-45);
  });

  it('parses decimal rupees strictly with dot and formats en-IN currency', () => {
    expect(parseRupeesToPaise('124500.50')).toBe(12450050);
    expect(formatInr(12450050)).toBe('₹1,24,500.50');
    expect(resolveBusinessTypeCode('PHARMACY')).toBe('GENERAL_STORE');
    expect(resolveBusinessTypeCode('GOLD')).toBe('JEWELLERY');
    expect(resolveBusinessTypeCode('CLOTHING')).toBe('FASHION_RETAIL');
  });
});
