# PLAN-BE-10 — Automated Testing, QA Operations & Integration Runbook

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-10`
> - **Dependencies:** [PLAN-BE-01](PLAN-BE-01.md) through [PLAN-BE-09](PLAN-BE-09.md)
> - **Suggested Branch:** `test/backend/api-test-suite`
> - **Status:** Automated tests implemented (see §8); the runbook through the screens waits for BE-11

---

## 1. Scope & Goals
Deliver repeatable **Jest + Supertest** automated test coverage for the entire Express API against a dedicated local MongoDB test database, starting with one smoke suite per route group and expanding into full workflow, release, security, **uploader anonymity, exact geospatial indexing, and GridFS media** invariant tests, plus a manual multi-client QA runbook covering the public website, staff portal, and mobile app against the same local API.

## 2. Test Harness & Structure
```text
server/tests/
├── setup/
│   ├── testDb.js          # Connect/clean local MONGODB_URI_TEST between suites
│   └── fixtures.js        # Deterministic seed helpers (super_admin, admin, mobile_user, plants, sources, provinces; test database only)
├── smoke/                 # Stage 1: one test file per route group
│   ├── health.test.js
│   ├── public.test.js
│   ├── portal-auth.test.js
│   ├── portal-admin.test.js
│   ├── portal-verifier.test.js
│   ├── mobile.test.js
│   └── imports-media.test.js
└── rules/                 # Stage 2: deep business-rule & security suites
    ├── workflow-transitions.test.js
    ├── release-isolation.test.js
    ├── rbac-and-guards.test.js
    ├── location-anonymity-and-media.test.js
    ├── email-failure-resilience.test.js
    └── rate-limits.test.js
