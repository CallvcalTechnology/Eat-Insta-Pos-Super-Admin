// From eatinsta-insights 830a345 (src/lib/analytics/display.ts); keep in step.
// From eatinsta-pos-admin 8e87bcb: `displayText` and its pattern, taken unchanged out of src/lib/format.ts; keep in step.
//
// Every name a phone sent (items, categories, staff, tables, devices, reasons,
// the store's own name) is shown through `displayText`, in both sites
// (M2a-R36, m4; the security review's M7).

/**
 * Bidirectional embedding, override and isolate controls (U+202A–U+202E,
 * U+2066–U+2069). In text a phone or a form sent us, they can flip what
 * follows them on screen ("Spice ‮gnorw‬" reads as "Spice wrong"),
 * so a name can pose as another. React already escapes markup; this closes the
 * other half.
 */
const DIRECTION_CONTROLS = /[‪-‮⁦-⁩]/g;

/**
 * Free text from a phone, made safe to show: each direction control is SHOWN
 * as a visible mark ("[U+202E]") rather than dropped, so the tampering is
 * visible and cannot reorder the text. Null or blank is `empty` (a dash by
 * default).
 */
export function displayText(value: string | null | undefined, empty = '—'): string {
  if (value === null || value === undefined || value.trim() === '') return empty;
  return value.replace(
    DIRECTION_CONTROLS,
    (c) => `[U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}]`,
  );
}
