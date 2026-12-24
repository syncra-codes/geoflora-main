# PLAN-BE-05 — Releases, Version Control & Public API

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-05`
> - **Dependencies:** [PLAN-BE-02](PLAN-BE-02.md), [PLAN-BE-04](PLAN-BE-04.md), [PLAN-BE-09](PLAN-BE-09.md) §2 (media)
> - **Suggested Branch:** `feat/backend/releases-and-public-api`
> - **Status:** Implemented (see §8)

---

## 1. Scope & Goals
Implement immutable release snapshots, versioned publication, rollback, and the read-only unauthenticated **Public API** (`/api/public/*`) that serves **only** the currently live release so unreviewed or in-progress data can never reach public visitors.

## 2. Release & Version Control Service (`server/services/release.service.js`)
- **Publish flow (`super_admin` only):**
  1. Validate `version` is strict SemVer (`x.y.z`) and strictly greater than the latest release version.
  2. Require non-empty `changelog` (max 500 chars).
  3. Build the new release from the **previous live release's items**, then apply the Admin's selection: add or replace each selected `approved` item, and drop each selected removal (`removedAt`). Unselected and unchanged items carry forward. Verify **zero** sources linked from the result have `checkStatus === 'problem_found'`, every entry is complete, and every toxic plant has a warning.
  4. Write immutable `releaseItems` snapshot documents containing frozen JSON copies of each entity (never live mutable references). Explicitly **strip/omit all user, uploader, submitter, and staff reviewer PII** (`userId`, `submittedBy`, `createdBy`, `reviewedBy`, user names, emails). Represent promoted crowd sightings anonymously (`sourceType: 'Sighting'`, display label `"Community sighting"`).
  5. Call `mediaService.reconcilePublicVisibility(liveFileIds)` so GridFS `media.files` referenced by the new live release become `metadata.visibility = 'public'` and files no longer in the live release revert to `'restricted'` (never delete files referenced by historical `releaseItems`).
  6. Atomically flip `isLive: false` on previous release and `isLive: true` on the new release (using MongoDB transaction when replica set is available, or guarded two-step update with rollback on failure for standalone local MongoDB).
  7. Transition included `approved` items to `published` and write an `auditLogs` entry.
- **Rollback flow (`super_admin` only):**
  - Requires target prior `version` and `reason` (10–500 chars).
  - Flips `isLive: true` back to the target release snapshot **without deleting** the rolled-back release history.
  - Calls `mediaService.reconcilePublicVisibility(targetReleaseFileIds)` so media unique to the rolled-back release reverts to `'restricted'` while the restored release's images are `'public'` again.
  - Records `rolledBackFrom` and writes an `auditLogs` entry.
  - Working copies keep their content; anything that differs from the restored snapshot returns to `draft`.

### 2.1 Pending Changes
`GET /api/portal/admin/releases/pending` returns what the Publish screen shows: items changed since the live release (`new` | `updated` | `removed`, catalog and GIS), the release checks with pass or fail, a suggested version, and the counts the app will receive. `POST /publish` takes `{ version, changelog, items: [{ type, id }] }`.

## 3. Public API Endpoints (`/api/public/*`)
All Public API endpoints are **read-only (`GET`)**, require **no login**, apply gentle public rate limits, and query **only `releaseItems` belonging to the `isLive: true` release**.

| Method | Path | Query Params | Response |
| --- | --- | --- | --- |
| `GET` | `/api/public/release` | — | Current live `{ version, publishedAt, changelog }` |
| `GET` | `/api/public/plants` | `q`, `toxic`, `part`, `province`, `page`, `limit`, `sort` | Paginated published plants list (summary fields, `isToxic`, `thumbUrl` → `/api/media/:thumbFileId`) |
| `GET` | `/api/public/plants/:slug` | — | Full published plant detail, `imageUrl` / `thumbUrl` (`/api/media/:fileId`), linked sources snapshot, `isToxic` flag & warning text (no `preparationNotes` if toxic) |
| `GET` | `/api/public/map/pins` | `plant`, `province`, `verified`, `bbox` | Exact published occurrence pins (`location` GeoJSON `Point`, `plantSlug`, `provinceCode`, `sourceType`, `observationYear`, `verificationFlag`, optional `thumbUrl`) — **zero uploader/user identity fields** |
| `GET` | `/api/public/map/provinces` | `plant` (slug or id) | The shape `public-site` already reads, without geometry: `{ accessed, sources: { datasetKey: { title, url } }, provinces: [{ id, name, records: [{ species, dataset, license, years: { "2026": n } }] }] }` |
| `GET` | `/api/public/provinces` | — | Province reference list (`code`, `name`, `islandGroup`) for map/catalog filters |
| `GET` | `/api/public/sources` | `q`, `type`, `page`, `limit` | Published source citations snapshot |
| `GET` | `/api/public/settings/warnings` | — | Live safety warning & non-consumption notices from `appSettings` snapshot |

*(Published plant and sighting images are streamed directly from MongoDB GridFS via `GET /api/media/:fileId` in [`PLAN-BE-09`](PLAN-BE-09.md).)*

## 4. Processes & Operations
- Empty live release fallback: if no release has `isLive: true` yet, Public API returns empty arrays (`{ data: [], meta: { total: 0 } }`) and `release: null` rather than falling back to draft collections.
- Editing a plant after publication creates/updates a mutable draft in `plants` while `releaseItems` continues serving the previously published snapshot until the next approved release.
- Cache header hint: include `ETag` or `X-GeoFlora-Release: <version>` header so the public website and mobile app can detect new releases cheaply.
- Frontend cutover tracking: see [PLAN-BE-11](PLAN-BE-11.md) for switching `public-site/` from static `preview-data.ts` (`output: "export"`) to `/api/public/*` and `/api/media/:fileId`, keeping Vercel safe in preview mode during Stage A local backend testing and connecting via Vercel `/api/:path*` rewrite in Stage B.

## 5. Security & Edge Cases
- Never query `plants`, `records`, or `sightings` directly inside `/api/public/*` controllers.
- Never return `users`, `userId`, `submittedBy`, `createdBy`, `reviewedBy`, emails, uploader names, reviewer notes, draft comments, or `auditLogs` on any public endpoint or `/api/media/:fileId` header.
- Strip/omit `preparationNotes` on toxic plant snapshots regardless of what draft text existed.
- Reject duplicate SemVer, lower SemVer, or publish requests containing flagged sources (`409 CONFLICT` / `400 VALIDATION_ERROR`).

## 6. Open Decisions
- None. Exact public pins are decided (decision 12).

## 7. Acceptance Criteria & Verification
- Creating a `draft`, `in_admin_review`, `in_verifier_review`, or `approved` plant does **not** appear in `GET /api/public/plants`.
- An item published in `v1.0.0` and not touched since is still served after `v1.1.0` is published.
- A removed record is absent from the next release and still present in earlier ones.
- Publishing `v1.1.0` immediately serves the new snapshot on `/api/public/*` with `X-GeoFlora-Release: 1.1.0`.
- Editing a published plant does **not** alter `GET /api/public/plants/:slug` until `v1.2.0` is published.
- Rolling back from `v1.1.0` to `v1.0.0` restores `v1.0.0` responses immediately while preserving `v1.1.0` in history.
- `GET /api/public/map/pins` returns exact GeoJSON `Point` coordinates for live-release occurrences with **zero** uploader/user identity fields; `GET /api/public/map/provinces` returns accurate province counts.
- Draft or pending images remain blocked on unauthenticated `GET /api/media/:fileId` until included in a live release.

## 8. As Built
- **Admin routes came with this module** (they were listed under BE-06): `GET /api/portal/admin/releases`, `/pending`, `/:version`, `POST /publish` and `POST /:version/rollback`.
- A version is written while it is not live and gets its `publishedAt` only when it goes live. One cut off half way is never listed or restored, and its number stays used.
- If no version is live but one was before, publishing is refused until a version is restored.
- A version number must be higher than every earlier one, including rolled-back ones. Rollback only goes to an older version.
- The warning texts in `appSettings` go into every version, so a change to them alone can be published with no item chosen. Source details are copied as they are at publishing.
- A record is published only when its plant is in the same version.
- After a rollback, published plants and records that differ from the restored version become drafts. Approved ones that were never published stay approved.
- Pins also carry `sourceLabel` and `license`, for attribution. `/map/provinces` groups a record with no dataset under its source label.
- Public answers are `Cache-Control: no-cache` with an ETag, limited to 300 requests a minute from one address.
