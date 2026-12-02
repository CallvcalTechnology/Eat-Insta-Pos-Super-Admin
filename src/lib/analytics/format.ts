// From eatinsta-insights 830a345 (src/lib/analytics/format.ts); keep in step.
// How the analytics show money, changes, shares, days and hours
// (EATINSTA_M2A_INSIGHTS_PLAN I2; security review m12: it shows money).
//
// Money arrives as integer paise and is shown with INTEGER arithmetic only
// (BigInt): no division by 100 in floating point, no Intl rounding, nothing
// recomputed from prices. Every rounding here is half away from zero, in
// integers. Both sites use this file (the admin copies it verbatim, M2a-R36).

// BigInt constants (the copied tsconfig targets ES2017, which has no BigInt literals).
const N0 = BigInt(0);
const N2 = BigInt(2);
const N10 = BigInt(10);
const N100 = BigInt(100);
const N1000 = BigInt(1000);
const N100000 = BigInt(100_000);
const N10000000 = BigInt(10_000_000);

const RUPEE = '₹';
/** A real minus sign, so a negative amount never reads as a hyphenated word. */
const MINUS = '−';

/** The integer as a BigInt; anything that is not a safe integer is refused (never guessed). */
function exact(minor: number): bigint | null {
  return Number.isSafeInteger(minor) ? BigInt(minor) : null;
}

/** "84231050" → "8,42,31,050": the last three digits, then groups of two (en-IN). */
export function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  let rest = digits.slice(0, -3);
  const groups: string[] = [];
  while (rest.length > 2) {
    groups.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest) groups.unshift(rest);
  return `${groups.join(',')},${last3}`;
}

/** Half away from zero: a / b for b > 0, in integers. */
function divRound(a: bigint, b: bigint): bigint {
  const neg = a < N0;
  const abs = neg ? -a : a;
  const q = (N2 * abs + b) / (N2 * b);
  return neg ? -q : q;
}

/** "₹8,42,310.50" (paise kept), "−₹21.00". Not a safe integer: "—". */
export function rupees(minor: number): string {
  const v = exact(minor);
  if (v === null) return '—';
  const neg = v < N0;
  const abs = neg ? -v : v;
  const whole = groupIndian((abs / N100).toString());
  const paise = (abs % N100).toString().padStart(2, '0');
  return `${neg ? MINUS : ''}${RUPEE}${whole}.${paise}`;
}

/** "₹8,42,311": whole rupees, for tiles (half away from zero). */
export function rupeesWhole(minor: number): string {
  const v = exact(minor);
  if (v === null) return '—';
  const r = divRound(v, N100);
  const neg = r < N0;
  return `${neg ? MINUS : ''}${RUPEE}${groupIndian((neg ? -r : r).toString())}`;
}

/** "₹0", "₹500", "₹1.5K", "₹2L", "₹1.2Cr": a chart axis tick (one decimal at most, rounded down). */
export function rupeesCompact(minor: number): string {
  const v = exact(minor);
  if (v === null) return '—';
  const neg = v < N0;
  const r = (neg ? -v : v) / N100;
  const units: [bigint, string][] = [
    [N10000000, 'Cr'],
    [N100000, 'L'],
    [N1000, 'K'],
  ];
  let text = groupIndian(r.toString());
  for (const [unit, suffix] of units) {
    if (r >= unit) {
      const whole = r / unit;
      const tenth = ((r % unit) * N10) / unit;
      text = `${groupIndian(whole.toString())}${tenth > N0 ? `.${tenth}` : ''}${suffix}`;
      break;
    }
  }
  return `${neg ? MINUS : ''}${RUPEE}${text}`;
}

/** "1,284": a count, with en-IN grouping. */
export function count(n: number): string {
  const v = exact(n);
  if (v === null) return '—';
  const neg = v < N0;
  return `${neg ? MINUS : ''}${groupIndian((neg ? -v : v).toString())}`;
}

