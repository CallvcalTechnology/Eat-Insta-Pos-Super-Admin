// From eatinsta-insights 46d1839 (test/display.test.ts); keep in step.
// displayText, the one filter every name a phone sent goes through on both
// sites (M2a-R36, m4; review M7 and the websites' review, finding 3).
//
// Each of Unicode's twelve bidirectional controls is named here by codepoint,
// one assertion each, because the pattern used to catch nine of them: U+200E,
// U+200F and U+061C went through unchanged, and a name carrying one of those
// reads in a different order than it is stored in.

import { describe, expect, it } from 'vitest';
import { displayText } from '@/lib/analytics/display';

/** Every codepoint with Bidi_Control=Yes, as its hex and its Unicode name. */
const BIDI_CONTROLS: readonly [string, string][] = [
  ['061C', 'ALM'],
  ['200E', 'LRM'],
  ['200F', 'RLM'],
  ['202A', 'LRE'],
  ['202B', 'RLE'],
  ['202C', 'PDF'],
  ['202D', 'LRO'],
  ['202E', 'RLO'],
  ['2066', 'LRI'],
  ['2067', 'RLI'],
  ['2068', 'FSI'],
  ['2069', 'PDI'],
];

const charOf = (hex: string) => String.fromCodePoint(Number.parseInt(hex, 16));

const ANY_CONTROL = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

describe('displayText', () => {
  it.each(BIDI_CONTROLS)('U+%s (%s) is shown as a mark, never passed through', (hex, name) => {
    const shown = displayText(`Pizza${charOf(hex)} 10-20`);
    expect(shown, `${name} must not reach the screen`).not.toMatch(ANY_CONTROL);
    expect(shown).toBe(`Pizza[U+${hex}] 10-20`);
  });

  it('a name made only of controls still reads as the controls, not as blank', () => {
    const shown = displayText(BIDI_CONTROLS.map(([hex]) => charOf(hex)).join(''));
    expect(shown).not.toMatch(ANY_CONTROL);
    expect(shown).toBe(BIDI_CONTROLS.map(([hex]) => `[U+${hex}]`).join(''));
  });

  it('every other character is left exactly as it was', () => {
    expect(displayText('Café Zest — नमस्ते')).toBe('Café Zest — नमस्ते');
    expect(displayText('<img src=x onerror=alert(1)>')).toBe('<img src=x onerror=alert(1)>');
    // Not direction controls, so not marked: a zero-width joiner holds an emoji
    // together and a no-break space belongs inside a name.
    expect(displayText('a‍b c')).toBe('a‍b c');
  });

  it('nothing to show is the empty mark, a dash unless the caller names one', () => {
    expect(displayText(null)).toBe('—');
    expect(displayText(undefined)).toBe('—');
    expect(displayText('')).toBe('—');
    expect(displayText('   ')).toBe('—');
    expect(displayText(undefined, 'Your store')).toBe('Your store');
  });
});
