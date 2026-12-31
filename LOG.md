# GeoFlora (Web & Backend) — Development & Repository Log

> **Repository Scope:** React Web Curation & GIS Portal (`/client`) and Node.js/Express REST API (`/server`).
> **Project:** *GeoFlora: A Geospatial Information System and Mobile Catalog for Philippine Medicinal Flora with Computer Vision-Based Leaf Species Identification*
> **Conventions:** All timestamps are recorded in Philippine Standard Time (`UTC+8`). Entries are strictly ordered in **reverse-chronological order (newest at the top)** directly under `## 📋 Changelog Entries` — never above that heading and never appended at the bottom.

## 📋 Changelog Entries

### 2026-12-31 PHT — Use live plant data on public pages and add planting & care guides

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/all/real-public-data-and-plant-care`
* **Summary:** Added structured `careItems()` rendering for **"How to plant & care for it"** (`planting`, `light`, `water`, `soil`, `maintenance`, `pests`, `harvest`, `leaves`, `fruit`) on public plant profiles, wired `CatalogPreview` to live `/api/public/plants?limit=6` data when `apiMode` is active, updated public catalog scope copy from `40` to `10+`, added `featuredPlantsText()` so `MorePlants` loads featured plant names dynamically from the API with `"Plant A and Plant B"` fallback when no DB connection is available, replaced the leftover Vite favicon (`favicon.svg`/`icons.svg`) with the GeoFlora logo (`favicon.png`), removed the Vite dark-mode `#16171d` starter CSS and `"Loading…"` / `"Checking your sign-in…"` flash on refresh, imported `workflow.css` directly from `workflowUi.jsx` so lazy routes (`/catalog`, `/admin`, `/admin/sources`, `/admin/texts`) stay styled on direct refresh, computed `completeness` with `catalogReadiness()` in `sample-data.js` so seeded plants show `100%` instead of `0%`, added `docs/frontend/PLAN-FE-02.md` (full UI consistency, Admin Dashboard redesign, collapsible sidebar, button positioning, `Save draft` guard, `SourceDetails`/`Edit source` linked-plants checklist, crowdsource GIS table support, public `/plants`, `/map`, and `/plants/view` layout fixes, deferred Mapbox overlay note, and Figma sync reminder), and seeded all **10 official DOH-PITAHC medicinal plants** (`akapulko`, `ampalaya`, `bawang`, `bayabas`, `lagundi`, `niyog-niyogan`, `sambong`, `tsaang-gubat`, `ulasimang-bato`, `yerba-buena`) in `server/scripts/sample-data.js` with researched botanical profiles, full planting/care guides, and 13 `unverified` Luzon distribution records (10 published in `v1.0.0`, 3 pending/in review). Updated `docs/backend/sample-import.csv`, `docs/LOCAL-SAMPLE-DATA.md`, `server/tests/rules/sample-data.test.js`, lightened `.githooks/pre-push` to run only `scripts/ci-guardrails.mjs`, cleaned up `LOG.md` into strict reverse-chronological order (newest directly under `## 📋 Changelog Entries`), and updated `INSTRUCTIONS.md` to require post-merge local `dev` sync, top-of-log ordering, and pre-PR-only full local verification.
* **Files:** `public-site/app/public-api.ts`, `public-site/app/(explore)/plants/view/live-plant.tsx`, `public-site/app/(explore)/plants/page.tsx`, `public-site/app/catalog-preview.tsx`, `public-site/app/more-plants.tsx`, `public-site/app/landing-content.ts`, `public-site/app/landing-features.tsx`, `public-site/app/information.ts`, `public-site/tests/public-api.test.mjs`, `client/index.html`, `client/public/favicon.png`, `client/src/index.css`, `client/src/App.jsx`, `client/src/auth/RequireAccess.jsx`, `client/src/pages/admin-workflow/workflowUi.jsx`, `client/tests/rules.test.js`, `server/scripts/sample-data.js`, `server/tests/rules/sample-data.test.js`, `docs/backend/sample-import.csv`, `docs/LOCAL-SAMPLE-DATA.md`, `docs/frontend/PLAN-FE-02.md`, `CODEMAP.md`, `.githooks/pre-push`, `INSTRUCTIONS.md`, `LOG.md`.
* **Validation:** `npm run check:web:all`, `npm run lint --prefix server`, `server/tests/rules/sample-data.test.js`, and `npm run check:pr` run under Node 22.
* **Scope:** Analyst manual audit & changes PR. All 10 DOH-PITAHC plants are published with `unverified` Luzon map records.

### 2026-12-31 PHT — Execute PLAN-BE-15 zero-skip verification, optimization gates & E2E smoke

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** CI / Tooling
* **Branch / Commit Ref:** `chore/ci/zero-skip-verification-and-e2e`
* **Summary:** Fixed `E2E-01` (moved `staff.css` and `@fontsource/*` imports to `client/src/main.jsx` so lazy-loaded sign-in screens stay styled) and wired `useDebouncedValue` into `SharedTextsLive.jsx`. Added zero-skip blocking checks across `.githooks/`, `scripts/ci-guardrails.mjs`, `scripts/verify-web-integrity.mjs` (350 kB JS / 35 kB CSS budgets, `vercel.json` headers, unused `public-site` deps), `client/tests/rules.test.js`, `public-site/tests/rules.test.mjs`, Node 22 coverage floors in `client/` and `public-site/`, strict `no-console`/`no-alert` ESLint rules, root `check:scripts`/`check:web:all`/`check:all` scripts, multi-workspace `dependency-audit`, `push: [dev]` + `workflow_dispatch` triggers, and a Playwright `e2e-smoke` CI job (`tests/e2e/smoke.spec.mjs`).
* **Files:** `client/src/main.jsx`, `client/src/components/StaffShell.jsx`, `client/src/pages/sources/SharedTextsLive.jsx`, `client/eslint.config.js`, `public-site/eslint.config.mjs`, `client/package.json`, `public-site/package.json`, `client/tests/rules.test.js`, `public-site/tests/rules.test.mjs`, `.githooks/{pre-commit,commit-msg,pre-push}`, `scripts/ci-guardrails.mjs`, `scripts/verify-web-integrity.mjs`, `.github/workflows/web-validation.yml`, `playwright.config.mjs`, `tests/e2e/smoke.spec.mjs`, `package.json`, `package-lock.json`, `INSTRUCTIONS.md`, `CODEMAP.md`, `LOG.md`.
* **Validation:** `npm run check:web:all` and `npm run check:pr` run under Node 22. GitHub CI runs `repo-guardrails`, `server-tests`, `dependency-audit`, `build-and-lint`, and `e2e-smoke`.
* **Scope:** GitHub ruleset updates (`dev-2` required checks for `server-tests` & `e2e-smoke`, and `main` checks at next release) remain a repository setting for Kyle.

### 2026-12-31 PHT — Add PLAN-BE-15 zero-skip automated verification & optimization plan

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Docs
* **Branch / Commit Ref:** `docs/ci/automated-verification-plan`
* **Summary:** Added and tightened `docs/backend/PLAN-BE-15.md` based on the fresh full E2E audit (`dev` @ `f6eb6d8`, 38 route checks) and automated verification audit. Enforces zero-skip blocking CI gates, local Git hooks (`.githooks/`), mandatory optimization rules (bundle budget, `React.lazy()`, zero unused deps/assets, search debounce), consistency/security rule tests, coverage floors across all 3 workspaces, required Playwright E2E smoke checks, and the `E2E-01` sign-in CSS fix. No app or CI code changed.
* **Files:** `docs/backend/PLAN-BE-15.md`, `CODEMAP.md`, `LOG.md`
* **Validation:** `npm run check:pr` passed. Docs-only change; no build or app tests affected.
* **Scope:** Plan only. Untracked `docs/audits/` report stays local.

### 2026-12-31 PHT — Execute PLAN-FE-01 client security hardening, optimization & consistency

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Security / Performance
* **Branch / Commit Ref:** `feat/web/fe-hardening-and-optimization`
* **Summary:** Executed Tracks 1–3 of `PLAN-FE-01`: encoded URL path params across 8 API services, added `safeHref` for external links, fixed all `npm audit` findings in `client/` and `public-site/`, added cross-tab sign-out sync, added client upload pre-validation matching server limits (5 MB media / 10 MB import), added safe non-CSP security headers to `vercel.json`, added `React.lazy()` route code splitting, removed unused `@turf/turf` and `react-map-gl` plus unused/duplicate assets and dead files, added `AbortSignal` support and 250 ms search debounce across live search screens, fixed duplicate `details[0]` error text in `why()`, aligned `SharedTextsLive.jsx` pagination to 1-based, and parsed structured error envelopes in `public-site`.
* **Files:** `vercel.json`, `client/package.json`, `client/package-lock.json`, `public-site/package.json`, `public-site/package-lock.json`, `client/src/App.jsx`, `client/src/utils/{safeHref.js,upload.js,useDebouncedValue.js,useLoad.js}`, `client/src/services/{api.js,auth.service.js,index.js,accounts.service.js,gis.service.js,notifications.service.js,plants.service.js,reviews.service.js,sources.service.js,triage.service.js,verification.service.js}`, updated live screens, deleted unused assets/`App.css`/`theme.js`/`PageHeader.jsx`/`ProtectedRoute.jsx`, `public-site/app/{public-api.ts,(explore)/plants/view/live-plant.tsx}`, new/updated tests in `client/tests/` and `public-site/tests/`, `CODEMAP.md`, `LOG.md`.
* **Validation:** All `client` and `public-site` tests, ESLint (`--max-warnings=0`), `public-site` typecheck, `build:web`, `check:web -- --require-dist`, and `check:pr` run under Node 22.
* **Scope:** Track 4 (strict CSP, fail-closed `apiMode`, retiring prototype screens) stays held until backend hosting. `names.service.js` and `NameListLive.jsx` also updated with `seg()` and `safeHref()` after merging PR #85.

### 2026-12-31 PHT — Add PLAN-FE-01 frontend hardening, optimization & consistency plan

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Docs
* **Branch / Commit Ref:** `docs/web/fe-hardening-optimization-plan`
* **Summary:** Added `docs/frontend/PLAN-FE-01.md` turning the client-side audit findings into a 4-track execution plan covering security hardening, bundle/search optimization, consistency fixes, and pre-production release gates. No application code changed.
* **Files:** `docs/frontend/PLAN-FE-01.md`, `CODEMAP.md`, `LOG.md`
* **Validation:** `npm run check:pr` passed. Docs-only change; no build or app tests affected.
* **Scope:** Plan only. Track 4 (strict CSP, fail-closed `apiMode`, retiring prototype screens) is held until backend hosting.

