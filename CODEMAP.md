# GeoFlora Codebase Map

`public-site/` is the imported GeoFlora Next.js App Router public website. Its static export includes `/`, `/map`, `/plants`, the two featured plant profiles, `/scan`, and information pages. `scripts/assemble-web.mjs` combines its export with the existing Vite staff bundle in `dist-web/`; `vercel.json` maps `/admin`, `/catalog`, `/verification`, and `/verifier` to `staff.html`. The client root now points to the Admin dashboard when run alone. Separate staff URLs do not provide authentication.

`.github/workflows/web-validation.yml` runs the server tests against a throwaway MongoDB, PR & repository guardrails (`scripts/ci-guardrails.mjs`), strict warning-free lint for both web apps, `public-site/` TypeScript typecheck, the combined build, and route/shell/bundle integrity checks (`scripts/verify-web-integrity.mjs`) on pull requests to `dev`.

The AD-4 route `/admin/sources` uses `client/src/pages/sources/` for the library, dialogs, and browser-local source records shared with the editor and publication checks.

AD-2.2 local revision preview: `/catalog/oleander/revise` renders `PlantEditor` in revision mode, reusing `SourcePicker` and `admin-workflow/workflowUi` for the confirmation and result. Browser submission evidence is stored at `geoflora:oleander-revision:v1`; this does not update the Verifier backend or publish a record.

AD-8/8.1/8.2 GIS workspace: `/admin/gis` lists plant distribution coverage; `/admin/gis/:plantId` shows recorded locations with an add/edit-record dialog (`client/src/pages/admin-workflow/GisWorkspace.jsx`, `gisWorkspaceData.js`, `gisWorkspace.css`). AD-9/9.1 occurrence import (`/admin/gis/import`) and AD-10 Excel bulk import (`/admin/gis/import/excel`) live in `OccurrenceImport.jsx`. All illustrative state is local-storage only (`geoflora:gis-workspace-preview:v1`). The plant list and plant pages take `?preview=loading|empty|error|no-results` (no empty view on the list), records can be removed, and the reference map is `client/src/assets/staff/luzon-map.svg`. VR-2.1 GIS Source filter (`GBIF` / `iNaturalist`) lives in `VerifierWorkflow.jsx`; B2 Verifier Sightings (`/verification/sightings`) is served by PR #38's `client/src/pages/verifier/VerifierSightings.jsx` / `verifierModulesData.js`.

## Repository Layout

