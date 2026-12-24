# PLAN-BE-08 — Data Import Pipeline (Excel & Occurrence Fetch)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-08`
> - **Dependencies:** [PLAN-BE-02](PLAN-BE-02.md), [PLAN-BE-04](PLAN-BE-04.md), [PLAN-BE-06](PLAN-BE-06.md)
> - **Suggested Branch:** `feat/backend/import-pipeline`
> - **Status:** Implemented (see §8 and §9)

---

## 1. Scope & Goals
Implement the two staged imports the GIS screens already offer, both writing to `importBatches` before anything reaches `records`:

1. **Excel bulk import** (`/admin/gis/import/excel`): upload a spreadsheet, validate rows, import the valid ones.
2. **Import occurrence data** (`/admin/gis/import`): choose plants and GBIF and/or iNaturalist, run, then accept or reject rows. This needs a server-side fetch from both services (decision 14 in [PLAN-BE-00 §6](PLAN-BE-00.md)). If it is not approved, GBIF and iNaturalist exports go through the Excel path and the screen stays unwired.

Both paths require an exact point on every row (`provinceId` is derived from it), strip observer and collector details, detect duplicates and leave the decision to the Admin. Only Luzon rows are kept.

## 2. Import Lifecycle
```text
  Excel upload (.xlsx / .csv)          Run import (plants + GBIF / iNaturalist)
              │                                        │
              ▼                                        ▼
        Parse and map columns                 Fetch occurrence data
              └───────────────────┬────────────────────┘
                                  ▼
       Validate, require exact point, derive provinceId, strip observer PII
                                  ▼
       Flag each row: ready | duplicate | closer | error
                                  ▼
       Save to importBatches (status: 'staged')        ← nothing in records yet
                                  ▼
       Admin accepts or rejects rows
          ├── accept → create a record from the row
          └── reject → keep the row as rejected, write nothing
                                  ▼
       Batch is 'closed' when no row is pending
```

| Path | Record status on accept | Why |
| --- | --- | --- |
| Excel | `draft` | The screen says valid rows are imported as drafts and returns to the GIS workspace. |
| Occurrence fetch | `in_admin_review` | The screen says accepted records appear in the GIS Review Queue. |

## 3. Technical Design (`server/services/import.service.js`)
- **Accepted files:** `.xlsx` (what the screen offers) and `.csv`, through `multer.memoryStorage()`, capped at `10 MB` and `5,000` rows. No temporary files.
- **Column profiles:**
  - **GeoFlora template (the columns on screen):** `Plant`, `Province`, `Municipality`, `Source type`, `Source`, `Year`, `Confidence`, plus required `Latitude` and `Longitude`. Optional `Barangay`.
  - **GBIF export:** `species` / `scientificName`, `stateProvince`, `locality`, `decimalLatitude`, `decimalLongitude`, `year`, `datasetKey`, `license`, `coordinateUncertaintyInMeters`.
  - **iNaturalist export:** `scientific_name`, `place_state_name`, `place_guess`, `latitude`, `longitude`, `observed_on`, `license`, `id`, `coordinates_obscured`, `positional_accuracy`.
- **Occurrence fetch:** a small client per service behind one interface, called only when an Admin runs an import. Filter to the Philippines and the selected plants' scientific names and synonyms, then keep Luzon provinces. Set a timeout, cap the rows per run, send a generic client name, and report a partial failure per source instead of failing the whole run. Tests use recorded responses, never the live services.
- **Attribution:** keep `datasetKey`, dataset title, dataset URL and `license` on each row. The public map shows them.
- **Name matching:** rows match a catalog plant by scientific name, `scientificSynonyms[]` or common names, all stored on the plant and edited in the portal. No mapping is written into code. A synonym match is flagged `closer`; no match is an `error` and creates a `nameIssues` row.
- **Exact points only:** a row with no coordinates, or with coordinates the source obscured or kept private, is an `error`. Keep `coordinateUncertaintyM` when the source gives it.
- **Province resolution:** derive the province from the point using the boundary data. If the row names a different province, flag it `closer`.
- **Coordinates:** reject out-of-range values as row errors; flag points outside the Philippine bounding box as `closer`.
- **PII:** drop `recordedBy`, `user_login`, emails and similar before anything is saved.
- **Duplicates:** `dedupeKey` from plant, province, municipality (or rounded coordinate cell), source type and year, checked against `records` and earlier rows in the batch.
- **Flags:** `ready` (valid), `duplicate` (possible duplicate), `closer` (valid but uncertain match or location), `error` (cannot be accepted; shown as "Needs attention" with a reason, such as "Plant not found in catalog").
- **Verification:** accepted records get `verificationFlag: 'unverified'` and still pass Admin and Verifier review and publishing (`BE-04`, `BE-05`).

