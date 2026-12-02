// From eatinsta-insights 830a345 (src/lib/analytics/types.ts); keep in step.
// The analytics answers, exactly as pos-backend sends them
// (EATINSTA_M2A_INSIGHTS_PLAN D5; pos-backend src/modules/insights/).
//
// Both sites read these: Insights from /v1/insights/restaurants/:id/analytics/:section,
// the admin from /v1/platform/restaurants/:id/analytics/:section. The admin copies
// this file verbatim (M2a-R36), so nothing here may name either site's routes.
//
// Money is integer paise. A business date is an integer yyyymmdd (20261212).
// Lists arrive sorted by the server, so the UI never sorts money.

export type Section = 'overview' | 'items' | 'payments' | 'orders' | 'staff' | 'adjustments' | 'tax';

export const SECTIONS: readonly Section[] = ['overview', 'items', 'payments', 'orders', 'staff', 'adjustments', 'tax'];

export type Period = 'today' | '7d' | '30d';

export type UploadStatus = 'ON' | 'STOPPED' | 'ERASED';

/** `period` on every answer. Dates are business dates (yyyymmdd). */
export interface PeriodInfo {
  period: Period;
  from: number;
  to: number;
  previousFrom: number;
  previousTo: number;
  today: number;
}

/** `restaurant` on every answer. `dataFrom`/`dataTo`: the lowest and highest invoice business date held. */
export interface RestaurantInfo {
  id: string;
  name: string;
  uploadStatus: UploadStatus;
  /** ISO time of the last upload, or null before the first. */
  lastUploadAt: string | null;
  dataFrom: number | null;
  dataTo: number | null;
}

export interface Totals {
  bills: number;
  billedMinor: number;
  refundsMinor: number;
  netMinor: number;
  averageBillMinor: number;
  /** Σ invoice_lines.qty of the counting versions. */
  itemsQty: number;
  /** bills ? (2000·itemsQty + bills) div (2·bills) : 0 */
  itemsPerBillMilli: number;
  taxMinor: number;
  discountMinor: number;
  discountedBills: number;
  voidedBills: number;
  voidedMinor: number;
  /** ON_ACCOUNT charges − refunds. */
  onAccountMinor: number;
  /** Σ orders.guests of DINE_IN orders with a live bill in the period (each order once). */
  guests: number;
}

export interface Overview {
  current: Totals;
  previous: Totals;
  /** One per day of the period, aligned with the previous period; for `today`, the 7 days ending today (and the 7 before). */
  days: { businessDate: number; bills: number; netMinor: number; previousNetMinor: number }[];
  /** 24, current period. Index 0 is the business day's first hour. */
  hours: { index: number; clockHour: number; bills: number; billedMinor: number }[];
  hoursUnreliable: number;
  /** The 28 days ending today, Mon = 1. */
  weekdays: { weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7; days: number; netMinor: number; averageNetMinor: number }[];
  aheadBills: number;
}

export interface Items {
  /** Top 50 by amountMinor (then qty, then name). */
  items: { itemId: string; name: string; categoryName: string; qty: number; grossMinor: number; amountMinor: number }[];
  /** Every category, by amount. */
  categories: { name: string; qty: number; amountMinor: number }[];
  totalQty: number;
  totalAmountMinor: number;
}

export interface Payments {
  /** count = CHARGE payments. */
  methods: { kind: string; amountMinor: number; count: number; previousAmountMinor: number }[];
  names: { kind: string; name: string; amountMinor: number }[];
  totalMinor: number;
  previousTotalMinor: number;
  onAccountMinor: number;
}

export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';

export interface Orders {
  types: { type: OrderType; bills: number; billedMinor: number; previousBills: number }[];
  dineIn: { orders: number; guests: number; billedMinor: number; perGuestMinor: number };
  /** Top 30. */
  tables: { tableId: string; name: string; areaName: string; bills: number; billedMinor: number; guests: number }[];
}

export interface Staff {
  /** The counting version's actor. */
  billers: { memberId: string | null; name: string; roleTitle: string; bills: number; billedMinor: number }[];
  /** orders.waiter_member_id. */
  waiters: { memberId: string | null; name: string; orders: number; billedMinor: number; guests: number }[];
}

/** reason: cancel_reasons.name, else "No reason given". */
export interface ReasonRow {
  reason: string;
  count: number;
  amountMinor: number;
}

export interface Adjustments {
  discounts: { bills: number; amountMinor: number; previousAmountMinor: number };
  voids: { bills: number; amountMinor: number; reasons: ReasonRow[] };
  refunds: { notes: number; amountMinor: number; reasons: ReasonRow[] };
  /** "at menu price": Σ unit_price × (qty − cancelled qty). */
  orderCancels: { orders: number; valueMinor: number; reasons: ReasonRow[] };
  /** "at menu price": Σ cancel.qty × line.unit_price. */
  lineCancels: { qty: number; valueMinor: number; reasons: ReasonRow[]; items: { name: string; qty: number; valueMinor: number }[] };
}

export interface Tax {
  documents: { documentType: string; section: string; bills: number; taxableMinor: number; taxMinor: number; grandTotalMinor: number }[];
  components: { component: string; ratePct: string; taxableMinor: number; amountMinor: number }[];
  /** hsnSac '' → "Not set". */
  hsn: { hsnSac: string; taxRateThousandths: number; qty: number; taxableMinor: number; taxMinor: number }[];
  charges: { kind: string; bills: number; amountMinor: number; taxMinor: number }[];
  serviceCharge: { accepted: number; declined: number };
  roundOffMinor: number;
  /** REFUND notes of live invoices. */
  creditNotes: { notes: number; taxableMinor: number; taxMinor: number };
}

/** What every section's answer carries besides its own fields. */
export interface SectionBase {
  period: PeriodInfo;
  restaurant: RestaurantInfo;
}

/** Each answer is `{ period, restaurant, … }`, the section's own fields beside them. */
export interface SectionAnswers {
  overview: SectionBase & Overview;
  items: SectionBase & Items;
  payments: SectionBase & Payments;
  orders: SectionBase & Orders;
  staff: SectionBase & Staff;
  adjustments: SectionBase & Adjustments;
  tax: SectionBase & Tax;
}

export type SectionAnswer<S extends Section = Section> = SectionAnswers[S];
