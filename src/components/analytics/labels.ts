// From eatinsta-insights 830a345 (src/components/analytics/labels.ts); keep in step.
// One word per code, shared by every analytics page in both sites
// (EATINSTA_M2A_INSIGHTS_PLAN I2). The codes are the app's (its `_typeLabels`
// and `_methodLabels` in lib/domain/reports/day_sales.dart cover exactly these);
// the words are the plan's. Two differ from the app's own screens on purpose:
// the app says "Dine In" and "Due", Insights "Dine in" and "On credit".
//
// A code outside a list (a later app version, or a phone's own text) is never
// shown raw as if it were a word: methods read "Other", as the app's
// `methodLabelOf` does; the rest show the code through displayText.

import { displayText } from '@/lib/analytics/display';

export const ORDER_TYPE_LABELS: Record<string, string> = {
  DINE_IN: 'Dine in',
  TAKEAWAY: 'Takeaway',
  DELIVERY: 'Delivery',
};

export const PAYMENT_KIND_LABELS: Record<string, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  CARD: 'Card',
  CHEQUE: 'Cheque',
  BANK: 'Bank',
  OTHER: 'Other',
  ON_ACCOUNT: 'On credit',
};

/** A bill's document type (the app's bill_content.dart). */
export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  TAX_INVOICE: 'Tax invoice',
  VAT_INVOICE: 'VAT invoice',
  BILL_OF_SUPPLY: 'Bill of supply',
};

/** A bill's section (the app's BillSection codes). */
export const SECTION_LABELS: Record<string, string> = {
  GST: 'GST',
  VAT: 'VAT',
  BILL_OF_SUPPLY: 'Bill of supply',
};

/** A tax component (the app's `_componentLabel`). */
export const TAX_COMPONENT_LABELS: Record<string, string> = {
  CGST: 'CGST',
  SGST: 'SGST',
  IGST: 'IGST',
  STATE_VAT: 'VAT',
  OTHER: 'Tax',
};

/** A charge (the app's `chargeLabel`). */
export const CHARGE_LABELS: Record<string, string> = {
  SERVICE_CHARGE: 'Service charge',
  PACKAGING: 'Packing',
  DELIVERY: 'Delivery',
};

export const orderTypeLabel = (code: string) => ORDER_TYPE_LABELS[code] ?? displayText(code);
export const paymentKindLabel = (code: string) => PAYMENT_KIND_LABELS[code] ?? 'Other';
export const documentTypeLabel = (code: string) => DOCUMENT_TYPE_LABELS[code] ?? displayText(code);
export const sectionLabel = (code: string) => SECTION_LABELS[code] ?? displayText(code);
export const taxComponentLabel = (code: string) => TAX_COMPONENT_LABELS[code] ?? displayText(code);
export const chargeLabel = (code: string) => CHARGE_LABELS[code] ?? displayText(code);
