# Provenance

The store page's Sales card (EATINSTA_M2A_INSIGHTS_PLAN W2, M2a-R36) shows a
store's analytics with Eatinsta Insights' own components, so the two sites
cannot drift apart.

- **Copied from eatinsta-insights `830a345`** (I3), verbatim: `src/lib/analytics/*`,
  `src/components/analytics/**`, `test/cases.ts`, `test/display.test.ts` and the
  section tests
  (`test/{format,overview,items,payments,orders,staff,adjustments,tax}.test.ts(x)`).
  Each carries `// From eatinsta-insights <sha> (<path>); keep in step.` as its
  first line, and nothing else in it changes. The sha records the commit a file
  was copied FROM; it is not what the check compares against.
- **`scripts/copies-from-eatinsta-insights.tsv` is the list of every copy**, and
  `scripts/check-insights-copies.sh` is run by `npm test` (`npm run copies`).
  It proves each copy exists, carries its provenance line, and equals Insights'
  file at Insights' CURRENT head — so neither deleting a copy nor dropping its
  line passes any more, and Insights moving away from one is noticed (the
  websites' security review, findings 1 and 6; `test/copies.test.ts` pins the
  check itself). It finds the repo next to this one, or takes its path; with `-`
  it checks the list alone, for the moment a shared change is landing in both
  sites at once.

## Files that cannot carry a line

| File | From | How |
|---|---|---|
| `test/fixtures/sales-cases.json` | eatinsta-insights 830a345 (`test/fixtures/sales-cases.json`) | verbatim; itself pos-backend `bda66dd` (`contract/sales-cases.json`, B2), byte for byte |
