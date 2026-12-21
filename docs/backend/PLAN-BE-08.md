# PLAN-BE-08 — Data Import Pipeline (Excel, GBIF & iNaturalist Staging)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-08`
> - **Dependencies:** [PLAN-BE-02](PLAN-BE-02.md), [PLAN-BE-04](PLAN-BE-04.md), [PLAN-BE-06](PLAN-BE-06.md)
> - **Suggested Branch:** `feat/backend/import-pipeline`
> - **Status:** Planned

---

## 1. Scope & Goals
Implement the safe, staged Excel bulk-import pipeline for occurrence data exported from **GBIF** and **iNaturalist** (primary sources) into `importBatches`. Enforce strict validation, **validated GeoJSON `Point` coordinate persistence alongside derived `provinceId`**, **observer/collector PII stripping** on public-bound fields, duplicate detection, and Admin review before any staged row becomes a `Record`. Live external GBIF/iNaturalist API calls are **skipped** in v1.

## 2. Import Lifecycle & Staging Process
```text
  Upload Excel (.xlsx / .csv)
            │
            ▼
  Parse & Map Columns (GBIF / iNaturalist / generic template)
            │
            ▼
  Validate fields + GeoJSON Point `[lng, lat]` + derive provinceId + strip observer PII
            │
            ▼
  Flag duplicates against existing `records` + within-batch duplicates
            │
            ▼
  Save to `importBatches` (status: 'staged')   ← NEVER writes to `records` yet
            │
            ▼
  Admin Review (`approve` / `reject` batch)
     ├── Reject  → mark batch `rejected`, keep audit log, 0 records written
     └── Approve → promote valid non-skipped rows to `records` (`verificationFlag: 'unverified'`, `status: 'in_admin_review'`)
```

## 3. Technical Design (`server/services/import.service.js`)
- **Accepted formats:** `.xlsx` and `.csv` uploaded via `multer.memoryStorage()` (strict size cap e.g. `10 MB`, max row cap e.g. `5,000` rows per batch — zero leftover temp files on disk).
- **Column normalization profiles:**
  - **GBIF export columns:** e.g. `species` / `scientificName`, `stateProvince`, `locality`, `decimalLatitude`, `decimalLongitude`, `year`, `datasetKey` / `institutionCode`.
  - **iNaturalist export columns:** e.g. `scientific_name`, `place_state_name`, `place_guess`, `latitude`, `longitude`, `observed_on`, `id`.
  - **GeoFlora template:** explicit columns matching `Plant`, `Latitude`, `Longitude`, `Province`, `NamedPlace`, `Year`, `Source`, `Confidence`.
- **Botanical synonym mapping (PITAHC 10 core herbs):** Map common GBIF/iNaturalist taxonomic synonyms to the canonical `plants.scientificName` so valid rows are not dropped during import:
  - *Cassia alata* → *Senna alata* (`akapulko`)
  - *Combretum indicum* → *Quisqualis indica* (`niyog-niyogan`)
  - *Ehretia microphylla* → *Carmona retusa* (`tsaang-gubat`)
  - *Mentha × villosa* / *Mentha arvensis* → *Mentha cordifolia* (`yerba-buena`) *(flag for Admin confirmation when uncertain)*
- **Coordinate validation, province resolution & PII stripping:**
  1. Parse `decimalLatitude`/`decimalLongitude` (GBIF) or `latitude`/`longitude` (iNaturalist) into GeoJSON `Point` (`[lng, lat]`). Reject out-of-range values (`lat` outside `[-90, 90]`, `lng` outside `[-180, 180]`) as row errors; flag points outside the Philippine bounding box as warnings for Admin review.
  2. Match `stateProvince` / `province` string against `provinces.name` and `provinces.aliases[]` (case-insensitive normalized), or derive `provinceId` from the point when boundary data is loaded *(flag for manual province selection if missing)*.
  3. **Persist both validated `location` (`Point`) and `provinceId`** in `stagedRows` and promoted `records`. **Strip personal observer/collector usernames and emails** (`recordedBy`, `user_login`, emails) so only structured dataset/source citations carry forward.
- **Duplicate detection:** Compute `dedupeKey` from `(plantId, rounded coordinate cell or provinceId, sourceType, observationYear)` and warn on matches inside `records` or earlier rows in the same batch.
- **Verification flag:** Promoted records enter with `verificationFlag: 'unverified'` (and `status: 'in_admin_review'`), so they still pass through Admin/Verifier review and release publishing (`BE-04`, `BE-05`).

## 4. Processes & Operations
- **No silent partial promotion:** Admin inspects batch summary (`totalRows`, `validRows`, `warningRows`, `errorRows`), chooses whether to skip flagged duplicates, then triggers explicit approval.
- **Memory upload hygiene:** Parse directly from `req.file.buffer`; if disk temp storage is ever substituted for much larger files later, delete temp files inside a `finally` block regardless of parse success/failure.
- **Audit trail:** Record `IMPORT_STAGED`, `IMPORT_APPROVED` (with promoted count), and `IMPORT_REJECTED` events in `auditLogs`.

## 5. Security & Edge Cases
- Reject macro-enabled Excel formats (`.xlsm`) and oversized files (`400` / `413`).
- Sanitize cell values before exporting/rendering later to prevent CSV/spreadsheet formula injection (`=`, `+`, `-`, `@` prefixes handled safely on display/export).
- Handle unmapped scientific names or unrecognized provinces as row-level validation errors without crashing the entire upload.
- Prevent approving an already `approved` or `rejected` batch (`409 CONFLICT`).

## 6. Open Decisions
- Whether offline Philippine province boundary GeoJSON will be committed under `server/data/` for automatic lat/lng-to-province derivation or whether imports rely on province name matching first.

## 7. Acceptance Criteria & Verification
- Uploading a sample GBIF/iNaturalist spreadsheet stages rows in `importBatches` with **zero** documents added to `records`.
- Inspecting saved `importBatches` and promoted `records` confirms validated GeoJSON `Point` coordinates (`[lng, lat]`) and `provinceId` are preserved while personal observer/collector usernames and emails are omitted.
- Out-of-range coordinates fail row validation; points outside the Philippine bounding box produce row-level warnings.
- Duplicate rows are clearly flagged as warnings in the staged preview.
- Rejecting a batch writes zero records; approving a batch promotes only valid rows with `verificationFlag: 'unverified'` and writes an `auditLogs` entry.
- Re-approving the same batch returns `409`.
