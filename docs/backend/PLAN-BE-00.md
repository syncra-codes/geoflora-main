# PLAN-BE-00 — GeoFlora Backend Master Plan

> - **Document Type:** Master Backend Plan & Module Index
> - **Repository:** `syncra-codes/geoflora-main` (`server/`)
> - **Author / Owner:** Kyle Zoleta (`PastelSalt`)
> - **Status:** Updated `2026-12-23 PHT`: exact location is required and plant data is dynamic (see §1 Data Rules). Decisions 10, 14, 15 and 18 are still open. Screen gaps: [FRONTEND-GAPS](FRONTEND-GAPS.md).
> - **Detailed Design Reference:** Unified Web Plan (FE + BE), sections 10–15
> - **Tentative Schedule Source:** Dec 5 meeting minutes (dates remain tentative until sprint confirmation)
> - **Open Items Convention:** Anything marked **`(open)`** has not been formally decided yet and must be resolved before its blocking module is implemented.

---

## 1. Overview, Goals & Scope

The GeoFlora backend is a **single Node.js and Express REST API** backed by a **local MongoDB database** serving three distinct clients:

1. **Public website** (`public-site/`) — read-only catalog, map, sources, and safety warnings; no login.
2. **Staff portal** (`client/`) — Admin and Verifier workspaces for authoring, review, GIS records, imports, accounts, releases, and audit logs.
3. **Mobile app** — registered user accounts, crowd sighting submission, and versioned offline-resilient catalog sync.

