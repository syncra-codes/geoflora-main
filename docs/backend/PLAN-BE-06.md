# PLAN-BE-06 — Portal API (Admin & Verifier Operations)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-06`
> - **Dependencies:** [PLAN-BE-03](PLAN-BE-03.md), [PLAN-BE-04](PLAN-BE-04.md), [PLAN-BE-05](PLAN-BE-05.md), [PLAN-BE-09](PLAN-BE-09.md) §2 (media)
> - **Suggested Branch:** `feat/backend/portal-api`
> - **Status:** Implemented (see §8)

---

## 1. Scope & Goals
Expose all authenticated staff portal endpoints powering the existing React Admin (`client/`) and Verifier screens so browser-local preview fixtures (`localStorage` / `sessionStorage`) can transition cleanly to real MongoDB-backed APIs.

## 2. Admin Routes (`/api/portal/admin/*` — `super_admin`; read-only Admins may only read)

### 2.1 Dashboard & Summary
- `GET /api/portal/admin/dashboard` — plants by status; awaiting review split into catalog, GIS and sightings; live release (version, publisher name, date); attention items including the number of plants with no recorded location; approved-and-unpublished count; recent activity.
- `GET /api/portal/admin/review-queue?view=catalog|gis&q=&stage=&sort=oldest|newest|plant` — plant or record, place, stage, submitted date and time waiting.

### 2.2 Plants & Catalog Entries
- `GET /api/portal/admin/plants` — search, filter (`status`, `toxic`, `completeness`, `hasSources`), sort, pagination.
- `POST /api/portal/admin/plants` — create draft plant. `GET /api/portal/admin/plants/duplicates?english=&scientific=` drives the editor's possible-duplicate warning.
- `GET /api/portal/admin/plants/:id` — full draft detail with source links and review history.
- `PATCH /api/portal/admin/plants/:id` — update editable fields (rejected if currently `in_verifier_review`).
- `POST /api/portal/admin/plants/:id/transitions` — invoke `workflow.service` (`submit`, `send_to_verifier`, `return_with_notes`, `resubmit`).
- `POST /api/portal/admin/plants/:id/image` — upload/replace cover image (resized WebP + thumbnail stored in MongoDB GridFS via `BE-09`).

### 2.3 Sources Library & Shared Warning Templates
- `GET /api/portal/admin/sources` / `POST` / `GET /:id` / `PATCH /:id`. The list takes `q`, `type`, `checkStatus`, `sort` (`updated` by default, `added`, `title`, `year`), `page` and `limit`.
- `POST /api/portal/admin/sources/:id/report-problem` — mark `checkStatus: 'problem_found'` with note (blocks linked items from handoff/publish).
- `DELETE /api/portal/admin/sources/:id` — allowed only when referenced by zero plants/records (`409 SOURCE_IN_USE` otherwise).
- `GET /api/portal/admin/sources/:id/usage` — where the source is linked. List rows include the usage count.
- `GET /api/portal/admin/settings/warnings` / `POST` / `PATCH /:id` — manage `appSettings` warning templates.

### 2.4 Geoinformation (Exact-Location Records) & Triage
- `GET /api/portal/admin/provinces` — province reference list (`code`, `name`, `islandGroup`) for occurrence forms (may share service with `GET /api/public/provinces`).
- `GET /api/portal/admin/gis/plants` — per plant: record count, province count.
- `GET /api/portal/admin/records?plantId=` / `POST` / `GET /:id` / `PATCH /:id` / `DELETE /:id` — `location` (exact `Point`) required; `provinceId` is derived from it. `DELETE` sets `removedAt`; the record leaves the map at the next release.
- `POST /api/portal/admin/records/:id/transitions` — invoke `workflow.service`.
- `GET /api/portal/admin/sightings` / `GET /:id` / `POST /:id/triage` — `approve` (4 checks), `return` or `reject` (10+ char note), plus comments. The detail includes photo count, likely species match and records within 1 km. Staff inspect exact coordinates, GridFS photo (`/api/media/:fileId`), and internal submitter reference for moderation/abuse review; **submitter identity is never copied into public records or `releaseItems`**.

### 2.5 Accounts & Oversight
- `GET /api/portal/admin/accounts` — list staff accounts with search by name or email and filters (`role`, `status`, `accessLevel`), 20 per page; `?role=admin` serves `/admin/accounts/*` (Verifiers), `?role=super_admin` serves `/super-admin/accounts/*` (Admins, owner only).
- `POST /api/portal/admin/accounts` — any Admin creates an `admin` (Verifier); only the owner creates a `super_admin` (Admin) account with temporary password & `mustChangePassword: true` (triggers invite email via `BE-09`).
- `GET /api/portal/admin/accounts/:id` — account detail + recent audit events.
- `PATCH /api/portal/admin/accounts/:id` — update `accessLevel` / `status` (`active` / `disabled`, matching `users.status` in `BE-02`); enforces the **owner guard**, the **last active `super_admin` guard** and **immutable Admin self-name guard**.
- `POST /api/portal/admin/accounts/:id/reset-password` — issue temporary password, set `mustChangePassword: true`, increment `tokenVersion`, send reset email (`BE-09`).
- `GET /api/portal/admin/credential-requests` / `POST /:id/decide` — `approve`, or `return` with a required note.

