# eatinsta-pos-admin

Eatinsta's super admin: the one console for everything we run, online and offline.
It began as the POS pilot's small admin (EATINSTA_O1_TRACKING_PLAN, Part W).
It makes **activation keys** (each for one business, with its QR code and a WhatsApp-ready message),
revokes them, and lists the **installs** of the app that check in with them and
the **stores** whose phone sends its sales (EATINSTA_M2A_INSIGHTS_PLAN): their
phones, the figure checks, its sales (the analytics Eatinsta Insights shows the
owner, drawn by Insights' own components), erasing a store's sales on request, and
revoking one phone's sales token.

**The rest of Callvcal's sections that have something real behind them here:**
- **Overview**: the dashboard, every figure counted by the server when the page opens.
- **Business management**: All, Active and Deleted Business, Business Types, and one business's page
  (its activation key and plan, store details, members, stores, brands and outlets, saved data, activity).
  A business is an account (a tenant): create one for a user or a new owner, with the key to share; suspend, close, restore, take off
  trial; replace its key or bring one back; its members' roles, block, remove, restore. One made here says
  "Not started" until a phone uses its key. Only the erase buttons on its page delete anything, and they
  are for an owner's request.
- **Saved data** (pos-backend D82): one phone of a shop sends us a copy of its records once a day, after its
  owner said yes on the phone. Settings → Daily copy says which shops may save (none, chosen shops, all) and
  how often; a business's Saved data tab shows the state, the day it is complete up to and how many records we
  hold, never the records themselves, and opens or closes it for that shop. The list has a column and a filter.
- **User management**: All, Blocked and Deleted Users, and one user's page (mobile number, businesses,
  phones, sessions, activity). Only a name can be edited: how a person signs in is never changed here. An Eatinsta
  admin's account is managed in Admin Management only.
- **Live Operations**, **Sales & Analytics** and **System Health**. System Health and API Logs count what the
  server records: all requests of this console, and only the failed or slow ones of phones and websites.

- **Product learning** (pos-backend D89), under AI assistant: the job that reads what clothes shops sell, so
  that LabPOS can match an outfit to a customer. It has the job's switch and hours, Run now (which works with the
  schedule off too, but not with the AI assistant off), the latest runs with their errors and cost, and the
  product learning table. No customer and no photo of one is ever there: the server keeps none.

Suspending, closing, blocking and deleting end sign-in to the web, Insights and this console. Suspending or
closing a **business** also reaches its phones (pos-backend D81): its activation key stops counting, so the
sales upload, the daily copy, the cloud backups and the AI assistant stop, and the pages locked for unpaid
owners lock. Its phones keep billing, and activating the business brings all of it back. Blocking or deleting
a **person** does not reach into the app.

