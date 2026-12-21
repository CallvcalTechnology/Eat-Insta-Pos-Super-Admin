// The AI usage page's arithmetic: India dates and dollar-to-rupee cost.

/** Today in India as YYYY-MM-DD, and the day [days - 1] before it. */
export function istRange(days: number, now = Date.now()): { from: string; to: string } {
  const ist = (ms: number) => new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 10);
  return { from: ist(now - (days - 1) * 86_400_000), to: ist(now) };
}

/** Millionths of a dollar as paise at [usdInrPaise] paise per dollar. */
export const paiseOf = (microUsd: number, usdInrPaise: number) => Math.round((microUsd * usdInrPaise) / 1_000_000);