### Branching, QA & Deployment Strategy
> **Important reminder — keep this exact split between `main`, `dev`, and the backend:**
> - **`main` (Live Vercel Milestone — QA First):** Once the frontend prototype is complete on `dev`, merge `dev` → `main` so **Vercel** serves the live frontend prototype (*without* deploying `server/` yet, to avoid confusion). **QAs verify `main` first.** `dev` is promoted to `main` **only** when Kyle decides a milestone has been reached.
> - **`dev` (Active Integration Branch):** Developers branch off `dev`, open PRs into `dev`, and verify against the latest accepted PR commits on `dev`. Unfinished backend/server work stays off `main` until milestone promotion.
> - **Backend Stage A (Now — Local on Kyle's laptop):** Keep `server/` + local MongoDB running strictly locally on Kyle's laptop for development and testing (`localhost:5050`, Vite `/api` proxy `:5173`, `public-site` `:3000`, Jest/Supertest against `geoflora_test`). Do **not** deploy `server/` yet.
> - **Backend Stage B (Later — Render on Kyle's go-ahead):** Only once Kyle explicitly approves live backend rollout, deploy `server/` to **Render** (+ MongoDB Atlas by swapping `MONGODB_URI` to `mongodb+srv://...`), connect the Vercel frontend via a same-origin `/api/:path*` proxy rewrite in `vercel.json` (recommended — avoids CORS issues, keeps `HttpOnly; SameSite=Lax; Secure` cookies working, and lets `<img src="/api/media/:fileId">` load `restricted` images natively), and promote `dev` → `main` as a milestone.

### Core Goals
- **Strict live-release isolation:** The public site and public catalog endpoints read **only** from the active live release snapshot, so drafts, rejected items, and unreviewed changes never leak to visitors.
- **Enforced review workflow:** Move catalog entries and crowd sightings through controlled server-side transitions (`Draft` → `Published`) with immutable audit logging.
- **Weak-connection mobile support:** Provide registered mobile accounts, sighting submission, and versioned catalog payloads so the mobile app caches data locally and refreshes only when the live release version changes.

### Data Rules (Non-Negotiable)
- **Exact location:** every record, sighting and accepted import row has an exact GeoJSON `Point` (`[lng, lat]`), stored as given. `provinceId` is derived from the point. Nothing is saved as a province alone, and public and mobile pins are not rounded or masked. Uploader identity stays hidden.
- **Dynamic data:** plants, records, sources, warning texts, name rows, sightings and releases come only from people using the apps or running imports. No plant name, list or count is written into server code or the seed script.
- **Clean start:** a seeded database holds the owner account and the Luzon province reference list, and nothing else.

### Leaf-ID Species Baseline (Non-Negotiable — PITAHC 10 Herbs)
Source: [PITAHC Directory of Herbs](https://pitahc.gov.ph/herbs-directory/). The MobileNetV4 model must recognise these **10 medicinal herbs**, so they must be in the catalog before the app is released. They are **not** seeded or written into server code: an Admin adds them like any other plant. A `slug` is made from the Tagalog name (ignoring text in parentheses), which gives the values below. Other plants are added the same way.

| # | Canonical `slug` | Filipino / Tagalog Name | English Name | Scientific Name |
| :---: | --- | --- | --- | --- |
| 1 | `bawang` | Bawang | Garlic | *Allium sativum* |
| 2 | `sambong` | Sambong | Ngai camphor | *Blumea balsamifera* |
| 3 | `tsaang-gubat` | Tsaang-gubat | Wild tea | *Carmona retusa* |
| 4 | `ampalaya` | Ampalaya | Bitter melon | *Momordica charantia* |
| 5 | `yerba-buena` | Yerba buena | Mint | *Mentha cordifolia* |
| 6 | `ulasimang-bato` | Ulasimang bato (Pansit-pansitan) | Shiny bush | *Peperomia pellucida* |
| 7 | `bayabas` | Bayabas | Guava | *Psidium guajava* |
| 8 | `akapulko` | Akapulko | Ringworm bush | *Senna alata* |
| 9 | `lagundi` | Lagundi | Five-leaved chaste tree | *Vitex negundo* |
| 10 | `niyog-niyogan` | Niyog-niyogan | Rangoon creeper | *Quisqualis indica* |

### Out of Scope for v1
- Separate CDN or S3/R2/Cloudinary media infrastructure (MongoDB GridFS `media` bucket is used for v1).
- Background polling of GBIF or iNaturalist. On-demand fetch during an Admin import is decision 14.
- Server-hosted leaf-identification ML inference (training runs separately; inference is targeted on-device).
- Public self-registration or publicly linked login addresses for the staff portal.

---

## 2. Roles & Access Matrix

Per the Dec 5 meeting minutes, **technical role values** in the database and API are renamed while **screen labels** stay familiar to users:

| Technical Role (`users.role`) | Screen Label | Primary Capabilities |
| --- | --- | --- |
| `super_admin` | **Admin** | Prepare catalog entries, manage geoinformation & province records, manage staff accounts, run Excel imports, publish/rollback releases, manage shared warning templates, read activity logs. |
| `admin` | **Verifier** | Read-only review queues for catalog entries, GIS records, and triaged crowd sightings; leave comments, approve or request changes/reject (final approver for crowd sightings after Admin triage), manage own password & request credential changes. Cannot edit catalog data directly. |
| `mobile_user` | *(none — app account)* | Register/log in/out in mobile app, view profile, view live catalog & map, save plants (synced via MongoDB `savedPlants`), submit crowd sightings. |
| *(unauthenticated)* | Public visitor | Read-only access to live published catalog, plant details (with sources & Toxic Plant flag), province counts and exact map pins (with uploader/submitter identities hidden), sources list, and safety warnings text. No registration or login. |

**Super Admin (decision 10):** the staff UI has a third tier that manages Admin accounts. No new role value is added. The seeded account is a `super_admin` with `isOwner: true`, shown as **Super Admin**. Every `super_admin` route accepts it; only an owner may create, change, disable or reset `super_admin` accounts.

### Account Provisioning Rules
- The seed script creates the owner. The owner creates Admin (`super_admin`) accounts; an Admin creates Verifier (`admin`) accounts.
- Each staff account has `accessLevel` `read_write` or `read_only`, for Admins as well as Verifiers.
- The staff portal has **no public sign-up** and **no linked login URL** from the public website.
- An Admin (`super_admin`) **cannot edit their own display name** so audit log history stays accurate.
- The owner cannot be disabled or demoted, and the **last active `super_admin`** cannot be disabled.

---

## 3. High-Level Architecture

```text
  Public Website (read-only)   Staff Portal (Admin/Verifier)   Mobile App (offline-ready)
            │                            │ (Vite /api proxy)              │
            ▼                            ▼                                ▼
  ┌────────────────────────────────────────────────────────────────────────────────┐
  │                       Express API (`server/app.js`)                            │
  │  Middleware: helmet · CORS (local) · JSON parser · rate-limit · validation     │
  │              auth (JWT) · RBAC · EXIF read/strip · PII strip · error format    │
  ├──────────────────┬──────────────────────┬──────────────────┬───────────────────┤
  │  /api/public/*   │  /api/portal/*       │  /api/mobile/*   │  /api/media/*     │
  │  (live release)  │  auth·admin·verifier │  auth·catalog·   │  (MongoDB GridFS  │
  │                  │                      │  sightings       │   WebP images)    │
  ├──────────────────┴──────────────────────┴──────────────────┴───────────────────┤
  │  Services: Workflow · Releases · Import (staging) · Audit Log · Email · Media  │
  ├────────────────────────────────────────────────────────────────────────────────┤
  │  Mongoose Models (`server/models/`) + GridFS `media` → MongoDB (`MONGODB_URI`) │
  └────────────────────────────────────────────────────────────────────────────────┘
```

### Target Libraries
- **Core runtime:** `express`, `mongoose`, `dotenv`, `cors` (already installed).
- **Security & auth:** `bcryptjs`, `jsonwebtoken` (already installed), plus `helmet`, `express-rate-limit`, `cookie-parser` (for `HttpOnly` refresh cookies), and a request validation library (`zod` or `joi`, decided in `PLAN-BE-01`).
- **Services:** `multer` (already installed at `^1.4.5-lts.1` — review/upgrade during `BE-01`), `sharp` (image resizing/compression), `nodemailer` (SMTP email), `xlsx` / spreadsheet parser (Excel import staging).
- **Testing:** `jest`, `supertest`, `cross-env` (cross-platform `NODE_ENV=test` on Windows & Linux CI).

---

## 4. Module Plan Index & Build Order

Work through one module per branch (`feat/backend/<module-slug>` or `chore/backend/...`) against `dev`. Each module plan is self-contained so work can proceed incrementally without implementing everything at once.

| Order | Plan | Module | Key Deliverables | Depends On | Suggested Branch | Status |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | [PLAN-BE-01](PLAN-BE-01.md) | Foundation, Architecture, Local Env & Seeding | Layered layout, `app.js` / `server.js` split, local MongoDB config, Vite `/api` proxy, `.env.example`, standard error format, idempotent seed script (owner and provinces only, from BE-02) | — | `chore/backend/foundation-and-seed` | Implemented |
| 2 | [PLAN-BE-02](PLAN-BE-02.md) | Data Model, Geospatial Coordinates & Privacy Rules | Mongoose schemas & indexes for all collections, `2dsphere` GeoJSON `Point` coordinates + `provinceId` on occurrences, GridFS image refs, public submitter anonymity | BE-01 | `feat/backend/data-models` | Implemented |
| 3 | [PLAN-BE-03](PLAN-BE-03.md) | Security, Authentication & RBAC | `bcryptjs`, JWT access/refresh tokens, auth/RBAC middleware, `helmet`, rate limiting, validation, `/api/portal/auth/*`, staff account guards | BE-01, BE-02 | `feat/backend/auth-and-rbac` | Implemented |
| 4 | [PLAN-BE-04](PLAN-BE-04.md) | Workflow Engine & Audit Log Service | `Draft → Published` state machine, role-gated transitions, server readiness checks, immutable `auditLogs` service & query API | BE-02, BE-03 | `feat/backend/workflow-and-audit` | Implemented |
| 5 | [PLAN-BE-09](PLAN-BE-09.md) §2 | Media (GridFS images and evidence files) | `multer` memory upload + metadata strip + `sharp` WebP in MongoDB GridFS (`/api/media/:fileId`) | BE-01, BE-03 | `feat/backend/media` | Implemented |
| 6 | [PLAN-BE-05](PLAN-BE-05.md) | Releases, Version Control & Public API | Immutable snapshots (with uploader PII stripped), atomic live pointer, rollback, source-block guard, read-only `/api/public/*` (exact map pins + province counts) | BE-02, BE-04 | `feat/backend/releases-and-public-api` | Implemented |
| 7 | [PLAN-BE-06](PLAN-BE-06.md) | Portal API (Admin & Verifier Operations) | `/api/portal/admin/*` and `/api/portal/verifier/*` routes wired to workflow, accounts, sources, exact GIS records, GridFS media, settings, and audit log | BE-03, BE-04, BE-05, BE-09 §2 | `feat/backend/portal-api` | Implemented |
| 8 | [PLAN-BE-07](PLAN-BE-07.md) | Mobile API & Offline Catalog Sync | `/api/mobile/*` auth, versioned catalog sync (exact pins, anonymous attribution), server-side `savedPlants`, sighting submission with GridFS photo, on-device MobileNetV4 contract ([CV spec](CV-INTEGRATION-SPEC.md)) | BE-02, BE-03, BE-05 | `feat/backend/mobile-api` | Implemented |
| 9 | [PLAN-BE-08](PLAN-BE-08.md) | Data Import Pipeline (Excel and occurrence fetch) | `importBatches` staging, per-row accept/reject, GBIF/iNaturalist fetch, `provinceId` resolution, observer PII stripping, duplicate checks | BE-02, BE-04, BE-06 | `feat/backend/import-pipeline` | Implemented |
| 10 | [PLAN-BE-09](PLAN-BE-09.md) §3 | Email notifications | `nodemailer` transport, `notifications` log and retry | BE-04 | `feat/backend/email` | Implemented |
| 11 | [PLAN-BE-10](PLAN-BE-10.md) | Automated Testing, QA & Integration Runbook | Jest + Supertest harness, route-group smoke tests, workflow/release/RBAC/anonymity/GridFS rule tests, local multi-client QA runbook | BE-01..09 | `test/backend/api-test-suite` | Tests implemented; runbook through the screens waits for BE-11 |
| 12 | [PLAN-BE-11](PLAN-BE-11.md) | Frontend Integration (`client/` & `public-site/`) | Phased cutover of the finished screens from `geoflora:*` browser storage and static JSON to live APIs, HTTP client, `ProtectedRoute`, dynamic routes | BE-01..09 (phased) | `feat/web/backend-integration-<phase>` | F1 to F5 built |
| 13 | [PLAN-BE-12](PLAN-BE-12.md) | Automated Backend Checks | Required server tests, server lint, screens-match-server test, coverage floor, audit, checks on `main` | BE-10 | see the plan §5 | Proposed, not started |
| 14 | [PLAN-BE-14](PLAN-BE-14.md) | Hybrid Repository Cleanup & Polish | M3 wording fix, unused scaffold removal, plant editor completeness (`scientificSynonyms`, remove image, post comment), recent imports list, activity log `actorId` filter | BE-11, BE-12 | `feat/all/repo-cleanup-and-polish` | Proposed, not started |

*(Note: the email half of `PLAN-BE-09` can be built in parallel with `PLAN-BE-07` or `PLAN-BE-08` once `BE-04` is merged. Baseline Jest/Supertest setup can start in `BE-01` and expand with each module, with `BE-10` closing the full rule coverage and multi-client runbook.)*

---

## 5. Current `server/` Scaffold vs Target State

The repository currently includes a minimal Express scaffold that predates the Dec 5 architecture decisions. The plans explicitly address these gaps:

| Existing File | Current State | Gap / Required Change | Covered In |
| --- | --- | --- | --- |
| `server/server.js` | Calls `app.listen()` directly; mounts `/api/auth`, `/api/flora`, `/api/submissions`, `/api/gis` with no authentication; loads `.env` after the config module has read it; no MongoDB connect or `helmet`/rate-limit | Split `app.js` from `server.js` for Supertest; connect local MongoDB; mount `/api/public`, `/api/portal`, `/api/mobile`, `/api/media`; add security middleware | BE-01, BE-03, BE-09 |
| `server/models/User.js` | Legacy enum `['User', 'Conservationist', 'Admin']`, no status/display-name/refresh fields | Update to `['super_admin', 'admin', 'mobile_user']` plus status, password-reset flag, immutable Admin name rules, and token tracking | BE-02, BE-03 |
| `server/models/Flora.js` | Stores `location` GeoJSON `Point` with `2dsphere` index; lacks workflow, sources, toxic flag, Tagalog/English fields | Retain `2dsphere` GeoJSON `Point` on split `records` collection; separate catalog (`plants` with GridFS image refs), `records` (exact location + `provinceId`), `sources`, and `releases` snapshots | BE-02, BE-05 |
| `server/models/Submission.js` | Stores `location` GeoJSON `Point` with `2dsphere` index; simple `pending/verified/rejected` enum | Retain `2dsphere` GeoJSON `Point` + add derived `provinceId`, GridFS `imageFileId`/`thumbFileId`, and canonical workflow states (`sightings`); hide `userId` publicly | BE-02, BE-04, BE-07 |
| `server/controllers/*.js` | Stubs returning HTTP 501 | Replace progressively with thin controllers delegating to `services/` | BE-03..09 |
| `server/middleware/exif.middleware.js` | Placeholder | Read optional EXIF GPS fallback before stripping all EXIF/XMP/IPTC metadata and streaming WebP to MongoDB GridFS | BE-09 |
| `server/config/index.js` & `.env.example` | Uses single `JWT_SECRET`, single `CORS_ORIGIN`, Atlas-only URI example; no `TRUST_PROXY` | Migrate to `JWT_ACCESS_SECRET` + `JWT_REFRESH_SECRET`, multi-origin `CORS_ORIGINS`, `TRUST_PROXY`, `MEDIA_BUCKET_NAME`, and local-first + Atlas URI comments | BE-01, BE-03 |
| `client/src/services/index.js` | Hardcodes fallback `'http://localhost:5000/api'` (would fail on live Vercel site) | Replace fallback with relative `'/api'` (when API mode enabled) or safe preview mode when backend isn't deployed yet | BE-11 |
| `client/vite.config.js` | React plugin only; no `/api` proxy | Add local dev proxy forwarding `/api` to `http://localhost:5050` | BE-01 |
| `server/package.json` | Missing `helmet`, `express-rate-limit`, `cookie-parser`, `nodemailer`, `sharp`, spreadsheet parser, `jest`, `supertest`, `cross-env`, validation lib; `test` script is a stub; `multer` pinned at `1.4.5-lts.1` | Add required dependencies, review `multer` version, and wire Jest/Supertest test scripts | BE-01, BE-10 |

> **Frontend note:** the screens exist, but they cannot yet meet the Data Rules. [FRONTEND-GAPS](FRONTEND-GAPS.md) lists what has to be added or changed; [PLAN-BE-11](PLAN-BE-11.md) covers wiring.

---

## 6. Consolidated Decisions Register

Track resolved and remaining `(open)` decisions here so nothing gets missed before blocking PRs start:

| # | Decision Topic | Decision / Options | Blocking Module | Status |
| :---: | --- | --- | --- | --- |
| 1 | **Saved plants storage** | Server-side `savedPlants` collection in MongoDB (synced per account) | [PLAN-BE-02](PLAN-BE-02.md), [PLAN-BE-07](PLAN-BE-07.md) | **Decided** |
| 2 | **Leaf-ID model format & hosting** | **MobileNetV4** bundled on-device (single-photo capture, accuracy-first, no hard size cap, `.tflite` default / `.onnx` alt), 10 PITAHC herbs mapped by immutable `slug`, Top-5 confidence list (`>= 95%` direct match), `golden_tests/` parity — see [CV-INTEGRATION-SPEC.md](CV-INTEGRATION-SPEC.md) | [PLAN-BE-07](PLAN-BE-07.md) | **Decided (v1 spec)** |
| 3 | **Who approves crowd sightings** | Two-step: Admin (`super_admin`) triages first, then Verifier (`admin`) approves to Tier 2, keeps Tier 1 or rejects | [PLAN-BE-04](PLAN-BE-04.md), [PLAN-BE-06](PLAN-BE-06.md) | **Decided** |
| 4 | **SMTP provider & free-plan limits** | Stage A local dev: console/in-memory capture (still logged in `notifications`). Live provider chosen before Stage B **Render** deploy | [PLAN-BE-09](PLAN-BE-09.md) | **Stage A decided; Stage B `(open)`** |
| 5 | **Image storage** | MongoDB GridFS (`media` bucket, WebP via `sharp`) for v1; keep `media.service.js` swappable for post-capstone cloud object storage if needed | [PLAN-BE-09](PLAN-BE-09.md) | **Decided (MongoDB GridFS)** |
| 6 | **JWT access & refresh lifetimes** | Portal: `15m` access / `7d` refresh; Mobile: `30m` access / `30d` refresh | [PLAN-BE-03](PLAN-BE-03.md) | **Decided** |
| 7 | **`public-site/` dynamic plant routing** | Keep `output: "export"` compatible with `assemble-web.mjs` & Vercel; fetch live plant catalog/detail data client-side from `/api/public/*` (local API in Stage A; Render via Vercel rewrite in Stage B) | [PLAN-BE-11](PLAN-BE-11.md) | **Decided** |
| 8 | **Account route consolidation** | Keep both `/admin/accounts/*` and `/super-admin/accounts/*` UI views as currently built, backed by `/api/portal/admin/accounts*` (`super_admin`) with role filters | [PLAN-BE-11](PLAN-BE-11.md) | **Decided (v1)** |
| 9 | **Authenticated `<img src="/api/media/:fileId">` for `restricted` media** | Simplest path: same-origin `HttpOnly` cookie (Vite `/api` proxy locally in Stage A; Vercel `/api/:path*` rewrite → Render in Stage B) | [PLAN-BE-09](PLAN-BE-09.md), [PLAN-BE-11](PLAN-BE-11.md) | **Decided** |
| 10 | **Super Admin tier** | `super_admin` + `users.isOwner` | BE-02, BE-03 | **Decided** (`2026-12-23`) |
| 11 | **Coordinates on records** | **Required.** Every record, sighting and accepted import row has an exact `Point`; `provinceId` is derived from it | BE-02, BE-06, BE-08 | **Decided** (`2026-12-23`) |
| 12 | **Public exact pins vs coordinate masking** | **Exact pins** on public and mobile, uploader identity hidden. Replaces the masking statement in `PROJECT-SPECS.md` | BE-05 | **Decided** (`2026-12-23`) |
| 13 | **Catalog scope: 40 species or 10 PITAHC** | **Whatever is published.** No species list or count in code or seed | — | **Decided** (`2026-12-23`) |
| 14 | **GBIF/iNaturalist fetch on demand** | Fetch when an Admin runs an import; no polling | BE-08 | **Decided** (`2026-12-24`) |
| 15 | **Sighting tiers, public visibility and triage hand-off** | Default: nothing unverified is public; Tier 2 at next release; triage → Verifier Sightings | BE-04 | **`(open)`** |
| 16 | **Source of Names & Labels rows** | **Generated from the database:** a row is created when an import or a sighting uses a plant name no catalog entry has | BE-02, BE-07, BE-08 | **Decided** (`2026-12-23`) |
| 17 | **Public page for published plants** (refines decision 7) | Client-rendered `/plants/view?plant=<slug>`; the two built-in plant pages are retired | BE-11 F5 | **Decided** (`2026-12-23`, follows from dynamic data) |
| 18 | **10-second undo of Verifier decisions** | Default: enforced on the server | BE-04 | **`(open)`** |

---

> Decisions 10, 14, 15 and 18 use their listed defaults until confirmed.

## 7. Processes & Operational Workflows

### 7.1 Module Execution Loop (One Module, One Branch, One PR)
1. Pick the next unblocked plan (`PLAN-BE-xx.md`) and verify all `(open)` items affecting it are resolved or explicitly deferred.
2. Branch from latest `dev`:
   ```bash
   git checkout dev
   git pull origin dev
   git checkout -b feat/backend/<module-slug>
   ```
3. Implement only the module's scope, keeping controllers thin and business rules inside `services/`.
4. Write/update Jest + Supertest tests covering happy path, validation errors, RBAC denials, and workflow invariants; run repo checks (`npm run check:pr`, `npm run check:web`, `npm run lint --prefix client -- --max-warnings=0`, `npm run typecheck --prefix public-site`).
5. Keep `.env.example`, `CODEMAP.md`, `GUIDE.md` (if setup changes), and `LOG.md` in sync in the same PR. Never commit `.env`, credentials, uploads, or personal planning notes.
6. Update the module status in this file (`Planned` → `In Progress` → `Merged`).
7. Open a PR against `dev` using the full [`.github/PULL_REQUEST_TEMPLATE.md`](../../.github/PULL_REQUEST_TEMPLATE.md), wait for CI checks and review, and delete the branch after merge.

### 7.2 Local Development & Database Operations
- Run a local MongoDB instance (local service or Docker container) reachable via `MONGODB_URI` in `server/.env` (or root `.env`).
- Never point local dev tests at any shared or production database.
- Run `npm run seed --prefix server` to create the owner account and province list (safe to rerun). It adds no plants or sample data; enter test data through the portal. Reset only local dev/test databases explicitly.
- Start the API (`npm run dev:server`) and staff portal (`npm run dev:client`) together so Vite proxies `/api/*` without cross-origin friction.

### 7.3 Cross-Client Contract Handoff
- Every route group PR documents exact request/response shapes, status codes, and error codes so the three client teams (Public Website, Staff Portal, Mobile App) can replace their browser-local preview state (`localStorage` / `sessionStorage`) module by module without guesswork — tracked end-to-end for `client/` and `public-site/` in [PLAN-BE-11](PLAN-BE-11.md).
- Breaking response changes to `/api/public/*`, `/api/portal/*`, or `/api/mobile/*` must be flagged in the PR `Dependencies` and `Notes` sections.

---

## 8. Related Repository Documentation
- [INSTRUCTIONS.md](../../INSTRUCTIONS.md) — Syncra Git workflow, branching, commits, secrets protection, PR template rules.
- [GUIDE.md](../../GUIDE.md) — Local setup and staff frontend preview walkthrough.
- [CODEMAP.md](../../CODEMAP.md) — Current codebase structure index.
- [LOG.md](../../LOG.md) — Chronological development log.
- [BE-REAUDIT-2026-12-23.md](BE-REAUDIT-2026-12-23.md) — Why these plans changed and what each open decision is about.
- [CV-INTEGRATION-SPEC.md](CV-INTEGRATION-SPEC.md) — Authoritative v1 **MobileNetV4** on-device Leaf-ID handover specification for the CV engineer (non-negotiable requirements, 10 PITAHC `slug`s, deliverables, thresholds, and safety rules).
- Legacy empty placeholder retained as-is: [`docs/backend/PLAN-B-00.md`](PLAN-B-00.md).
