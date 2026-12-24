# PLAN-BE-07 — Mobile API & Offline Catalog Sync

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-07`
> - **Dependencies:** [PLAN-BE-02](PLAN-BE-02.md), [PLAN-BE-03](PLAN-BE-03.md), [PLAN-BE-05](PLAN-BE-05.md)
> - **Suggested Branch:** `feat/backend/mobile-api`
> - **Status:** Implemented (see §7)

---

## 1. Scope & Goals
Provide the Mobile API (`/api/mobile/*`) supporting registered app user accounts, versioned offline-resilient catalog sync for weak connections, server-side `savedPlants` bookmarks, and authenticated crowd sighting submission storing **exact location (`Point` + `provinceId`)** and **MongoDB GridFS photos** while keeping **submitter/uploader identities hidden** publicly. Document the explicit architectural boundary for on-device **MobileNetV4** leaf identification ([CV integration spec](CV-INTEGRATION-SPEC.md)).

## 2. Mobile API Endpoints

### 2.1 Mobile Authentication (`/api/mobile/auth/*`)
*(Mobile clients use Bearer access + refresh tokens via JSON headers/body — not browser cookies. Connect via LAN IP or HTTPS tunnel during Stage A local backend testing, and via the HTTPS live backend URL in Stage B.)*
| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/mobile/auth/register` | Public (rate-limited) | Self-register a `mobile_user` account only (hardcode role to `mobile_user`; ignore any client-supplied role) |
| `POST` | `/api/mobile/auth/login` | Public (rate-limited) | Authenticate `mobile_user` (reject staff-only logins if separated, or allow explicitly) |
| `POST` | `/api/mobile/auth/refresh` | Valid refresh token | Rotate mobile access/refresh tokens |
| `POST` | `/api/mobile/auth/logout` | Authenticated | Revoke mobile session |
| `GET` | `/api/mobile/auth/me` | Authenticated | Return current user profile |
| `PATCH` | `/api/mobile/auth/me` | Authenticated | Update safe profile fields (display name only — never `role` or `status`) |

### 2.2 Versioned Catalog Sync (`/api/mobile/catalog/*`)
Designed for intermittent connectivity so the phone stores the published catalog locally and refreshes only when needed:
- `GET /api/mobile/catalog/version` — returns `{ version, publishedAt, itemCounts }` of the active live release (`isLive: true`).
- `GET /api/mobile/catalog/sync?sinceVersion=x.y.z` — returns:
  - `304 Not Modified` (or `{ upToDate: true, version }`) when `sinceVersion` matches the current live release.
  - Compact delta/full snapshot of live `releaseItems` (`plants` with `/api/media/:fileId` URLs, `mapPins` with exact coordinates and **zero uploader PII**, `provinces` summary counts + reference list `code`/`name`/`islandGroup` for offline sighting forms, `sources`, `warnings` text) when a newer release exists (or if `sinceVersion` is unknown/older than supported diff window).
- Supports `If-None-Match` / `ETag` matching the live release version so mobile HTTP clients avoid re-downloading unchanged JSON.

### 2.3 Saved Plants *(decided — MongoDB `savedPlants`)*
Synced per `mobile_user` account across devices:
- `GET /api/mobile/saved-plants` — list authenticated user's saved live plant slugs/IDs.
- `PUT /api/mobile/saved-plants/:plantId` — idempotently bookmark a live plant.
- `DELETE /api/mobile/saved-plants/:plantId` — remove bookmark.

### 2.4 Crowd Sighting Submission (`/api/mobile/sightings/*`)
- `POST /api/mobile/sightings` (authenticated `mobile_user`, **rate-limited**, multipart image via `BE-09`):
  - Accepts `reportedPlantName`, optional `matchedPlantId`, `dateSeen`, exact `location` (`lat`/`lng` validated into a GeoJSON `Point`, or read from photo EXIF GPS if omitted; **rejected if neither gives a point**), derived `provinceId`, optional `namedPlace`, `submitterNote`, and plant photo.
  - Creates a `nameIssues` row when `reportedPlantName` matches no catalog name or synonym.
  - Strips all EXIF/XMP/IPTC camera and device metadata via `sharp` and stores normalized WebP + thumbnail inside MongoDB GridFS (`visibility: 'restricted'` until published; `BE-09`).
  - Stores `userId` internally for moderation and `GET /api/mobile/sightings/mine`, creates the sighting with initial status (`submitted` / `in_admin_review` per `BE-04`), and returns a confirmation receipt (never exposes internal reviewer notes).
- `GET /api/mobile/sightings/mine` — list authenticated user's own submitted sightings and simplified public status (`Pending review` / `Approved` / `Not accepted`). A sighting the Verifier rejected also returns `rejectionReason`, which the Verifier screen says the submitter can read. Admin triage notes are never returned.

## 3. Leaf Identification Boundary (v1)
- **Runs on the phone after model training:** **MobileNetV4** bundled on-device for single-photo capture (accuracy-first, no hard size cap, `.tflite` default / `.onnx` alt). The backend API does **not** expose a leaf-classification inference endpoint in v1.
- Mobile app identifies leaves offline/on-device, then optionally attaches the predicted `matchedPlantId` (resolved from the immutable `slug` in `labels.json`) when submitting a sighting.
- Full non-negotiable contract, deliverables (`labels.json`, `model_config.json`, `evaluation_report.md`, `golden_tests/` parity pack), camera preprocessing rules, calibration/negative tests, Top-5 confidence gating (`>= 95%` direct match, `25%–94%` Top-5 percentages), and toxic lookalike safety rules live in [CV-INTEGRATION-SPEC.md](CV-INTEGRATION-SPEC.md).

## 4. Security & Edge Cases
- Registration always forces `role: 'mobile_user'` regardless of payload fields.
- Mobile users receive `403` on every `/api/portal/*` route.
- Sighting rate limiter prevents spam flooding (configurable per user + per IP).
- Sighting photos never retain raw EXIF/camera/device metadata once processed into GridFS (`BE-09`).
- Submitter identity (`userId`, display name, email) is **strictly hidden** from public endpoints, public pins, `releaseItems`, and other mobile users.
- Sync endpoints read **only** `releaseItems` from the active live release (`BE-05`).

## 5. Open Decisions
- None blocking `BE-07` — both server-side `savedPlants` and the v1 **MobileNetV4** on-device contract ([CV-INTEGRATION-SPEC.md](CV-INTEGRATION-SPEC.md)) are decided.

## 6. Acceptance Criteria & Verification
- `POST /api/mobile/auth/register` with `{ role: 'super_admin' }` still creates a `mobile_user`.
- `GET /api/mobile/catalog/sync?sinceVersion=<live>` returns `upToDate: true` / `304` without re-sending the entire catalog payload.
- Submitting a sighting with exact GPS coordinates (or photo EXIF GPS fallback) persists validated GeoJSON `Point` + derived `provinceId`, stores stripped WebP images in MongoDB GridFS, and keeps `userId` internal only.
- Once approved and published in a release, the sighting pin appears in `/api/public/map/pins` and `/api/mobile/catalog/sync` with exact coordinates and zero uploader identity fields.
- Rate limiter returns `429` after repeated sighting submissions inside the configured window.
- Unauthenticated `POST /api/mobile/sightings` returns `401`.

## 7. As Built
**Accounts**
- Passwords follow the staff rule (10–72 characters, a letter and a number). The email is not verified.
- Access tokens last 30 minutes and refresh tokens 30 days from sign-in. They are sent in the response body and `Authorization` header, never cookies. A portal token is refused here with `401`; an app token is refused on the portal with `403`.
- Staff accounts cannot sign in to the app.
- A refresh token works once. If the phone loses the reply and retries more than 10 seconds later, the session ends and the person signs in again.

**Catalog**
- Every newer version is sent whole (no deltas). Send `sinceVersion`, or the `ETag` as `If-None-Match`.
- Each plant has an `id`, used for saved plants and `matchedPlantId`.

**Sightings** (`multipart/form-data`, photo in `photo`)
- `reportedPlantName` and `dateSeen` are required, with `lat` and `lng` or a geotagged photo.
- `clientRef` (optional, 8–64 letters, digits, `_` or `-`) is made by the phone, ideally a UUID. Sending it again returns the first sighting with `200`.
- Limits: 10 saved sightings an hour for each account and 60 tries for each address.
- Status is `pending_review`, `approved` or `not_accepted`. A sighting kept as unverified reads as `pending_review`.
- `thumbUrl` and `imageUrl` need the app's `Authorization` header until the photo is published.

**Not built:** changing or recovering a password, deleting an account, and any staff screen or route that manages app accounts.
