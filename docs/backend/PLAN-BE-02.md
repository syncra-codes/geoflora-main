# PLAN-BE-02 — Data Model, Geospatial Coordinates & Privacy Rules

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-02`
> - **Dependencies:** [PLAN-BE-01](PLAN-BE-01.md)
> - **Suggested Branch:** `feat/backend/data-models`
> - **Status:** Planned

---

## 1. Scope & Goals
Define all Mongoose schemas, references, validation constraints, and indexes for GeoFlora's MongoDB database. Support **exact GeoJSON `Point` coordinates** alongside derived `provinceId` on occurrences and sightings, store **image binaries in MongoDB GridFS**, and enforce **public submitter/uploader anonymity** so user identities are never exposed on public or mobile catalog surfaces.

## 2. Current State vs Target Changes
| Existing Model | Current Problem | Target Replacement |
| --- | --- | --- |
| `server/models/User.js` | Enum `['User', 'Conservationist', 'Admin']`; lacks status, display name, password-change flag | Updated `User` model with `['super_admin', 'admin', 'mobile_user']`, status, token version, and account metadata |
| `server/models/Flora.js` | Mixes catalog data with occurrence location; lacks workflow, sources, toxic flag, and Tagalog/English fields | Split into `Plant` (catalog entry with GridFS image refs), `Record` (retains GeoJSON `Point` + `2dsphere` plus `provinceId`), `Source`, and `Release` / `ReleaseItem` snapshots |
| `server/models/Submission.js` | Simple `pending/verified/rejected` enum; lacks `provinceId`, GridFS image refs, and workflow history | Replace with `Sighting` model retaining GeoJSON `Point` + `2dsphere` plus derived `provinceId`, GridFS image refs, internal `userId`, and canonical workflow states (`BE-04`) |

## 3. Target Collections & Key Fields

1. **`users`**
   - `email` (unique, lowercased, trimmed), `passwordHash`, `displayName` (immutable for `super_admin` self-edits), `role` (`super_admin` | `admin` | `mobile_user`), `accessLevel` (`read_write` | `read_only` for Verifier preview parity), `status` (`invited` | `active` | `paused` | `disabled`), `mustChangePassword` (boolean), `tokenVersion` (for invalidating refresh sessions), `lastLoginAt`, `timestamps`.
   - Credential change requests (Verifier → Admin) stored either as embedded history or dedicated `credentialRequests` sub-collection (keep minimal).
2. **`plants`**
   - `slug` (unique), `englishName`, `tagalogName`, `scientificName`, `family`, `description`, `habitat`, `partsUsed[]`, `growingAndCare`, `reportedUses`, `preparationNotes`, `isToxic` (boolean), `toxicParts[]`, `toxicWarningText`, `imageFileId` & `thumbFileId` (`ObjectId` ref GridFS `media.files`), `sourceLinks[]` (section key + `sourceId` + locator/page), `status` (canonical workflow enum), `assignedVerifierId`, `versionNote`, `timestamps`.
   - **Rule:** When `isToxic === true`, `preparationNotes` must be blank/blocked from display and a toxic warning + safety citation are required before review submission.
3. **`sources`**
   - `title`, `author`, `year` (number), `type` (`Journal article` | `Dataset` | `Bulletin` | `Book` | `Other`), `urlOrRef`, `checkStatus` (`unchecked` | `checked` | `problem_found`), `problemNote`, `createdBy`, `timestamps`.
4. **`provinces`**
   - `code` (unique standard code), `name` (unique), `islandGroup` (`Luzon` | `Visayas` | `Mindanao`), optional `aliases[]` for robust import matching, optional boundary reference for server-side `provinceId` derivation.
5. **`records`** *(exact-location occurrences with `provinceId`)*
   - `plantId` (ref `Plant`), `location` (`{ type: 'Point', coordinates: [lng, lat] }`, required GeoJSON `Point` with `2dsphere` index), `provinceId` (ref `Province`, required), `namedPlace` (optional text label like barangay/city name), `sourceId` (ref `Source` — **required** for `GBIF`/`iNaturalist`/`Excel`/`Manual`; **optional** or mapped to a seeded system `"Community sighting"` source when `sourceType === 'Sighting'`), `sourceType` (`GBIF` | `iNaturalist` | `Excel` | `Manual` | `Sighting`), `imageFileId` & `thumbFileId` (optional `ObjectId` ref GridFS `media.files`, copied when promoted from a crowd sighting), `observationYear` (number), `confidence` (`low` | `medium` | `high`), `verificationFlag` (`verified` | `unverified`), `status` (workflow enum), `importBatchId` (optional ref), `dedupeKey` (hash of plant + rounded coordinate cell or province + source + year), `timestamps`.
   - **Rule:** Never store uploader/submitter display names, emails, or `userId` on public-bound `records`. Promoted crowd sightings carry `sourceType: 'Sighting'` anonymously (internal link back to `sightings` stays staff-only).
6. **`sightings`** *(mobile crowd submissions)*
   - `userId` (ref `User`, required — **internal only, never exposed on public APIs or to other mobile users**), `reportedPlantName`, `matchedPlantId` (optional ref `Plant`), `location` (`{ type: 'Point', coordinates: [lng, lat] }`, required GeoJSON `Point` with `2dsphere` index), `provinceId` (ref `Province`, required), `namedPlace` (optional text), `imageFileId` & `thumbFileId` (`ObjectId` ref GridFS `media.files`, EXIF-stripped), `submitterNote`, `status` (`submitted` | canonical workflow enum | `rejected`), `rejectionReason` (required when `status === 'rejected'`), `promotedRecordId` (optional ref `Record`), `timestamps`.
7. **`reviews` & `comments`**
   - `reviews`: `targetType` (`plant` | `record` | `sighting`), `targetId`, `reviewerId`, `reviewerRole`, `decision` (`approved` | `changes_requested` | `rejected` | `flagged`), `checklist` (4 boolean checks), `reason`, `createdAt`.
   - `comments`: `targetType`, `targetId`, `authorId`, `authorRole`, `body` (max 500 chars), `createdAt`.
8. **`releases` & `releaseItems`**
   - `releases`: `version` (unique SemVer `x.y.z`), `changelog`, `publishedBy`, `publishedAt`, `isLive` (boolean — **unique partial index where `isLive: true`** so at most one release is live), `rolledBackFrom` (optional version ref).
   - `releaseItems`: `releaseId`, `itemType` (`plant` | `record` | `source` | `setting`), `sourceEntityId`, `snapshot` (immutable frozen JSON copy used by Public & Mobile APIs; preserves exact `location` coordinates for published occurrences while **stripping all uploader/submitter and staff reviewer PII**).
9. **`importBatches`** *(staging)*
   - `sourceLabel`, `fileName`, `uploadedBy`, `status` (`staged` | `reviewed` | `approved` | `rejected`), `totalRows`, `validRows`, `warningRows`, `errorRows`, `stagedRows[]` (retaining validated `location` `[lng, lat]` and derived `provinceId`; or separate `importBatchRows` if batches grow large), `timestamps`.
10. **`auditLogs`** *(append-only)*
    - `actorId`, `actorName` (snapshot at event time), `actorRole`, `action`, `targetType`, `targetId`, `summary`, `metadata` (sanitized JSON diff — never passwords/tokens), `createdAt`.
11. **`appSettings`**
    - `key` (unique, e.g. `toxic_warning_default`, `non_consumption_notice`), `title`, `body`, `type` (`toxicity` | `preparation` | `general`), `appliesTo[]`, `severity`, `updatedBy`, `timestamps`.
12. **`savedPlants`** *(server-side per-account bookmarks — decided)*
    - `{ userId, plantId, createdAt }` with unique compound index `{ userId: 1, plantId: 1 }`, synced across mobile devices via `BE-07`.
13. **`media.files` & `media.chunks`** *(MongoDB GridFS, managed by `BE-09`)*
    - Binary WebP images stored directly inside MongoDB via `mongoose.mongo.GridFSBucket` (bucket name `media`).
    - `metadata`: `{ ownerType: 'plant' | 'sighting', ownerId, variant: 'full' | 'thumb', visibility: 'public' | 'restricted', uploadedBy }`.
    - `uploadedBy` is strictly internal for access control and moderation; never returned in HTTP response headers or public API payloads.
14. **`notifications`** *(transactional email delivery log, managed by `BE-09`)*
    - `type`, `recipientEmail`, `subject`, `status` (`queued` | `sent` | `failed`), `attempts` (number), `lastError`, `targetType`, `targetId`, `sentAt`, `timestamps`.

## 4. Exact Location & Public Submitter Anonymity Rules
- **Exact coordinates stored & indexed:** `Record`, `Sighting`, and staged `importBatches` rows store validated GeoJSON `Point` coordinates (`[lng, lat]`) indexed with `2dsphere`, **plus** derived `provinceId` so both exact map pins and province-level rollups stay fast and consistent.
- **Public map exposure:** Published `releaseItems` retain `location` (`[lng, lat]`) so `/api/public/map/pins` and mobile catalog sync can render exact pins alongside province summary counts (`/api/public/map/provinces`).
- **Uploader/submitter identity strictly hidden publicly:** `userId`, `submittedBy`, `createdBy`, `reviewedBy`, user display names, and emails are **never** copied into `releaseItems`, `/api/public/*`, `/api/mobile/catalog/*`, or `/api/media/:fileId` headers. Public crowd-sourced pins display only an anonymous label (e.g., `sourceType: 'Sighting'` / `"Community sighting"`).
- **Camera/device metadata stripped:** Any EXIF GPS in an uploaded photo may be read before stripping, but all EXIF/XMP/IPTC tags are removed via `sharp` before persisting WebP bytes to GridFS (`BE-09`).

## 5. Recommended Indexes
- `users`: `{ email: 1 }` (unique), `{ role: 1, status: 1 }`
- `plants`: `{ slug: 1 }` (unique), `{ status: 1, updatedAt: -1 }`, text index on `englishName`, `tagalogName`, `scientificName`
- `records`: `{ location: '2dsphere' }`, `{ plantId: 1, provinceId: 1, status: 1 }`, `{ dedupeKey: 1 }`
- `sightings`: `{ location: '2dsphere' }`, `{ status: 1, createdAt: -1 }`, `{ userId: 1, createdAt: -1 }`
- `releases`: `{ version: 1 }` (unique), partial unique `{ isLive: 1 }` where `isLive: true`
- `releaseItems`: `{ releaseId: 1, itemType: 1 }`, `{ releaseId: 1, sourceEntityId: 1 }`, `{ 'snapshot.location': '2dsphere' }` with `partialFilterExpression: { itemType: 'record' }` *(omit `snapshot.location` completely — never set `null` — on non-`record` snapshots so MongoDB `2dsphere` never rejects inserts)*
- `notifications`: `{ status: 1, createdAt: -1 }`, `{ targetType: 1, targetId: 1 }`
- `auditLogs`: `{ createdAt: -1 }`, `{ targetType: 1, targetId: 1, createdAt: -1 }`
- `savedPlants`: `{ userId: 1, plantId: 1 }` (unique)

## 6. Open Decisions
- None — all `BE-02` data model decisions are resolved (`savedPlants` confirmed server-side in MongoDB).

## 7. Acceptance Criteria & Verification
- `2dsphere` indexes exist and validate on `records`, `sightings`, and partial-filtered `releaseItems` (`itemType: 'record'`).
- `plants` and `sightings` store valid GridFS `ObjectId` references (`imageFileId`, `thumbFileId`) rather than local filesystem paths.
- Public `releaseItems` snapshot schema contains zero uploader/submitter/reviewer identity fields (`userId`, `submittedBy`, `email`, `displayName`).
- All new models export cleanly from `server/models/index.js`.
- Seed script (`BE-01`) populates valid documents passing all Mongoose schema validators.
- Schema validation tests reject invalid roles, invalid statuses, out-of-range coordinates, duplicate emails, duplicate slugs, and multiple `isLive: true` releases.
