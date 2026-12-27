/**
 * Integer paise money utilities (1 INR = 100 paise).
 * Parses decimals strictly with '.' (en-US); formats displays with Indian grouping (en-IN).
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatPaise(
  paise: number,
  opts?: { showDecimals?: boolean; masked?: boolean; prefix?: string }
): string {
  const prefix = opts?.prefix ?? '₹';
  if (opts?.masked) return `${prefix}••••`;
  const safe = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const rupees = abs / 100;
  const showDecimals = opts?.showDecimals ?? abs % 100 !== 0;
  const formatted = showDecimals ? inrFormatter.format(rupees) : inrWholeFormatter.format(rupees);
  return `${neg ? '-' : ''}${prefix}${formatted}`;
}

/** Parse a user decimal rupee input (strictly '.' decimal separator) into integer paise. */
export function parseRupeesToPaise(input: string | number): number {
  if (typeof input === 'number') {
    return Number.isFinite(input) ? Math.round(input * 100) : 0;
  }
  const cleaned = input.replace(/,/g, '').trim();
  if (!cleaned || !/^-?\d*(\.\d*)?$/.test(cleaned)) return 0;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function paiseToInput(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  return (safe / 100).toFixed(2);
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function toDateKey(ts = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isSameLocalDay(a: number, b = Date.now()): boolean {
  return toDateKey(a) === toDateKey(b);
}

export const formatInr = formatPaise;
export const nowMs = () => Date.now();
export const todayDateKey = () => toDateKey(Date.now());

export function startOfDayMs(ts = Date.now()): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}
