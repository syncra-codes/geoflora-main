# PLAN-BE-02 — Data Model, Geospatial Coordinates & Privacy Rules

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-02`
> - **Dependencies:** [PLAN-BE-01](PLAN-BE-01.md)
> - **Suggested Branch:** `feat/backend/data-models`
> - **Status:** Implemented (`2026-12-23`)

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
   - `email` (unique, lowercased, trimmed), `passwordHash`, `displayName` (immutable for `super_admin` self-edits), `role` (`super_admin` | `admin` | `mobile_user`), `isOwner` (Super Admin, decision 10), `accessLevel` (`read_write` | `read_only`), `profession`, `affiliation`, `status` (`invited` | `active` | `disabled`), `mustChangePassword` (boolean), `tokenVersion` (for invalidating refresh sessions), `lastLoginAt`, `timestamps`.
   - `credentialRequests`: `userId`, requested `profession` / `affiliation`, `reason`, `evidenceFileId`, `status` (`pending` | `approved` | `returned`), `returnNote`, `decidedBy`, `decidedAt`.
   - `sessions`: `userId`, `refreshTokenHash`, `label` (from the user agent), `lastActiveAt`, `expiresAt`, `revokedAt`.
2. **`plants`**
   - `slug` (unique; made from the Tagalog name, ignoring text in parentheses, else the English name; fixed at first publish), `englishName`, `tagalogName`, `scientificName`, `scientificSynonyms[]`, `family`, `localNames`, `summary` (max 160), `description`, `habitat`, `season`, `partsUsed[]` (`Leaf` | `Fruit` | `Flower` | `Seed` | `Bark` | `Root` | `Stem` | `Whole plant`), `cultivation` (`planting`, `light`, `water`, `soil`, `maintenance`, `pests`, `harvest`, `leaves`, `fruit`), `reportedUses`, `preparationNotes`, `isToxic` (`null` until chosen), `toxicParts[]` (the editor sends only "whole plant"), `toxicWarningText`, `cautions`, `imageCredit`, `imageLicense`, `imageFileId` & `thumbFileId` (`ObjectId` ref GridFS `media.files`), `sourceLinks[]` (section key `basic` | `overview` | `care` | `uses` | `safety` + `sourceId` + locator, max 100), `completeness` (0–100, see BE-04), `submittedAt`, `stageEnteredAt`, `returnedByRole`, `status` (canonical workflow enum), `assignedVerifierId`, `versionNote`, `timestamps`.
   - **Rule:** When `isToxic === true`, `preparationNotes` must be blank/blocked from display and a toxic warning + safety citation are required before review submission.
3. **`sources`**
   - `title`, `author`, `year` (number), `type` (`Journal article` | `Dataset` | `Bulletin` | `Book` | `Other`), `urlOrRef` (optional; the form has no field for it), `geographicOnly` (cannot be linked to a plant section), `checkStatus` (`unchecked` | `checked` | `problem_found`), `problemNote`, `createdBy`, `timestamps`.
4. **`provinces`**
   - `code` (unique standard code), `name` (unique), `islandGroup` (`Luzon` | `Visayas` | `Mindanao`), optional `aliases[]` for robust import matching, province boundary geometry (required, to derive `provinceId` from a point); `code` uses the ISO 3166-2 ids already in the public map data, e.g. `PH-ABR`.
5. **`records`** *(exact-location occurrences with `provinceId`)*
   - `plantId` (ref `Plant`), `location` (`{ type: 'Point', coordinates: [lng, lat] }`, **required**, `2dsphere` index), `coordinateUncertaintyM` (optional, from the data source), `provinceId` (ref `Province`, required, derived from `location`), `municipality`, `barangay`, `namedPlace`, `sourceLabel` (required free text, as typed in the form), `sourceId` (optional ref `Source`), `datasetKey`, `datasetTitle`, `datasetUrl`, `license` (public map attribution), `confidenceNote`, `removedAt` (dropped from the next release), `sourceType` (`GBIF` | `iNaturalist` | `Excel` | `Manual` | `Sighting`), `imageFileId` & `thumbFileId` (optional `ObjectId` ref GridFS `media.files`, copied when promoted from a crowd sighting), `observationYear` (number), `confidence` (`low` | `medium` | `high`), `verificationFlag` (`verified` | `unverified`), `status` (workflow enum), `importBatchId` (optional ref), `dedupeKey` (hash of plant + rounded coordinate cell or province + source + year), `timestamps`.
   - **Rule:** Never store uploader/submitter display names, emails, or `userId` on public-bound `records`. Promoted crowd sightings carry `sourceType: 'Sighting'` anonymously (internal link back to `sightings` stays staff-only).
6. **`sightings`** *(mobile crowd submissions)*
   - `userId` (ref `User`, required — **internal only, never exposed on public APIs or to other mobile users**), `submitterCode` (pseudonym shown to the Verifier, e.g. `User 0142`), `dateSeen`, `reportedPlantName`, `matchedPlantId` (optional ref `Plant`), `location` (`{ type: 'Point', coordinates: [lng, lat] }`, required GeoJSON `Point` with `2dsphere` index), `provinceId` (ref `Province`, required), `namedPlace` (optional text), `imageFileId` & `thumbFileId` (`ObjectId` ref GridFS `media.files`, EXIF-stripped), `submitterNote`, `status` (`submitted` | `returned` | `in_verifier_review` | `approved` | `kept_unverified` | `rejected`, see BE-04), `triageNote` (internal), `rejectionReason` (required when `status === 'rejected'`), `rejectedByRole`, `promotedRecordId` (optional ref `Record`), `timestamps`.
7. **`reviews` & `comments`**
   - `reviews`: `targetType` (`plant` | `record` | `sighting`), `targetId`, `reviewerId`, `reviewerRole`, `decision` (`approved` | `changes_requested` | `rejected` | `flagged`), `checklist` (4 boolean checks; 3 for sightings), `reason`, `previousStatus`, `undoUntil`, `undoneAt`, `createdAt`.
   - `comments`: `targetType`, `targetId`, `authorId`, `authorRole`, `body` (max 500 chars), `createdAt`.
8. **`releases` & `releaseItems`**
   - `releases`: `version` (unique SemVer `x.y.z`), `changelog`, `publishedBy`, `publishedAt`, `isLive` (boolean — **unique partial index where `isLive: true`** so at most one release is live), `rolledBackFrom` (optional version ref).
   - `releaseItems`: `releaseId`, `itemType` (`plant` | `record` | `source` | `setting`), `sourceEntityId`, `snapshot` (immutable frozen JSON copy used by Public & Mobile APIs; preserves exact `location` coordinates for published occurrences while **stripping all uploader/submitter and staff reviewer PII**).
9. **`importBatches`** *(staging)*
   - `origin` (`excel` | `occurrence_fetch`), `sourceLabel`, `fileName`, `uploadedBy`, `status` (`staged` | `closed`), `rows[]` (mapped fields, `provinceId`, `location` (missing only on `error` rows), `flag` `ready` | `duplicate` | `closer` | `error`, `decision` `pending` | `accepted` | `rejected`, `recordId`; or separate `importBatchRows` if batches grow large), `timestamps`.
10. **`auditLogs`** *(append-only)*
    - `actorId`, `actorName` (snapshot at event time), `actorRole`, `action`, `targetType`, `targetId`, `summary`, `metadata` (sanitized JSON diff — never passwords/tokens), `createdAt`.
11. **`appSettings`**
    - `key` (unique, generated from the title; nothing is seeded), `title`, `body`, `type` (`toxicity` | `preparation` | `general`), `appliesTo[]` (plant parts, required for templates), `severity` (optional `low` | `moderate` | `high`), `updatedBy`, `timestamps`.
12. **`savedPlants`** *(server-side per-account bookmarks — decided)*
    - `{ userId, plantId, createdAt }` with unique compound index `{ userId: 1, plantId: 1 }`, synced across mobile devices via `BE-07`.
13. **`media.files` & `media.chunks`** *(MongoDB GridFS, managed by `BE-09`)*
    - Binary WebP images stored directly inside MongoDB via `mongoose.mongo.GridFSBucket` (bucket name `media`).
    - `metadata`: `{ ownerType: 'plant' | 'sighting' | 'credential', ownerId, variant: 'full' | 'thumb', visibility: 'public' | 'restricted', uploadedBy }`.
    - `uploadedBy` is strictly internal for access control and moderation; never returned in HTTP response headers or public API payloads.
14. **`notifications`** *(transactional email delivery log, managed by `BE-09`)*
    - `type`, `recipientEmail`, `subject`, `status` (`queued` | `sent` | `failed`), `attempts` (number), `lastError`, `targetType`, `targetId`, `sentAt`, `timestamps`.
15. **`nameIssues`** *(Names & Labels; rows are created by the server when an import or sighting uses a plant name no catalog entry has)*
    - `datasetRow`, `label`, `scientificName`, `question`, `status` (`open` | `decided`), `decision` (`option` `different_species` | `corrected_spelling` | `keep` | `cannot_decide`, `correctedName`, `reason` max 500, `link`, `reviewerId`, `at`). `cannot_decide` leaves the row `open`.

## 4. Exact Location & Public Submitter Anonymity Rules
- **Exact point required:** `Record`, `Sighting` and every acceptable `importBatches` row store a validated GeoJSON `Point` (`[lng, lat]`) indexed with `2dsphere`, exactly as given. A missing point is a `400` (or an `error` import row). Points obscured by the source are not exact and are refused.
- **Province from the point:** `provinceId` is derived from the province boundaries. A point outside Luzon, or a different province named by the form or file, is rejected (imports flag the row `closer` when only the name differs).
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
- `sessions`: `{ userId: 1, revokedAt: 1 }`, TTL on `expiresAt`
- `nameIssues`: `{ status: 1, datasetRow: 1 }`

## 6. Decisions
- Super Admin is a `super_admin` with `isOwner` (decision 10 in [PLAN-BE-00 §6](PLAN-BE-00.md)). `savedPlants` is server-side.
- Province boundaries: Natural Earth 10m admin-1, version 5.1.2 (public domain), the same source as the public map. `server/scripts/build-province-boundaries.js` rebuilds `server/data/luzon-provinces.geojson`.
- The drawn coastline is rough (town centres on the water sit up to about 1 km outside it), so a point within 2 km of a province belongs to it. The point itself is stored unchanged. Small islands missing from Natural Earth are refused.
- `records` also keep `returnedByRole`, which the BE-04 transitions need.

## 7. Acceptance Criteria & Verification
- `2dsphere` indexes exist and validate on `records`, `sightings`, and partial-filtered `releaseItems` (`itemType: 'record'`).
- `plants` and `sightings` store valid GridFS `ObjectId` references (`imageFileId`, `thumbFileId`) rather than local filesystem paths.
- Public `releaseItems` snapshot schema contains zero uploader/submitter/reviewer identity fields (`userId`, `submittedBy`, `email`, `displayName`).
- All new models export cleanly from `server/models/index.js`.
- The seed script creates only the owner and provinces; on an empty database every plant, record, source, sighting and release collection stays empty.
- A record or sighting without a valid `Point`, or outside Luzon, is rejected.
- Schema validation tests reject invalid roles, invalid statuses, out-of-range coordinates, duplicate emails, duplicate slugs, and multiple `isLive: true` releases.
