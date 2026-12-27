/**
 * Integer basis-point GST calculation (100 bps = 1%).
 * Supports tax-exclusive and tax-inclusive modes, plus CGST/SGST (intrastate) & IGST (interstate).
 */

export interface GstLineInput {
  grossPaise: number;
  gstRateBps: number;
  priceIncludesGst: boolean;
  isInterstate?: boolean;
}

export interface GstLineResult {
  taxablePaise: number;
  taxPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
}

export function computeLineGst(input: GstLineInput): GstLineResult {
  const gross = Math.max(0, Math.trunc(input.grossPaise));
  const bps = Math.max(0, Math.trunc(input.gstRateBps));

  let taxablePaise = gross;
  let taxPaise = 0;

  if (bps > 0) {
    if (input.priceIncludesGst) {
      taxablePaise = Math.round((gross * 10000) / (10000 + bps));
      taxPaise = Math.max(0, gross - taxablePaise);
    } else {
      taxablePaise = gross;
      taxPaise = Math.floor((taxablePaise * bps) / 10000);
    }
  }

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (input.isInterstate) {
    igstPaise = taxPaise;
  } else {
    cgstPaise = Math.floor(taxPaise / 2);
    sgstPaise = taxPaise - cgstPaise;
  }

  return {
    taxablePaise,
    taxPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalPaise: taxablePaise + taxPaise,
  };
}

/** Round to nearest ₹1 (100 paise) and return delta in paise. */
export function computeRoundOff(
  totalPaise: number,
  enabled = true
): { roundedPaise: number; roundOffPaise: number } {
  if (!enabled) return { roundedPaise: totalPaise, roundOffPaise: 0 };
  const roundedPaise = Math.round(totalPaise / 100) * 100;
  return { roundedPaise, roundOffPaise: roundedPaise - totalPaise };
}

export function calculateLineTax(
  grossPaise: number,
  gstRateBps: number,
  priceIncludesGst: boolean,
  isInterstate = false
): GstLineResult {
  return computeLineGst({ grossPaise, gstRateBps, priceIncludesGst, isInterstate });
}
