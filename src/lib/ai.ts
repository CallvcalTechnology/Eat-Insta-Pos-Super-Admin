// The AI usage page's arithmetic: India dates and dollar-to-rupee cost.

/** Today in India as YYYY-MM-DD, and the day [days - 1] before it. */
export function istRange(days: number, now = Date.now()): { from: string; to: string } {
  const ist = (ms: number) => new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 10);
  return { from: ist(now - (days - 1) * 86_400_000), to: ist(now) };
}

/** Millionths of a dollar as paise at [usdInrPaise] paise per dollar. */
export const paiseOf = (microUsd: number, usdInrPaise: number) => Math.round((microUsd * usdInrPaise) / 1_000_000);

/**
 * What a wallet top-up costs: its credit, GST and the payment provider's fee. The same sum as
 * pos-backend's wallet-price.ts, which prices the real ones; here for the form's preview and for the
 * price to set in each store's console.
 */
export function topUpPrice(creditMinor: number, gstBps: number, feeBps: number) {
  const priceMinor = Math.ceil((creditMinor * 10_000 * (10_000 + gstBps)) / (100_000_000 - feeBps * (10_000 + gstBps)));
  const gstMinor = Math.round((priceMinor * gstBps) / (10_000 + gstBps));
  return { creditMinor, paymentFeeMinor: priceMinor - gstMinor - creditMinor, gstMinor, priceMinor };
}
