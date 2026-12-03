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

## Deployment (2026-12-03)

`deploy/server/*` and `.github/workflows/deploy.yml` follow **pos-backend `99b1189`**'s
`deploy/server` and `.github/workflows/deploy.yml`: the same scripts, the same three jobs and the
same SSH handling, changed for a Next.js console — no database, no migrations, `/healthz` in place
of `/ready`, and one image per environment (its API origin is compiled in), tagged
`<env>-<sha>`, which `config.sh` refuses to run in the other environment. They are not verbatim
copies, so they carry no line; a fix to the SSH or rollback handling in one belongs in the other.