### 2.6 Releases, Imports, Notifications & Audit Log
- `GET /api/portal/admin/releases` / `GET /pending` / `GET /:version` / `POST /publish` / `POST /:version/rollback` — built in `BE-05` with `release.service`.
- `POST /api/portal/admin/imports/excel` / `POST /imports/occurrences` / `GET /imports/:id` / `POST /imports/:id/accept` / `POST /imports/:id/reject` — wraps `import.service` (`BE-08`).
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
- `GET /api/portal/verifier/history?q=&decision=` — past decisions on entries, records and sightings; `format=csv` exports the filtered rows.
- `GET /api/portal/verifier/records/:id/duplicates` — same plant and province with the same municipality, or within 1 km.
- `GET /api/portal/verifier/sightings` (filters: search, province) and `GET /api/portal/verifier/sightings/counts` / `counts/:plantId` — Tier 2 totals per plant and province.
- `GET /api/portal/verifier/names` / `POST /names/:id/decision`.
- `GET /api/portal/verifier/reference/plants` / `plants/:id` / `locations` / `sources` — read-only.
- `POST /api/portal/verifier/decisions/:reviewId/undo` — see BE-04 §3.2.
- Entry detail returns `changedSections[]`, the sections edited since the last review.

## 4. Processes & Operations
- **Direct replacement mapping for `client/`:** each endpoint mirrors the existing preview routes (`/admin`, `/catalog`, `/admin/sources`, `/admin/review`, `/admin/publish`, `/admin/accounts`, `/super-admin/accounts`, `/verification/*`), enabling incremental swap-out of `localStorage` helpers — see [PLAN-BE-11](PLAN-BE-11.md) for the full `geoflora:*` storage-to-API matrix.
- **No direct edit for Verifiers:** Verifier routes return read-only projections and expose no `PUT`/`PATCH`/`DELETE` handlers for plants, sources, or records.
- **Locked-while-in-review rule:** Admin edit endpoints reject mutations (`409 LOCKED_IN_REVIEW`) when an item is in `in_verifier_review`.

## 5. Security & Edge Cases
- Every `/api/portal/admin/*` route passes `requireAuth` + `requireRole('super_admin')`.
- Every `/api/portal/verifier/*` route passes `requireAuth` + `requireRole('admin')`.
- `read_only` accounts of either role are denied mutations (`403 READ_ONLY_ACCESS`).
- All pagination limits are capped (e.g., `max 100`) to prevent accidental heavy queries.

## 6. Open Decisions
- Decisions 10, 15 and 18 in [PLAN-BE-00 §6](PLAN-BE-00.md).

## 7. Acceptance Criteria & Verification
- Every Admin endpoint rejects unauthenticated (`401`) and `admin`/Verifier (`403`) requests.
- Every Verifier endpoint rejects `mobile_user` (`403`) and blocks mutations for `read_only` accounts (`403`).
- Trying to delete a source linked to a plant/record returns `409 SOURCE_IN_USE`.
- Admin editing a plant currently in `in_verifier_review` returns `409`.
- Full end-to-end flow succeeds via API: Admin creates draft → submits → sends to Verifier → Verifier approves → Admin publishes release → Public API serves it.

## 8. As Built
**Part 1, catalog and map:** §2.2, §2.3, §2.4 without sightings, and from §3 `entries/:id`, `records/:id` and their `decision` routes. Releases (§2.6) came with BE-05 and the audit log with BE-04.

**Part 2, review:** the Admin dashboard, review queue and sighting triage (§2.1, §2.4); and from §3 the dashboard, queue, sightings with counts, history with CSV export, duplicate records and comments.

**Part 3, accounts and reference:** §2.5 accounts and credential requests; and from §3 `names`, `reference` and `changedSections[]`.

**Notifications (§2.6):** built with BE-09 §3.

- Editing an approved or published plant or record sends it back to draft. Saving with nothing changed does not.
- A source cannot be deleted once an entry, a record or any published version uses it.
- A reported source problem needs a note of 10 to 500 characters. Marking the source checked or unchecked clears it.
- A plant's web name is set when it is created and does not change when it is renamed.
- Records made here are `Manual`. The province comes from the point, and `verificationFlag` cannot be set.
- A correction to a source alone does not appear under pending changes. It goes out with the next version.

**Part 2 choices**
- The Admin matches a sighting to a plant with `PATCH /admin/sightings/:id`, only before it is sent on.
- Comments are `POST …/:id/comments` under `plants`, `records` and `sightings` (Admin) and `entries`, `records` and `sightings` (Verifier), in place of the single `/verifier/comments`.
- The Verifier sees sightings only after triage, with the sender's code and never their account.
- A record may repeat another of the same plant in the same town, or within 1 km of it.
- History lists every Verifier's decisions except undone ones. The CSV stops spreadsheet formulas from running.
- Records now keep `submittedAt` and `stageEnteredAt`, like plants, so the queues can show how long they have waited.

**Part 3 choices**
- The account list shows Verifiers unless `role=super_admin` is asked for, which only the Super Admin may do.
- A name is set once, when the account is made: `PATCH /accounts/:id` takes only `accessLevel` and `status`.
- Nobody resets their own password here. A Super Admin who forgets theirs has no way back in yet: the seed script leaves an existing owner alone.
- A credential request needs proof, a reason and at least one new value. One may wait at a time, and all working Admins are emailed.
- A Verifier reads their latest request at `GET /api/portal/auth/credential-request`.
- A name decision can be undone for ten seconds, like other decisions. "Cannot decide yet" is recorded and leaves the name open. No Admin route applies a name yet.
- Reference sources add `GET /reference/sources/:id/usage`, which says where each is cited.
- `changedSections` compares with the entry as it was at the last Verifier decision, so it is empty on a first review.
- Account emails link to `PORTAL_URL`.