/** "2.4" from 2375 thousandths (items per bill), one decimal, half away from zero. */
export function milli(n: number): string {
  const v = exact(n);
  if (v === null) return '—';
  const tenths = divRound(v, N100);
  const neg = tenths < N0;
  const abs = neg ? -tenths : tenths;
  return `${neg ? MINUS : ''}${groupIndian((abs / N10).toString())}.${abs % N10}`;
}

/**
 * The change from `before` to `now`, in tenths of a percent, signed, worked in
 * integers and rounded half away from zero: 1124 → 1263 is 124 (12.4%).
 * `before` 0 and `now` not 0: null (there is nothing to compare with: "New").
 * Both 0: 0 (no change).
 */
export function changeOf(now: number, before: number): number | null {
  const n = exact(now);
  const b = exact(before);
  if (n === null || b === null) return null;
  if (b === N0) return n === N0 ? 0 : null;
  const absB = b < N0 ? -b : b;
  return Number(divRound((n - b) * N1000, absB));
}

/** "12.4%" from 124 tenths (the sign is the caller's arrow). */
export function tenthsText(tenths: number): string {
  const abs = Math.abs(tenths);
  return `${groupIndian(Math.floor(abs / 10).toString())}.${abs % 10}%`;
}

/** "41.2%": `part` of `whole`, one decimal, half away from zero. A zero whole: "—". */
export function shareOf(part: number, whole: number): string {
  const p = exact(part);
  const w = exact(whole);
  if (p === null || w === null || w === N0) return '—';
  const t = divRound(p * N1000, w < N0 ? -w : w);
  return `${t < N0 ? MINUS : ''}${tenthsText(Number(t < N0 ? -t : t))}`;
}

/** The fraction `part / whole` for drawing (a bar's width), 0–1; never shown as a number. */
export function fractionOf(part: number, whole: number): number {
  if (!whole || !Number.isFinite(part) || !Number.isFinite(whole)) return 0;
  return Math.min(1, Math.max(0, part / whole));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A business date (yyyymmdd) as a calendar date, read without any time zone. */
function partsOf(yyyymmdd: number): { y: number; m: number; d: number } {
  return { y: Math.floor(yyyymmdd / 10000), m: Math.floor(yyyymmdd / 100) % 100, d: yyyymmdd % 100 };
}

/** "12 Dec" from 20261212. */
export function dayLabel(yyyymmdd: number): string {
  const { m, d } = partsOf(yyyymmdd);
  return `${d} ${MONTHS[m - 1] ?? '?'}`;
}

/** "Sat 12 Dec" from 20261212 (the weekday from the calendar, not from any clock). */
export function dayLabelLong(yyyymmdd: number): string {
  const { y, m, d } = partsOf(yyyymmdd);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return `${WEEKDAYS[(dow + 6) % 7]} ${dayLabel(yyyymmdd)}`;
}

/** "Mon" … "Sun" from D5's weekday (Mon = 1). */
export function weekdayLabel(weekday: number): string {
  return WEEKDAYS[weekday - 1] ?? '?';
}

/** "5 AM", "12 PM", "12 AM" from a clock hour (0–23). */
export function hourLabel(clockHour: number): string {
  const h = ((clockHour % 24) + 24) % 24;
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "1 bill", "3 bills": a count with its noun. */
export function plural(n: number, one: string, many: string): string {
  return `${count(n)} ${n === 1 ? one : many}`;
}

/** "5%", "2.5%", "18%" from a rate in thousandths of a percent (5000, 2500, 18000). */
export function rateThousandths(thousandths: number): string {
  const v = exact(thousandths);
  if (v === null) return '—';
  const neg = v < N0;
  const abs = neg ? -v : v;
  const frac = (abs % N1000).toString().padStart(3, '0').replace(/0+$/, '');
  return `${neg ? MINUS : ''}${groupIndian((abs / N1000).toString())}${frac ? `.${frac}` : ''}%`;
}