```

## 3. Staged Testing Strategy

### Stage 1 — Route-Group Smoke Tests (First Pass)
One focused suite per API group confirming happy paths, basic validation errors, auth enforcement (`401`/`403`), and standard JSON error envelopes (`{ error: { code, message } }`).

### Stage 2 — Workflow, Release, Anonymity & GridFS Rule Tests
- **Workflow rules:** Valid `Draft → In admin review → In verifier review → Approved → Published` path; reject illegal jumps (`409`); block handoff when a linked source has `problem_found`; enforce 4 checks and 10+ char reasons.
- **Release isolation:** Draft/in-review/approved plants never appear on `/api/public/*` or `/api/mobile/catalog/sync`; editing a published plant leaves the live snapshot unchanged until the next SemVer release; rollback restores the prior release while preserving history.
- **RBAC & account guards:** `admin` (Verifier) blocked from Admin mutations; `read_only` Verifier blocked from decisions/comments; `mobile_user` blocked from portal login & all `/api/portal/*`; Admin self-rename rejected; last active `super_admin` disable returns `409`.
- **Exact location & uploader anonymity:** Assert `2dsphere` indexes exist and exact GeoJSON `Point` coordinates persist on `records` and `sightings` and appear on `/api/public/map/pins` once published; assert **zero** `userId`, `submittedBy`, `createdBy`, `reviewedBy`, display names, or emails appear anywhere in `releaseItems`, `/api/public/*`, `/api/mobile/catalog/*`, or `/api/media/:fileId` headers.
- **GridFS media & EXIF strip:** Assert uploaded JPEGs store stripped WebP full + thumbnail files inside MongoDB `media.files` / `media.chunks` with zero EXIF/camera metadata; verify unauthenticated `GET /api/media/:fileId` rejects `restricted` draft/pending photos (`403`/`404`), serves `200 image/webp` for live-release `public` photos, and reverts images unique to a rolled-back release back to `restricted`.
- **CORS & proxy rate-limiting:** Assert `CORS_ORIGINS` allows configured local/Vercel origins and blocks unlisted origins; verify `trust proxy` configuration works with `express-rate-limit`.
- **Release carry-forward and removal:** unchanged published items survive the next release; removed records do not.
- **Accounts and sessions:** owner-only management of Admins; revoke-others keeps the current session; too many sign-in attempts returns `429`.
- **Sightings and undo:** every transition in BE-04 §3.1; undo works inside the window and returns `409` after it; no promotion or email before the window closes.
- **Imports:** only accepted rows create records (`draft` from Excel, `in_admin_review` from an occurrence fetch).
- **Resilience:** Mocked SMTP error still persists workflow transitions and records a `failed` notification ready for retry.

## 4. Test Data & Commands
- Add to `server/package.json`:
  - `"test": "cross-env NODE_ENV=test node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand"`
  - `"test:smoke": "... tests/smoke"`
  - `"test:rules": "... tests/rules"`
- Always run against `MONGODB_URI_TEST` (`geoflora_test`), refusing to run if the URI doesn't end with `_test` or looks non-local.
- **CI integration (optional follow-up):** Extend the existing `.github/workflows/web-validation.yml` (`repo-guardrails` + `build-and-lint`, merged in PR #37) with a parallel `server-validation` job running a MongoDB service container once `BE-01` lands in `dev`.

## 5. Multi-Client Local Integration Runbook (Stage A — Local on Kyle's Laptop, Before Render)
Run this full end-to-end check locally against **local MongoDB + local Express API on Kyle's laptop** while QA verifies the frontend prototype hosted on Vercel (`main`) and developers integrate PRs on `dev`. Only deploy `server/` to **Render** and promote `dev` → `main` once Kyle gives the go-ahead:
1. Start local MongoDB and run `node server/scripts/seed.js` (confirm repeatability), then create the test plants, sources and accounts through the portal.
2. Start `npm run dev:server` (port `5050`), `npm run dev:client` (port `5173`, proxying `/api`), and `npm run dev --prefix public-site` (port `3000`, `NEXT_PUBLIC_API_BASE_URL=http://localhost:5050/api`).
3. **Staff Portal flow:** Sign in as `super_admin` (Admin) → create/edit plant → link source → send to Verifier → sign out → sign in as `admin` (Verifier) → add comment → approve entry → sign out → sign in as Admin → publish `v1.1.0`.
4. **Public Website flow:** Refresh catalog & map → confirm `v1.1.0` plant appears with Toxic Plant warning, GridFS image (`/api/media/:fileId`), exact occurrence pins on `/api/public/map/pins`, and province counts (no draft plants, no uploader/submitter names).
5. **Mobile App flow:** Register `mobile_user` → call catalog sync (`sinceVersion`) → submit a crowd sighting with exact location & photo → confirm sighting enters Admin triage queue, photo is saved as stripped WebP in MongoDB GridFS (`restricted`), and once published its pin shows anonymously without the user's name.
6. **Rollback flow:** Admin rolls back to `v1.0.0` with reason → confirm Public Website and Mobile sync revert cleanly while `v1.1.0` remains in version history.

## 6. Open Decisions
- None. The server tests run in CI from `BE-10`.

## 7. Acceptance Criteria & Verification
- `npm test --prefix server` passes cleanly from a fresh `geoflora_test` database with zero manual setup beyond starting local MongoDB.
- Every route group has at least one smoke test file.
- All Stage 2 security, workflow, release-isolation, exact-location, uploader-anonymity, and GridFS media assertions pass.
- Multi-client local runbook executes cleanly end-to-end across public website, staff portal, and mobile API clients.

## 8. As Built
Each module brought its own tests, so the files are named by module instead of the §2 sketch, and the shared helpers are in `tests/setup/`.

| Command | Runs |
| --- | --- |
| `npm test --prefix server` | Everything |
| `npm run test:smoke --prefix server` | `tests/smoke/`: one file or more for each route group |
| `npm run test:rules --prefix server` | `tests/rules/`: workflow, release, media, access and limit rules |

Added here:
- `rules/route-access.test.js` reads the routes from Express and checks all of them: no sign-in, the wrong role, an app user on staff routes, staff on app routes, and a read-only account on every change. A new route that skips a check fails it. The routes open to anyone are a list in the test.
- `rules/runbook.test.js` follows §5 through the API: write, review, publish, read on the website and the app, send a sighting, publish it, roll back. It checks that nothing open to anyone names a person.
- Sign-in limits behind a proxy (`TRUST_PROXY`).
- CI job `server-tests`, with a MongoDB service container.

**Still to do:** §5 by hand through the staff portal and website, after `BE-11` connects the screens.
