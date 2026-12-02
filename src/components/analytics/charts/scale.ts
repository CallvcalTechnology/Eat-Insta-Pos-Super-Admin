// From eatinsta-insights 830a345 (src/components/analytics/charts/scale.ts); keep in step.
// Axis geometry for the hand-drawn SVG charts (M2a-R34). Floating point here
// only places pixels; every value a reader sees is formatted by format.ts.

/**
 * Round ticks from 0 to at least `max`, about `count` steps, each a whole
 * multiple of `unit` (100 for money: ticks land on whole rupees) and a 1, 2,
 * 2.5 or 5 × 10ⁿ step of it. All zero still gives an axis (0 and one step).
 */
export function niceTicks(max: number, unit = 1, count = 4): number[] {
  const top = Math.max(0, max) / unit;
  const raw = top / count;
  let step = 1;
  if (raw > 1) {
    const pow = 10 ** Math.floor(Math.log10(raw));
    const steps = pow >= 10 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
    step = steps.map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  }
  const ticks = [0];
  while (ticks[ticks.length - 1]! < top || ticks.length < 2) ticks.push(ticks.length * step);
  return ticks.map((t) => Math.round(t * unit));
}

/** Show every k-th label so that labels about `labelPx` wide do not touch. */
export function labelEvery(n: number, plotWidth: number, labelPx: number): number {
  if (n <= 0 || plotWidth <= 0) return 1;
  return Math.max(1, Math.ceil((n * labelPx) / plotWidth));
}
