// From eatinsta-insights 46d1839 (src/lib/analytics/display.ts); keep in step.
// From eatinsta-pos-admin 8e87bcb: `displayText` and its pattern, taken unchanged out of src/lib/format.ts; keep in step.
//
// Every name a phone sent (items, categories, staff, tables, devices, reasons,
// the store's own name) is shown through `displayText`, in both sites
// (M2a-R36, m4; the security review's M7).

/**
 * Unicode's bidirectional controls: all twelve codepoints with
 * `Bidi_Control=Yes` — the marks U+061C (ALM), U+200E (LRM) and U+200F (RLM),
 * the embeddings and overrides U+202A–U+202E (LRE, RLE, PDF, LRO, RLO), and the
 * isolates U+2066–U+2069 (LRI, RLI, FSI, PDI). Nothing else can change the
 * order text is read in; a look-alike letter changes only what a character
 * looks like, which no filter can undo.
 *
 * In text a phone or a form sent us, any of them can reorder what is around it
 * on screen — "Spice ‮gnorw‬" reads as "Spice wrong", and one RLM in
 * "Pizza 10-20" shows the digits the other way round — so a name can pose as
 * another. React already escapes markup; this closes the other half.
 *
 * Written as escapes, never as the characters themselves: a literal control in
 * the pattern is invisible in an editor and in review, which is how the three
 * marks came to be left out of it (the websites' security review, finding 3).
 */
const DIRECTION_CONTROLS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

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
