// How the admin shows times, numbers and phones. Every date on screen comes
// from the server, as an ISO string; a time is shown in this browser's zone.
// Money is Insights' `rupees` (src/lib/analytics/format.ts, copied verbatim):
// one formatter for every amount on screen.

import { groupIndian, rupees } from '@/lib/analytics/format';
import { displayText } from '@/lib/analytics/display';
import type { Granularity } from '@/lib/api/types';

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "5 min ago", "3 h ago", "2 d ago", then the date. Null is a dash. */
export function relativeTime(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '—';
  const s = Math.round((now - t) / 1000);
  if (s < MINUTE) return 'just now';
  if (s < HOUR) return `${Math.floor(s / MINUTE)} min ago`;
  if (s < DAY) return `${Math.floor(s / HOUR)} h ago`;
  if (s < 7 * DAY) return `${Math.floor(s / DAY)} d ago`;
  return formatDate(iso);
}

/** "30 Nov 2026". */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function dateTime(iso: string | null | undefined, seconds: boolean): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...(seconds ? { second: '2-digit' as const } : {}),
  });
}

/** "30 Nov 2026, 2:05 pm", in this browser's time zone. */
export const formatDateTime = (iso: string | null | undefined): string => dateTime(iso, false);

/** "30 Nov 2026, 2:05:09 pm": a log line's time. */
export const formatLogTime = (iso: string | null | undefined): string => dateTime(iso, true);

/** "23:00" → "11:00 pm": a time on a shop's own clock, written as `formatDateTime` writes one. */
export function formatClock(hhmm: string): string {
  const [hour = 0, minute = 0] = hhmm.split(':').map(Number);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
}

/** "+919999900001" → "+91 99999 00001". Any other number is shown as stored. Null is a dash. */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return '—';
  return e164.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
}

/** A clock skew counts once it is over ten minutes either way. */
export const CLOCK_SKEW_SHOWN_OVER_SECONDS = 600;

/** "3 d", "4 h", "12 min": the size of a skew, rounded to its largest unit. */
export function skewSize(seconds: number): string {
  const s = Math.abs(seconds);
  if (s >= DAY) return `${Math.round(s / DAY)} d`;
  if (s >= HOUR) return `${Math.round(s / HOUR)} h`;
  return `${Math.max(1, Math.round(s / MINUTE))} min`;
}

/** "Clock off 3 h", or null when the phone's clock is close enough (or unknown). */
export function clockOffText(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined) return null;
  if (Math.abs(seconds) <= CLOCK_SKEW_SHOWN_OVER_SECONDS) return null;
  return `Clock off ${skewSize(seconds)}`;
}

/** "2 s ahead", "3 h behind", "Same as ours", or a dash when unknown: a phone clock, in a sentence. */
export function skewText(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '—';
  if (seconds === 0) return 'Same as ours';
  const size = Math.abs(seconds) < MINUTE ? `${Math.abs(seconds)} s` : skewSize(seconds);
  return `${size} ${seconds > 0 ? 'ahead' : 'behind'}`;
}

/** "41 bills · ₹18,345.00": a count of bills and a net amount, as every store screen shows them. */
export function billsAndNet(bills: number, netMinor: number): string {
  return `${bills} ${bills === 1 ? 'bill' : 'bills'} · ${rupees(netMinor)}`;
}

/** 20261212 → "12 Dec 2026". A business date is a calendar date, not an instant: no time zone applies. */
export function formatBusinessDate(yyyymmdd: number | null | undefined): string {
  if (yyyymmdd === null || yyyymmdd === undefined || !Number.isInteger(yyyymmdd)) return '—';
  const y = Math.floor(yyyymmdd / 10000);
  const m = Math.floor(yyyymmdd / 100) % 100;
  const d = yyyymmdd % 100;
  const t = Date.UTC(y, m - 1, d);
  const date = new Date(t);
  if (Number.isNaN(t) || date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/**
 * Free text from an install, a key or a phone, made safe to show (direction
 * controls shown as "[U+202E]", blank as a dash). One implementation for every
 * screen: Insights' copy of this function, which the analytics also use.
 */
export { displayText } from '@/lib/analytics/display';

/** "86.4 MB", "12 KB". Null is a dash. */
export function fileSize(bytes: number | null | undefined): string {
  if (bytes == null) return '—';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "12,34,567": a count. */
export const formatCount = (n: number): string => (Number.isSafeInteger(n) ? `${n < 0 ? '−' : ''}${groupIndian(String(Math.abs(n)))}` : '—');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A chart bucket's first date (yyyymmdd): "2 Dec", or "Dec 26" for a month. */
export function bucketLabel(yyyymmdd: number, granularity: Granularity): string {
  const month = MONTHS[(Math.floor(yyyymmdd / 100) % 100) - 1] ?? '';
  return granularity === 'monthly' ? `${month} ${Math.floor(yyyymmdd / 10000) % 100}` : `${yyyymmdd % 100} ${month}`;
}

/** "Chrome · macOS" from a browser's User-Agent; the text itself when it names neither. */
export function deviceText(userAgent: string | null | undefined): string {
  if (!userAgent) return 'Unknown device';
  const find = (list: ReadonlyArray<[RegExp, string]>) => list.find(([re]) => re.test(userAgent))?.[1];
  const browser = find([[/Edg\//, 'Edge'], [/Chrome\//, 'Chrome'], [/Firefox\//, 'Firefox'], [/Safari\//, 'Safari'], [/okhttp|Dart\//i, 'Eatinsta app']]);
  const os = find([[/Windows/, 'Windows'], [/Android/, 'Android'], [/iPhone|iPad/, 'iOS'], [/Mac OS X/, 'macOS'], [/Linux/, 'Linux']]);
  return [browser, os].filter(Boolean).join(' · ') || displayText(userAgent);
}

let regionNames: Intl.DisplayNames | null | undefined;

/** "IN" → "India"; an unknown code stays as it is. */
export function countryName(code: string | null | undefined): string | null {
  if (!code) return null;
  if (regionNames === undefined) {
    try {
      regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
    } catch {
      regionNames = null;
    }
  }
  try {
    return regionNames?.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** "Bengaluru, Karnataka, India"; "Unknown place" when the IP had none; "—" when nothing was recorded. */
export function placeText(p: { city: string | null; region: string | null; country: string | null } | null | undefined): string {
  if (!p) return '—';
  const parts = [p.city, p.region, countryName(p.country)].filter((x): x is string => Boolean(x));
  // A city named after its state ("Delhi, Delhi") reads once.
  const unique = parts.filter((x, i) => parts.indexOf(x) === i);
  return unique.length > 0 ? unique.join(', ') : 'Unknown place';
}

/** A Date as the value of a datetime-local box, in this browser's time. */
export function dateTimeLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
