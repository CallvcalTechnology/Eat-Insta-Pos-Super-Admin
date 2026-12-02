// From eatinsta-insights 830a345 (test/format.test.ts); keep in step.
// format.ts shows money (security review m12): exact for any paise, Indian
// grouping, integer arithmetic only.

import { describe, expect, it } from 'vitest';
import {
  changeOf,
  count,
  dayLabel,
  dayLabelLong,
  groupIndian,
  hourLabel,
  milli,
  rupees,
  rupeesCompact,
  rupeesWhole,
  shareOf,
  tenthsText,
  weekdayLabel,
} from '@/lib/analytics/format';

const MAX = Number.MAX_SAFE_INTEGER; // 2^53 − 1

/** An independent oracle: ICU's en-IN grouping of the exact BigInt. */
const inr = (rupeesBig: bigint) => new Intl.NumberFormat('en-IN').format(rupeesBig);

describe('format', () => {
  it('rupees are exact for any paise, with Indian grouping, and never use floating point', () => {
    expect(rupees(84231050)).toBe('₹8,42,310.50');
    expect(rupees(0)).toBe('₹0.00');
    expect(rupees(5)).toBe('₹0.05');
    expect(rupees(100)).toBe('₹1.00');
    expect(rupees(99999)).toBe('₹999.99');
    expect(rupees(-2100)).toBe('−₹21.00');
    expect(rupees(12345678901)).toBe('₹12,34,56,789.01');
    // 2^53 − 1 paise: a float division by 100 cannot represent this; BigInt can.
    expect(rupees(MAX)).toBe(`₹${inr(BigInt(MAX) / BigInt(100))}.91`);
    expect(rupees(MAX)).toBe('₹9,00,71,99,25,47,409.91');
    expect(rupees(-MAX)).toBe('−₹9,00,71,99,25,47,409.91');
    // Every paise value at the top of the safe range, against a BigInt oracle:
    // floats there are 1/64 apart, so any float step would misread some of them.
    for (let k = 0; k < 100; k += 1) {
      const v = BigInt(MAX - k);
      expect(rupees(MAX - k)).toBe(`₹${inr(v / BigInt(100))}.${(v % BigInt(100)).toString().padStart(2, '0')}`);
    }
    // The classic float trap: 0.1 + 0.2. Integer paise never meet it.
    expect(rupees(10 + 20)).toBe('₹0.30');
    // Past the safe range the value is refused, never shown rounded.
    expect(rupees(MAX + 2)).toBe('—');
    expect(rupees(1.5)).toBe('—');
    expect(rupees(Number.NaN)).toBe('—');

    // Grouping agrees with ICU for every length.
    let digits = '';
    for (let len = 1; len <= 16; len += 1) {
      digits += String((len * 7) % 10);
      expect(groupIndian(digits)).toBe(inr(BigInt(digits)));
    }

    // Whole rupees for tiles, half away from zero.
    expect(rupeesWhole(84231050)).toBe('₹8,42,311');
    expect(rupeesWhole(84231049)).toBe('₹8,42,310');
    expect(rupeesWhole(26175)).toBe('₹262');
    expect(rupeesWhole(-150)).toBe('−₹2');
    expect(rupeesWhole(MAX)).toBe('₹9,00,71,99,25,47,410');

    // Axis ticks.
    expect(rupeesCompact(0)).toBe('₹0');
    expect(rupeesCompact(50000)).toBe('₹500');
    expect(rupeesCompact(150000)).toBe('₹1.5K');
    expect(rupeesCompact(10000000)).toBe('₹1L');
    expect(rupeesCompact(25000000)).toBe('₹2.5L');
    expect(rupeesCompact(1200000000)).toBe('₹1.2Cr');

    expect(count(1284)).toBe('1,284');
    expect(count(1234567)).toBe('12,34,567');
    expect(milli(2375)).toBe('2.4');
    expect(milli(3000)).toBe('3.0');
    expect(milli(2349)).toBe('2.3');
  });

  it('a change against a zero period says New, and against equal says 0.0%', () => {
    expect(changeOf(1263, 1124)).toBe(124); // +12.4%
    expect(tenthsText(124)).toBe('12.4%');
    expect(changeOf(1124, 1263)).toBe(-110); // −11.0%
    expect(changeOf(500, 500)).toBe(0);
    expect(tenthsText(0)).toBe('0.0%');
    expect(changeOf(207300, 0)).toBeNull(); // New
    expect(changeOf(0, 0)).toBe(0); // nothing then, nothing now: no change
    expect(changeOf(0, 49400)).toBe(-1000); // −100.0%
    // Half away from zero, in integers: 1/3 → 33.3%, 2/3 → 66.7%, −2/3 → −66.7%.
    expect(changeOf(4, 3)).toBe(333);
    expect(changeOf(5, 3)).toBe(667);
    expect(changeOf(1, 3)).toBe(-667);
    // Large values do not lose precision.
    expect(changeOf(MAX, MAX - 1)).toBe(0);
    expect(changeOf(MAX, 1)).not.toBeNull();

    expect(shareOf(1, 3)).toBe('33.3%');
    expect(shareOf(2, 3)).toBe('66.7%');
    expect(shareOf(93000, 207300)).toBe('44.9%');
    expect(shareOf(5, 0)).toBe('—');
  });

  it('days and hours read from the calendar, never from a clock', () => {
    expect(dayLabel(20261212)).toBe('12 Dec');
    expect(dayLabel(20260101)).toBe('1 Jan');
    expect(dayLabelLong(20261212)).toBe('Sat 12 Dec');
    expect(dayLabelLong(20261130)).toBe('Mon 30 Nov');
    expect(weekdayLabel(1)).toBe('Mon');
    expect(weekdayLabel(7)).toBe('Sun');
    expect(hourLabel(5)).toBe('5 AM');
    expect(hourLabel(0)).toBe('12 AM');
    expect(hourLabel(12)).toBe('12 PM');
    expect(hourLabel(13)).toBe('1 PM');
    expect(hourLabel(23)).toBe('11 PM');
  });
});
