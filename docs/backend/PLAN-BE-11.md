# PLAN-BE-11 — Frontend Integration (`client/` & `public-site/`)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-11`
> - **Dependencies:** [PLAN-BE-01](PLAN-BE-01.md) through [PLAN-BE-09](PLAN-BE-09.md) (incremental per phase)
> - **Suggested Branch:** `feat/web/backend-integration-<phase>`
> - **Status:** F1 to F5 built (`feat/web/backend-integration-f1`, `-f2a`, `-f2b`, `-f3a` to `-f3i`, `-f5`); deploying the API is not part of this plan

---

## 1. Scope & Cutover Strategy

Both frontends, the **Staff Portal (`client/`)** and the **Public Website (`public-site/`)**, have their screens built (re-audit of `dev` `6fb6f5d`, `2026-12-23`). This module replaces their browser storage and static data with the API; §4 lists the small changes wiring needs. Features the screens still lack are in [FRONTEND-GAPS](FRONTEND-GAPS.md).

- **Service layer:** API calls live in `client/src/services/*.service.js` and `public-site` fetch helpers. Components never call `fetch` or read `localStorage` directly.
- **Per-module cutover:** one domain per PR, switched with `VITE_API_MODE=api` or per-module switches, so unwired screens keep working in preview mode.
- **Branching and two-stage hosting:**
  - **`main`** hosts the frontend prototype on Vercel for QA. Keep `VITE_API_BASE_URL` / `NEXT_PUBLIC_API_BASE_URL` unset (or `VITE_API_MODE=preview`) there, so it never calls `localhost`.
  - **`dev`** takes the integration PRs.
  - **Stage A (now):** backend on Kyle's laptop. `client/` (`:5173`) calls `/api/*` through the Vite proxy to `:5050`; `public-site/` (`:3000`) uses `NEXT_PUBLIC_API_BASE_URL=http://localhost:5050/api` with `CORS_ORIGINS`.
  - **Stage B (on Kyle's go-ahead):** deploy `server/` to Render with MongoDB Atlas and add a `/api/:path*` rewrite to `vercel.json` **before** the portal rewrites, so both sites stay same-origin and restricted `<img>` requests carry the cookie. A direct cross-origin setup is possible but needs `SameSite=None` cookies.

---

## 2. Shared Prerequisites (Phase F1)

1. **HTTP client (`client/src/services/index.js`):** replace the stub, including its hardcoded `http://localhost:5000/api` fallback, with a `fetch` wrapper: relative `/api`, `credentials: 'include'`, in-memory Bearer token, one shared refresh on `401`, the error envelope, and `FormData` uploads.
2. **`AuthContext` and `ProtectedRoute`:** replace the no-op guard. Signed-out users go to `/admin/access/sign-in` or `/verification/access/sign-in`; `super_admin` for `/admin/*` and `/catalog*`; `admin` for `/verification/*`; `isOwner` for `/super-admin/*`; `mustChangePassword` goes to the setup step. The signed-in profile replaces the hardcoded names and emails.
3. **Access states:** map API results to the existing `StaffAccess` steps: wrong password, `429` (paused), disabled, setup, service unavailable, session ending soon (from `sessionExpiresAt`), expired and signed out.
4. **Sign out:** `POST /api/portal/auth/logout`, clear the token and user, return to sign-in.

---

### F1 as built

- `useSyncExternalStore` over one auth store takes the place of `AuthContext`; `RequireAccess` is the route guard.
- There is no "session ending soon" redirect: a session lasts 7 days from sign-in and cannot be extended, so the screen goes straight to "Session expired".
- Password change and signed-in devices on the account and profile screens are not connected yet; they move with accounts in F4.

---

## 3. Screen-to-API Matrix

Paths under `/api/portal` unless they start with `/api`. Every `geoflora:*` key below is `…:v1`.

### 3.1 Access, dashboard and catalog

| Route(s) | Current source | Endpoints | Module |
| --- | --- | --- | --- |
| `/admin/access/:step`, `/verification/access/:step` | In-memory preview | `auth/login`, `refresh`, `logout`, `me`, `setup-password` | BE-03 |
| `/admin` | Static counts | `admin/dashboard` | BE-06 |
| `/catalog` | `sample-oleander`, `published-oleander-draft` | `admin/plants` (search, status, toxic, completeness, has sources, sort, page) | BE-06 |
| `/catalog/new`, `/catalog/oleander/edit`, `/catalog/oleander/revise` | `new-plant`, `new-plant-submission`, `sample-oleander`, `published-oleander-draft`, `oleander-revision` | `admin/plants`, `plants/duplicates`, `plants/:id`, `plants/:id/transitions`, `plants/:id/image`, `admin/sources`, `admin/settings/warnings` | BE-04, BE-06, BE-09 |
| `/admin/sources` | `sources-library` | `admin/sources`, `sources/:id`, `sources/:id/usage`, `sources/:id/report-problem` | BE-06 |
| `/admin/texts` | `warning-templates` | `admin/settings/warnings` | BE-06 |

### 3.2 Review, GIS and publishing

| Route(s) | Current source | Endpoints | Module |
| --- | --- | --- | --- |
| `/admin/review`, `/admin/review/oleander`, `/admin/review/gis` | `oleander-admin-preview`, `gis-oregano-review` (session) | `admin/review-queue`, `plants/:id/transitions`, `records/:id`, `records/:id/transitions` | BE-04, BE-06 |
| `/admin/review/triage` | Sample sighting | `admin/sightings/:id`, `sightings/:id/triage`, comments | BE-04, BE-06 |
| `/admin/review/notification` | Sample states | `admin/notifications`, `notifications/:id/retry` | BE-06, BE-09 |
| `/admin/gis`, `/admin/gis/:plantId` | `gis-workspace-preview` | `admin/gis/plants`, `admin/records`, `admin/provinces`, `records/:id/transitions` | BE-04, BE-06 |
| `/admin/gis/import`, `/admin/gis/import/excel` | Sample rows | `admin/imports/occurrences`, `imports/excel`, `imports/:id`, `imports/:id/accept`, `imports/:id/reject` | BE-08 |
| `/admin/publish`, `publish/result`, `publish/history`, `publish/history/:version` | `oleander-admin-preview` | `admin/releases/pending`, `releases`, `releases/:version`, `releases/publish`, `releases/:version/rollback` | BE-05, BE-06 |

### 3.3 Accounts

| Route(s) | Current source | Endpoints | Module |
| --- | --- | --- | --- |
| `/admin/accounts`, `/admin/accounts/:id` | `ad7-accounts-preview` | `admin/accounts?role=admin`, `accounts/:id`, `accounts/:id/reset-password` | BE-06 |
| `/admin/accounts/:id/credential-request` | `ad7-accounts-preview` | `admin/credential-requests`, `credential-requests/:id/decide`, `/api/media/:fileId` | BE-06, BE-09 |
| `/admin/accounts/me` | `ad7-accounts-preview` | `auth/change-password`, `auth/sessions`, `sessions/revoke-others` | BE-03 |
| `/admin/accounts/activity` | `ad7-accounts-preview` | `admin/audit-logs` | BE-04, BE-06 |
| `/super-admin/accounts`, `:id`, `me`, `activity` | `sa7-oversight-preview` | `admin/accounts?role=super_admin` (owner only) plus the same session and audit endpoints | BE-03, BE-06 |

### 3.4 Verifier

| Route(s) under `/verification` | Current source | Endpoints | Module |
| --- | --- | --- | --- |
| index, `queue`, `queue/:view`, `entry/:id`, `record/:id`, `record/:id/duplicate`, `outcome/:kind/:id` | `b1-verifier-preview` | `verifier/dashboard`, `verifier/queue`, `entries/:id`, `entries/:id/decision`, `records/:id`, `records/:id/decision`, `records/:id/duplicates`, comments, `decisions/:reviewId/undo` | BE-04, BE-06 |
| `sightings`, `sightings/review/:id`, `sightings/counts`, `sightings/counts/:countId` | `b2-sightings-preview` | `verifier/sightings`, `sightings/:id/decision`, `sightings/counts` | BE-04, BE-06, BE-09 |
| `names` | `vr5-names-preview` | `verifier/names`, `names/:id/decision` | BE-06 |
| `reference`, `reference/:tab`, `reference/plant/:id`, `:section` | Sample data | `verifier/reference/*` | BE-06 |
| `history` | Sample data plus decisions | `verifier/history` (`format=csv` for export) | BE-06 |
| `profile`, `profile/devices`, `profile/credential-change` | `b1-verifier-preview` | `auth/me`, `auth/change-password`, `auth/sessions`, `sessions/revoke-others`, `auth/credential-request` | BE-03, BE-09 |

### 3.5 Public website

| Route(s) | Current source | Endpoints | Module |
| --- | --- | --- | --- |
| `/map` | `public/luzon-province-records.json` | `/api/public/map/provinces` (same shape; province outlines stay static) | BE-05 |
| `/`, `/plants` | `landing-content.ts`, `preview-data.ts` | `/api/public/plants`, `release` | BE-05 |
| `/plants/view?plant=` (new; replaces `/plants/[plant]`) | Two built-in pages | `/api/public/plants/:slug` | BE-05 |
| `/scan`, `/[info]` | Static | None | None |

`public-site/` keeps `output: "export"` and fetches live data in the browser (decision 7). `/scan` is a static page that sends visitors to the app.

---

## 4. Frontend Changes Wiring Needs

These are integration edits to finished screens, not new design.

1. **Dynamic routes:** replace the fixed `oleander` and `oregano` routes and data with `:id` parameters in `App.jsx` and `AdminWorkflow.jsx`.
2. **Server lists:** load provinces (all Luzon, not the 4 in the GIS dialog), plants, sources and templates from the API; page lists on the server (20 for accounts and Verifier lists, 10 for sources and templates).
3. **Images:** send editor images and credential evidence as `multipart/form-data`; show restricted images through `/api/media/:fileId`.
4. **Super Admin:** take the role label and protection rules from `isOwner` (decision 10).
5. **Exact location:** coordinate inputs, maps and new wording ([FRONTEND-GAPS](FRONTEND-GAPS.md) §1).
6. **Public plant pages:** add `/plants/view` and retire the two built-in plant pages (decision 17).
7. **Scaffold cleanup:** retire the unrouted `AdminPanel.jsx`, `MapView.jsx`, `VerificationQueue.jsx` and `AppShell.jsx` if nothing imports them.

### 4.1 Capabilities With No Screen
These stay API-only until someone asks for a screen:
- Applying a Verifier's name decision to the catalog.
- *(Entering latitude and longitude is now required; see [FRONTEND-GAPS](FRONTEND-GAPS.md) L1.)*
- Marking a source `checked`.

---

## 5. Phased Cutover Order

| Phase | Scope | Backend dependency |
| :---: | --- | --- |
| **F1** | HTTP client, `AuthContext`, `ProtectedRoute`, `StaffAccess`, sign-out, Vite `/api` proxy | BE-01, BE-03 |
| **F2** | Catalog, `PlantEditor`, sources, templates, image upload and display | BE-04, BE-06, BE-09 §2 |
| **F3** | Admin review queue and triage, GIS workspace, all Verifier screens | BE-04, BE-06 |
| **F4** | Publishing and rollback, accounts, oversight and activity log | BE-05, BE-06, BE-09 §3 |
| **F4b** | Excel and occurrence imports | BE-08 |
| **F5** | Public website: live map counts and plant catalog | BE-05 |

---

### F2a as built

F2 is split: **F2a** is the Sources Library and Shared app texts, which the plant editor needs; **F2b** is the catalog list, the plant editor and images.

- `/admin/sources` and `/admin/texts` have an API version of each screen; preview mode keeps the old one.
- `GET admin/sources` gained `sort` (`added`, `title`, `year`; the default stays last updated), so the screen's sort choices work across pages.
- Shared texts has no usage or checked columns, because the server keeps neither. Its form writes toxicity warnings only, as the preview does, and now offers Fruit.
- A source can be deleted only while nothing uses it. Marking one `checked` still has no screen.

### F2b as built

- `/catalog`, `/catalog/new` and `/catalog/:id/edit` have API versions; preview mode keeps the `oleander` routes and screens. There is no separate revise route: a returned plant opens in the editor with the reviewer's reason and a resubmit button.
- The list is paged, searched, filtered and sorted by the server, ten to a page.
- The editor saves drafts, links library sources (or adds one from the picker), uploads the picture with its credit and license, and submits or resubmits. It saves unsaved changes before submitting or uploading.
- Readiness is worked out in the browser with the server's rules, and a client test compares the two.
- A plant with the Verifier, and any plant for a read-only account, cannot be edited.
- Still without a screen: posting a comment from the editor and removing a picture. The Admin decisions (send to the Verifier, return with notes) belong to the review queue in F3.

### F3a as built

F3 is split, and **F3a** is the Admin's review queue for catalog entries. The GIS workspace, sighting triage, review notifications and the Verifier screens are still to connect.

- `/admin/review` lists the server's queue on both tabs, searched, filtered, sorted and paged, ten to a page. "Waiting" counts the days since the entry reached the Admin.
- `/admin/review/plant/:id` shows the entry with its sources, history and comments. The Admin ticks the four checks and sends it to the Verifier, or returns it with notes, and can comment. A read-only account only reads.
- The editor links to this screen while an entry waits for the Admin. Both history lists call the Admin's approval "Sent to the Verifier".
- A map record shows on the GIS tab, but its Open button stays off until the GIS workspace is connected.
- Preview mode keeps the old queue and its `oleander` and `gis` routes.
- Not shown yet: taking a decision back within the ten seconds the server allows (decision 18).

### F3b as built

- `/admin/gis` lists plants with their record and province counts; `/admin/gis/:plantId` shows the records on a map and in a table. A record is added, edited, submitted and removed in one dialog.
- The map is drawn from the province outlines with no map library (`components/LuzonMap.jsx`). A click sets the exact point, or it is typed; the province comes from the point.
- `/admin/review/record/:id` is the Admin's review of a map record, and the queue's GIS tab opens it.
- The record routes now take `null` to clear the year, the uncertainty or the confidence.
- The two import screens were connected later, in F3i.

### F3c as built

- The Review Queue has a third tab, **Sightings**, listing what the app has sent by stage. Nothing listed them before.
- `/admin/review/sighting/:id` is triage: the photo, the point on the map, the plant match, the duplicate check, the four checks, and send, return or reject. A returned sighting can only be returned again or rejected, as the server allows.
- `/admin/review/notification` is the delivery log, with **Send again** on a failed email. A review screen links to the emails about its entry.
- The matched-plant list holds the first 100 catalog plants.

### F3d as built

- `/verification`, its queues and `/verification/entry/:id` are connected. The other Verifier screens say they are not connected yet.
- A decision shows the outcome page with **Undo** for the ten seconds the server allows. Reloading that page loses the undo; the decision stays in Review History.
- Entry review shows every filled field, its cited sources and which sections changed since the last decision.

### F3e as built

- `/verification/record/:id` and `/verification/sightings` (queue, review, verified counts) are connected.
- Record review shows the point on the Luzon outline, the source and any possible duplicates of the same plant.
- A sighting is compared with its matched catalog entry. Approval needs three checks; keeping it unverified needs no reason; rejecting does.

### F3f as built

- `/verification/names`, `/reference`, `/history` and `/profile` are connected, so every Verifier screen now uses the server.
- History exports a CSV of everything the filters match. The API client gained a blob download for it.
- Changing a password takes up the new session the server returns; other devices are signed out.

### F3g as built

- `/admin/publish`, its version history and version details are connected. There is no separate result page: publishing shows the outcome on the same screen.
- The checks cover every approved change. When only some are chosen, the server checks the choice again and its reasons are shown.
- Rollback is offered for versions older than the live one.

### F3h as built

- `/admin` shows the server's counts. The sample priorities are gone.
- `/admin/accounts` manages Verifiers and `/super-admin/accounts` manages Admins, with the same screens. A credential request is decided on the account's page.
- Both roles change their password and sign out other devices with the same panels.
- The activity log filters by date and subject. There is no per-person filter yet.

### F3i as built (phase F4b)

- `/admin/gis/import` fetches GBIF and iNaturalist records for chosen plants; `/admin/gis/import/excel` uploads a spreadsheet. Both hold the rows until the Admin accepts or rejects them.
- The batch is kept in the address, so a reload keeps the waiting rows. There is no list of past imports.
- In API mode, addresses that only the preview has now go to the dashboard instead of showing sample data.

### F5 as built

- The public website reads the API only when built with `NEXT_PUBLIC_API_URL`. Without it, as on the deployed site today, nothing changes.
- With it, `/plants`, `/plants/view?plant=<slug>` and the two maps show the published version. The map keeps its built-in outlines and draws one point per record.
- The home page's two illustrated plants and its "40 species" wording are marketing text and were left as they are.

---

## 6. Integration Decisions

- **Decided:** `public-site/` keeps `output: "export"` with client-side fetch. Decision 17: published plants are shown by `/plants/view`.
- **Decided (v1):** keep both `/admin/accounts/*` and `/super-admin/accounts/*`, backed by the same endpoints with role filters.
- **Decided:** restricted images use the same-origin `HttpOnly` cookie.

---

## 7. Acceptance Criteria & Verification

- Each finished phase removes its `geoflora:*` business data; API mode never falls back to sample data silently.
- Signed-out visits to `/admin/*`, `/catalog*`, `/super-admin/*` and `/verification/*` redirect to sign-in, and each role is blocked from the others' routes.
- Both sites read the same Express and MongoDB instance, and no uploader, submitter or reviewer identity reaches a public response.
