# PLAN-BE-08 — Data Import Pipeline (Excel, GBIF & iNaturalist Staging)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-08`
> - **Dependencies:** [PLAN-BE-02](PLAN-BE-02.md), [PLAN-BE-04](PLAN-BE-04.md), [PLAN-BE-06](PLAN-BE-06.md)
> - **Suggested Branch:** `feat/backend/import-pipeline`
> - **Status:** Planned

---

## 1. Scope & Goals
Implement the safe, staged Excel bulk-import pipeline for occurrence data exported from **GBIF** and **iNaturalist** (primary sources) into `importBatches`. Enforce strict validation, **coordinate-to-province resolution with immediate coordinate discard**, duplicate detection, and Admin review before any staged row becomes a `Record`. Live external GBIF/iNaturalist API calls are **skipped** in v1.

## 2. Import Lifecycle & Staging Process
```text
  Upload Excel (.xlsx / .csv)
            │
            ▼
  Parse & Map Columns (GBIF / iNaturalist / generic template)
            │
            ▼
  Validate row fields + Resolve provinceId (discard lat/lng immediately)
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
- **Accepted formats:** `.xlsx` and `.csv` uploaded via `multer` (memory or temp dir, strict size limit, e.g., 10 MB, max row cap e.g., 5,000 rows per batch).
- **Column normalization profiles:**
  - **GBIF export columns:** e.g. `species` / `scientificName`, `stateProvince`, `locality`, `decimalLatitude`, `decimalLongitude`, `year`, `datasetKey` / `institutionCode`.
  - **iNaturalist export columns:** e.g. `scientific_name`, `place_state_name`, `place_guess`, `latitude`, `longitude`, `observed_on`, `id`.
  - **GeoFlora template:** explicit columns matching `Plant`, `Province`, `NamedPlace`, `Year`, `Source`, `Confidence`.
- **Province resolution & discard:**
  1. First match `stateProvince` / `province` string against `provinces.name` and `provinces.aliases[]` (case-insensitive normalized).
  2. If missing and transient `lat`/`lng` columns are present, run server-side point-in-province lookup *(or flag row for manual province selection if polygon lookup data is not loaded yet)*.
  3. **Immediately delete/discard `lat`/`lng` before saving `stagedRows` to MongoDB.** Neither `importBatches` nor `records` stores raw coordinates.
- **Duplicate detection:** Compute `dedupeKey` from `(plantId, provinceId, normalizedNamedPlace, sourceType, observationYear)` and warn on matches inside `records` or earlier rows in the same batch.
- **Verification flag:** Promoted records enter with `verificationFlag: 'unverified'` (and `status: 'in_admin_review'`), so they still pass through Admin/Verifier review and release publishing (`BE-04`, `BE-05`).

## 4. Processes & Operations
- **No silent partial promotion:** Admin inspects batch summary (`totalRows`, `validRows`, `warningRows`, `errorRows`), chooses whether to skip flagged duplicates, then triggers explicit approval.
- **Temp file cleanup:** Always remove uploaded spreadsheet temp files in a `finally` block regardless of parse success/failure.
- **Audit trail:** Record `IMPORT_STAGED`, `IMPORT_APPROVED` (with promoted count), and `IMPORT_REJECTED` events in `auditLogs`.

## 5. Security & Edge Cases
- Reject macro-enabled Excel formats (`.xlsm`) and oversized files (`400` / `413`).
- Sanitize cell values before exporting/rendering later to prevent CSV/spreadsheet formula injection (`=`, `+`, `-`, `@` prefixes handled safely on display/export).
- Handle unmapped scientific names or unrecognized provinces as row-level validation errors without crashing the entire upload.
- Prevent approving an already `approved` or `rejected` batch (`409 CONFLICT`).

## 6. Open Decisions
- Whether offline Philippine province boundary GeoJSON will be committed under `server/data/` for transient lat/lng-to-province resolution or whether imports rely on province name matching first.

## 7. Acceptance Criteria & Verification
- Uploading a sample GBIF/iNaturalist spreadsheet stages rows in `importBatches` with **zero** documents added to `records`.
- Inspecting saved `importBatches` documents confirms **zero** `latitude`/`longitude`/`coordinates` fields exist.
- Duplicate rows are clearly flagged as warnings in the staged preview.
- Rejecting a batch writes zero records; approving a batch promotes only valid rows with `verificationFlag: 'unverified'` and writes an `auditLogs` entry.
- Re-approving the same batch returns `409`.
