// From eatinsta-insights 830a345 (test/cases.ts); keep in step.
// The shared sales cases (pos-backend contract/sales-cases.json, copied
// verbatim into test/fixtures/): the answers B6's SQL must give, rule for rule
// the phone's own. The section tests render those answers, so the screens are
// tested on the same numbers the server and the app are.

import cases from './fixtures/sales-cases.json';
import type { RestaurantInfo, Section, SectionAnswer } from '@/lib/analytics/types';

export const CASES_RESTAURANT: RestaurantInfo = {
  id: '5a1e5000-0000-7000-8000-000000000001',
  name: 'Sales Cases Kitchen',
  uploadStatus: 'ON',
  lastUploadAt: '2026-12-12T14:30:00.000Z',
  dataFrom: 20261101,
  dataTo: 20261212,
};

type Sections = Record<Section, Record<string, unknown>> & { period: string };

/** One section's answer from the cases, with the store the API adds to every answer. */
export function caseAnswer<S extends Section>(section: S): SectionAnswer<S> {
  const own = (cases.sections as unknown as Sections)[section];
  return structuredClone({ ...own, restaurant: CASES_RESTAURANT }) as unknown as SectionAnswer<S>;
}

export const CASES_TODAY = cases.today as number;
