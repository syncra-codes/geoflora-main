# PLAN-BE-06 — Portal API (Admin & Verifier Operations)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-06`
> - **Dependencies:** [PLAN-BE-03](PLAN-BE-03.md), [PLAN-BE-04](PLAN-BE-04.md), [PLAN-BE-05](PLAN-BE-05.md)
> - **Suggested Branch:** `feat/backend/portal-api`
> - **Status:** Planned

---

## 1. Scope & Goals
Expose all authenticated staff portal endpoints powering the existing React Admin (`client/`) and Verifier screens so browser-local preview fixtures (`localStorage` / `sessionStorage`) can transition cleanly to real MongoDB-backed APIs.

## 2. Admin Routes (`/api/portal/admin/*` — `super_admin` only)

### 2.1 Dashboard & Summary
- `GET /api/portal/admin/dashboard` — counts of plants by status, pending review queue counts (catalog + GIS + sightings), live release version, recent audit activity summary.

### 2.2 Plants & Catalog Entries
- `GET /api/portal/admin/plants` — search, filter (`status`, `toxic`, `completeness`, `hasSources`), sort, pagination.
- `POST /api/portal/admin/plants` — create draft plant (duplicate scientific name warning check).
- `GET /api/portal/admin/plants/:id` — full draft detail with source links and review history.
- `PATCH /api/portal/admin/plants/:id` — update editable fields (rejected if currently `in_verifier_review`).
- `POST /api/portal/admin/plants/:id/transitions` — invoke `workflow.service` (`submit`, `send_to_verifier`, `return_with_notes`, `resubmit`).
- `POST /api/portal/admin/plants/:id/image` — upload/replace cover image (resized WebP + thumbnail stored in MongoDB GridFS via `BE-09`).

### 2.3 Sources Library & Shared Warning Templates
- `GET /api/portal/admin/sources` / `POST` / `GET /:id` / `PATCH /:id`
- `POST /api/portal/admin/sources/:id/report-problem` — mark `checkStatus: 'problem_found'` with note (blocks linked items from handoff/publish).
- `DELETE /api/portal/admin/sources/:id` — allowed only when referenced by zero plants/records (`409 SOURCE_IN_USE` otherwise).
- `GET /api/portal/admin/settings/warnings` / `POST` / `PATCH /:id` — manage `appSettings` warning templates.

### 2.4 Geoinformation (Exact-Location Records) & Triage
- `GET /api/portal/admin/provinces` — province reference list (`code`, `name`, `islandGroup`) for occurrence forms (may share service with `GET /api/public/provinces`).
- `GET /api/portal/admin/records` / `POST` / `GET /:id` / `PATCH /:id` — occurrence records CRUD storing validated exact GeoJSON `Point` `location` (`[lng, lat]`) **and** derived `provinceId`.
- `POST /api/portal/admin/records/:id/transitions` — invoke `workflow.service`.
- `GET /api/portal/admin/sightings` / `GET /:id` / `POST /:id/triage` — crowd sighting triage queue (`approve_to_gis` or `reject` with 10+ char reason). Staff inspect exact coordinates, GridFS photo (`/api/media/:fileId`), and internal submitter reference for moderation/abuse review; **submitter identity is never copied into public records or `releaseItems`**.

### 2.5 Accounts & Oversight
- `GET /api/portal/admin/accounts` — list staff accounts with search/filter (`role`, `status`, `accessLevel`); supports `?role=admin` and `?role=super_admin` so both `/admin/accounts/*` and `/super-admin/accounts/*` UI views stay supported as built.
- `POST /api/portal/admin/accounts` — create `admin` (Verifier) or `super_admin` (Admin) account with temporary password & `mustChangePassword: true` (triggers invite email via `BE-09`).
- `GET /api/portal/admin/accounts/:id` — account detail + recent audit events.
- `PATCH /api/portal/admin/accounts/:id` — update `accessLevel` / `status` (`active` / `paused` / `disabled`, matching `users.status` in `BE-02`); enforces **last active `super_admin` guard** and **immutable Admin self-name guard**.
- `POST /api/portal/admin/accounts/:id/reset-password` — issue temporary password, set `mustChangePassword: true`, increment `tokenVersion`, send reset email (`BE-09`).
- `GET /api/portal/admin/credential-requests` / `POST /:id/decide` — approve/reject Verifier credential change requests.