```
geoflora-web-backend/
├── .github/
│   ├── PULL_REQUEST_TEMPLATE.md  # Required Syncra pull request template
│   └── workflows/web-validation.yml # Server tests, PR guardrails, strict lint, coverage, audit, build, integrity & Playwright E2E smoke
├── .githooks/              # Local Git hooks (pre-commit, commit-msg, pre-push) enabled by `prepare`
├── tests/e2e/              # Playwright E2E smoke suite (`smoke.spec.mjs`)
├── playwright.config.mjs   # Playwright configuration for `dist-web/` preview
├── public-site/            # Public Next.js landing and browsing pages, static export
├── scripts/
│   ├── assemble-web.mjs    # Combine public HTML and staff bundle
│   ├── ci-guardrails.mjs   # Syncra PR, branch, commit, secret, conflict & shared-file checks
│   ├── preview-web.mjs     # Local preview server for dist-web/
│   └── verify-web-integrity.mjs # Core route, AccountMenu, vercel.json & bundle checks
├── vercel.json             # Combined static deployment and staff URL rewrites
├── client/                 # React Web Curation & GIS Portal (Vite + React + MUI)
│   ├── public/             # Static assets (favicon, icons)
│   ├── src/
│   │   ├── components/     # Portal components and staff shell
│   │   ├── pages/          # Portal views, plant editor, Admin and Verifier workflows
│   │   ├── assets/staff/   # Figma brand and icons used by staff screens
│   │   ├── assets/verifier/ # Bruce B1 Figma navigation assets
│   │   ├── auth/           # Route guard and sign-in hooks
│   │   ├── services/       # API client, sign-in store, role rules
│   │   ├── utils/          # Helper utilities (geo, useLoad, useDebouncedValue, safeHref, upload)
│   │   ├── App.jsx         # Application shell with lazy-loaded routing
│   │   ├── index.css       # Global styles
│   │   └── main.jsx        # React entry point
│   ├── tests/              # Node test runner: API client, sign-in, role rules, security & optimization rules (`rules.test.js`)
│   ├── README.md           # Client workspace setup and preview notes
│   ├── index.html          # Vite HTML template
│   ├── package.json        # Client dependencies
│   └── vite.config.js      # Vite configuration
│
├── server/                 # Node.js / Express REST API
│   ├── config/             # env.js (loads server/.env), index.js (settings), db.js, shutdown.js
│   ├── middleware/         # Errors, sign-in, roles, validation, rate limits, uploads and photo GPS
│   ├── controllers/        # HTTP handlers (portal/auth)
│   ├── routes/             # /api/public, /api/portal (auth, admin, verifier) and /api/media
│   ├── services/           # Sessions, tokens, passwords, account guards, media, workflow, releases
│   ├── models/             # Mongoose schemas, one per collection, with shared rules
│   ├── scripts/            # seed.js, seed-test-accounts.js, reset-dev.js, build-province-boundaries.js
│   ├── data/               # Luzon province boundaries (Natural Earth, public domain)
│   ├── app.js              # Express app (no listen)
│   ├── server.js           # Connects MongoDB and listens (port 5050)
│   ├── eslint.config.js    # Server lint rules (`npm run lint --prefix server`)
│   ├── tests/              # Jest: `smoke/` per route group, `rules/` (incl. screens-match-server contract)
│   └── package.json        # Server dependencies
│
├── docs/                   # Planning documents & screenshots
│   ├── LOCAL-SAMPLE-DATA.md # Reference catalog of all local MongoDB sample data seeded by npm run local
│   ├── OPEN-ITEMS-KYLE.md  # Decisions, actions and gaps waiting on Kyle
│   ├── backend/
│   │   ├── PLAN-B-00.md    # Legacy empty placeholder (retained)
│   │   ├── PLAN-BE-00.md   # Master backend plan, role matrix, open decisions & module index
│   │   ├── CV-INTEGRATION-SPEC.md # Authoritative v1 MobileNetV4 Leaf-ID handover spec for the CV engineer
│   │   ├── BE-REAUDIT-2026-12-23.md # Plan re-audit against the completed frontend: fixed defects and open decisions
│   │   ├── FRONTEND-GAPS.md # What the web screens still lack for the backend
│   │   └── PLAN-BE-01..15.md # Modular backend plans (foundation, models, auth, workflow, releases, portal, mobile, imports, media/email, testing, frontend integration, automated checks, missing actions, hybrid cleanup, automated verification & E2E)
│   └── frontend/
│       ├── PLAN-F-00.md
│       ├── PLAN-FE-01.md   # Client-side security hardening, optimization & consistency plan
│       └── PLAN-FE-02.md   # Client-side UI consistency, design tokens, breakpoints & dynamic content plan
│
├── CODEMAP.md              # This file — codebase structure index
├── GUIDE.md                # Developer guide and PR workflow quick reference
├── INSTRUCTIONS.md         # Repository rules & Syncra Git/PR workflow standard
├── LOG.md                  # Development changelog
├── PROJECT-SPECS.md        # Project specifications
├── README.md               # Project overview & setup
├── LICENSE                 # MIT License
├── .env.example            # Environment variable templates
├── .gitignore              # Git ignore patterns
└── package.json            # Root monorepo manifest (workspaces: client, server)
```

## Module Responsibilities

### Client (Frontend)

SourcesLibrary.jsx and library.css render recovery controls. The loadLibrary function in pages/sources/library.js distinguishes an unavailable collection from an empty one and prevents overwriting unreadable records.