### 2026-12-31 PHT — Execute PLAN-BE-13 & PLAN-BE-14 in one hybrid pass

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/all/missing-actions-and-cleanup`
* **Summary:** Built both `PLAN-BE-13` (Mark source checked, Apply Verifier name decisions) and `PLAN-BE-14` (updated M3 coordinate wording, removed 4 unused legacy scaffolds, added plant editor `scientificSynonyms`/remove image/post comment, recent imports list, and activity log `actorId` filter) in a single test-first pass.
* **Files:** `server/models/NameIssue.js`, `server/services/{name,plant,import}.service.js`, `server/routes/portal/{index,reference,plants,imports}.routes.js`, `server/tests/smoke/{portal-names-apply,portal-catalog,portal-imports}.test.js`, `server/tests/rules/client-contract.test.js`, `client/src/services/{index,sources,names,plants,imports}.service.js`, `client/src/pages/{sources/SourcesLibraryLive,admin-workflow/ReviewQueueLive,admin-workflow/NameListLive,admin-workflow/ImportLive,admin-workflow/GisReview,plant-editor/PlantEditorLive,verifier/VerifierNamesLive,verifier/VerifierWorkflow,accounts/AccountsLive}.jsx`, `client/src/{components,pages}/index.js` (removed unused `AppShell`, `AdminPanel`, `MapView`, `VerificationQueue`), `client/tests/{names,sources,plants,imports,accounts}.test.js`, `CODEMAP.md`, `LOG.md`, `docs/OPEN-ITEMS-KYLE.md`, `docs/backend/FRONTEND-GAPS.md`
* **Validation:** Test-first run failed (11 new assertions) before implementation, then passed (105 tests across the 3 smoke suites). Full `npm run check:backend` (ESLint + Jest + coverage floor), client tests, client & public-site lint, public-site typecheck, `build:web`, `check:web`, and `check:pr` run before PR.
* **Scope:** Manual browser walkthrough via `npm run local` not yet executed in this session. Home page `M4` (`"40 species"`) stays out pending `P3`.

### 2026-12-31 PHT — Plan the two missing actions (BE-13)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Documentation
* **Branch / Commit Ref:** `docs/backend/missing-actions-plan`
* **Summary:** Plan for marking a source as checked and for applying a Verifier's name decision. No code. The index row for PLAN-BE-12 now says what was merged.
* **Files:** `docs/backend/PLAN-BE-13.md`, `docs/backend/PLAN-BE-00.md`, `CODEMAP.md`, `LOG.md`
* **Validation:** Server routes, models and screens named in the plan were read.

### 2026-12-24 PHT — Coverage floor, missing-test warning and dependency audit (BE-12 C5–C7)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Tooling
* **Branch / Commit Ref:** `chore/ci/coverage-and-audit`
* **Summary:** `server-tests` now fails if coverage drops below today's level. The guardrails warn when server code changes with no server test. A new `dependency-audit` job reports high advisories.
* **Files:** `server/package.json`, `package.json`, `.github/workflows/web-validation.yml`, `scripts/ci-guardrails.mjs`, `INSTRUCTIONS.md`, `docs/backend/PLAN-BE-12.md`, `docs/OPEN-ITEMS-KYLE.md`, `LOG.md`
* **Validation:** Measured with all 772 server tests: statements 98.99%, branches 96.32%, functions 99.14%, lines 98.99%; the floor is each rounded down. An untested file made the run fail. The warning appeared for a server-only change and not for a test or config change. The audit found nothing in `server/` and failed on a known-vulnerable version.
* **Scope:** `server.js` and `server/scripts/` run as separate processes in the tests and are not counted. Checks on `main` (C8) wait for the next release.

### 2026-12-24 PHT — Test that the screens call routes the server has (BE-12 C4)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Test
* **Branch / Commit Ref:** `test/backend/client-contract`
* **Summary:** Every call the staff portal's services and the public website make is checked against the routes read from Express. A new service file or function that is not listed in the test fails it.
* **Files:** `server/tests/rules/client-contract.test.js`, `CODEMAP.md`, `docs/backend/PLAN-BE-12.md`, `LOG.md`
* **Validation:** 108 tests passed. A renamed server route, a wrong public path and an unlisted function each failed it, and were then undone. All current calls match.
* **Scope:** Method and path only, not the shape of the data. No app code changed.

### 2026-12-24 PHT — Lint the server and add one command for backend checks (BE-12 C2, C3)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Tooling
* **Branch / Commit Ref:** `chore/backend/server-lint-and-check`
* **Summary:** `server/` is linted locally and in the `server-tests` job. `npm run check:backend` runs the lint and the server tests. `INSTRUCTIONS.md` now says new backend work names its checks and writes the test first.
* **Files:** `server/eslint.config.js`, `server/package.json`, `server/package-lock.json`, `package.json`, `.github/workflows/web-validation.yml`, `INSTRUCTIONS.md`, `CODEMAP.md`, `docs/backend/PLAN-BE-12.md`, `LOG.md`
* **Dependencies:** added to `server/` as development tools only: `eslint`, `@eslint/js`, `globals` (the versions `client/` uses).
* **Validation:** Lint found four problems in existing code (three unused names and one invisible character in a test); fixed. An unused variable made the lint fail, and a failing test made `check:backend` fail. The two edited test files passed (92 tests).
* **Scope:** No change to how the server behaves.

### 2026-12-24 PHT — List of open items for Kyle

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Documentation
* **Branch / Commit Ref:** `docs/all/kyle-open-items`
* **Summary:** One list of the decisions, actions and gaps waiting on Kyle, covering the backend and the whole system, including where `PROJECT-SPECS.md` no longer matches the build.
* **Files:** `docs/OPEN-ITEMS-KYLE.md`, `CODEMAP.md`, `LOG.md`
* **Validation:** Items checked against the plans, the project specs and the code. `npm run check:pr` passed. No code changed.
* **Scope:** Documentation only.

### 2026-12-24 PHT — Plan for automated backend checks

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Documentation
* **Branch / Commit Ref:** `docs/backend/automated-checks-plan`
* **Summary:** New plan listing the backend checks that already run, what they miss and what to add. Notably, `server-tests` runs on pull requests but is not required to merge. Nothing in the plan is built.
* **Files:** `docs/backend/PLAN-BE-12.md`, `docs/backend/PLAN-BE-00.md`, `CODEMAP.md`, `LOG.md`
* **Validation:** Read the workflow, the guardrail script and the GitHub branch rules. `npm audit --omit=dev` found 0 advisories for `server/`, `client/` and `public-site/`. `npm run check:pr` passed. No code changed.
* **Scope:** Plan only, for review.

### 2026-12-24 PHT — One command to try the web app locally

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Tooling
* **Branch / Commit Ref:** `chore/web/local-test-run`
* **Summary:** `npm run local` starts a local test database with test accounts and made-up sample content, then the API, staff portal and public website. It does not read `server/.env` and sends no email.
* **Files:** `scripts/local-test.mjs`, `server/scripts/sample-data.js`, `docs/backend/LOCAL-TEST.md`, `docs/backend/sample-import.csv`, `README.md`, `CODEMAP.md`, `LOG.md`
* **Validation:** 2 new server tests and the full server, portal and public site tests. The command was run: sign-in, dashboard, publish screen, sighting triage, the public plant page and map, and the sample spreadsheet upload.
* **Scope:** Local use only. No change to the app's behaviour, and nothing is deployed.

### 2026-12-24 PHT — Public website: links to the catalog and map pages, plant preview map

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/public-catalog-map-pages`
* **Summary:** The Map and Catalog links now open `/map` and `/plants` instead of scrolling the home page, and each plant page has a small map of where the plant is recorded.
* **Files:** `public-site/`, `docs/backend/FRONTEND-GAPS.md`, `LOG.md`
* **Validation:** 1 new test, lint, type check, web build and integrity check. In a browser with and without the API: the header and home links, the plant page map and its marked areas.
* **Scope:** Public website only. Nothing is deployed.

### 2026-12-24 PHT — Public website reads the published catalog (BE-11 F5)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f5`
* **Summary:** With `NEXT_PUBLIC_API_URL` set, the catalog, a new plant page and the maps show the published version, with one point per record. Without it the site is unchanged.
* **Files:** `public-site/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 2 new tests, lint, type check, the web build without an API and the integrity check. In a browser against a throwaway database with one published version: the catalog, the plant page with its image, the atlas and the home map.
* **Scope:** No server change. Nothing is deployed.

### 2026-12-24 PHT — Connect the spreadsheet and occurrence imports (BE-11 F3i)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f3i`
* **Summary:** In API mode the Admin imports occurrence records from a spreadsheet or from GBIF and iNaturalist, and accepts or rejects each row. Preview-only admin addresses no longer show sample data.
* **Files:** `client/src/`, `client/tests/imports.test.js`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 73 client tests, lint, web build and integrity check. In a browser against a throwaway database: a CSV with ready, repeated, unknown, out-of-province and coordinate-less rows, and one real fetch for a single plant.
* **Scope:** No server change.

### 2026-12-24 PHT — Connect accounts, the activity log and the Admin dashboard (BE-11 F3h)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f3h`
* **Summary:** In API mode the Admin sees real counts, manages staff accounts, decides credential requests and reads the activity log.
* **Files:** `client/src/`, `client/tests/accounts.test.js`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 72 client tests, lint, web build and integrity check. In a browser against a throwaway database: the dashboard, a credential approval, access changes, disable and enable, a password reset, a new account, the activity log, the Admin accounts, and a read-only Admin.
* **Scope:** No server change.

### 2026-12-24 PHT — Connect publishing and version history (BE-11 F3g)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f3g`
* **Summary:** In API mode the Admin publishes approved changes, reads the version history and rolls back.
* **Files:** `client/src/`, `client/tests/releases.test.js`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 70 client tests, lint, web build and integrity check. In a browser against a throwaway database: publish part of the approved changes, publish the rest, be refused a lower version number, and roll back.
* **Scope:** No server change.

### 2026-12-24 PHT — Connect the Verifier's names, reference, history and profile (BE-11 F3f)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f3f`
* **Summary:** In API mode every Verifier screen now uses the server, including name decisions, read-only reference, review history with CSV export, password, devices and credential requests.
* **Files:** `client/src/`, `client/tests/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 69 client tests, lint, web build and integrity check. In a browser against a throwaway database: decide a name and undo it, open reference plants, places and sources, export the history, change a password and send a credential request.
* **Scope:** No server change.

### 2026-12-24 PHT — Connect the Verifier's map record and sighting review (BE-11 F3e)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f3e`
* **Summary:** In API mode the Verifier reviews map records and crowd sightings and reads the verified counts.
* **Files:** `client/src/`, `client/tests/verification.test.js`, `docs/backend/`, `LOG.md`
* **Validation:** 64 client tests, lint, web build and integrity check. In a browser against a throwaway database: flag a record and undo, approve a sighting, and read the counts.
* **Scope:** No server change.

### 2026-12-24 PHT — Connect the Verifier dashboard, queues and entry review (BE-11 F3d)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f3d`
* **Summary:** In API mode the Verifier sees real work, reviews a catalog entry, approves, returns or rejects it, and can undo within ten seconds.
* **Files:** `client/src/`, `client/tests/verification.test.js`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 63 client tests, lint, web build and integrity check. In a browser against a throwaway database: sign in as Verifier, approve an entry, undo, request changes, and read both queues.
* **Scope:** No server change.

### 2026-12-24 PHT — Connect sighting triage and email delivery (BE-11 F3c)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f3c`
* **Summary:** In API mode the Review Queue lists crowd sightings, triages them with a photo, map and plant match, and shows whether review emails were delivered.
* **Files:** `client/src/`, `client/tests/triage.test.js`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 59 client tests, lint, web build and integrity check. In a browser against a throwaway database: match a plant, send a sighting to the Verifier, reject another, and send a failed email again.
* **Scope:** No server change.

### 2026-12-24 PHT — Connect the GIS workspace (BE-11 F3b)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f3b`
* **Summary:** In API mode the GIS workspace lists plants and their records, places a record on a new province map, and takes it through submit and Admin review. Record fields can now be cleared.
* **Files:** `client/src/`, `client/scripts/`, `client/tests/`, `server/routes/portal/records.routes.js`, `server/services/record.service.js`, `server/tests/smoke/portal-records.test.js`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 55 client tests, the 19 map record server tests, lint, web build and integrity check. In a browser against a throwaway database: list, add a record, a point at sea refused, submit, click the map, save, remove, review and send to the Verifier.
* **Scope:** Imports stay unconnected until F4b.

### 2026-12-24 PHT — Note the public pages that are out of reach

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Documentation
* **Branch / Commit Ref:** `docs/web/public-page-gaps`
* **Summary:** Added the independent catalog and map pages and the per-plant preview map to the frontend gaps.
* **Files:** `docs/backend/FRONTEND-GAPS.md`, `LOG.md`
* **Validation:** Checked the code and the deployed site: `/plants` and `/map` load, and the home page links to neither.
* **Scope:** Documentation only. The pages are not changed.

### 2026-12-24 PHT — Connect the Admin review queue (BE-11 F3a)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f3a`
* **Summary:** In API mode the Review Queue lists what is waiting, and a catalog entry can be read, commented on, sent to the Verifier or returned with notes. Entry history now says "Sent to the Verifier" for the Admin's approval.
* **Files:** `client/src/`, `client/tests/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 50 client tests, lint, web build and integrity check. In a browser against a throwaway database: both queue tabs, an entry blocked by a flawed source, a comment, return with notes, send to the Verifier, read-only access, phone width, the editor's link and the preview queue. Server code is unchanged.
* **Scope:** Map record review, the GIS workspace, sighting triage and the Verifier screens are still to connect.

### 2026-12-24 PHT — Connect the catalog list and plant editor (BE-11 F2b)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f2b`
* **Summary:** In API mode Plant Data lists the server's plants, and the plant editor creates, saves, links sources, uploads a picture and submits for review. The pieces both editors show moved into shared files. A test now pins the order of the Verifier's reference sources.
* **Files:** `client/src/`, `client/tests/`, `server/tests/smoke/portal-reference.test.js`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 661 server tests, 46 client tests, lint, web build and integrity check. In a browser against a throwaway database: list, filter, page, add, save, link and add a source, upload a picture, submit, resubmit, locked and read-only entries, phone width, and the preview editor.
* **Scope:** The Admin review queue, GIS workspace and Verifier screens are F3.

### 2026-12-24 PHT — Connect the sources and shared texts screens (BE-11 F2a)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/backend-integration-f2a`
* **Summary:** In API mode the Sources Library and Shared app texts now read and save through the server. The sources list can be sorted by recently added, title or year. Preview mode is unchanged apart from Fruit in the warning form.
* **Files:** `client/src/`, `client/tests/`, `server/routes/portal/sources.routes.js`, `server/services/source.service.js`, `server/tests/smoke/portal-catalog.test.js`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 660 server tests on Node 22 and 24, 36 client tests, lint, web build and integrity check. In a browser against a throwaway database: add, sort, report a problem, delete, add a warning, and the preview's warning form.
* **Scope:** The catalog list, plant editor and images are F2b.

### 2026-12-24 PHT — Complete the BE-10 automated tests

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Testing
* **Branch / Commit Ref:** `test/backend/api-test-suite`
* **Summary:** Every route is now checked for who it answers, the runbook runs end to end through the API, and CI runs the server tests. No server code changed.
* **Files:** `server/tests/`, `server/package.json`, `.github/workflows/web-validation.yml`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 659 tests on Node 22 and 24. Removing a read-only check, removing a sign-in check, and naming the publisher on the public website each made a new test fail.
* **Scope:** The runbook through the screens waits for BE-11.

### 2026-12-24 PHT — Add the BE-08 occurrence fetch

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/occurrence-fetch`
* **Summary:** An Admin can ask GBIF and iNaturalist for the chosen plants' occurrences in Luzon, and accept or reject each row. Accepted rows join the Admin review queue. No new packages.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 646 server tests on Node 22 and 24, with stand-ins for both services. A real run for Lagundi and Sambong took 12 s, staged 213 rows and put the 95 ready ones in the review queue; a second run flagged them as duplicates.
* **Scope:** The import screen still shows sample data. GBIF's dataset title service was failing during the live check, so no real title was seen.

### 2026-12-24 PHT — Add the BE-08 spreadsheet import

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/import-pipeline`
* **Summary:** An Admin can upload an .xlsx or .csv of plant occurrences, see each row checked, and accept or reject rows. Accepted rows become draft records. Adds the `read-excel-file` and `csv-parse` packages.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 621 server tests on Node 22 and 24. A file saved by Excel was staged, accepted and recognised as a duplicate on a real server; 5,000 rows staged in 5 s and were accepted in 7 s.
* **Scope:** The import screens still show sample data. The GBIF and iNaturalist fetch is the next pull request; no real download from either was tried.

