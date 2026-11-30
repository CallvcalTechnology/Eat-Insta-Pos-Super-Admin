// How the admin shows times, numbers and phones. Every date on screen comes
// from the server, as an ISO string; a time is shown in this browser's zone.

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

/** "30 Nov 2026, 2:05 pm", in this browser's time zone. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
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

/**
 * Bidirectional embedding, override and isolate controls (U+202A–U+202E,
 * U+2066–U+2069). In text a phone or a form sent us, they can flip what
 * follows them on screen ("Spice ‮gnorw‬" reads as "Spice wrong"),
 * so a name can pose as another. React already escapes markup; this closes the
 * other half.
 */
const DIRECTION_CONTROLS = /[‪-‮⁦-⁩]/g;

/**
 * Free text from an install or a key, made safe to show: each direction
 * control is SHOWN as a visible mark ("[U+202E]") rather than dropped, so the
 * tampering is visible to us and cannot reorder the text. Null or blank is
 * `empty` (a dash by default). Every restaurant name, device model, OS
 * version, verified email, key label, note, revoke reason and admin name on
 * screen goes through this.
 */
export function displayText(value: string | null | undefined, empty = '—'): string {
  if (value === null || value === undefined || value.trim() === '') return empty;
  return value.replace(
    DIRECTION_CONTROLS,
    (c) => `[U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}]`,
  );
}