## 4. Processes & Operations
- **No silent promotion:** only rows the Admin accepts become records. `POST /imports/:id/accept` and `/reject` take `{ rowIds: [] }`.
- **Rejection is final** for the row, matching the screen.
- **Audit trail:** `IMPORT_STAGED`, `IMPORT_ACCEPTED` (with count) and `IMPORT_REJECTED` (with count).

## 5. Security & Edge Cases
- Reject `.xlsm` and oversized files (`400` / `413`).
- Neutralise cells starting with `=`, `+`, `-` or `@` before they are displayed in exports.
- Unknown plants or provinces are row errors, never a failed upload.
- Accepting an `error` row, or a row already decided, returns `409 CONFLICT`.

## 6. Open Decisions
- None. Decision 14 (on-demand fetch) was approved on `2026-12-24`; the province boundaries came with BE-02.

## 7. Acceptance Criteria & Verification
- Staging a sample file or a recorded fetch adds rows to `importBatches` and **zero** documents to `records`.
- A row without exact coordinates, or for an unknown plant, is an `error`.
- Accepted rows keep `provinceId`, `location` and dataset attribution, with no observer names or emails.
- Excel rows become `draft` records; occurrence rows become `in_admin_review` records.
- Rejecting rows writes no records; deciding the same row twice returns `409`.

## 8. As Built: spreadsheet import
**Routes** (Admin with write access)
- `POST /api/portal/admin/imports/excel` takes `multipart/form-data` with the file in `file`, and returns the staged batch.
- `GET /imports/:id`, and `POST /imports/:id/accept` or `/reject` with `{ rowIds }`. Each returns the whole batch with `counts`.

**Files**
- `.xlsx` (first sheet) or `.csv` in UTF-8, up to 10 MB, 5,000 rows and 100 MB unpacked. Macro files are refused.
- The kind is recognised from the headings: the GeoFlora template, a GBIF download (tab or comma separated) or an iNaturalist export. An iNaturalist `.csv` keeps a link to each observation, which credits the observer without storing their name.

**Rows**
- `error` rows carry a `reason` and cannot be accepted. A point outside Luzon is an error, not a warning; no separate Philippine bounding box is checked.
- Template rows need `Source` or `Source type`. A `Source type` of `GBIF` or `iNaturalist` sets the record's source type; anything else is `Excel`.
- A name two plants share is an error. A name no plant has raises one question for the Verifier.
- `duplicate` compares plant, province, town (or the point, to about 100 m), source type and year with the map and with earlier rows.
- Accepted rows become `draft` records, all or none.

**Not built:** a list of earlier batches, so the screen must keep the id of the one it staged. Cells starting like formulas are stored as written; the CSV export already neutralises them.

## 9. As Built: occurrence fetch
**Route** (Admin with write access): `POST /api/portal/admin/imports/occurrences` with `{ plantIds, sources }`, 1–100 plants and `GBIF` and/or `iNaturalist`. It returns a batch like the spreadsheet one, with a `report`; accept and reject are the same routes.

**What is asked**
- Each plant's scientific name and synonyms, without the author. Plants with neither are listed in `report.noScientificName`.
- GBIF: only an exact species-level match, so an unknown name never searches its genus. Cultivated and fossil specimens are left out.
- iNaturalist: research-grade observations only, at about one request a second.
- Only the box around the Luzon provinces, then only points inside a province. The client is named `plant-occurrence-import/1.0`.

**Rows**
- Kept: point, uncertainty, year, place text, dataset key, title, URL and licence. Observer names are not stored; an iNaturalist row links to the observation, which credits its observer.
- An observation GBIF repeats from iNaturalist appears once, and is found again as a duplicate in later runs.
- Accepted rows become `in_admin_review` records. They have no confidence level, and some have no year: the Admin sets both before sending a record to the Verifier.

**Limits**
- A run stops asking after about 90 seconds; plants not reached are listed in `notChecked`.
- Up to 600 rows a name and 5,000 a run; `more` says rows were left behind.
- A service that fails is listed in `failed` and the rest continues. If nothing answers, the route returns `502` and stages nothing.
- GBIF dataset titles come from a second GBIF service. When it is down, rows are kept without a title and counted in `untitled`.
