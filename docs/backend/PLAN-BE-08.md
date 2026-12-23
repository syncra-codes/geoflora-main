# PLAN-BE-08 — Data Import Pipeline (Excel & Occurrence Fetch)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-08`
> - **Dependencies:** [PLAN-BE-02](PLAN-BE-02.md), [PLAN-BE-04](PLAN-BE-04.md), [PLAN-BE-06](PLAN-BE-06.md)
> - **Suggested Branch:** `feat/backend/import-pipeline`
> - **Status:** Planned

---

## 1. Scope & Goals
Implement the two staged imports the GIS screens already offer, both writing to `importBatches` before anything reaches `records`:

1. **Excel bulk import** (`/admin/gis/import/excel`): upload a spreadsheet, validate rows, import the valid ones.
2. **Import occurrence data** (`/admin/gis/import`): choose plants and GBIF and/or iNaturalist, run, then accept or reject rows. This needs a server-side fetch from both services (decision 14 in [PLAN-BE-00 §6](PLAN-BE-00.md)). If it is not approved, GBIF and iNaturalist exports go through the Excel path and the screen stays unwired.

Both paths require `provinceId`, keep a GeoJSON `Point` only when the source has one (decision 11), strip observer and collector details, detect duplicates and leave the decision to the Admin. Only Luzon rows are kept.

## 2. Import Lifecycle
```text
  Excel upload (.xlsx / .csv)          Run import (plants + GBIF / iNaturalist)
              │                                        │
              ▼                                        ▼
        Parse and map columns                 Fetch occurrence data
              └───────────────────┬────────────────────┘
                                  ▼
       Validate, resolve provinceId, keep point if present, strip observer PII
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
  - **GeoFlora template (the columns on screen):** `Plant`, `Province`, `Municipality`, `Source type`, `Source`, `Year`, `Confidence`. Optional `Barangay`, `Latitude`, `Longitude`.
  - **GBIF export:** `species` / `scientificName`, `stateProvince`, `locality`, `decimalLatitude`, `decimalLongitude`, `year`, `datasetKey`, `license`.
  - **iNaturalist export:** `scientific_name`, `place_state_name`, `place_guess`, `latitude`, `longitude`, `observed_on`, `license`, `id`.
- **Occurrence fetch:** a small client per service behind one interface, called only when an Admin runs an import. Filter to the Philippines and the selected plants' scientific names and synonyms, then keep Luzon provinces. Set a timeout, cap the rows per run, send a generic client name, and report a partial failure per source instead of failing the whole run. Tests use recorded responses, never the live services.
- **Attribution:** keep `datasetKey`, dataset title, dataset URL and `license` on each row. The public map shows them.
- **Botanical synonym mapping (PITAHC core herbs):**
  - *Cassia alata* → *Senna alata* (`akapulko`)
  - *Combretum indicum* → *Quisqualis indica* (`niyog-niyogan`)
  - *Ehretia microphylla* → *Carmona retusa* (`tsaang-gubat`)
  - *Mentha × villosa* / *Mentha arvensis* → *Mentha cordifolia* (`yerba-buena`), flagged `closer`
- **Province resolution:** match the province text against `provinces.name` and `provinces.aliases[]`. If there is no match and the row has a point, derive the province from boundary data when it is loaded; otherwise the row is an `error`.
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
- Decisions 11 (coordinates) and 14 (on-demand fetch) in [PLAN-BE-00 §6](PLAN-BE-00.md).
- Whether province boundary GeoJSON is committed under `server/data/` or imports rely on name matching first.

## 7. Acceptance Criteria & Verification
- Staging a sample file or a recorded fetch adds rows to `importBatches` and **zero** documents to `records`.
- A row without coordinates but with a known province is accepted; an unknown plant or province is an `error`.
- Accepted rows keep `provinceId`, any `location` and dataset attribution, with no observer names or emails.
- Excel rows become `draft` records; occurrence rows become `in_admin_review` records.
- Rejecting rows writes no records; deciding the same row twice returns `409`.