### 2.6 Releases, Imports, Notifications & Audit Log
- `GET /api/portal/admin/releases` / `GET /:version` / `POST /publish` / `POST /:version/rollback` — wraps `release.service` (`BE-05`).
- `GET /api/portal/admin/imports` / `POST` / `GET /:id` / `POST /:id/approve` / `POST /:id/reject` — wraps `import.service` (`BE-08`).
- `GET /api/portal/admin/notifications` / `POST /:id/retry` — list email delivery logs and retry `failed` notifications (`BE-09`).
- `GET /api/portal/admin/audit-logs` — filterable, read-only activity log (`BE-04`).

## 3. Verifier Routes (`/api/portal/verifier/*` — `admin` only)
- `GET /api/portal/verifier/dashboard` — pending catalog, GIS, and sighting counts + recent decisions.
- `GET /api/portal/verifier/queue` — query params `view=catalog|gis|sightings|admin`, search, toxic filter, stage, sort, pagination (read-only).
- `GET /api/portal/verifier/entries/:id` — read-only plant entry detail, linked sources, comments, checklist.
- `POST /api/portal/verifier/entries/:id/decision` — `approve`, `request_changes`, or `reject` (enforces 4 checks on approve; min 10-char reason otherwise).
- `GET /api/portal/verifier/records/:id` / `POST /:id/decision` — read-only GIS occurrence record review inspecting exact coordinates and `provinceId` (`approve` or `flag`).
- `GET /api/portal/verifier/sightings/:id` / `POST /:id/decision` — crowd sighting review inspecting exact coordinates, GridFS photo, and internal moderation context (step 2 of decided two-step flow: Admin triage → Verifier approval).
- `POST /api/portal/verifier/comments` — append review comment (max 500 chars) on assigned item.
- `GET /api/portal/verifier/history` — Verifier's own past review decisions.

## 4. Processes & Operations
- **Direct replacement mapping for `client/`:** each endpoint mirrors the existing preview routes (`/admin`, `/catalog`, `/admin/sources`, `/admin/review`, `/admin/publish`, `/admin/accounts`, `/super-admin/accounts`, `/verification/*`), enabling incremental swap-out of `localStorage` helpers — see [PLAN-BE-11](PLAN-BE-11.md) for the full `geoflora:*` storage-to-API matrix and missing FE screens (`/admin/gis`, `/admin/imports`, dynamic routes).
- **No direct edit for Verifiers:** Verifier routes return read-only projections and expose no `PUT`/`PATCH`/`DELETE` handlers for plants, sources, or records.
- **UI copy alignment note:** Existing staff preview screens ([`client/src/pages/admin-workflow/GisReview.jsx`](../../client/src/pages/admin-workflow/GisReview.jsx) and [`client/src/pages/verifier/VerifierWorkflow.jsx`](../../client/src/pages/verifier/VerifierWorkflow.jsx)) still display legacy text stating no precise coordinates are stored; update that copy when connecting those views to these endpoints.
- **Locked-while-in-review rule:** Admin edit endpoints reject mutations (`409 LOCKED_IN_REVIEW`) when an item is in `in_verifier_review`.

## 5. Security & Edge Cases
- Every `/api/portal/admin/*` route passes `requireAuth` + `requireRole('super_admin')`.
- Every `/api/portal/verifier/*` route passes `requireAuth` + `requireRole('admin')`.
- `read_only` Verifiers (`req.user.accessLevel === 'read_only'`) are denied decision and comment mutations (`403 READ_ONLY_ACCESS`).
- All pagination limits are capped (e.g., `max 100`) to prevent accidental heavy queries.

## 6. Open Decisions
- None — two-step crowd sighting approval (Admin `super_admin` triage → Verifier `admin` final approval) is **decided**.

## 7. Acceptance Criteria & Verification
- Every Admin endpoint rejects unauthenticated (`401`) and `admin`/Verifier (`403`) requests.
- Every Verifier endpoint rejects `mobile_user` (`403`) and blocks mutations for `read_only` accounts (`403`).
- Trying to delete a source linked to a plant/record returns `409 SOURCE_IN_USE`.
- Admin editing a plant currently in `in_verifier_review` returns `409`.
- Full end-to-end flow succeeds via API: Admin creates draft → submits → sends to Verifier → Verifier approves → Admin publishes release → Public API serves it.