### 2026-12-24 PHT — Add the BE-07 mobile API

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/mobile-api`
* **Summary:** Routes for the phone app: its own accounts and tokens, an offline copy of the published catalog, saved plants, and photo sightings with exact location.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 577 server tests on Node 22 and 24. A real server on a throwaway database, with the real province boundaries, took a sign-up to a published sighting pin that names nobody.
* **Scope:** No app calls these yet, and no phone was used. Password change and recovery, and account deletion, are not built.

### 2026-12-24 PHT — Add BE-09 review emails and the delivery log

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/email-notifications`
* **Summary:** Emails when an entry or map record is sent for review or comes back, held until a Verifier can no longer undo, plus a delivery log with retry for Admins.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 548 server tests on Node 22 and 24. A real server on a throwaway database sent over SMTP to a stand-in mail server: a failed email was retried, an undone decision sent nothing, and a queued one went out after a restart.
* **Scope:** The notification screen still uses sample data (BE-11). No real mail provider was tried.

### 2026-12-24 PHT — Add BE-06 accounts, credential requests and reference routes

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/portal-accounts-api`
* **Summary:** Staff account management with emailed temporary passwords, Verifier credential requests, name decisions with undo, read-only reference routes and the sections changed since the last review.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `.env.example`, `LOG.md`
* **Validation:** 537 server tests on Node 22 and 24. A real server on a throwaway database took a Verifier from invite to an approved credential change, with no temporary password stored.
* **Scope:** The portal screens still use sample data (BE-11). No real mail server was tried. Review handoff emails and the notification list are not built yet.

### 2026-12-24 PHT — Add the BE-06 review routes

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/portal-review-api`
* **Summary:** Staff routes for both dashboards and review queues, crowd sighting triage and decisions, verified sighting counts, decision history with CSV export, duplicate map records and comments.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 511 server tests on Node 22 and 24. A real server on a throwaway database took a sighting from triage to a public map pin with nothing about its sender.
* **Scope:** The portal screens still use sample data (BE-11). Accounts, credential requests, notifications and the Verifier's Names and Reference screens are not built yet.

### 2026-12-24 PHT — Add the BE-06 catalog and map routes

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/portal-catalog-api`
* **Summary:** Staff routes to create and edit plants, sources, shared warning texts and map records, upload a plant picture, and let the Verifier approve or return entries and records. A new entry can now reach the public API through the portal API alone.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 479 server tests on Node 22 and 24, with the test time limit raised to 30 seconds after set-up steps overran the 5-second default on a slow laptop. A real server on a throwaway database, with the real province boundaries, took a new plant and record to the public API.
* **Scope:** The portal screens still use sample data (BE-11). Dashboard, queues, sighting triage, accounts and the other Verifier screens are not built yet.

### 2026-12-24 PHT — Add BE-05 releases and the public API

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/releases-and-public-api`
* **Summary:** Publishing and rollback of frozen versions of the catalog and map, the Admin release routes, and the read-only `/api/public/*` API that serves only the live version, with nothing about who added anything.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 413 server tests on Node 22 and 24. A real server on a throwaway database published two versions and rolled back.
* **Scope:** The public website and the Publish screen still use sample data; connecting them is BE-11.

### 2026-12-24 PHT — Add BE-09 media storage

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/media`
* **Summary:** Stores images in MongoDB GridFS as metadata-free WebP in two sizes, keeps PDF evidence for credential requests, reads where a photo was taken before stripping it, and serves files from `GET /api/media/:fileId`. Unpublished files open only for signed-in people who may see them.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 239 server tests on Node 22 and 24. In a browser on the local server, a private picture loaded while signed in and was blocked after sign-out.
* **Scope:** No screen uploads yet; the upload routes come with BE-06 and BE-07. Adds `exifr`.

### 2026-12-24 PHT — Add BE-04 review workflow and audit log

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/workflow-and-audit`
* **Summary:** Adds the server rules for moving catalog entries, distribution records and crowd sightings through Admin and Verifier review, the append-only audit log, `GET /api/portal/admin/audit-logs` and the 10-second undo of a Verifier decision.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 275 server tests on Node 22 and 24.
* **Scope:** No screen calls these yet, and the routes that start each step come with BE-06. Decisions 15 and 18 use their listed defaults.

### 2026-12-24 PHT — Upgrade React Router to 7

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Chore
* **Branch / Commit Ref:** `chore/web/react-router-7`
* **Summary:** Moves the staff portal from `react-router-dom` 6 to 7 to clear the advisories that `npm audit` reported. They had no fix in 6. No source file changes.
* **Files:** `client/package.json`, `client/package-lock.json`, `LOG.md`
* **Validation:** `npm audit --omit=dev` in `client/` reports 0 vulnerabilities. Lint, `npm run build:web` and the integrity check passed. 99 staff routes showed the same address, heading and links before and after.
* **Scope:** Imports stay on `react-router-dom`, which version 7 keeps as a re-export. The public site does not use React Router.

### 2026-12-24 PHT — Connect the staff sign-in to the API (BE-11 F1)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Web
* **Branch / Commit Ref:** `feat/web/backend-integration-f1`
* **Summary:** With `VITE_API_MODE=api`, the staff screens sign in against the API: first-time password, sign-out, restored sessions, role checks on every screen and the signed-in person's name. Adds an API client that refreshes an expired access token, and the first web tests, now run in CI. Without the switch the screens behave as before.
* **Files:** `client/`, `.env.example`, `.github/workflows/web-validation.yml`, `docs/backend/PLAN-BE-11.md`, `CODEMAP.md`, `GUIDE.md`, `LOG.md`
* **Validation:** 29 web tests on Node 22 and 24, lint, web build and route checks; sign-in, first-time password, disabled account, role checks, sign-out and an unreachable API tried in the browser against a local API.
* **Scope:** Password change, signed-in devices and all records are still browser samples. The live site is unchanged.

### 2026-12-23 PHT — Add BE-03 sign-in and roles

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/auth-and-rbac`
* **Summary:** Adds staff sign-in under `/api/portal/auth`: sessions with a rotating refresh cookie, first-time and changed passwords, signed-in devices, rate limits, and role and read-only checks on the Admin and Verifier areas. Adds account guards for the owner and the last Admin, and a local-only script that creates test accounts.
* **Files:** `server/`, `docs/backend/`, `CODEMAP.md`, `GUIDE.md`, `LOG.md`, `.gitignore`
* **Validation:** 201 server tests on Node 22 and 24, and each test account signed in against a running local API.
* **Scope:** The staff screens still use their preview sign-in (BE-11 connects them). The profession-change request moves to BE-09. Nothing on the live site changes.

### 2026-12-23 PHT — Add the BE-02 data models

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Backend
* **Branch / Commit Ref:** `feat/backend/data-models`
* **Summary:** Adds a Mongoose model for every collection in PLAN-BE-02. Records and sightings need an exact point and take their province from it; release items refuse identity fields; the audit log is append-only. The seed script now creates the owner account (`SEED_ADMIN_*`) and the 39 Luzon provinces, and no plant data.
* **Files:** `server/models/`, `server/scripts/`, `server/data/`, `server/config/index.js`, `server/tests/`, `docs/backend/`, `CODEMAP.md`, `LOG.md`
* **Validation:** 131 server tests on Node 22 and 24, and the seed script run twice on an empty local database.
* **Scope:** No API routes or sign-in yet (BE-03). Province borders are Natural Earth's, with a 2 km coastline allowance. Nothing on the live site changes.

### 2026-12-23 PHT — Connect Vercel to the main branch

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Deployment
* **Branch / Commit Ref:** `docs/web/vercel-github-connection` (deployed `main` at `2c209f4`)
* **Summary:** The Vercel project `geoflora-syncra` is now connected to `syncra-codes/geoflora-main` with `main` as its production branch, so a merge into `main` redeploys https://geoflora-syncra.vercel.app. Pushes to other branches create preview deployments. This replaces the earlier note that the project was not connected.
* **Files:** `LOG.md`
* **Validation:** A production deployment built from `main` reached READY, and the public and staff routes returned 200.
* **Scope:** Vercel builds `client/` and `public-site/` only; `server/` is not deployed. Screens use sample data.

### 2026-12-23 PHT — Serve staff pages on Vercel

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Fix
* **Branch / Commit Ref:** `fix/web/vercel-staff-routes`
* **Summary:** Staff pages returned 404 on Vercel: with `cleanUrls` on, the rewrite target is `/staff`, not `/staff.html`. The web integrity check now expects the same target. The frontend with this fix is deployed to https://geoflora-syncra.vercel.app (`geoflora.vercel.app` belongs to another account).
* **Files:** `vercel.json`, `scripts/verify-web-integrity.mjs`, `LOG.md`
* **Validation:** client lint, `npm run build:web`, `npm run check:web`, and requests to the public and staff routes on the live site.
* **Scope:** Deployed with the Vercel CLI from a copy without `server/`. The Vercel project is not connected to GitHub, so merging does not redeploy it. Screens use sample data.

### 2026-12-23 PHT — Exact location and dynamic data in the backend plan

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Docs
* **Branch / Commit Ref:** `docs/backend/exact-location-dynamic-data`
* **Summary:** Makes exact coordinates required on records, sightings and import rows, with exact public pins. Makes plant data dynamic: the seed holds only the owner and provinces, and no plant list, count or name mapping lives in code. Closes decisions 11, 12, 13, 16 and 17 and adds a list of frontend gaps.
* **Files:** `docs/backend/`, README.md, CODEMAP.md, LOG.md.
* **Validation:** `git diff --check`, relative link check, search for leftover optional-location and seeded-data wording.
* **Scope:** Documents only. No code changed.

### 2026-12-23 PHT — BE-01 backend foundation

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Chore
* **Branch / Commit Ref:** `chore/backend/foundation-and-seed`
* **Summary:** Implements PLAN-BE-01. Splits `app.js` from `server.js`, loads `server/.env` before settings are read, connects MongoDB with clean shutdown, returns one error shape without stack traces, adds the Vite `/api` proxy, the seed script skeleton and a guarded local reset. Removes the unauthenticated scaffold routes, controllers and the Flora and Submission models. Adds the planned packages, moves Mongoose to 9 and uses port 5050 because 5000 cannot be opened on this laptop.
* **Files:** `server/`, `client/vite.config.js`, `.env.example`, GUIDE.md, CODEMAP.md, LOG.md and `docs/backend/` (PLAN-BE-00, 01, 10, 11).
* **Validation:** `npm test --prefix server` (35 tests against a local MongoDB test database), seed run twice, proxy request through Vite, client lint, `npm run build:client`, `npm run check:web`, `npm run check:pr` and `git diff --check`.
* **Scope:** No API endpoints beyond `/health` yet. The seed script has no data until BE-02. Server tests do not run in CI.

### 2026-12-23 PHT — Backend plan re-audit against the completed frontend

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Documentation
* **Branch / Commit Ref:** `docs/backend/plan-reaudit`
* **Summary:** Re-audits the backend plans with the frontend treated as complete. Adds contracts for screens that had none (Names and Labels, Verifier Reference and history export, sessions, credential evidence, decision undo, admin review queue, per-row imports). Fixes plan rules that could not work as written: publishing now carries unchanged items forward, media is built before releases, Stage A prints temporary passwords to the local console, and a returned entry goes back to the Verifier. Rewrites BE-08 and BE-11. Records nine open decisions (10–18) with working defaults.
* **Files:** `docs/backend/` (BE-REAUDIT-2026-12-23.md, PLAN-BE-00.md to PLAN-BE-11.md, CV-INTEGRATION-SPEC.md), CODEMAP.md and LOG.md.
* **Validation:** `npm run check:pr`, `npm run check:web` and `git diff --check`. Documentation only; no server or database was run.
* **Scope:** No code changes. Decisions 10–18 still need confirmation before the modules they block.

### 2026-12-23 PHT — Missing Figma screens: sighting popups, GIS states, import review and small states

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/figma-missing-screens`
* **Summary:** Builds the staff-portal screens found in Figma but not yet in code. Sighting review gets the Keep Tier 1 / Approve to Tier 2 menu, reject reason, result popups with Undo, the full-size photo viewer, the catalog comparison, the verified-counts detail page and the read-only reviewed record. GIS gets the Physic nut flow, record removal, loading, empty, error and no-results views, and a Luzon reference map; editing a record now replaces it instead of adding a second copy. Import review gets All / Ready / Needs a closer look tabs, record details and accept/reject confirmations. Names and Labels gets the saved and remains-open popups with Undo. Also adds the unsent-comment leave warning, the ten-character comment error, the dashboard no-results view and the empty source library.
* **Files:** `client/src/pages/verifier/` (VerifierSightings.jsx, VerifierNames.jsx, VerifierWorkflow.jsx, verifier.css, verifierModulesData.js, new UndoResultDialog.jsx and LeaveGuard.jsx); `client/src/pages/admin-workflow/` (GisWorkspace.jsx, OccurrenceImport.jsx, gisWorkspace.css, gisWorkspaceData.js); `client/src/pages/Dashboard.jsx`; `client/src/pages/plant-editor/SourcePicker.jsx`; `client/src/components/staff.css`; new `client/src/assets/staff/luzon-map.svg`; CODEMAP.md and LOG.md.
* **Figma:** Bruce split (sighting review, GIS, import, names, comment dialogs) and Harry split (dashboard no-results, source picker).
* **Validation:** `npm run lint --prefix client -- --max-warnings=0`, `npm run build:client`, `npm run check:web` (21/21), `npm run check:pr`, `git diff --check`, and a browser walkthrough of the new screens at desktop and phone widths.
* **Scope:** Sample data in browser storage only. The unsent-comment warning covers in-app links and closing or reloading the tab, not the browser Back button. The Luzon map is drawn from the Natural Earth boundaries in `public-site/public/luzon-province-records.json` and shows no record positions.

### 2026-12-23 PHT — AD-8/8.1/8.2 GIS workspace, AD-9/9.1/AD-10 import pipeline, VR-2.1 source filter

