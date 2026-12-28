// The AI usage page's arithmetic: India dates and dollar-to-rupee cost.

/** Today in India as YYYY-MM-DD, and the day [days - 1] before it. */
export function istRange(days: number, now = Date.now()): { from: string; to: string } {
  const ist = (ms: number) => new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 10);
  return { from: ist(now - (days - 1) * 86_400_000), to: ist(now) };
}

/** Millionths of a dollar as paise at [usdInrPaise] paise per dollar. */
export const paiseOf = (microUsd: number, usdInrPaise: number) => Math.round((microUsd * usdInrPaise) / 1_000_000);

/** Why a learning run ended early, or a product was not read, in our own words: the server sends a code. */
const LEARNING_ERRORS: Record<string, string> = {
  AI_OFF: 'The AI assistant was turned off',
  AI_NOT_CONFIGURED: 'No AI provider is ready',
  SCHEDULE_OFF: 'The schedule was turned off during the run',
  SERVER_STOPPED: 'The server restarted during the run',
  LOCK_LOST: 'Another run took over',
  SOME_UNREAD: 'Some products could not be read; the next run tries them again',
  INTERNAL: 'Something went wrong on the server',
  RATE_LIMITED: 'The provider’s rate limit was reached',
  NO_ANSWER: 'The model gave no answer for it',
  REFUSED: 'The model declined',
  TOO_LONG: 'The answer was cut off',
  BAD_REQUEST: 'The provider refused the request',
  'HTTP 401': 'The provider refused the saved API key',
  'HTTP 403': 'The provider refused the saved API key',
};
export const learningError = (code: string): string => LEARNING_ERRORS[code] ?? `The provider could not answer (${code})`;

/** "DARK_GREEN" as "Dark green". */
export const aiWord = (w: string): string => w.charAt(0) + w.slice(1).toLowerCase().replaceAll('_', ' ');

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
