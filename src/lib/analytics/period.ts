// From eatinsta-insights 830a345 (src/lib/analytics/period.ts); keep in step.
// The period every analytics answer is for (EATINSTA_M2A_INSIGHTS_PLAN D5):
// today, or the 7 or 30 business days ending today, against the days before.
//
// Pure, so both sites read it the same way (the admin copies this file
// verbatim, M2a-R36). Where the period is kept is each site's own business:
// Insights keeps it in the URL (`?period=`) and remembers the last one in
// `ein.period`; the admin keeps it in the URL only.

import type { Period } from './types';

export type { Period };

export const PERIODS: readonly Period[] = ['today', '7d', '30d'];

export const DEFAULT_PERIOD: Period = '7d';

/** Insights remembers the last period here (an `ein.*` key, so sign-out removes it). */
export const PERIOD_STORAGE_KEY = 'ein.period';

/** The words the period picker shows. */
export const PERIOD_LABELS: Record<Period, string> = {
  today: 'Today',
  '7d': '7 days',
  '30d': '30 days',
};

export function isPeriod(value: unknown): value is Period {
  return typeof value === 'string' && (PERIODS as readonly string[]).includes(value);
}

/**
 * The period to show: the URL's `?period=` when it names one, else the stored
 * one, else 7 days. Anything else in either place is ignored, never sent.
 */
export function readPeriod(fromUrl: string | null | undefined, fromStorage?: string | null): Period {
  if (isPeriod(fromUrl)) return fromUrl;
  if (isPeriod(fromStorage)) return fromStorage;
  return DEFAULT_PERIOD;
}