* **Author / Contributor:** Mark (cwossant) / Kyle Zoleta (PastelSalt)
* **Category:** Feature (compressed multi-module PR per explicit request)
* **Branch / Commit Ref:** `feat/web/gis-import-and-sighting-modules`
* **Summary:** GIS plant-locations workspace (`/admin/gis`) with per-plant recorded locations and an add/edit distribution-record dialog; occurrence-import pipeline (`/admin/gis/import`) covering choose/run/review/accept/reject; Excel bulk import (`/admin/gis/import/excel`) with upload and row validation; and the VR-2.1 Verifier GIS source filter (GBIF/iNaturalist). Reconciled with PR #38 and PR #39 on `dev`: kept PR #38's B2 `VerifierSightings.jsx` / `verifierModulesData.js` and `VerifierShell.jsx`, dropped duplicate `sightingsData.js`, merged the GIS Source filter cleanly onto PR #39's `FilteredQueue`, and restored the `AD-6.1` heading.
* **Files:** `client/src/pages/admin-workflow/GisWorkspace.jsx`, `OccurrenceImport.jsx`, `gisWorkspace.css`, `gisWorkspaceData.js`, `AdminWorkflow.jsx`; `client/src/components/StaffShell.jsx` (GIS nav link enabled); `client/src/pages/verifier/VerifierWorkflow.jsx` (VR-2.1 GIS source filter); `CODEMAP.md`; `LOG.md`.
* **Figma:** Bruce split section `🟢 81 analyst-approved Bruce frames` (node 1390:15488), sub-groups 01–09 (AD-8 family, AD-9/9.1, AD-10, VR-2.1/VR-2.3 variants).
* **Validation:** `npm run lint --prefix client -- --max-warnings=0`, `npm run build:client`, `npm run check:web`, `git diff --check`, `npm run check:pr`, and interactive desktop route smoke check passed.
* **Scope:** Sample/local-storage data only, no backend wiring. Import record details / per-row drill-down remain inline in the import-review list as a simplification.

### 2026-12-21 PHT — B1 Verifier design/frontend parity fixes

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Fix
* **Branch / Commit Ref:** `fix/web/b1-verifier-parity`
* **Summary:** Fixed discrepancies between the current Bruce B1 Figma split (VR-1/VR-2.1/VR-2.2/VR-2.3) and the frontend, found by a read-only parity audit.
* **Files:** `client/src/pages/verifier/VerifierWorkflow.jsx`, `client/src/pages/verifier/verifier.css`.
* **Fixes:**
  1. "Possible duplicate" is now a full `record/:id/duplicate` route (`DuplicateRecord`) with location evidence, the shared four-check gate, Approve record/Flag record/Compare evidence actions, and a comments panel — previously a one-paragraph dialog.
  2. The saving/save-error route preview now says "Entry decision retained" or "Record decision retained" based on the actual route context, instead of always "Entry approved".
  3. Removed the `verifier.css` override that forced the shared notice border to 1px; it now uses the shared 1.5px DESIGN.md token.
  4. Removed the Catalog queue's Stage and Sort dropdowns — not present in the current Figma design.
  5. The With Admin segmented tab now relabels to "Your queue" while active.
  6. The Search and filter panel (including Toxic: filter) now shows on the With Admin view too, and now actually filters the With Admin rows by search/toxic.
  7. With Admin results heading changed from "Sent to Admin" to "Entries returned to Admin".
  8. With Admin row subtitles now show "Sent to Admin · Awaiting action" instead of the original catalog/GIS detail text.
  9. The save-error dialog now includes the amber "Connection issue" `Notice` callout above its paragraph, matching the pattern already used in `PreviewState`.
  10. Save-error dialog's dismiss button relabeled from "Back to review" to "Return to review".
