/**
 * Integer Paise Monetary Utilities (100 paise = ₹1.00)
 * Exact 1:1 parity with Android MoneyFormatter.kt
 */

export function formatPaise(paise: number, options?: { showDecimals?: boolean; masked?: boolean }): string {
  if (options?.masked) {
    return '₹••••';
  }
  const safe = Math.round(Number.isFinite(paise) ? paise : 0);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const rupees = abs / 100;
  const hasFraction = abs % 100 !== 0;
  const showDecimals = options?.showDecimals ?? hasFraction;

  const formatted = rupees.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });

  return `${sign}₹${formatted}`;
}

export function formatPaiseExact(paise: number, masked = false): string {
  return formatPaise(paise, { showDecimals: true, masked });
}

export function rupeesToPaise(rupeesInput: string | number): number {
  const num = typeof rupeesInput === 'number' ? rupeesInput : parseFloat(rupeesInput || '0');
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function paiseToRupeesInput(paise: number): string {
  return formatEnUsDecimal(Math.round(paise) / 100, paise % 100 === 0 ? 0 : 2);
}

/** Explicit en-US decimal serialization (always '.' decimal separator, no grouping) for API/QR/CSV. */
export function formatEnUsDecimal(value: number, fractionDigits = 2): string {
  if (!Number.isFinite(value)) return (0).toFixed(fractionDigits);
  return new Intl.NumberFormat('en-US', {
    useGrouping: false,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatDateTime(ms: number): string {
  if (!ms) return '—';
  const d = new Date(ms);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDateOnly(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeAgo(ms: number): string {
  if (!ms) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function isSameLocalDay(ms: number, refMs = Date.now()): boolean {
  const a = new Date(ms);
  const b = new Date(refMs);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function newUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface GstLineBreakdown {
  basePaise: number;
  taxPaise: number;
  lineTotalPaise: number;
}

export function computeGrossTax(
  grossPaise: number,
  gstRateBasisPoints: number,
  priceIncludesGst: boolean
): GstLineBreakdown {
  const gross = Math.max(0, Math.round(grossPaise));
  if (gstRateBasisPoints <= 0) {
    return { basePaise: gross, taxPaise: 0, lineTotalPaise: gross };
  }
  const rate = gstRateBasisPoints / 10000;
  if (priceIncludesGst) {
    const base = Math.round(gross / (1 + rate));
    const tax = gross - base;
    return { basePaise: base, taxPaise: tax, lineTotalPaise: gross };
  }
  const tax = Math.round(gross * rate);
  return { basePaise: gross, taxPaise: tax, lineTotalPaise: gross + tax };
}

export function computeLineTax(
  unitPricePaise: number,
  quantity: number,
  gstRateBasisPoints: number,
  priceIncludesGst: boolean
): GstLineBreakdown {
  return computeGrossTax(Math.round(unitPricePaise * quantity), gstRateBasisPoints, priceIncludesGst);
}
