# Provenance

The store page's Sales card (EATINSTA_M2A_INSIGHTS_PLAN W2, M2a-R36) shows a
store's analytics with Eatinsta Insights' own components, so the two sites
cannot drift apart.

- **Copied from eatinsta-insights `830a345`** (I3), verbatim: `src/lib/analytics/*`,
  `src/components/analytics/**`, `test/cases.ts` and the section tests
  (`test/{format,overview,items,payments,orders,staff,adjustments,tax}.test.ts(x)`).
  Each carries `// From eatinsta-insights 830a345 (<path>); keep in step.` as its
  first line, and nothing else in it changes.
- `scripts/check-insights-copies.sh <path to eatinsta-insights>` compares every
  such file, after its first line, with `git show <sha>:<path>` there, and each
  JSON file below whole. It prints nothing when they are equal.

## Files that cannot carry a line

| File | From | How |
|---|---|---|
| `test/fixtures/sales-cases.json` | eatinsta-insights 830a345 (`test/fixtures/sales-cases.json`) | verbatim; itself pos-backend `bda66dd` (`contract/sales-cases.json`, B2), byte for byte |
