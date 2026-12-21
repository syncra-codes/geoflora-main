# PLAN-BE-02 — Data Model & Province-Only Geospatial Rules

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-02`
> - **Dependencies:** [PLAN-BE-01](PLAN-BE-01.md)
> - **Suggested Branch:** `feat/backend/data-models`
> - **Status:** Planned

---

## 1. Scope & Goals
Define all Mongoose schemas, references, validation constraints, and indexes for GeoFlora's MongoDB database. Enforce the **province-only geospatial privacy rule** by removing coordinate and pin storage from the legacy `Flora` and `Submission` models.

## 2. Current State vs Target Changes
| Existing Model | Current Problem | Target Replacement |
| --- | --- | --- |
| `server/models/User.js` | Enum `['User', 'Conservationist', 'Admin']`; lacks status, display name, password-change flag | Updated `User` model with `['super_admin', 'admin', 'mobile_user']`, status, token version, and account metadata |
| `server/models/Flora.js` | Stores GeoJSON `Point` + `2dsphere` index; mixes catalog data with occurrence location | Split into `Plant` (catalog entry), `Record` (province-only occurrence), `Source`, and `Release` / `ReleaseItem` snapshots |
| `server/models/Submission.js` | Stores GeoJSON `Point` + `2dsphere` index; uses simple `pending/verified/rejected` | Replace with province-only `Sighting` model tied to canonical workflow states (`BE-04`) |

## 3. Target Collections & Key Fields

1. **`users`**
   - `email` (unique, lowercased, trimmed), `passwordHash`, `displayName` (immutable for `super_admin` self-edits), `role` (`super_admin` | `admin` | `mobile_user`), `accessLevel` (`read_write` | `read_only` for Verifier preview parity), `status` (`invited` | `active` | `paused` | `disabled`), `mustChangePassword` (boolean), `tokenVersion` (for invalidating refresh sessions), `lastLoginAt`, `timestamps`.
   - Credential change requests (Verifier → Admin) stored either as embedded history or dedicated `credentialRequests` sub-collection (keep minimal).
2. **`plants`**
   - `slug` (unique), `englishName`, `tagalogName`, `scientificName`, `family`, `description`, `habitat`, `partsUsed[]`, `growingAndCare`, `reportedUses`, `preparationNotes`, `isToxic` (boolean), `toxicParts[]`, `toxicWarningText`, `imagePath`, `sourceLinks[]` (section key + `sourceId` + locator/page), `status` (canonical workflow enum), `assignedVerifierId`, `versionNote`, `timestamps`.
   - **Rule:** When `isToxic === true`, `preparationNotes` must be blank/blocked from display and a toxic warning + safety citation are required before review submission.
3. **`sources`**
   - `title`, `author`, `year` (number), `type` (`Journal article` | `Dataset` | `Bulletin` | `Book` | `Other`), `urlOrRef`, `checkStatus` (`unchecked` | `checked` | `problem_found`), `problemNote`, `createdBy`, `timestamps`.
4. **`provinces`**
   - `code` (unique standard code), `name` (unique), `islandGroup` (`Luzon` | `Visayas` | `Mindanao`), optional `aliases[]` for robust import matching, optional boundary reference for server-side import lookup (never returned as raw user pins).
5. **`records`** *(province-level occurrences)*
   - `plantId` (ref `Plant`), `provinceId` (ref `Province`, required), `namedPlace` (optional text label like barangay/city name — **no coordinates**), `sourceId` (ref `Source`), `sourceType` (`GBIF` | `iNaturalist` | `Excel` | `Manual` | `Sighting`), `observationYear` (number), `confidence` (`low` | `medium` | `high`), `verificationFlag` (`verified` | `unverified`), `status` (workflow enum), `importBatchId` (optional ref), `dedupeKey` (hash of plant + province + namedPlace + source + year), `timestamps`.
6. **`sightings`** *(mobile crowd submissions)*
   - `userId` (ref `User`, required), `reportedPlantName`, `matchedPlantId` (optional ref `Plant`), `provinceId` (ref `Province`, required), `namedPlace` (optional text), `imagePath` (EXIF-stripped), `submitterNote`, `status` (workflow enum), `rejectionReason`, `promotedRecordId` (optional ref `Record`), `timestamps`.
7. **`reviews` & `comments`**
   - `reviews`: `targetType` (`plant` | `record` | `sighting`), `targetId`, `reviewerId`, `reviewerRole`, `decision` (`approved` | `changes_requested` | `rejected` | `flagged`), `checklist` (4 boolean checks), `reason`, `createdAt`.
   - `comments`: `targetType`, `targetId`, `authorId`, `authorRole`, `body` (max 500 chars), `createdAt`.
8. **`releases` & `releaseItems`**
   - `releases`: `version` (unique SemVer `x.y.z`), `changelog`, `publishedBy`, `publishedAt`, `isLive` (boolean — **unique partial index where `isLive: true`** so at most one release is live), `rolledBackFrom` (optional version ref).
   - `releaseItems`: `releaseId`, `itemType` (`plant` | `record` | `source` | `setting`), `sourceEntityId`, `snapshot` (immutable frozen JSON copy used by Public & Mobile APIs).
9. **`importBatches`** *(staging)*
   - `sourceLabel`, `fileName`, `uploadedBy`, `status` (`staged` | `reviewed` | `approved` | `rejected`), `totalRows`, `validRows`, `warningRows`, `errorRows`, `stagedRows[]` (or separate `importBatchRows` if batches grow large), `timestamps`.
10. **`auditLogs`** *(append-only)*
    - `actorId`, `actorName` (snapshot at event time), `actorRole`, `action`, `targetType`, `targetId`, `summary`, `metadata` (sanitized JSON diff — never passwords/tokens), `createdAt`.
11. **`appSettings`**
    - `key` (unique, e.g. `toxic_warning_default`, `non_consumption_notice`), `title`, `body`, `type` (`toxicity` | `preparation` | `general`), `appliesTo[]`, `severity`, `updatedBy`, `timestamps`.
12. **`savedPlants`** **`(open)`**
    - Optional collection `{ userId, plantId, createdAt }` with unique compound index `{ userId: 1, plantId: 1 }` if saved plants are synced on the server rather than stored solely on the phone.

## 4. Province-Only Geospatial Invariant
- **Zero stored coordinates:** `Plant`, `Record`, `Sighting`, and `ReleaseItem` schemas must **not** define `latitude`, `longitude`, `coordinates`, or GeoJSON `Point` fields.
- **Discard on ingest:** When an Excel row or sighting payload contains coordinates to determine the province, the service resolves `provinceId` in memory and immediately strips/discards the coordinates before calling Mongoose `.create()` / `.save()`.
- **Map responses:** Public and mobile maps aggregate counts per `provinceId` only — never pinpoint locations.

## 5. Recommended Indexes
- `users`: `{ email: 1 }` (unique), `{ role: 1, status: 1 }`
- `plants`: `{ slug: 1 }` (unique), `{ status: 1, updatedAt: -1 }`, text index on `englishName`, `tagalogName`, `scientificName`
- `records`: `{ plantId: 1, provinceId: 1, status: 1 }`, `{ dedupeKey: 1 }`
- `sightings`: `{ status: 1, createdAt: -1 }`, `{ userId: 1, createdAt: -1 }`
- `releases`: `{ version: 1 }` (unique), partial unique `{ isLive: 1 }` where `isLive: true`
- `releaseItems`: `{ releaseId: 1, itemType: 1 }`, `{ releaseId: 1, sourceEntityId: 1 }`
- `auditLogs`: `{ createdAt: -1 }`, `{ targetType: 1, targetId: 1, createdAt: -1 }`

## 6. Open Decisions
- **`(open)` Saved plants storage:** Server-side `savedPlants` collection vs phone-only local storage (`BE-07`).

## 7. Acceptance Criteria & Verification
- Zero `2dsphere` or GeoJSON coordinate fields remain anywhere in `server/models/`.
- All new models export cleanly from `server/models/index.js`.
- Seed script (`BE-01`) populates valid documents passing all Mongoose schema validators.
- Schema validation tests reject invalid roles, invalid statuses, duplicate emails, duplicate slugs, and multiple `isLive: true` releases.