App.jsx and StaffShell.jsx route Admin navigation to pages/Dashboard.jsx and dashboard.css, using shared workflow links and components.
- **components/StaffAccess.jsx**, **components/access.css** — Admin access preview at `/admin/access/:step` with in-memory validation and sign-out confirmation.
- **components/useSignOutDialog.jsx** — Shared sign-out confirmation dialog state, reused by `StaffSignOut` and `AccountMenu`.
- **components/AccountMenu.jsx** — AD/VR Account menu: chevron-triggered popover anchored above the rail identity, with name/role, a divider, optional **My account** / **My profile** navigation link, and a Sign out item that opens the shared sign-out confirmation. Dismisses on outside click or Escape. Used by `StaffShell.jsx` and `pages/verifier/VerifierShell.jsx`.
- **components/StaffShell.jsx**, **components/staff.css** — Staff navigation, Light palette, sticky rail and bottom account area, distinct sticky editor breadcrumb and bounded side columns, independent disclosure styling, custom side scroll progress rail, outlined segments, and shared notice colors and geometry
- **client/src/pages/plant-editor/PlantEditor.jsx, oleander.js, editorStates.css and components/staff.css** — Preview loading, retry, published draft editing, read-only access and saving on the existing Oleander editor.
- **pages/Dashboard.jsx**, **pages/dashboard.css** — Admin summary cards, attention items, publication shortcuts and query-driven loading, empty, retry and no-results states at `/admin`.
- **pages/Catalog.jsx**, **pages/catalog.css** — AD-2.1 sample Plant Data list, filters, empty and retry states at `/catalog`. Oleander opens the existing editor.
- **pages/Catalog.jsx** — The Plant Data loading preview at `/catalog?preview=loading` preserves active filters and returns to the list after 800 ms.
- **pages/plant-editor/PlantEditor.jsx** — Oleander sample editor at `/catalog/oleander/edit`, with field-driven section status, independent section and support-card toggles, and a bounded preview/checks column with a custom scroll progress rail
- **pages/plant-editor/SourcePicker.jsx** (empty library view with `?preview=no-sources`) — Search, filter and link illustrative citations by editor section
- **pages/sources/SourcesLibrary.jsx** — The Sources Library loading preview at `/admin/sources?preview=loading` preserves active filters and returns to the list after 800 ms.
- **pages/plant-editor/oleander.js** — Sample draft and evidence data, with browser-local draft loading
- **client/src/pages/sources/SharedTexts.jsx and plant-editor/SourcePicker.jsx** — Create a citation inside the editor picker without losing draft changes. Manage illustrative warning templates separately at `/admin/texts`.
- **pages/admin-workflow/AdminWorkflow.jsx** — Admin routes and shared local state
- **AdminWorkflow.jsx**, **GisReview.jsx**, **gisReview.css**, **gisDecision.js** — AD-5.3 Oregano GIS review.
- **pages/admin-workflow/Review.jsx** — Admin review queue with search, stage filtering, date/name sorting, reset, and Oleander review
- **Review.jsx**, **ReviewQueue.css**, **gisDecision.js**, **useWorkflowPreview.js** — AD-5.1 Catalog and GIS review queues.
- **pages/admin-workflow/Publishing.jsx** — Publish, release result, version history, and version details
- **Publishing.jsx**, **PublishState.jsx**, **publishState.css**, **useWorkflowPreview.js** — AD-6.1 Publish loading, empty, error and no-results states.
- **pages/admin-workflow/workflowState.js** — Sample fixtures and review, publish, and rollback transitions
- **AdminWorkflow.jsx**, **ReviewFollowup.jsx**, **followup.css** — AD-5 review notifications and crowd sighting triage.
- **pages/admin-workflow/workflowUi.jsx**, **pages/admin-workflow/workflow.css** — Shared Admin workflow UI primitives (badges, notices, panels, dialogs) and layout styles
- **pages/sources/SourceDialog.jsx** — Source details for Sample et al. now previews loading, unused, failed, and filtered no-results reference lookups.
- **pages/verifier/VerifierWorkflow.jsx** — Bruce B1 dashboard, queues, catalog entry review, distribution record review, a dedicated `record/:id/duplicate` possible-duplicate review page (location evidence, four-check gate, approve/flag/compare-evidence actions, comments), source/reason dialogs, comments, decision outcomes, and preview state variants; sample decisions persist locally. The queue reuses Admin breadcrumb, page heading, segmented navigation, and filter placement. The With Admin queue view shows the same search/filter panel as Catalog/GIS (contextual row subtitle and panel heading), and its segmented tab relabels to "Your queue" while active.
- **components/StaffAccess.jsx**, **components/access.css** — Verifier access preview at `/verification/access/:step` with in-memory validation and sign-out confirmation.
- **pages/verifier/VerifierShell.jsx**, **pages/verifier/verifier.css** — Verifier navigation and responsive Harry Light layout, separate from Admin navigation; reuses shared staff tokens and workflow UI primitives, with the account anchored at the rail bottom
- **pages/verifier/verifierData.js**, **assets/verifier/** — Illustrative B1 records/checks and exact Figma navigation assets
- **pages/accounts/AccountManagement.jsx**, **pages/accounts/accountsData.js**, **pages/accounts/accounts.css** — AD-7 Account Management preview at `/admin/accounts/*` (staff directory with loading/empty/error/no-results states, create verifier dialog, manage verifier access, disable/reset dialogs, credential change request review, my account password and signed-in devices, staff activity log with decision details, and confirmation outcomes; persisted under `geoflora:ad7-accounts-preview:v1`)
- **pages/verifier/VerifierProfile.jsx**, **pages/verifier/verifierProfile.css** — VR-7 Verifier profile and security preview at `/verification/profile`, `/verification/profile/devices`, and `/verification/profile/credential-change` (change password, signed-in devices, credential change request, and confirmation dialogs).
- **pages/verifier/VerifierNames.jsx** — VR-5 Names and Labels preview at `/verification/names` (dataset name queue, search/issue filter, name-decision dialog with 4 decision options, saved and remains-open popups with a ten-second Undo, loading/empty/error/no-results); persisted under `geoflora:vr5-names-preview:v1`.
- **pages/verifier/VerifierReference.jsx** — VR-6 Reference preview at `/verification/reference` (Plants/Locations/Sources segmented tabs), `/verification/reference/plant/:id/:section` (read-only plant detail sub-tabs, distribution records and source-details dialogs). Read-only; the Admin maintains the underlying records.
- **pages/verifier/VerifierReviewHistory.jsx** — VR-7.1 Review History preview at `/verification/history` (recorded decisions across entries, sightings and records, search/decision filter, decision-details and export-ready dialogs).
- **pages/verifier/VerifierSightings.jsx** — B2 Crowd Sighting Verification preview at `/verification/sightings` (queue), `/verification/sightings/counts` and `/verification/sightings/counts/:countId` (verified counts, counts detail page and read-only reviewed record), and `/verification/sightings/review/:id` (three-check sighting review with the tier menu, reject reason, result popups, photo viewer and catalog comparison); persisted under `geoflora:b2-sightings-preview:v1`.
- **pages/verifier/UndoResultDialog.jsx** — Result popup with a timed Undo, shared by sighting review and Names and Labels.
- **pages/verifier/LeaveGuard.jsx** — "Leave without saving?" warning for unsent Verifier comment text.
- **pages/verifier/verifierModulesData.js**, **pages/verifier/VerifierPreviewState.jsx**, **pages/verifier/verifierPreviewUtil.js** — Shared sample data and the `?preview=loading|empty|error|no-results` state component for the four modules above.
- **App.jsx** — Eagerly rendered Admin and Verifier staff routes without route-level loading flashes. `/verification/*` loads Bruce's B1 module; `/verifier/*` redirects there, and the standalone client root points to the Admin dashboard at `/admin`.
- **theme.js** — Material UI theme (primary green palette)
- **pages/super-admin/AdminOversight.jsx**, **pages/super-admin/oversightData.js**, **pages/super-admin/oversight.css** — SA-7 Super Admin account oversight preview at `/super-admin/accounts/*` (staff oversight list, create Admin dialog, manage Admin access, disable/reset/saved dialogs, my account password and signed-in devices, sign out confirmation, staff activity log with decision details; persisted under `geoflora:sa7-oversight-preview:v1`)
- **services/index.js** — The API client and sign-in store, and the `apiMode` switch (`VITE_API_MODE=api`)
- **services/api.js** — `fetch` wrapper: same-origin `/api`, cookies, in-memory access token, one retry after a refresh
- **services/auth.service.js** — Signed-in state: restore, sign-in, first-time password, sign-out and session expiry
- **services/access.js** — Which role may open each screen, and which access screen explains a failure
- **services/sources.service.js**, **services/warnings.service.js** — The sources library and the shared warning texts, over the API
- **services/plants.service.js** — Catalog entries over the API: the list, the editor's draft shape, readiness, saving, submitting, pictures and the wording of history steps
- **services/reviews.service.js** — The Admin's review queue and decisions on catalog entries, over the API
- **services/gis.service.js** — Plants on the map, their records and a record's way through review, over the API
- **components/LuzonMap.jsx**, **utils/geo.js** — The province map with pins and click-to-set; its outlines in `assets/geo/` come from `scripts/build-luzon-outlines.mjs`
- **pages/admin-workflow/GisWorkspaceLive.jsx**, **ReviewMapRecordLive.jsx** — `/admin/gis`, `/admin/gis/:plantId` and `/admin/review/record/:id` in API mode
- **pages/admin-workflow/reviewParts.jsx**, **reviewText.js** — The decision, comments and notices both Admin review screens use
- **components/NotConnected.jsx** — A screen API mode has not reached yet
- **services/triage.service.js**, **notifications.service.js** — Crowd sightings and the email delivery log, over the API
- **pages/admin-workflow/SightingList.jsx**, **ReviewSightingLive.jsx**, **DeliveryLogLive.jsx** — The queue's Sightings tab, `/admin/review/sighting/:id` and `/admin/review/notification`
- **services/verification.service.js** — The Verifier's dashboard, queues, items, decisions, names, reference and history, over the API
- **services/profile.service.js** — A staff member's own sessions and credential request
- **services/releases.service.js**, **pages/admin-workflow/PublishingLive.jsx** — `/admin/publish` and version history in API mode
- **services/accounts.service.js**, **pages/accounts/AccountsLive.jsx**, **pages/DashboardLive.jsx** — Accounts, activity log and the Admin dashboard in API mode
- **components/AccountSecurity.jsx** — Password and signed-in devices for both roles
- **services/imports.service.js**, **pages/admin-workflow/ImportLive.jsx** — Spreadsheet and GBIF/iNaturalist imports (with recent batch list) in API mode
- **services/names.service.js**, **pages/admin-workflow/NameListLive.jsx** — Applying Verifier name decisions on the Review Queue's Names tab in API mode
- **scripts/local-test.mjs**, **server/scripts/sample-data.js** — `npm run local`: the whole web app on a local test database ([guide](docs/backend/LOCAL-TEST.md))
- **public-site/app/public-api.ts**, **atlas-load.ts**, **atlas-data.ts** — The public website's API mode (`NEXT_PUBLIC_API_URL`): catalog, plant page and map points
- **pages/verifier/VerifierLive.jsx** and the other `*Live.jsx` there — `/verification/*` in API mode; `verifierParts.jsx` is their decision column
- **pages/admin-workflow/ReviewQueueLive.jsx**, **pages/admin-workflow/ReviewRecordLive.jsx** — `/admin/review` and `/admin/review/plant/:id` in API mode; `Review.jsx` stays the preview version
- **utils/useLoad.js** — Loads a screen's data and gives its loading, error and reload states
- **pages/sources/SourcesLibraryLive.jsx**, **pages/sources/SharedTextsLive.jsx** — `/admin/sources` and `/admin/texts` in API mode; `SourcesLibrary.jsx` and `SharedTexts.jsx` stay the preview versions, and `TemplateForm.jsx` is the dialog both use
- **pages/CatalogLive.jsx**, **pages/plant-editor/PlantEditorLive.jsx**, **pages/plant-editor/SourcePickerLive.jsx** — `/catalog`, `/catalog/new` and `/catalog/:id/edit` in API mode
- **pages/plant-editor/editorParts.jsx**, **pages/plant-editor/editorShared.js** — The sections, preview column and hooks that both plant editors use
- **auth/RequireAccess.jsx**, **auth/useAuth.js** — Route guard and the signed-in person's name; both do nothing in preview mode
- **utils/index.js** — Date formatting helper

### Server (Backend)
- **config/** — Environment settings, database connection and shutdown
- **middleware/** — Shared error format, Bearer sign-in, role and read-only checks, body and query validation, rate limits; `upload` takes one file into memory and `exif` reads where a photo was taken
- **routes/public.routes.js** — `/api/public/*`: read only, no sign-in, rate limited, answered only from the live release
- **routes/mobile/** — `/api/mobile/*` for the phone app: `auth` (register, sign-in, rotating tokens in the body), `catalog` (version and a full offline copy, public), `saved-plants` and `sightings` (photo upload and the sender's own list)
- **routes/media.routes.js** — `GET /api/media/:fileId`; published files are public, the rest need a signed-in person
- **routes/portal/** and **controllers/portal/** — `/api/portal/auth/*`; every `/api/portal/admin/*` route needs `super_admin` and every `/api/portal/verifier/*` route needs `admin`. Admin: `accounts`, `credential-requests`, `dashboard`, `review-queue`, `plants`, `sources`, `settings/warnings`, `records`, `sightings`, `imports`, `provinces`, `gis/plants`, `releases`, `notifications` and `audit-logs`. Verifier: `dashboard`, `queue`, `history`, `sightings`, `entries` and `records` with their decisions, `names`, `reference`, and `decisions/:reviewId/undo`
- **services/** — `sessions` (one per device, rotating refresh token), `tokens`, `passwords`, and `accountGuards` for the account routes; `account` and `credential` manage staff accounts, `email` sends and logs every message (holding some until an undo can no longer happen) and `review-emails` tells the other side of a review; `workflow` is the only code that changes a review status, `readiness` lists what an item still needs, `audit` writes the append-only log, and `media` stores images and evidence files in MongoDB GridFS; `release` publishes and rolls back frozen versions and `public-catalog` reads them; `plant`, `source`, `record` and `warning` are the editable catalog behind the portal, sharing `content`; `sighting`, `queue`, `history` and `dashboard` serve the review screens, `name` records name decisions and `sections` finds what changed since the last check; `app-sighting` and `saved-plant` serve the phone app; `import` stages spreadsheet and occurrence rows until an Admin decides on them, with `spreadsheet` reading the file, `occurrence` asking GBIF and iNaturalist, and `import-columns` naming the fields kept from either
- **scripts/seed-test-accounts.js** — Local accounts for trying the sign-in; refuses anything but a local database
- **models/** — Accounts (`User`, `Session`, `CredentialRequest`, `SavedPlant`), catalog (`Plant`, `Source`, `AppSetting`, `NameIssue`), geography (`Province`, `Record`, `Sighting`, `ImportBatch`), workflow (`Review`, `Comment`, `AuditLog`, `Notification`) and releases (`Release`, `ReleaseItem`)
- **models/location.js** — Requires an exact point and takes the province from it
- **scripts/seed.js** — Creates the owner account and the 39 Luzon provinces, nothing else
- **server.js** — Connects MongoDB and starts the API with `/health`

## Key Data Flows

- `/catalog/new` renders the shared `PlantEditor` in Add Plant mode. Browser storage keeps its draft (`geoflora:new-plant:v1`) and submitted snapshot (`geoflora:new-plant-submission:v1`) separate from Oleander. The Admin-review result is local to the browser.

1. **Staff sign-in (API mode):** `StaffAccess` → `POST /api/portal/auth/login` → access token kept in memory, refresh token in an `HttpOnly` cookie → a reload calls `refresh`; `RequireAccess` applies the role rules
2. **Flora CRUD:** Client → /api/flora/* → Server validates RBAC → Mongoose queries MongoDB Atlas
3. **Submissions:** Client → POST /api/submissions → Server stores → Review queue → Verification
4. **GIS:** Client → GET /api/gis/heatmap|provinces → Server queries 2dsphere index → GeoJSON response
5. **Sample editor:** Plant Data → edit Oleander → link illustrative evidence → save draft in browser storage
6. **Sample Admin workflow:** `/admin/review` → `/admin/review/oleander` → `/admin/publish` → `/admin/publish/result` → `/admin/publish/history` and `/admin/publish/history/:version`. The approved sample and release history use browser storage.

## Technologies

- **Frontend:** React 19, Vite, Material UI (MUI), React Router, react-map-gl, Turf.js
- **Backend:** Node.js, Express, Mongoose/MongoDB Atlas, JWT, bcryptjs, CORS, dotenv, Multer
- **Database:** MongoDB Atlas with 2dsphere geospatial indexes