**Admin Management** (from Callvcal's super admin, on our own data): admin users, roles,
the permission matrix, the roles a new store starts with, Admin Activity, Audit Logs, API Logs,
Server Logs and Admin Settings. What an admin sees, in the rail and in ⌘K, is what their role
opens; pos-backend checks it again on every request.

**A store's photos** come straight from pos-backend's own address, which `img-src` in
`src/lib/security-headers.ts` allows. If they move to another host, name that host there: until then a photo
shows as a link with its name.

It is not a store's own dashboard (that is `pos-business`) and it is not
`Pos/eatinsta-admin` (Nolia's live admin for a different backend, which this repo
never touches). It talks to **pos-backend**: `/v1/auth/*` to sign in, then
`/v1/platform/*`, which only a **platform admin** may call.

Next.js 16.4.6 (App Router, Turbopack) · React 19.3 · TypeScript 5 · Tailwind CSS 4 ·
TanStack Query 5 · Radix primitives: pos-business's stack and versions.

---

## Running it

| What | Port | Command |
|---|---|---|
| pos-backend for the admin | `4210` | in pos-backend: `PORT=4210 CORS_ORIGINS=http://localhost:3310,http://localhost:3311 npm run dev` |
| The admin, development | `3310` | `npm run dev` |
| The admin, production build | `3311` | `npm run build && npm run start` |

```bash
npm ci
cp .env.example .env.local     # optional: the defaults point at pos-backend on :4210
npm run dev                    # http://localhost:3310
```

Use the production build (`:3311`) for any check by eye: the development server
can serve stale CSS.

**Signing in needs a platform admin.** Being a pos-backend user is not enough. A Super
Admin adds people on the Admin User page. For the first one, or to get back in, in
pos-backend, against its own database (a grant gives the Super Admin role):

```bash
npm run platform-admin -- grant --login owner@spice-route.test --note "local"
npm run platform-admin -- list
npm run platform-admin -- revoke --login owner@spice-route.test
```

A signed-in account that is not a platform admin sees "This account is not an
Eatinsta admin" and Sign out, and nothing else. The server refuses every
`/v1/platform` call from it anyway; the screen only says so.

### Settings

Both are read at **build** time (Next inlines `NEXT_PUBLIC_*`), so rebuild after a change.

| Name | Default | Meaning |
|---|---|---|
| `NEXT_PUBLIC_API_BASE` | `http://localhost:4210` | pos-backend's address. Its `CORS_ORIGINS` must list this admin's origin. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | empty (no way in: the card says so) | The Google "Web application" OAuth client ID (pos-backend's `GOOGLE_CLIENT_ID`). It is required: Google is the only way in (EATINSTA_O2_GOOGLE_ONLY_PLAN, O2-R1). |

---

## Deploying

Push to `qa` to deploy https://qa.admin.eatinsta.com, to `production` for
https://admin.eatinsta.com; no other branch deploys anything. Each environment gets its own
image, because `next build` compiles the API origin and the Google client ID in. How it works,
the server folders, rollback and the GitHub settings it needs: `deploy/server/README.md`.

## How sign-in works here

- **Google only, sign-in only** (EATINSTA_O2_GOOGLE_ONLY_PLAN, G3; O2-R1).
  The one exception is a passkey (next point): no one-time code, no email and password, no
  sign-up. Every exchange sends `signInOnly: true`, so a Google account nobody
  has added is told "No Eatinsta account for this Google account. Ask an
  Eatinsta admin to add you." and nothing is created (O2-R7). An account that
  exists but is not an admin signs in and lands on the not-an-admin state.
  With no client id configured the card says so instead of showing a button
  that cannot work.
- **Passkeys** (pos-backend D93) are for three Google accounts named in pos-backend's
  `passkey-emails.ts`. Such an admin adds one in Admin Settings → Security, after the emailed
  code. It then signs in here beside Google, and confirms a protected change in place of the
  code. A passkey belongs to the address it was made on: production and QA need one each.
- **An admin is added, never self-made:** on the server
  (`npm run platform-admin -- grant`) or in Admin Management. An invite is the
  email address of their Google account; they are Invited until their first
  Google sign-in on it.
- **Tokens live in `sessionStorage`** (`eia.accessToken`, `eia.refreshToken`,
  `eia.tenantId`), never `localStorage`: the session ends with the tab.
- **Several businesses.** An access token is always for one business, and
  pos-backend answers `accessToken: null` to someone with several. The admin then
  picks the first with `POST /v1/auth/refresh` before anything else, stores it,
  and sends it with every later refresh. An account with no business cannot hold
  an access token and cannot use the admin.

---

## Where the code comes from

**The layout is Callvcal super admin's** (`callvcal-parking-ecosys/Callvcal_super_admin`): the
272px rail with groups, the 64px top bar (⌘K, theme, bell, account), the list toolbar with one
Filters button, the table card and its pager, the role cards. Measured against it, not only read.
**The colours are ours**: every one is a token in `globals.css` (light is pos-business's; `.dark`
turns the same tokens over). What Callvcal mocks (its bell, activity, logs and settings) is real here,
and a setting with nothing behind it was not copied.

The rest is built from **pos-business's own components, copied at `ee9e134`**. A file copied unchanged starts with
`// From pos-business ee9e134; keep in step.`; a file copied and changed says
which file it came from and what changed. `package.json` and `package-lock.json`
are pos-business's, with unused packages removed by `npm uninstall`, so every
shared package keeps pos-business's resolved version.

```
src/
  app/
    (app)/            behind RequireAuth → RequirePlatformAdmin → the shell
    login/            sign-in only
  components/
    ui/               pos-business's primitives, unchanged (tabs: its Menu tabs, taking the tabs as props)
    analytics/        Eatinsta Insights' analytics components, verbatim (PROVENANCE.md)
    shell/            the rail, the top bar, ⌘K
    admin/            Admin Management's pieces (role cards, dialogs, chips, export)
    business/ users/  how a business and an account look everywhere, and the dialogs that shut one out
    dashboard/        KPI cards, panels, the share ring, the column chart over time
    auth/             sign-in (Google, passkey) and confirming a protected change
    frame/            ListPage (the one list frame), DetailPage (one record, with tabs), MetricCard, Pagination, the admin gate
  lib/
    analytics/        Insights' answer types, money format, period and displayText, verbatim
    api/              client (sessionStorage, refresh with the business), endpoints, types
    nav.ts            the sections and the capability each needs: adding one is one line here
    session.tsx       the signed-in platform admin and Sign out
```

**ListPage** is the one frame every list page uses: the toolbar (search left; Filters, then the
page's actions, right), loading, error and empty states inside the card, then the table and its
pagination. No page builds its own card or toolbar.

---

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The analytics files copied from Eatinsta Insights (`PROVENANCE.md`) must stay
verbatim: `scripts/check-insights-copies.sh <path to eatinsta-insights>` prints
nothing when they are.