* **Mobile check:** No VR-1/VR-2.x mobile-specific (390px) frames found on Bruce's split in the current Figma file (the previously-referenced node `154:1325` no longer exists — likely renumbered or removed during the VR family redesign). No mobile-specific discrepancy identified or fixed this pass.
* **Validation:** `npm run lint --prefix client -- --max-warnings=0`, `npm run build:web`, `npm run check:web`, `npm run typecheck --prefix public-site` all passed.
* **Known limitation:** Interactive Playwright/Chrome DevTools browser verification was not performed this session (same disclosed limitation as PRs #35 and #38).
* **Scope:** Fix-only against already-implemented/already-blue frames. No new Figma frames, no status flips, no new feature scope. Two findings from the original Dec 14, 2026 audit (missing Stay/Leave confirmation, missing inline validation-error message) were re-checked and found to not reflect the current Figma design — left as-is.

### 2026-12-21 PHT — VR-5, VR-6, VR-7.1 and B2 Verifier modules (bundled PR)

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/verifier-reference-and-sighting-modules`
* **Summary:** Implemented four previously-unbuilt Verifier modules, bundled into a single PR at the user's explicit request (precedent: PR #35 bundled 3 modules): VR-5 Names and Labels (`/verification/names`), VR-6 Reference (`/verification/reference`, `/verification/reference/plant/:id/:section`), VR-7.1 Review History (`/verification/history`), and B2 Crowd Sighting Verification (`/verification/sightings`, `/verification/sightings/counts`, `/verification/sightings/review/:id`). Wired all four into the Verifier rail navigation (previously disabled "future phase" placeholders).
* **Files:** New `client/src/pages/verifier/VerifierNames.jsx`, `VerifierReference.jsx`, `VerifierReviewHistory.jsx`, `VerifierSightings.jsx`, `VerifierPreviewState.jsx`, `verifierPreviewUtil.js`, `verifierModulesData.js`. Modified `VerifierShell.jsx` (nav paths + area highlighting) and `VerifierWorkflow.jsx` (route wiring). Updated `CODEMAP.md`, `GUIDE.md`, and this log. Added `docs/staff-log/vr5-names-and-labels.md`, `vr6-reference.md`, `vr7-1-review-history.md`, `b2-crowd-sighting-verification.md`.
* **Figma:** Bruce split `1:2` — VR-5 `1212:13844`, `1212:14580/14711/14839/14970`, `1213:14139/14282/14425/14568`, `1216:16040/16183/16326/16469`, `1214:14320/14449/14578`, `1284:14820`. VR-6 `1212:13998/14316/14438`, `1212:15098/15222/15343/15467`, `1212:15588/15705/15819/15936`, `1212:16050/16167/16281/16398`, `1216:15205`, `1216:14587/14733/14876/15022`, `1215:14412/14606/14793/15001/15181/15354/15520`, `1216:15327`, `1216:15454`, `1219:15057` (reference example). VR-7.1 `1212:14151`, `1212:16512/16645/16775/16908`, `1216:15678`, `1216:15803`, `1218:15043/15156` (reference examples). B2 `394:6277/6344`, `396:6281/6514/6600`, `401:6322`, `410:6401`. Frame `401:6321` ("B1 · Verifier review and handoff · Need some revisions") was explicitly excluded — the name itself marks it not ready despite the green marker.
* **Validation:** `npm run lint --prefix client -- --max-warnings=0` passed (0 errors). `npm run build:web` and `npm run check:web -- --require-dist` passed (27/27 invariants). `npm run typecheck --prefix public-site` passed. Interactive Playwright/Chrome DevTools browser verification was **not performed** this session (host tool policy restricts unasked use of preview tools); relying on lint/build/typecheck/integrity-check evidence only, same disclosed limitation as PR #35.
* **Scope decisions:** VR-5's "Name decision saved" / "Name remains open" sub-states and the Row 8/Row 31 worked examples are represented as data-driven decision records (Decided/Open badge) rather than separate routes, consistent with the repo's "derive readiness from data, not static states" rule. B2's "Sighting evidence and tiers · Approved · Waiting to be coded" and "Prototype support · Reviewed sighting record" frames are treated as prototype-support/marker frames, not distinct screens. No Complete Frames copies exist yet for any of these four modules' frames; that sync gap is noted, not force-created.

### 2026-12-21 PHT — Add master and modular backend implementation plans (audited & aligned)

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Docs
* **Branch / Commit Ref:** `docs/web/backend-implementation-plans`
* **Summary:** Added `docs/backend/PLAN-BE-00.md` (master backend plan, **10 non-negotiable PITAHC target herbs** from `pitahc.gov.ph/herbs-directory/`, role mapping, architecture overview, scaffold gap analysis, decisions register, and operational processes), `docs/backend/CV-INTEGRATION-SPEC.md` (authoritative v1 **MobileNetV4** on-device Leaf-ID handover spec for the CV engineer), and 11 modular plans (`docs/backend/PLAN-BE-01.md` through `docs/backend/PLAN-BE-11.md`) covering foundation/seeding (all 10 PITAHC herbs + toxic test sample), exact GeoJSON `Point` + `provinceId` data models (including `savedPlants`, `notifications`, and partial `2dsphere` index) with public uploader/submitter anonymity, auth/RBAC (`15m`/`7d` portal & `30m`/`30d` mobile JWT TTLs, `cookie-parser`, `trust proxy`, `CORS_ORIGINS`), workflow & audit log (two-step crowd sighting approval, explicit `submitted`/`rejected` states, published-plant edit lifecycle), releases & public API (`/api/public/map/pins`, `/api/public/map/provinces`, `/api/public/provinces`, rollback GridFS visibility reconciliation), portal API (canonical `users.status`, notifications & provinces routes), mobile API & offline sync, Excel/GBIF/iNaturalist import staging (`multer.memoryStorage()`, PITAHC synonym mapping), MongoDB GridFS image storage (`/api/media/:fileId`, same-origin `HttpOnly` cookie auth) & SMTP email services (Stage A console/in-memory capture; Stage B provider open), Jest/Supertest QA runbook (`cross-env`), and phased frontend integration recording the exact `main` (Vercel frontend milestone for QA; no backend yet) vs `dev` (active PR integration) vs **local laptop backend → Render deployment later** rollout policy, keeping both existing account UI views and `output: "export"` with client-side `/api/public/*` fetching. Synced with `dev` (`chore/web/strict-ci-guardrails`).
* **Files Changed:** `docs/backend/PLAN-BE-00.md` through `docs/backend/PLAN-BE-11.md`, `docs/backend/CV-INTEGRATION-SPEC.md`, `CODEMAP.md`, `LOG.md`.
* **Validation:** `git diff --check`, `npm run check:web`, cross-plan link/consistency checks, and `npm run check:pr` passed. Docs-only change; no runtime code or dependencies modified.

### 2026-12-21 PHT — Enforce strict CI guardrails, typecheck, and web integrity checks

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** Chore / CI
* **Branch / Commit Ref:** `chore/web/strict-ci-guardrails`
* **Summary:** Expanded `.github/workflows/web-validation.yml` with `concurrency` cancellation, a `repo-guardrails` job (`scripts/ci-guardrails.mjs`) enforcing Syncra branch/commit/PR-template rules, secret & forbidden-file blocking, conflict/whitespace checks, AI trailer blocking, and non-blocking high-collision shared-file/stale-branch advisories; upgraded `build-and-lint` with `--max-warnings=0`, `public-site/` TypeScript typecheck, and `scripts/verify-web-integrity.mjs --require-dist` checking core routes, `AccountMenu` links, `vercel.json` rewrites, and `dist-web/` bundle outputs. Added `check:pr` and `check:web` scripts in root `package.json` and documented them in `INSTRUCTIONS.md` and `CODEMAP.md`.
* **Files Changed:** `.github/workflows/web-validation.yml`, `scripts/ci-guardrails.mjs`, `scripts/verify-web-integrity.mjs`, `package.json`, `INSTRUCTIONS.md`, `CODEMAP.md`, `LOG.md`.
* **Validation:** Verified locally with `npm run lint --prefix client -- --max-warnings=0`, `npm run check:web`, `git diff --check`, and `npm run check:pr`; full `public-site` strict lint, `typecheck`, `build:web`, and `--require-dist` integrity check run in GitHub Actions.

### 2026-12-20 PHT — AD/VR Account menu and AD-4.2 source no-results

* **Author / Contributor:** Kyle Zoleta (PastelSalt) / Dwayne (cwossant)
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/account-menu-and-source-no-results`
* **Summary:** Implemented the Admin and Verifier Account menu popover (`812:11732`, `812:11740`) and the AD-4.2 Source details "Used in" no-results state (`1131:15108`). Preserved **My account** (`/admin/accounts/me`) and **My profile** (`/verification/profile`) links inside `AccountMenu`, restored the rail top divider above `.staff-account-trigger`, constrained popover width on narrow screens, and resolved integration with PR #28.
* **Files Changed:** `client/src/components/useSignOutDialog.jsx`, `client/src/components/AccountMenu.jsx`, `client/src/components/StaffAccess.jsx`, `client/src/components/StaffShell.jsx`, `client/src/pages/verifier/VerifierShell.jsx`, `client/src/components/staff.css`, `client/src/pages/sources/SourceDialog.jsx`, `CODEMAP.md`, `GUIDE.md`, `LOG.md`, `docs/staff-log/account-menu-and-source-no-results.md`.
* **Validation:** `npm run lint`, `npm run build:client`, and desktop/mobile browser checks passed (details recorded in `docs/staff-log/account-menu-and-source-no-results.md`).

### 2026-12-20 · Staff frontend validation

See the [per-module change logs](docs/staff-log/) for contributors, changed files, browser checks and integration notes.

### 2026-12-19 PHT — AD-6.1 Publish loading, empty, error and no-results states

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/publish-states`
* **Summary:** Publish loading, empty, error and no-results states at `/admin/publish?preview=empty`.
* **Files:** Under `client/src/pages/admin-workflow/`, Publishing.jsx, PublishState.jsx, publishState.css, useWorkflowPreview.js. Updated README.md, client/README.md, GUIDE.md, CODEMAP.md and LOG.md. Added desktop and mobile evidence in `docs/screenshots/publish-state-*.webp`.
* **Figma:** Harry split 856:13113, 856:13286, 856:13475, 856:13664.
* **Validation:** `npm run lint`, `npm run lint --prefix public-site`, `npm run build:web` and `git diff --check` passed. Existing Vite chunk advisory. English desktop, tablet and phone checks passed in Chromium. Try /admin/publish with preview=loading, empty, error and no-results. Check Refresh, Try again, Clear filters, version history and disabled release controls.
* **Scope:** Preview states never write a release or change eligibility. Existing local approval and publication checks remain in place.

### 2026-12-19 PHT — AD-5 review notifications and crowd sighting triage

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/review-notifications-triage`
* **Summary:** review notifications and crowd sighting triage at `/admin/review/triage`.
* **Files:** Under `client/src/pages/admin-workflow/`, AdminWorkflow.jsx, ReviewFollowup.jsx, followup.css. Updated README.md, client/README.md, GUIDE.md, CODEMAP.md and LOG.md. Added desktop and mobile evidence in `docs/screenshots/followup-*.webp`.
* **Figma:** Harry split 856:13855, 856:14041, 856:14225, 1071:15170, 1071:15321, 1071:15332.
* **Validation:** `npm run lint`, `npm run lint --prefix public-site`, `npm run build:web` and `git diff --check` passed. Existing Vite chunk advisory. English desktop, tablet and phone checks passed in Chromium. Open /admin/review/notification?preview=failed and retry. Verify queued then sent. In triage, toggle checks, add a comment and use Return with notes to open rejection. Test short notes, cancellation and confirmation.
* **Scope:** Local examples only. No emails, live contributor updates or publication. The map destination is unavailable in the staff preview. AD-5.3 supplies GIS review and AD-5.1 supplies the queue.

> **Repository Scope:** React Web Curation & GIS Portal (`/client`) and Node.js/Express REST API (`/server`).
> **Project:** *GeoFlora: A Geospatial Information System and Mobile Catalog for Philippine Medicinal Flora with Computer Vision-Based Leaf Species Identification*
> **Conventions:** All timestamps are recorded in Philippine Standard Time (`UTC+8`). Entries are ordered chronologically from the newest update at the top (or reverse-chronologically as the team prefers).

### 2026-12-19 PHT — AD-5.3 Oregano GIS review

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/gis-record-review`
* **Summary:** Oregano GIS review at `/admin/review/gis`.
* **Files:** Under `client/src/pages/admin-workflow/`, AdminWorkflow.jsx, GisReview.jsx, gisReview.css, gisDecision.js. Updated README.md, client/README.md, GUIDE.md, CODEMAP.md and LOG.md. Added desktop and mobile evidence in `docs/screenshots/gis-review-*.webp`.
* **Figma:** Harry split 853:11816.
* **Validation:** `npm run lint`, `npm run lint --prefix public-site`, `npm run build:web` and `git diff --check` passed. Existing Vite chunk advisory. English desktop, tablet and phone checks passed in Chromium. Check the four criteria and send the sample to verification. In a fresh tab, try returning with an empty note, then supply a note. Reload to confirm that a saved decision cannot be repeated.
* **Scope:** Uses session storage only. AD-5 supplies notification delivery previews and AD-5.1 displays the decision in GIS. No precise coordinates or live handoff.

### 2026-12-19 PHT — AD-5.1 Catalog and GIS review queues

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/review-queue-states`
* **Summary:** Catalog and GIS review queues at `/admin/review?view=gis`.
* **Files:** Under `client/src/pages/admin-workflow/`, Review.jsx, ReviewQueue.css, gisDecision.js, useWorkflowPreview.js. Updated README.md, client/README.md, GUIDE.md, CODEMAP.md and LOG.md. Added desktop and mobile evidence in `docs/screenshots/queue-*.webp`.
* **Figma:** Harry split 853:11609, 856:11629, 856:11802, 856:11991, 856:12180, 856:12371, 856:12544, 856:12733, 856:12922.
* **Validation:** `npm run lint`, `npm run lint --prefix public-site`, `npm run build:web` and `git diff --check` passed. Existing Vite chunk advisory. English desktop, tablet and phone checks passed in Chromium. Search for Antipolo in GIS, switch to Catalog and filter by stage. Test both views with preview=loading, empty, error and no-results. Try again and Clear filters restore the queue through an 800 ms loading state.
* **Scope:** The Oregano link needs AD-5.3 for the record page. GIS decisions use tab-local sample data.

### 2026-12-17 PHT — AD-AUTH Admin authentication

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/admin-auth`
* **Summary:** Admin staff can preview sign-in, invitation setup, account recovery, session notices and sign-out at /admin/access/sign-in. The Admin route /admin/access/:step in App.jsx uses components/StaffAccess.jsx and access.css. StaffShell opens the shared confirmation dialog. The form handles validation in memory, with no password storage or network submission. Updated the staff guide, README, code map and screenshots.
* **Validation:** Exercised all 15 UI states, password visibility, invalid and valid setup, recovery, workspace entry, sign-out cancellation and confirmation. Chromium at 1440 × 900, 1920 × 1080, 1600 × 900, 1366 × 768, 768 and 390 px, plus simulated 75% desktop zoom. Staff lint and production build passed with the existing chunk-size advisory. English only. Session outcomes are preview routes. Real sign-in, password updates, authorization and session management require backend support.
* **Figma:** Harry split 657:11083, 657:11116, 657:11157, 657:11198, 657:11231, 657:11260, 657:11289, 657:11319, 657:11353, 657:11395, 657:11422, 657:11451, 657:11480, 657:11507, 657:11528.
* **2026-12-19 PHT review follow-up:** Synced with dev aab69c0. Updated StaffAccess.jsx field errors, access.css sign-out contrast, access-forest.webp (99,550 bytes), App.jsx redirects and route documentation. Verified desktop and phone validation, dashboard entry, hover contrast, lint and production build.

### 2026-12-17 PHT — AD-1 Admin dashboard

#### 2026-12-19 PHT — AD-1 dashboard states

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/admin-dashboard-states`
* **Summary:** Added local loading, empty and error previews to `client/src/pages/Dashboard.jsx` and `dashboard.css`. Retry follows the 800 ms loading transition. Updated both READMEs, GUIDE, CODEMAP and six screenshots in `docs/screenshots/ad1-*.webp`. The existing staff account rail remains separate from these states.
* **Validation:** Both lint tasks, client and combined builds passed with the existing Vite chunk advisory. Chromium checked 390, 768, 1366, 1440, 1600 and 1920 px and simulated 75% zoom. Tested keyboard retry, reload, query preservation, navigation during loading, storage preservation and fallback for unknown previews. English-only sample data.
* **Figma:** Harry split loading `1065:13677`, empty `1067:13679`, error `1067:13780`.

#### Original dashboard implementation

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/dashboard`
* **Summary:** The Admin dashboard at /admin shows sample plant totals, review workload, publication status and activity. App.jsx and StaffShell.jsx route Admin navigation to pages/Dashboard.jsx and dashboard.css, using shared workflow links and components. Updated the staff guide, README, code map and screenshots.
* **Validation:** Verified all six enabled dashboard shortcuts, including both review links, and checked layout at the staff viewport matrix. Chromium at 1440 × 900, 1920 × 1080, 1600 × 900, 1366 × 768, 768 and 390 px, plus simulated 75% desktop zoom. Staff lint and production build passed with the existing chunk-size advisory. English only. Metrics are illustrative. GIS and Account Management are unavailable in the current staff preview.
* **Figma:** Harry split 657:12011.

### 2026-12-17 PHT — VR-AUTH Verifier authentication

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/verifier-auth`
* **Summary:** Verifier staff can preview sign-in, invitation setup, account recovery, session notices and sign-out at /verification/access/sign-in. The Verifier route /verification/access/:step in App.jsx uses components/StaffAccess.jsx and access.css. VerifierShell opens the shared confirmation dialog. The form handles validation in memory, with no password storage or network submission. Updated the staff guide, README, code map and screenshots.
* **Validation:** Exercised all 15 UI states, password visibility, invalid and valid setup, recovery, workspace entry, sign-out cancellation and confirmation. Chromium at 1440 × 900, 1920 × 1080, 1600 × 900, 1366 × 768, 768 and 390 px, plus simulated 75% desktop zoom. Staff lint and production build passed with the existing chunk-size advisory. English only. Session outcomes are preview routes. Real sign-in, password updates, authorization and session management require backend support.
* **Figma:** Harry split 657:11547, 657:11580, 657:11621, 657:11662, 657:11695, 657:11724, 657:11753, 657:11783, 657:11817, 657:11859, 657:11886, 657:11915, 657:11944, 657:11971, 657:11992.
* **2026-12-19 PHT review follow-up:** Synced with dev aab69c0. Updated StaffAccess.jsx field errors, access.css sign-out contrast, access-forest.webp (99,550 bytes), App.jsx redirects and route documentation. Verified desktop and phone validation, dashboard entry, hover contrast, lint and production build.

### 2026-12-17 PHT — AD-4.1 Sources Library states

#### 2026-12-19 PHT — AD-4.1 Sources Library follow-up

* **Contributor:** Mark (cwossant) with Codex · `feat/web/sources-loading`
* **Changes:** The Sources Library loading preview at `/admin/sources?preview=loading` preserves active filters and returns to the list after 800 ms. Updated sources/SourcesLibrary.jsx, shared ListLoading.jsx and listLoading.css, both READMEs, GUIDE, CODEMAP and screenshots. Harry split 1070:13912.
* **Validation:** Verified keyboard retry, query and filter preservation, empty state, navigation cleanup and storage preservation. Both lint tasks and combined build passed with the existing Vite chunk advisory.

#### Original implementation

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature
* **Branch / Commit Ref:** `feat/web/sources`
* **Summary:** Sources Library now distinguishes a search with no matches, an empty collection and a failed read. SourcesLibrary.jsx and library.css render recovery controls. The loadLibrary function in pages/sources/library.js distinguishes an unavailable collection from an empty one and prevents overwriting unreadable records. Updated the staff guide, README, code map and screenshots.
* **Validation:** Tested search reset, Add source, retry after a damaged storage entry, preservation of that entry, empty collection recovery and editor picker reuse. Chromium at 1440 × 900, 1920 × 1080, 1600 × 900, 1366 × 768, 768 and 390 px, plus simulated 75% desktop zoom. Staff lint and production build passed with the existing chunk-size advisory. English only. Uses the existing browser-local library. No server fetch is involved.
* **Figma:** Harry split 442:6480, 442:6267, 442:6692.

### 2026-12-16 PHT — Resolve PR #12 verifier feedback

* **Author / Contributor:** Mark (cwossant), with Codex
* **Category:** Fix
* **Branch / Commit Ref:** `feat/web/add-plant`
* **Summary:** Isolated route state, applied toxic-only requirements conditionally, counted each readiness criterion once, restored the submitted snapshot and updated error recovery. Aligned header actions, notices and confirmation copy with the nine Add Plant frames. Reconciled the staff guide and code map with the combined public/staff build.
* **Validation:** Staff lint, production build and diff whitespace checks passed. Vite retained the existing bundle-size warning. Chromium exercised the module states, desktop widths 1366, 1440, 1600 and 1920, tablet 768 and phone 390, and a simulated 75% desktop zoom. Screenshots are under `docs/screenshots/add-plant-*.webp`. Staff UI is English-only. Browser fixtures use illustrative local records.

### 2026-12-16 — AD-2.2 Add Plant local preview

#### 2026-12-19 PHT — AD-2.2 Oleander editor states

* **Contributor:** Mark (cwossant) with Codex · `feat/web/plant-editor-states`
* **Changes:** Preview loading, retry, published draft editing, read-only access and saving on the existing Oleander editor. Updated client/src/pages/plant-editor/PlantEditor.jsx, oleander.js, editorStates.css and components/staff.css, related styles, both READMEs, GUIDE, CODEMAP and screenshots. Harry split 1070:14132, 1070:14538, 1071:13809, 1071:14185, 1071:14561.
* **Validation:** Verified keyboard retry, read-only field restrictions, disclosure controls, published draft isolation, timer cleanup, Add Plant and revision routes. Reset the mobile preview offset so it no longer intercepts section taps. Both lint tasks and combined build passed with the existing Vite chunk advisory. English-only preview.
* **Scope:** Loading and saving are 800 ms previews. Opening the saving URL never writes data. Published edits use a separate browser draft. Permissions and publication remain illustrative. Existing staff rail controls and counts are outside these frames’ implementation scope.

#### Original implementation

* **Author / Contributor:** Mark (cwossant), with Codex
* **Category:** Feature / review fix
* **Branch / Commit Ref:** `feat/web/add-plant`

- Added the new-plant editor route and isolated browser-local draft and submission data. Reused the shared editor and source picker, added required-field and evidence checks, toxicity selection, duplicate notice, leave confirmation, save failure feedback, and an illustrative Admin-review outcome.
- Firefox verified the initial form, validation gate, save, unsaved navigation destination, revision route rendering, seeded ready state, confirmation, submitted outcome, and simulated browser-storage save failure. ESLint, client build and diff checks passed. The build reports a bundle-size warning.
- Integration with PR #11 conflicts in `client/src/pages/Catalog.jsx`; resolve the Add Plant entry point after that PR merges. Figma parity, full responsive and three-language checks, backend integration, and complete Oleander regression remain open.

### 2026-12-16 PHT — Resolve PR #11 verifier feedback

* **Author / Contributor:** Mark (cwossant), with Codex
* **Category:** Fix
* **Branch / Commit Ref:** `feat/web/plant-data-list`
* **Summary:** Scoped desktop widths to column headers, computed the footer from visible rows, and disabled reset at defaults. Confirmed the Figma Open interaction on 451:6291 targets 24:108, the existing Oleander editor. Reconciled the staff guide and README with the combined public/staff build.
* **Validation:** Staff lint, production build and diff whitespace checks passed. Vite retained the existing bundle-size warning. Chromium exercised the module states, desktop widths 1366, 1440, 1600 and 1920, tablet 768 and phone 390, and a simulated 75% desktop zoom. Screenshots are under `docs/screenshots/plant-data-*.webp`. Staff UI is English-only. Browser fixtures use illustrative local records.

### `[2026-12-16 01:19 PHT]` — Audit PR requirements and add web validation check
* **Category:** `Chore`
* **Summary:** Audited PR #10 against `INSTRUCTIONS.md` and the required PR template. Added a pull-request workflow that installs both locked apps, lints both, and builds the combined website. Expanded Admin Review Queue and Verifier dashboard viewport checks to the repository's required desktop, tablet, and phone widths. The public design has no current Figma frame set; Harry confirmed Figma work comes later. No Jira ticket was supplied for this request. Both are recorded as not applicable to this integration review rather than treated as completed comparisons or a fabricated ticket.
* **Files changed:** `.github/workflows/web-validation.yml`, `CODEMAP.md`, `README.md`, and `LOG.md`.
* **Validation:** Playwright direct loads at 1440×900, 1920×1080, 1600×900, 1366×768, 768×900, and 390×844 for `/admin/review` and `/verification`; both had headings, visible actions, and zero horizontal overflow. At 1366×768, a 75% CSS zoom inspection showed the rail, text, controls, and actions without clipping or overflow. The existing implementation has no active localization layer, so three-language validation does not yet apply. CI status is pending this commit's GitHub run.
* **Branch:** `feat/web/public-landing` from `dev`.

### 2026-12-15 — AD-2.1 Plant Data local review

#### 2026-12-19 PHT — AD-2.1 Plant Data follow-up

* **Contributor:** Mark (cwossant) with Codex · `feat/web/plant-data-loading`
* **Changes:** The Plant Data loading preview at `/catalog?preview=loading` preserves active filters and returns to the list after 800 ms. Updated Catalog.jsx, shared ListLoading.jsx and listLoading.css, both READMEs, GUIDE, CODEMAP and screenshots. Harry split 1070:13684.
* **Validation:** Verified keyboard retry, query and filter preservation, empty state, navigation cleanup and storage preservation. Both lint tasks and combined build passed with the existing Vite chunk advisory.

#### Original implementation

* **Author / Contributor:** Mark (cwossant), with Codex
* **Category:** Feature / review fix
* **Branch / Commit Ref:** `feat/web/plant-data-list`

Updated Catalog.jsx, catalog.css and the repository guides for Harry’s list, filtered, no-results, empty and load-error frames. Uses illustrative data and the shared staff shell. Add Plant awaits AD-2.2. ESLint and client production build passed (bundle-size warning). Headless Firefox exercised search, clear and retry. All five states fit 1440 px and 390 px viewports without horizontal overflow. English preview only. User visual acceptance and PR review pending.

Rechecked the five Figma prototype interaction sets. Adjusted the desktop table column proportions to match the design. Firefox verified each filter and reset, plus navigation to the existing Oleander editor. Add Plant and sign-out depend on separate flows; list, empty and error states use sample preview data. Three-language testing, backend integration, and complete visual acceptance remain open.

### `[2026-12-15 23:30 PHT]` — Add the public website alongside the staff portal
* **Category:** `Feat`
* **Summary:** Imported the existing Next.js public landing codebase into `public-site/`, preserving its pages, content and assets. Added a static export and combined it with the existing Vite staff client so `/` opens the public site while `/admin` and `/verifier` remain staff entry points. Added Next route-data aliases for static client navigation and adjusted the landing metadata to describe the current preview accurately.
* **Files changed:** `public-site/`, `scripts/assemble-web.mjs`, `scripts/preview-web.mjs`, `vercel.json`, `package.json`, `.gitignore`, `client/src/App.jsx`, `client/index.html`, `docs/screenshots/public-landing-desktop.png`, `docs/screenshots/public-landing-mobile.png`, `README.md`, `GUIDE.md`, `CODEMAP.md`, `client/README.md`, and `LOG.md`.
* **Validation:** Locked installs completed. `rtk npm run build:web`, `rtk npm run lint --prefix public-site`, `rtk npm run lint`, and `git diff --check` passed. The Next export generated 15 static pages. Playwright checked the combined site at `/` (1440, 390, 360, 768 px), `/map` (360), `/plants` (390), `/plants/lagundi` (768), `/scan` (390), `/admin` (1440, 390), and `/verifier` (1440, 390), with direct loads, page headings, visible image status, and no horizontal overflow. Map-to-scan client navigation worked. Chrome DevTools checked `/`, `/map`, `/admin`, and `/verifier`; after fixing exported route-data aliases, Console had no errors or warnings and Network had no failed requests. Agent-browser checked the public home at 1440 and 390 px; the 390 px screenshot and interactive snapshots matched the existing design. The staff apps are still illustrative previews without authentication; final app download links, support destination, published catalog data, and institutional credits remain release inputs. Vercel deployment was not changed or tested.
* **Branch:** `feat/web/public-landing` from `dev`.

### 2026-12-13 — AD-2.2 local revision preview

- Created `feat/web/oleander-revision` from `origin/dev`. User explicitly scoped implementation to the five green revision frames; unmarked Add Plant designs are excluded.
- Added `/catalog/oleander/revise` using the existing editor, safety source picker, review note, readiness gating, resubmit confirmation and Awaiting Verifier result. Submission stores illustrative browser data only; backend integration remains pending.
- Lint and production client build passed. Browser interaction and visual checks remain pending; Playwright and Chrome DevTools MCP tools are unavailable in this session. No commit, push or PR.
- Figma parity audit corrected Safety's On/Off control to a dropdown, Whole plant to a checkbox, revision draft restoration, toxicity-dependent warning controls, linked-source readiness notice, and local submission timestamp. Lint, build, and diff checks pass. A read-only merge-tree audit shows shared-file overlap with AD-4 in `App.jsx` and `PlantEditor.jsx`; the eventual branch must be rebased after AD-4 merges into `dev`.

### 2026-12-13 PHT — Harry AD-4 Sources Library

#### 2026-12-19 PHT — AD-4.2 Source details usage states follow-up

* **Contributor:** Mark (cwossant) with Codex · `feat/web/source-usage-states`
* **Changes:** Source details for Sample et al. now previews loading, unused and failed reference lookups. Updated sources/SourceDialog.jsx, library.css, both READMEs, GUIDE, CODEMAP and screenshots. Harry split 1070:14943, 1070:14959, 1070:14975.
* **Validation:** Verified the three previews, keyboard reporting, edit, close, Escape, unchanged storage and default usage details. Both lint tasks and combined build passed with the existing Vite chunk advisory.

#### Original implementation

* Implemented the seven AD-4 frames on `feat/web/sources-library` for local review. The staff rail and editor picker now open the library. Illustrative source changes persist in browser storage, and a reported problem on the sample safety citation blocks its local release.
* Affected areas: staff routes and navigation, Sources Library, editor evidence and picker, Admin publish checks, and repository guides.
* Validation: client ESLint and production build passed. Interactive, responsive, and visual acceptance checks are pending local review.

### `[2026-12-12 PHT]` — Track the visible Plant Editor section

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Feat`
* **Summary:** Updated the editor section navigation to follow document scrolling and layout changes, while retaining the selected target after a section link is clicked. Tracking resumes on the next user scroll or interaction; the final section can be selected at the bottom of the page.
* **Files Changed:** `client/src/pages/plant-editor/PlantEditor.jsx`, `LOG.md`.
* **Validation:** Lint and client build passed. Playwright checked all section links and resumed scroll tracking at 1440 × 900 and 390 × 844; `git diff --check` passed. Sample data and Figma parity limitations remain as recorded in draft PR #6.
* **Branch / Commit Ref:** `feat/web/staff-editor-scroll-controls`, draft PR #6.

### `[2026-12-12 PHT]` — Bruce B1 Verifier frontend preview
* **Category:** `Feat`
* **Summary:** Inspected the React/Vite staff preview, repository rules, Admin UI primitives, backend route stubs, shared vault checklist, and approved Bruce Figma frames. Created `feat/web/b1-verifier-ui` from `dev` and implemented a separate Verifier workspace with Harry Light tokens and Figma navigation assets. Added dashboard, Catalog/GIS queues, entry/distribution reviews, source and reason dialogs, check gating, comments, decision outcomes, ten-second undo, and sample status variants. Corrected the narrow-screen rail height and undo navigation discovered during browser checks.
* **Files changed:** `client/src/App.jsx`; new `client/src/pages/verifier/` and `client/src/assets/verifier/`; `CODEMAP.md`, `GUIDE.md`, `README.md`, and `client/README.md`.
* **Validation:** Final `npm run lint --prefix client`, `npm run build --prefix client`, and `git diff --check` passed. Initial lint found an unused import and an impure render initializer; both were corrected. Browser checks covered desktop entry/distribution layouts, 390 px entry layout without horizontal overflow, mobile navigation, source preview, check gating, reason validation, flag outcome, successful undo back to the record, and the connection-error variant. All downloaded Verifier assets are non-empty.
* **Limits:** B1 data, citations, and decisions are local preview fixtures. The server has no complete Verifier decision API, and this module does not update Harry's separate Admin preview state. The user's pre-existing untracked root `package-lock.json` was left intact.
* **Branch:** `feat/web/b1-verifier-ui` (uncommitted).

### `[2026-12-12 PHT]` — Align B1 verifier placements with Admin workspace
* **Category:** `Style`
* **Summary:** Compared Admin and Verifier staff layouts and aligned the B1 breadcrumb, page heading, rail account, segmented queue navigation, and queue filter placement with the Admin reference. Kept Verifier actions and local preview state intact.
* **Files changed:** `client/src/pages/verifier/VerifierWorkflow.jsx`, `client/src/pages/verifier/VerifierShell.jsx`, `client/src/pages/verifier/verifier.css`, `CODEMAP.md`, `LOG.md`.
* **Validation:** `npm run lint --prefix client`, `npm run build --prefix client`, and `git diff --check` passed. Visual viewport review remains pending.
* **Branch:** `style/web/b1-admin-layout-reference` (uncommitted).

### `[2026-12-12 14:05 PHT]` — Improve Harry staff readability across screen sizes

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Style`
* **Summary:** Raised the shared Admin staff body from 13 px to a responsive 16–18 px scale, increased small labels and notices, and stacked editor actions below the title at narrower desktop/tablet widths. This keeps text and controls readable at the requested 1080p, 900p, 768p, and 1440 px layouts and when viewing more content at reduced zoom. Added the size matrix to the staff development guide and repository instructions.
* **Files Changed:** `client/src/components/staff.css`, `client/src/pages/admin-workflow/workflow.css`, `INSTRUCTIONS.md`, `GUIDE.md`, and `LOG.md`.
* **Validation:** `rtk npm run lint`, `rtk npm run build:client`, and `git diff --check` passed. Playwright checked Editor, Review Queue, Oleander Admin review, Publish, and Version History at 1440 × 900, 1920 × 1080, 1600 × 900, and 1366 × 768 with a 75% CSS zoom simulation; 768 × 768, 1024 × 768, and 390 × 844 were also checked. No horizontal overflow; the rail and breadcrumb retain sticky positioning. Screenshots of the 1366, 768, 390, and simulated 75% editor layouts were inspected. Chrome DevTools found no console warnings/errors or failed requests on the editor and Review Queue.
* **Branch / Commit Ref:** `feat/web/staff-editor-scroll-controls`, draft PR #6; responsive follow-up prepared on this branch.

### `[2026-12-12 13:31 PHT]` — Push Harry staff branch and open draft PR #6

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Docs`
* **Summary:** Pushed the three scoped staff commits to the official repository and opened [draft PR #6](https://github.com/syncra-codes/geoflora-main/pull/6) from `feat/web/staff-editor-scroll-controls` into `dev` using the full team template. The PR includes four current desktop/phone screenshots and states the pending Figma sync, English-only preview, and sample-data limits.
* **Files Changed:** `LOG.md` (delivery record). The PR covers the Admin editor/rail, Review Queue, screenshots, and synchronized guides listed below.
* **Validation:** Git push succeeded; the PR reports lint, client build, diff check, editor and queue browser checks at 1440 px and 390 px, and the Verifier route smoke check. GitHub checks and design approval remain pending.
* **Branch / Commit Ref:** `feat/web/staff-editor-scroll-controls`; PR #6; initial commits `2b0e3af`, `cd155dd`, `2f48171`.

### `[2026-12-12 13:25 PHT]` — Prepare Harry staff controls for draft PR

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Docs`
* **Summary:** Captured current desktop and phone screenshots for the editor and Review Queue after rebasing on merged Verifier work. Split the implementation into focused editor/rail and queue commits, then updated the repository guides for the shared staff behavior. The PR will target `dev` and disclose the pending Figma sync and sample-only English content.
* **Files Changed:** `docs/screenshots/harry-editor-desktop.webp`, `docs/screenshots/harry-editor-mobile.webp`, `docs/screenshots/harry-review-queue-desktop.webp`, `docs/screenshots/harry-review-queue-mobile.webp`, `CODEMAP.md`, `GUIDE.md`, `INSTRUCTIONS.md`, `README.md`, and `LOG.md`.
* **Validation:** `rtk npm run lint`, `rtk npm run build:client`, and `git diff --check` passed on the merged `dev` base. Playwright screenshots cover `/catalog/oleander/edit` and `/admin/review` at 1440 × 900 and 390 × 844. Existing interaction and Chrome DevTools checks are recorded below.
* **Branch / Commit Ref:** `feat/web/staff-editor-scroll-controls`; code commits `2b0e3af` and `cd155dd`. PR creation and remote checks are recorded in the pull request.

### `[2026-12-12 13:18 PHT]` — Label the sample Admin account Harry and prepare the staff PR

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Update`
* **Summary:** Changed the shared Admin rail account display from Maria Santos / MS to Harry / H while keeping the historical sample reviewer attribution in the Oleander record. Reviewed merged staff PRs #2–#4, Bruce's B1 PR #5, the repository PR template, and the shared vault's Syncra rules before delivery. Fetched the newly merged B1 `dev` head `9396567`, fast-forwarded the local feature branch, reapplied the uncommitted staff changes, and resolved route and code-map conflicts. The Admin and Verifier routes now render synchronously without transient route-level loading screens.
* **Files Changed:** `client/src/components/StaffShell.jsx`, `client/src/App.jsx`, `CODEMAP.md`, `GUIDE.md`, and `LOG.md`, alongside the previously recorded local staff changes. The shared vault handoff records the PR analysis.
* **Validation:** `rtk npm run lint`, `rtk npm run build:client`, and `git diff --check` passed on the new `dev` base. Playwright checked the Harry account at `/admin/review` at 1440 × 768 and 390 × 844 with no horizontal overflow, and the merged `/verification` route at 390 × 844 without a route loading message or overflow. Chrome DevTools found no console warnings/errors and no failed requests among 95 loads on `/verification`.
* **Branch / Commit Ref:** `feat/web/staff-editor-scroll-controls` now based on `origin/dev` (`9396567`); local changes remain uncommitted and unpushed. No PR was opened during this analysis.

### `[2026-12-12 12:52 PHT]` — Add Review Queue sorting and align its view switch with Publish

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Feat`
* **Summary:** Moved the Catalog/GIS segmented switch above the Review Queue card to match Publish. Kept plant/scientific search and stage filtering inside the card, added submission-date and plant-name sorting, and added Clear filters to restore the default oldest-first view. Catalog controls combine and update the visible rows and count; GIS retains its zero-record empty state. Recorded the queue control placement in repository instructions and the shared vault. The existing blue Figma queue represents the previously pushed version and needs design sync for this newer local iteration.
* **Files Changed:** `client/src/pages/admin-workflow/Review.jsx`, `client/src/pages/admin-workflow/workflow.css`, `INSTRUCTIONS.md`, `GUIDE.md`, `CODEMAP.md`, `README.md`, `LOG.md`; shared vault `DESIGN.md`, `HANDOFF.md`, and `HF-H2-Review.md`.
* **Validation:** `rtk npm run lint`, `rtk npm run build:client`, and `git diff --check` passed. Playwright checked `/admin/review` at 1440 × 768 and 390 × 844: pill outside card, oldest/newest ordering, combined search/stage empty state, reset, GIS empty state, alignment, and no horizontal overflow. Chrome DevTools checked the same route at 1440 × 768 and a browser-minimum 500 × 844 after requesting 390 px: no console warnings/errors, no failed requests among 86 loads, and no horizontal overflow.
* **Branch / Commit Ref:** `feat/web/staff-editor-scroll-controls` from `origin/dev` (`b2bdf0b`); local, uncommitted, not pushed.

### `[2026-12-12 10:45 PHT]` — Refine staff editor support cards and live status

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Feat`
* **Summary:** Replaced the whole-column Preview & checks toggle with separate Profile preview and Review readiness disclosures; removed the Illustrative entry card. Added a branded side scroll progress rail, a clearer sticky breadcrumb, field/evidence-driven section labels and readiness states, and Tagalog in parentheses beside English. Applied the future staff frontend pattern to `INSTRUCTIONS.md` and contributor guides. The shared vault records the same universal rule. Historical pushed-code audit marked 23 Harry source frames and their 23 Complete Frames copies blue; Bruce's uncoded B1 and the locally revised editor remain green.
* **Files Changed:** `client/src/pages/plant-editor/PlantEditor.jsx`, `client/src/components/staff.css`, `INSTRUCTIONS.md`, `GUIDE.md`, `CODEMAP.md`, `README.md`, `LOG.md`; shared vault design/status notes, Complete Frames index, and code-status ledger.
* **Validation:** `rtk npm run lint` and `rtk npm run build:client` passed. Playwright checked the live editor at 1440 × 768 and 390 × 844: independent support disclosures, custom scroll rail in Full mode, Tagalog editing, missing-name status transition, and no horizontal overflow. Chrome DevTools checked the same route at 1440 × 768 and a browser-minimum 500 × 844 (390 requested): no console warnings or errors, no observed failed requests, no horizontal overflow. The official `origin/dev` and pushed staff implementation `f224ba767c7aebabef8a20fc0360d893d410abbe` were checked against the mapped routes and states before blue marks; Figma version `2431886138845943332` saved. The editor Figma frame still shows the previous right-column composition and needs design sync before exact visual parity can be claimed.
* **Branch / Commit Ref:** `feat/web/staff-editor-scroll-controls` from `origin/dev` (`b2bdf0b`); local, uncommitted, not pushed.

### `[2026-12-12 09:29 PHT]` — Keep staff editor navigation available while scrolling

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Feat`
* **Summary:** Removed the transient staff route loading fallback, made the shared rail and editor breadcrumb sticky, separated the sample account at the bottom of the rail, and added accessible collapsible editor sections and a collapsible, independently scrolling preview/checks column with Illustrative entry first. Updated Harry’s Figma editor, its Complete Frames copy, and both split design guides; native Figma prototype variables toggle the sections and side panel in both frames.
* **Files Changed:** `client/src/App.jsx`, `client/src/components/StaffShell.jsx`, `client/src/components/staff.css`, `client/src/pages/plant-editor/PlantEditor.jsx`, `INSTRUCTIONS.md`, `GUIDE.md`, `CODEMAP.md`, `README.md`, and `LOG.md`.
* **Validation:** `rtk npm run lint` and `rtk npm run build:client` passed. Playwright checked section and right-panel toggles, section-link reopening, sticky rail/breadcrumb/side columns, independent right-panel scrolling, and no horizontal overflow at 1440 px and 390 px. The old Desktop checkout had been serving port 5173, so its Vite preview was stopped and this worktree's Vite preview was started at `http://localhost:5173/catalog/oleander/edit`; Playwright confirmed seven collapse controls, Illustrative entry first, and sticky desktop regions there. Chrome DevTools found no console errors or warnings and no failed requests on the updated 5173 editor route. Logout remains a disabled preview label; no authentication action was added.
* **Branch / Commit Ref:** `feat/web/staff-editor-scroll-controls` from `origin/dev` (`b2bdf0b`); local, uncommitted, not pushed.

### `[2026-12-12 08:38 PHT]` — Add Syncra version control workflow guide and PR template

* **Author / Contributor:** Kyle Zoleta (PastelSalt)
* **Category:** `Docs`
* **Summary:** Added `.github/PULL_REQUEST_TEMPLATE.md` and documented the full Syncra Git branching, commit message, secrets protection, review, and post-merge workflow across the repository Markdown guides as a reference example for contributors and agents.
* **Files Changed:**
  * `ADDED`: `.github/PULL_REQUEST_TEMPLATE.md` — Standard Syncra pull request template with required sections and checklist.
  * `MODIFIED`: `INSTRUCTIONS.md` — Added Syncra version control, branching, commit type table, PR template rules, and review/post-merge rules.
  * `MODIFIED`: `GUIDE.md` — Added PR workflow quick reference, client `npm ci` note, and rule cross-reference.
  * `MODIFIED`: `CODEMAP.md` — Added `.github/PULL_REQUEST_TEMPLATE.md`, `client/README.md`, `workflowUi.jsx`, and `workflow.css`.
  * `MODIFIED`: `README.md` — Updated repository tree and added Contributing & Version Control summary.
  * `MODIFIED`: `client/README.md` — Replaced Vite starter template with GeoFlora client setup, routes, and contributor guide links.
  * `MODIFIED`: `LOG.md` — Recorded this update and aligned entry template categories with Syncra commit types.
* **Validation:** `git diff --check`, `npm run lint`, and `npm run build:client` passed on `docs/web/syncra-workflow-guide`.
* **Branch / Commit Ref:** `docs/web/syncra-workflow-guide` from `f224ba7`.

### `[2026-12-11 22:12 PHT]` — Match Figma staff notice styles

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Fix`
* **Summary:** Matched the shared staff danger, warning, information, and success notices to the Figma fills, text colors, and 1.5 px outline on all sides. Used an inset stroke so Chromium preserves the fractional width, with a visible outline in forced-colors mode. Removed workflow-specific color overrides.
* **Files Changed:** `client/src/components/staff.css`, `client/src/pages/admin-workflow/Publishing.jsx`, `client/src/pages/admin-workflow/workflow.css`, `client/src/pages/admin-workflow/workflowUi.jsx`, `CODEMAP.md`, `GUIDE.md`, and `LOG.md`.
* **Validation:** Lint and the client production build passed. Playwright checked all four notice styles, wrapping, forced-colors mode, and the full Oleander editor, review, publish, history, and rollback walkthrough at 1440 px and 390 px. No browser errors or failed requests were reported. Reviewed both Admin Review screenshots with agent-browser.
* **Branch / Commit Ref:** `fix/harry-staff-notice-styles` from `df0cc92`.

### `[2026-12-11 21:56 PHT]` — Clarify the staff segmented control

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Fix`
* **Summary:** Added a warm track and visible control outline to Publish, Version History, Review Queue, and the profile preview controls. Selected segments use a white fill and forest border. The collapsed narrow staff rail now takes its content height on short pages. Updated the Harry and Bruce Figma guides with examples from their respective pages and saved a design version.
* **Files Changed:** `client/src/components/staff.css`, `client/src/pages/admin-workflow/workflow.css`, `CODEMAP.md`, `GUIDE.md`, and `LOG.md`.
* **Validation:** Lint and production build passed. Verified selected states, track dimensions, keyboard navigation, and narrow header sizing at 1440 px and 390 px. The full Oleander walkthrough passed at both widths. The track border measures 4.15:1 against the warm page and 3.63:1 against its fill using the specified colors.
* **Branch / Commit Ref:** `fix/harry-staff-segment-contrast` from `f7711d6`.

### `[2026-12-11 21:39 PHT]` — Disable unavailable staff navigation and align controls

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Fix`
* **Summary:** Rendered Dashboard, GIS, Sources Library, and Account Management as unavailable labels. Disabled the editor’s GIS destination. Plant Data uses the staff shell and opens the working Oleander and Admin Review previews. Retired scaffold URLs redirect to Plant Data. Review filters share a control height with staff buttons and align at desktop and narrow widths.
* **Files Changed:** `client/src/App.jsx`, `client/src/components/StaffShell.jsx`, `client/src/components/staff.css`, `client/src/pages/Catalog.jsx`, `client/src/pages/plant-editor/PlantEditor.jsx`, `client/src/pages/admin-workflow/workflow.css`, `CODEMAP.md`, `GUIDE.md`, `README.md`, and `LOG.md`.
* **Validation:** Lint and the production build passed. Playwright at 1440 px and 390 px verified that unavailable items have no link or tab stop, supported pages open, retired URLs redirect, filters align, and the viewport has no horizontal overflow. The full Oleander review, publish, and rollback walkthrough passed at both widths. Browser checks returned no console errors or failed requests.
* **Branch / Commit Ref:** `fix/harry-staff-navigation` from `4feb634`

### `[2026-12-11 21:31 PHT]` — Check Oleander frontend integration readiness

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Docs`
* **Summary:** Compared the connected Admin preview with the team server at `dev` commit `5f18dac`. Flora, submission, authentication, and role handlers return `501` in the checked source. The mounted routers do not cover catalog releases, version history, or rollback. The demo retains browser-local state.
* **Files Inspected:** `server/server.js`, `server/routes/`, `server/controllers/`, `server/middleware/`, `server/models/`, and `client/src/services/index.js`.
* **Result:** The first integration dependency is a read-only catalog review queue and submitted revision contract, including revision IDs and section citations.
* **Validation:** Lint, production build, and the 1440 px and 390 px Chromium walkthrough passed again before the local checkpoint.
* **Branch / Commit Ref:** `feat/harry-staff-plant-editor`

### `[2026-12-11 20:30 PHT]` — Connect Oleander Admin Review, Publish, and Rollback

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Feat`
* **Summary:** Implemented the approved Admin review queue, Oleander review, publish checks and confirmation, release result, version history, and rollback. The sample keeps a sequential review and release history in browser storage, including the previous release, rollback reason, and retained Oleander draft.
* **Files Changed:**
  * `ADDED`: `client/src/pages/admin-workflow/` — Review, Publish, Version History, Version Details, and local workflow transitions.
  * `ADDED`: `client/src/assets/staff/workflow-*.svg` — Figma icons used in release and review controls.
  * `MODIFIED`: `client/src/App.jsx`, `client/src/components/StaffShell.jsx`, `client/src/pages/Catalog.jsx` — Connected routes and entry links.
  * `MODIFIED`: `CODEMAP.md`, `GUIDE.md`, `README.md`, `LOG.md` — Route map, walkthrough, and validation.
* **Validation:** `rtk npm run lint`, `rtk npm run build:client`, and the local Chromium/Playwright walkthrough passed at 1440 px and 390 px. Checked search and empty queue, review checks and comments, return notes, Verifier gating, blocked evidence, release validation, publish, version details, rollback cancellation and reason validation, and persistence after reload. No console errors, warnings, or failed requests in that walkthrough.
* **Limits:** Verifier approval, publish, and rollback are sample transitions. API authorization, real audit storage, and distribution to phones need integration.
* **Branch / Commit Ref:** `feat/harry-staff-plant-editor` (local working changes)

### `[2026-12-11 20:17 PHT]` — Add Oleander staff editor and source picker

#### 2026-12-19 PHT — AD-4 Source picker and shared app texts

* **Contributor:** Mark (cwossant) with Codex · `feat/web/source-picker-templates`
* **Changes:** Create a citation inside the editor picker without losing draft changes. Manage illustrative warning templates separately at `/admin/texts`. Updated client/src/pages/sources/SharedTexts.jsx and plant-editor/SourcePicker.jsx, related styles, both READMEs, GUIDE, CODEMAP and screenshots. Harry split 1071:14937, 1071:14947, 1071:15160.
* **Validation:** Verified cancel, required fields, failed storage writes, selection, linking, template creation, reload and clear filters. Both lint tasks and combined build passed with the existing Vite chunk advisory. English-only preview.
* **Scope:** The Figma template buttons target legacy source overlays. The preview uses the green template form and opens warning details instead of citation data. Saving a citation shows Source saved inside the picker and selects it for linking. Templates use separate browser storage. Existing profile warnings remain unchanged. Severity choices are illustrative.

#### Original implementation

* **Author / Contributor:** Harry (with Codex)
* **Category:** `Feat`
* **Summary:** Implemented the first approved staff frontend slice from Harry's Figma page. Catalog opens the sample Oleander editor at `/catalog/oleander/edit`. It supports section navigation, an editable draft, brief and full profile previews, citation search and linking, and browser-local draft saving.
* **Files Changed:**
  * `ADDED`: `client/src/components/StaffShell.jsx`, `client/src/components/staff.css`, `client/src/assets/staff/` — Staff navigation, light styles, and Figma assets.
  * `ADDED`: `client/src/pages/plant-editor/` — Oleander editor, source picker, and sample data.
  * `MODIFIED`: `client/src/App.jsx`, `client/src/components/AppShell.jsx`, `client/src/components/ProtectedRoute.jsx`, `client/src/pages/Catalog.jsx` — Entry route, catalog link, scaffold imports, and existing lint cleanup.
  * `MODIFIED`: `client/package.json`, `client/package-lock.json` — Added the two design fonts, corrected the Turf dependency name, and synced the client lockfile.
  * `MODIFIED`: `CODEMAP.md`, `GUIDE.md`, `README.md`, `LOG.md` — Preview setup, route map, and validation.
* **Validation:** `rtk npm run lint` and `rtk npm run build:client` passed. Chromium/Playwright at 1440 px and 390 px verified the Catalog entry, section focus, keyboard dialog and focus return, search empty state, linking and removing safety evidence, draft reload, disabled submission, preview switch, and narrow navigation. Console and request capture found zero errors and failed requests.
* **Limits:** The route uses illustrative data with browser-local draft fields and citations. Images preview for the current session. Review submission and live persistence require API integration.
* **Branch / Commit Ref:** `feat/harry-staff-plant-editor` (local working changes)

### `[2026-11-13 18:05 PHT]` — Scaffold backend and frontend structure, populate documentation
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Feat`
* **Summary:** Established full backend directory structure (config, controllers, middleware, models, routes) with Mongoose schemas and Express routes, updated server/package.json with Express/Mongoose/JWT/CORS/bcryptjs/Multer dependencies, rewrote server/server.js to mount all route modules, added Material UI and react-router-dom to client/package.json, created client component/page scaffold (AppShell, Dashboard, VerificationQueue, Catalog, MapView, AdminPanel), rewrote client/src/App.jsx with routing shell, and populated CODEMAP.md and GUIDE.md with structure and onboarding content.
* **Files Changed:**
  * `MODIFIED`: `/server/package.json` — Added express, mongoose, dotenv, cors, jsonwebtoken, bcryptjs, multer, nodemon.
  * `ADDED`: `/server/config/index.js` — Environment configuration.
  * `ADDED`: `/server/controllers/auth.controller.js` — Register/login/logout handlers.
  * `ADDED`: `/server/controllers/flora.controller.js` — Flora CRUD handlers.
  * `ADDED`: `/server/controllers/submission.controller.js` — Submission handlers.
  * `ADDED`: `/server/controllers/index.js` — Controller barrel export.
  * `ADDED`: `/server/middleware/auth.middleware.js` — JWT auth middleware.
  * `ADDED`: `/server/middleware/rbac.middleware.js` — Role-based access control middleware.
  * `ADDED`: `/server/middleware/error.middleware.js` — Global error handler.
  * `ADDED`: `/server/middleware/exif.middleware.js` — EXIF sanitization placeholder.
  * `ADDED`: `/server/middleware/index.js` — Middleware barrel export.
  * `ADDED`: `/server/models/User.js` — User Mongoose schema.
  * `ADDED`: `/server/models/Flora.js` — Flora Mongoose schema with 2dsphere index.
  * `ADDED`: `/server/models/Submission.js` — Submission Mongoose schema with 2dsphere index.
  * `ADDED`: `/server/models/index.js` — Model barrel export.
  * `ADDED`: `/server/routes/auth.routes.js` — Auth routes.
  * `ADDED`: `/server/routes/flora.routes.js` — Flora CRUD routes.
  * `ADDED`: `/server/routes/submission.routes.js` — Submission routes.
  * `ADDED`: `/server/routes/gis.routes.js` — GIS heatmap/province routes.
  * `ADDED`: `/server/routes/index.js` — Route barrel export.
  * `MODIFIED`: `/server/server.js` — Rewrote to mount all routes with CORS, JSON, error handling, and /health.
  * `MODIFIED`: `/client/package.json` — Added @mui/material, @mui/icons-material, @emotion/react, @emotion/styled, react-map-gl, turf, react-router-dom.
  * `ADDED`: `/client/src/components/index.js` — Components barrel export.
  * `ADDED`: `/client/src/components/AppShell.jsx` — Layout shell with AppBar.
  * `ADDED`: `/client/src/components/PageHeader.jsx` — Page title component.
  * `ADDED`: `/client/src/components/ProtectedRoute.jsx` — Route guard placeholder.
  * `ADDED`: `/client/src/pages/index.js` — Pages barrel export.
  * `ADDED`: `/client/src/pages/Dashboard.jsx` — Dashboard page.
  * `ADDED`: `/client/src/pages/VerificationQueue.jsx` — Submission review table.
  * `ADDED`: `/client/src/pages/Catalog.jsx` — Flora catalog page.
  * `ADDED`: `/client/src/pages/MapView.jsx` — Geospatial dashboard placeholder.
  * `ADDED`: `/client/src/pages/AdminPanel.jsx` — Admin controls placeholder.
  * `ADDED`: `/client/src/theme.js` — Material UI theme (green primary palette).
  * `MODIFIED`: `/client/src/App.jsx` — Replaced Vite template with React Router shell and navigation.
  * `MODIFIED`: `/CODEMAP.md` — Populated with repository layout, module responsibilities, data flows, and tech stack.
  * `MODIFIED`: `/GUIDE.md` — Populated with getting started, installation, scripts, project structure, and env var docs.
* **Branch / Commit Ref:** `main` (uncommitted)

### `[2026-11-13 18:02 PHT]` — Initialize root repository configuration
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Chore`
* **Summary:** Set up root-level monorepo configuration: root `package.json` with client/server workspaces, `.gitignore`, MIT `LICENSE`, `.env.example`, and `server/server.js` entry point with health check route.
* **Files Changed:**
  * `ADDED`: `/package.json` — Root monorepo manifest with workspaces for `client` and `server`, lifecycle scripts.
  * `ADDED`: `/.gitignore` — Standard Node/React/IDE/OS ignore patterns.
  * `ADDED`: `/LICENSE` — MIT License.
  * `ADDED`: `/.env.example` — Server and client environment variable templates.
  * `ADDED`: `/server/server.js` — Express entry point with CORS, JSON parsing, and `/health` route.
* **Branch / Commit Ref:** `main` (uncommitted)

### `[2026-11-13 18:01 PHT]` — Remove all citation markers from `PROJECT-SPECS.md`
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Docs`
* **Summary:** Removed every remaining `[cite: x]` citation marker from `PROJECT-SPECS.md` (including `[cite: 3]` entries).
* **Files Changed:**
  * `MODIFIED`: `/PROJECT-SPECS.md` — Stripped all citation references.
* **Branch / Commit Ref:** `main` (uncommitted)

### `[2026-11-13 18:00 PHT]` — Remove `[cite: 2]` markers from `PROJECT-SPECS.md`
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Docs`
* **Summary:** Removed all `[cite: 2]` citation markers from `PROJECT-SPECS.md`; combined `[cite: 2, 3]` entries were consolidated to `[cite: 3]`, while `[cite: 3]` markers were left intact.
* **Files Changed:**
  * `MODIFIED`: `/PROJECT-SPECS.md` — Stripped `[cite: 2]` references throughout.
* **Branch / Commit Ref:** `main` (uncommitted)

### `[2026-11-13 17:59 PHT]` — Correct `PROJECT-SPECS.md` content
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Docs`
* **Summary:** Replaced `PROJECT-SPECS.md` with the corrected specification: retargeted mobile pipeline to horticultural enthusiasts/urban gardeners, adjusted capabilities and descriptions accordingly, updated RBAC user scope, coordinate masking rationale, and compliance references.
* **Files Changed:**
  * `MODIFIED`: `/PROJECT-SPECS.md` — Rewrote full project specifications with corrected scope and descriptions.
* **Branch / Commit Ref:** `main` (uncommitted)

### `[2026-11-13 17:58 PHT]` — Populate `PROJECT-SPECS.md` with full project specifications
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Docs`
* **Summary:** Wrote project specifications covering executive summary/scope, system architecture & user pipelines (mobile Flutter field pipeline and React/MERN web portal pipeline), technical stack & components table, security/privacy/data governance, data sourcing & repositories, and evaluation framework & research metrics.
* **Files Changed:**
  * `ADDED`: `/PROJECT-SPECS.md` — Created project specifications document (file was previously empty).
* **Branch / Commit Ref:** `main` (uncommitted)

### `[2026-11-13 17:57 PHT]` — Set CSS framework in `README.md` to Material UI
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Docs`
* **Summary:** Replaced the CSS framework placeholder in `README.md` Tech Stack with the selected framework: Material UI (MUI).
* **Files Changed:**
  * `MODIFIED`: `/README.md` — Styling & UI line now reads "Material UI (MUI)".
* **Branch / Commit Ref:** `main` (uncommitted)

### `[2026-11-13 17:56 PHT]` — Remove citation markers from `README.md`
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Docs`
* **Summary:** Removed all `[cite: x, y]` citation markers throughout `README.md` while retaining existing content structure and placeholder claims.
* **Files Changed:**
  * `MODIFIED`: `/README.md` — Stripped citation markers only; no other changes.
* **Branch / Commit Ref:** `main` (uncommitted)

### `[2026-11-13 17:55 PHT]` — Populate `INSTRUCTIONS.md` with repository maintenance & development rules
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Docs`
* **Summary:** Wrote documentation maintenance rules (keep `LOG.md`, `CODEMAP.md`, `README.md` current; cross-reference docs) and development rules (inspect before editing, small focused changes, follow conventions, validate, report results to `LOG.md`) into `INSTRUCTIONS.md`.
* **Files Changed:**
  * `MODIFIED`: `/INSTRUCTIONS.md` — Added repository instructions content (file was previously empty).
* **Branch / Commit Ref:** `main` (uncommitted)

### `[2026-11-13 17:54 PHT]` — Repository Documentation Initialization (`LOG.md` & `README.md`)
* **Author / Contributor:** *[Your Name / GitHub Handle]*
* **Category:** `Docs`
* **Summary:** Initialized root repository documentation establishing project overview, tech stack (React, Mapbox GL JS, Turf.js, Node/Express, MongoDB Atlas), environment setup guides, and tracking logs following post-defense title and scope revisions.
* **Repository state at time of initialization:** Branch `main` (up to date with `origin/main`); single commit `24342b3` "Initial commit" (2026-11-12) containing only a 2-line `README.md` stub (`# geoflora-main`, `capstone proj`). `LOG.md` was previously empty; nothing had been logged.
* **Files Changed:**
  * `ADDED`: `/README.md` — Created comprehensive project overview (project title/description, overview, key features, tech stack, repository architecture), setup steps, and data source references.
  * `ADDED`: `/LOG.md` — Created development changelog to track repository updates, file modifications, and milestone progress.
  * `MODIFIED`: `/README.md` — Replaced the 2-line stub with the full project README (overview, key features: geospatial mapping, expert verification queue, catalog management, RBAC, EXIF stripping/coordinate masking, offline-first sync; tech stack: React on Vercel, Node/Express on Render, MongoDB Atlas with 2dsphere indexing, JWT/RBAC; repository structure).
  * `ADDED`: `/CODEMAP.md` — codebase map/documentation.
  * `ADDED`: `/GUIDE.md` — project guide.
  * `ADDED`: `/INSTRUCTIONS.md` — project instructions.
  * `ADDED`: `/PROJECT-SPECS.md` — project specifications.
  * `ADDED`: `/client/` — React Web Curation & GIS Portal (Vite + React): `.env`, `.gitignore`, `eslint.config.js`, `index.html`, `package.json`, `package-lock.json`, `public/`, `src/` (App, assets, main.jsx, index.css, App.css), `vite.config.js`, `README.md`.
  * `ADDED`: `/docs/` — planning docs: `docs/backend/PLAN-B-00.md`, `docs/frontend/PLAN-F-00.md`.
  * `ADDED`: `/server/` — Node.js/Express REST API: `package.json`, `package-lock.json`.
* **Branch / Commit Ref:** `main` (Initial documentation setup)

---

## 📝 Entry Template (Copy & Paste for Future Updates)

```markdown
### `[YYYY-MM-DD HH:MM PHT]` — <Short Action Title>
* **Author / Contributor:** <Name / GitHub Handle>
* **Category:** `<Feat | Fix | Update | Style | Refactor | Test | Docs | Chore>`
* **Summary:** <1–2 concise sentences explaining what was done and why.>
* **Files Changed:**
  * `ADDED`: `/path/to/new-file.js` — <Brief purpose>
  * `MODIFIED`: `/path/to/existing-file.js` — <Brief edit of summary>
  * `DELETED`: `/path/to/removed-file.js` — <Reason for removal>
* **Branch / Commit Ref:** `<branch-name>` (`<short-commit-hash or PR #>`)
```
