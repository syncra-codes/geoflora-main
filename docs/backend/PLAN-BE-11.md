# PLAN-BE-11 — Frontend Integration & Gap Plan (`client/` & `public-site/`)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-11`
> - **Dependencies:** [PLAN-BE-01](PLAN-BE-01.md) through [PLAN-BE-09](PLAN-BE-09.md) (incremental per phase)
> - **Suggested Branch:** `feat/web/backend-integration-<phase>`
> - **Status:** Planned

---

## 1. Scope, Assumptions & Incremental Cutover Strategy

Both web frontends — the **Staff Portal (`client/`)** and the **Public Website (`public-site/`)** — are **still incomplete and actively evolving**. Several screens exist as browser-local preview flows backed by `localStorage` / `sessionStorage` (`geoflora:*` keys) or static JSON fixtures, while other required screens have not been built yet.

This module defines how to connect what exists today **incrementally**, without blocking on unfinished UI work or doing a risky big-bang rewrite:

- **Service adapter layer:** Isolate API calls inside `client/src/services/*.service.js` (and `public-site/app/_lib/` or `public-site/lib/` fetch helpers) so components never call `fetch` or read `localStorage` directly.
- **Per-module cutover:** Transition one domain at a time using explicit phase branches and optional transition flags (e.g., `VITE_API_MODE=api` or per-module switches) so wired modules talk to Express + MongoDB while unbuilt/in-progress screens continue functioning without regressions.
- **Branching, QA & two-stage hosting (`main` Vercel prototype → `dev` integration → local laptop backend → Render):**
  - **`main` (Live Vercel Milestone — QA First):** Once the frontend prototype is complete on `dev`, merge `dev` → `main` so **Vercel** hosts the live frontend prototype (*without* deploying `server/` yet, avoiding confusion). **QAs test `main` first**, and `dev` is promoted to `main` only on Kyle-approved milestones.
  - **`dev` (Active PR Integration):** Developers branch off `dev`, open PRs into `dev`, and test against the latest accepted commits on `dev`.
  - **Stage A (Now — Backend local on Kyle's laptop):**
    - Keep `VITE_API_BASE_URL` / `NEXT_PUBLIC_API_BASE_URL` **unset** (or `VITE_API_MODE=preview`) on Vercel `main` so the live frontend prototype stays cleanly in preview mode and **never** attempts mixed-content calls to `http://localhost:5000`.
    - **Critical scaffold fix:** `client/src/services/index.js` currently hardcodes fallback `'http://localhost:5000/api'`. Phase F1 must replace that fallback with relative `'/api'` (when API mode is enabled) or preview mode when unset.
    - Locally on Kyle's laptop, `client/` (`:5173`) calls relative `/api/*` forwarded by Vite proxy (`client/vite.config.js`) to `http://localhost:5000` (`BE-01`), and `public-site/` (`:3000`) uses `NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api` (allowed via `CORS_ORIGINS`).
  - **Stage B (Later — Render deployment on Kyle's go-ahead, then `dev` → `main`):**
    - **Recommended:** Deploy `server/` to **Render** (+ MongoDB Atlas) and add a `/api/:path*` → `https://<render-service>.onrender.com/api/:path*` rewrite in `vercel.json` **before** the SPA `/admin`/`/catalog`/`/verification` rewrites so `client/` and `public-site/` remain **same-origin** on Vercel (zero CORS overhead, `HttpOnly; SameSite=Lax; Secure` cookies work cleanly, and `<img src="/api/media/:fileId">` loads `restricted` images natively).
    - **Alternative (direct cross-origin):** Set `VITE_API_BASE_URL` / `NEXT_PUBLIC_API_BASE_URL` to `https://<render-service>.onrender.com/api`, add Vercel `main`/preview origins to `CORS_ORIGINS`, and use `SameSite=None; Secure` cookies (or Bearer refresh tokens + blob fetch for `restricted` images).

---

## 2. Shared Frontend Prerequisites (Phase F1 — Build Before Screen Wiring)

1. **HTTP API Client (`client/src/services/index.js`):**
   - Replace the existing 4-line `baseUrl` stub with a reusable `fetch` wrapper supporting:
     - `credentials: 'include'` (for `HttpOnly` refresh cookie support if selected in `BE-03`).
     - In-memory `Authorization: Bearer <accessToken>` header attachment.
     - Single-flight `401` retry calling `POST /api/portal/auth/refresh` before redirecting to sign-in.
     - Standard error envelope parsing (`{ error: { code, message, details } }`).
     - `FormData` multipart upload support (omitting manual `Content-Type` so the browser sets the boundary).
2. **`AuthContext` & `ProtectedRoute.jsx`:**
   - Replace the no-op `client/src/components/ProtectedRoute.jsx` (`<Box>{children}</Box>`) with a real session guard enforcing:
     - Unauthenticated visitors redirect to `/admin/access/sign-in` or `/verification/access/sign-in`.
     - Role separation (`super_admin` for `/admin/*` & `/catalog/*`; `admin` for `/verification/*`).
     - `mustChangePassword: true` redirects to the password setup step before workspace entry.
     - Authenticated user profile (`displayName`, `email`, `role`, `accessLevel`) replaces hardcoded `"Harry"` / `"Bruce"` props passed into `AccountMenu.jsx`.
3. **Sign-Out Wiring (`client/src/components/useSignOutDialog.jsx`):**
   - Call `POST /api/portal/auth/logout`, clear in-memory access token and user state, and redirect to the appropriate sign-in route.

---

## 3. Existing Staff Portal (`client/`) Screen-to-API Wiring Matrix

| Existing Route(s) | Primary File(s) | Current Local Key / Source | Target Backend Endpoint(s) | Blocking Module | Notes |
| --- | --- | --- | --- | --- | --- |
| `/admin/access/:step`, `/verification/access/:step` | `components/StaffAccess.jsx` | In-memory preview state | `POST /api/portal/auth/login`, `/setup-password`, `/refresh`, `/logout`, `GET /me` | BE-03 | Remove hardcoded `harry@example.test` / `bruce@example.test` demo defaults once auth is live |
| `/admin` | `pages/Dashboard.jsx` | Static / local preview counts | `GET /api/portal/admin/dashboard` | BE-06 | Show real status counts, queue counts, live release version, and recent activity |
| `/catalog`, `/catalog/new`, `/catalog/oleander/edit`, `/catalog/oleander/revise` | `pages/Catalog.jsx`, `pages/plant-editor/PlantEditor.jsx`, `SourcePicker.jsx`, `oleander.js` | `geoflora:sample-oleander:v1`, `geoflora:published-oleander-draft:v1`, `geoflora:new-plant:v1`, `geoflora:new-plant-submission:v1`, `geoflora:oleander-revision:v1` | `GET/POST /api/portal/admin/plants`, `GET/PATCH /:id`, `POST /:id/transitions`, `POST /:id/image` | BE-04, BE-06, BE-09 | Generalize hardcoded `oleander` routes to dynamic `/catalog/:id/edit` and `/catalog/:id/revise` |
| `/admin/sources` | `pages/sources/SourcesLibrary.jsx`, `SourceDialog.jsx`, `library.js` | `geoflora:sources-library:v1` | `GET/POST /api/portal/admin/sources`, `GET/PATCH/DELETE /:id`, `POST /:id/report-problem` | BE-06 | Keep error recovery UI for `409 SOURCE_IN_USE` and API outages |
| `/admin/texts` | `pages/sources/SharedTexts.jsx` | `geoflora:warning-templates:v1` | `GET/POST /api/portal/admin/settings/warnings`, `PATCH /:id` | BE-06 | Shared toxic/non-consumption warning templates |
| `/admin/review*` | `pages/admin-workflow/AdminWorkflow.jsx`, `Review.jsx`, `GisReview.jsx`, `ReviewFollowup.jsx`, `workflowState.js`, `gisDecision.js` | `geoflora:oleander-admin-preview:v1`, `geoflora:gis-oregano-review:v1` | `POST /api/portal/admin/plants/:id/transitions`, `/api/portal/admin/provinces`, `/api/portal/admin/records*`, `/api/portal/admin/sightings*`, `GET /api/portal/admin/notifications`, `POST /api/portal/admin/notifications/:id/retry` | BE-04, BE-06, BE-09 | Replace hardcoded sample records (`oleander`, `oregano`) and update legacy privacy copy in `GisReview.jsx` |
| `/admin/publish*` | `pages/admin-workflow/Publishing.jsx`, `PublishState.jsx`, `workflowState.js` | `geoflora:oleander-admin-preview:v1` | `GET /api/portal/admin/releases`, `GET /:version`, `POST /publish`, `POST /:version/rollback` | BE-05, BE-06 | Handle `409 CONFLICT` / `problem_found` source blockers cleanly |
| `/admin/accounts/*`, `/super-admin/accounts/*` | `pages/accounts/AccountManagement.jsx`, `accountsData.js`, `pages/super-admin/AdminOversight.jsx`, `oversightData.js` | `geoflora:ad7-accounts-preview:v1`, `geoflora:sa7-oversight-preview:v1` | `/api/portal/admin/accounts*` (`?role=admin` / `?role=super_admin`), `/api/portal/admin/credential-requests*`, `/api/portal/admin/audit-logs`, `POST /api/portal/auth/change-password` | BE-03, BE-04, BE-06 | Keep both UI views as currently built (decided v1) |
| `/verification/*`, `/verification/profile/*` | `pages/verifier/VerifierWorkflow.jsx`, `VerifierProfile.jsx`, `VerifierShell.jsx`, `verifierData.js` | `geoflora:b1-verifier-preview:v1` | `/api/portal/verifier/*`, `POST /api/portal/auth/change-password`, `POST /api/portal/auth/credential-request` | BE-03, BE-04, BE-06 | Enforce read-only UI for `accessLevel === 'read_only'`; update legacy privacy copy in `VerifierWorkflow.jsx` |

---

## 4. Known Missing & Incomplete Frontend Components (Gap Tracker)

Track incomplete or unbuilt frontend work explicitly so backend contracts stay ready without assuming these screens already exist:

1. **Admin GIS Management Workspace (`/admin/gis`) — Not built yet**
   - `client/src/components/StaffShell.jsx` currently lists `['GIS', map]` with no route (`aria-disabled="true"`), and `/map` in `client/src/App.jsx` redirects to `/catalog`.
   - Needed: occurrence list/filter view + create/edit occurrence form with an **exact coordinate (`lat`/`lng`) map pin picker**, `provinceId` selector, source citation link, and workflow handoff action (`BE-06`).
2. **Excel / GBIF / iNaturalist Bulk Import UI (`/admin/imports`) — Not built yet**
   - Needed: `.xlsx`/`.csv` upload screen, staged validation & duplicate-warning table, coordinate/`provinceId` review, and batch approve/reject controls (`BE-08`).
3. **Dynamic Item Routing — Partially hardcoded**
   - `client/src/App.jsx` currently hardcodes `/catalog/oleander/edit` and `/catalog/oleander/revise`, and review screens center on fixed sample items (`oleander`, `oregano`).
   - Needed: parameterized routes (`/catalog/:id/edit`, `/catalog/:id/revise`, `/admin/review/catalog/:id`, `/admin/review/gis/:id`, `/admin/review/triage/:id`).
4. **Real Plant & Sighting Image Upload / GridFS Preview — Incomplete**
   - `PlantEditor.jsx`, triage, and Verifier screens need `multipart/form-data` upload wired to `POST /api/portal/admin/plants/:id/image` and authenticated rendering of `restricted` GridFS images served by `GET /api/media/:fileId` (`BE-09`).
5. **Legacy Privacy Copy Updates — Outdated text**
   - `client/src/pages/admin-workflow/GisReview.jsx` and `client/src/pages/verifier/VerifierWorkflow.jsx` still display copy stating `"No precise coordinates are stored or displayed"`. Update those strings to reflect exact coordinates stored/displayed with public uploader anonymity.
6. **Account Management vs Super Admin Oversight views — Decided (v1)**
   - Keep both `/admin/accounts/*` (`AccountManagement.jsx`) and `/super-admin/accounts/*` (`AdminOversight.jsx`) as currently designed in the UI, backed by the same `/api/portal/admin/accounts*` endpoints (`super_admin`) using `?role=admin` / `?role=super_admin` filters.
7. **Legacy Unrouted Scaffolds Cleanup**
   - Decide whether to retire or repurpose unrouted files (`AdminPanel.jsx`, `MapView.jsx`, `VerificationQueue.jsx`, `AppShell.jsx`) as real routes replace previews.
8. **Public Website (`public-site/`) Live Data & Static Export Constraints — Incomplete**
   - `public-site/next.config.ts` currently uses `output: "export"`, and `public-site/app/(explore)/preview-data.ts` reads hardcoded static files (`public/luzon-province-records.json` and 2 featured plants from `landing-content.ts`).
   - Needed:
     - Fetch live published data from `GET /api/public/plants`, `/api/public/plants/:slug`, `/api/public/map/pins`, `/api/public/map/provinces`, `/api/public/provinces`, `/api/public/sources`, and `/api/public/settings/warnings`.
     - Render plant and sighting images from GridFS via `GET /api/media/:fileId`.
     - Add an exact map pin layer inside `atlas-explorer.tsx` / `luzon-map.tsx` displaying published pins anonymously (zero uploader names) alongside province shading/counts.
     - Keep `output: "export"` compatible with `scripts/assemble-web.mjs` and `vercel.json`, and fetch live plant catalog/detail data client-side from `/api/public/*` so newly published plants appear immediately without rebuilding `public-site/` (decided — §6).
     - Clarify `/scan` page scope (interactive browser demo vs companion link to the mobile app where on-device leaf ID runs).

---

## 5. Phased Cutover Order (One Integration Slice per PR)

| Phase | Scope | Key Frontend Files | Backend Dependency |
| :---: | --- | --- | --- |
| **F1** | HTTP client, `AuthContext`, `ProtectedRoute`, `StaffAccess`, sign-out, Vite `/api` proxy | `client/vite.config.js`, `services/index.js`, `components/ProtectedRoute.jsx`, `components/StaffAccess.jsx`, `components/AccountMenu.jsx`, `components/useSignOutDialog.jsx` | BE-01, BE-03 |
| **F2** | Plant Data list, dynamic `PlantEditor`, `SourcesLibrary`, `SharedTexts`, GridFS image upload/display | `App.jsx`, `Catalog.jsx`, `PlantEditor.jsx`, `SourcePicker.jsx`, `SourcesLibrary.jsx`, `SharedTexts.jsx` | BE-05, BE-06, BE-09 |
| **F3** | Admin Review Queue, `GisReview` (+ copy fix), `ReviewFollowup`, `VerifierWorkflow` (+ copy fix), `VerifierProfile`, plus new `/admin/gis` screen when ready | `AdminWorkflow.jsx`, `Review.jsx`, `GisReview.jsx`, `ReviewFollowup.jsx`, `VerifierWorkflow.jsx`, `VerifierProfile.jsx`, new GIS view | BE-04, BE-06 |
| **F4** | `Publishing` / rollback, `AccountManagement` / `AdminOversight` + Audit Log, plus new `/admin/imports` UI when ready | `Publishing.jsx`, `PublishState.jsx`, `AccountManagement.jsx`, `AdminOversight.jsx`, new Imports view | BE-05, BE-06, BE-08 |
| **F5** | `public-site/` live `/api/public/*` + `/api/media/:fileId` cutover, exact pins + province counts, dynamic plant detail routing | `public-site/next.config.ts`, `preview-data.ts`, `catalog-browser.tsx`, `plants/[plant]/page.tsx`, `atlas-explorer.tsx`, `luzon-map.tsx` | BE-05, BE-09 |

---

## 6. Integration Decisions (Resolved)

- **Decided — `public-site/` dynamic plant routing:** Keep `output: "export"` compatible with `scripts/assemble-web.mjs` and Vercel, and fetch live plant catalog/detail data client-side from `/api/public/*` (local Express in Stage A; **Render** via Vercel `/api/:path*` rewrite in Stage B).
- **Decided (v1) — `/admin/accounts/*` and `/super-admin/accounts/*`:** Keep both existing UI views as currently built, backed by the same `/api/portal/admin/accounts*` (`super_admin`) endpoints with role filters.
- **Decided — Authenticated `<img>` rendering for `restricted` GridFS media:** Simplest path — same-origin `HttpOnly` cookie (works automatically locally via Vite `/api` proxy in Stage A when both `client/` and `server/` run locally, and via Vercel `/api/:path*` rewrite → **Render** in Stage B).

---

## 7. Acceptance Criteria & Verification

- Each completed phase removes its corresponding `geoflora:*` `localStorage` / `sessionStorage` business-data dependency (no silent fallback to stale mock fixtures in API mode).
- Unauthenticated navigation to `/admin/*` or `/verification/*` redirects cleanly to sign-in; `admin` (Verifier) users are blocked from `super_admin` routes (`403` / redirect).
- Staff portal (`client/`) and public site (`public-site/`) both read live data and GridFS `/api/media/:fileId` images from the same local Express + MongoDB instance, with zero uploader/submitter names exposed publicly.
- Still-unbuilt FE modules (`/admin/gis`, `/admin/imports`) remain explicitly tracked and cleanly gated without breaking wired workflows.
