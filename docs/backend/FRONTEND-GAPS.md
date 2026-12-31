# Frontend Gaps — What the Web Screens Still Lack for the Backend

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Date:** `2026-12-23 PHT`
> - **Status:** Planning list, written before the screens were connected. [PLAN-BE-11](PLAN-BE-11.md) records what has been built since; section 5 gives the state of the public website.
> - **Scope:** `client/` and `public-site/` only. The mobile app is not in this repository.

The screens exist, but the backend plan now requires things they cannot do. Two rules cause most of the gaps:

1. **Exact location is required** on every record, sighting and import row.
2. **Plant data is dynamic.** No plant name, list or count is written into code. The database starts empty.

Wiring screens to existing endpoints is covered in [PLAN-BE-11](PLAN-BE-11.md). This file lists what has to be **added or changed on screen**.

---

## 1. Exact Location

| # | Gap | Where | Needed | Backend |
| :---: | --- | --- | --- | --- |
| L1 | The Add record and Edit record dialog has no coordinates | `client/src/pages/admin-workflow/GisWorkspace.jsx` (`RecordDialog`) | Required latitude and longitude, set by clicking a map or typing. Block Save draft and Submit without them | `records` (BE-02, BE-06) |
| L2 | The dialog offers 4 provinces written into the code | Same dialog | All Luzon provinces from the API, filled in from the chosen point | `provinces` (BE-06) |
| L3 | The GIS map is a static picture | `GisWorkspace.jsx` (`luzon-map.svg`) | A real map with a pin per record. No map library is installed yet | `records` (BE-06) |
| L4 | The Excel template has no coordinate columns | `admin-workflow/OccurrenceImport.jsx` | Add `Latitude` and `Longitude`, show each row's point, and explain rows refused for missing or hidden coordinates | BE-08 |
| L5 | Three screens say coordinates are not stored or shown | `GisReview.jsx`, `verifier/VerifierWorkflow.jsx`, `OccurrenceImport.jsx` | Done for `GisReview.jsx` and `VerifierWorkflow.jsx` (and API mode `ImportLive.jsx`) | BE-05 |
| L6 | Review screens show only a place name, and View on map is disabled | `GisReview.jsx`, `ReviewFollowup.jsx` (triage), `VerifierWorkflow.jsx` (record review), `verifier/VerifierSightings.jsx` | Show the point on a map with its coordinates, so reviewers can judge whether it is plausible | BE-06 |
| L7 | The public map only shades provinces from a static file | `public-site/app/luzon-map.tsx`, `app/(explore)/map/` | Exact pins from `/api/public/map/pins`, with no uploader identity | BE-05 |

---

## 2. Dynamic Plant Data

| # | Gap | Where | Needed | Backend |
| :---: | --- | --- | --- | --- |
| D1 | Only one plant can be edited or revised | `client/src/App.jsx` routes `/catalog/oleander/edit` and `/revise` | `/catalog/:id/edit` and `/catalog/:id/revise` | `plants` (BE-06) |
| D2 | The editor starts from a built-in Oleander draft, and keeps one new plant at a time | `plant-editor/PlantEditor.jsx`, `oleander.js` | Load any plant by id; start a new one blank; save any number of drafts | BE-06 |
| D3 | The catalog list is made of sample rows | `pages/Catalog.jsx` | List from the API | BE-06 |
| D4 | No field for other scientific names | Plant editor | Done in API mode (`PlantEditorLive.jsx`) | `plants.scientificSynonyms` (BE-02, BE-08) |
| D5 | Review, publishing and version history describe Oleander and Oregano | `admin-workflow/workflowState.js`, `Review.jsx`, `GisReview.jsx`, `Publishing.jsx` | Take the item, names and history from the API | BE-04, BE-05 |
| D6 | The GIS workspace knows two plants | `admin-workflow/gisWorkspaceData.js` | All catalog plants with their record counts | BE-06 |
| D7 | Verifier queues, names, reference, sightings and history are sample rows | `verifier/verifierData.js`, `verifierModulesData.js` | API lists | BE-06 |
| D8 | Sources, accounts, activity and dashboard numbers are sample data | `sources/library.js`, `accounts/accountsData.js`, `super-admin/oversightData.js`, `pages/Dashboard.jsx` | API data | BE-06 |
| D9 | Real empty states are needed everywhere, since a new database has no data | All lists and dashboards | Show the empty state when the API returns nothing, not only under `?preview=empty` | All |
| D10 | The public site has two plants written into the code | `public-site/app/landing-content.ts`, `app/(explore)/preview-data.ts` | Fetch plants from the API | BE-05 |
| D11 | Plant pages are built only for those two | `app/(explore)/plants/[plant]/page.tsx` (`dynamicParams = false`) | A client-rendered `/plants/view?plant=<slug>` page (decision 17) | BE-05 |
| D12 | "40 plant species" is fixed text | `landing-content.ts` (`supportedPlantCount`), `app/page.tsx`, `app/more-plants.tsx` | Count from the live release, or remove the number | BE-05 |

The scan demo (`public-site/app/scan-engine.ts`) is an illustration of the app, not catalog data. It stays as it is unless you want it changed.

---

## 3. Backend Capabilities With No Screen

| # | Capability | Needed | Backend |
| :---: | --- | --- | --- |
| S1 | Admin triage of incoming sightings | Done in API mode (BE-11 F3c): the Sightings tab of the Review Queue | BE-06 |
| S2 | A Verifier's name decision | Done in API mode: **Names** tab on the Review Queue + Apply dialog | BE-06 |
| S3 | Marking a source `checked` | Done in API mode: **Mark as checked** in Source details | BE-06 |

---

## 4. Public Website Pages

Noted by Kyle on `2026-12-24`: the extended pages are missing the independent catalog page, each plant's own page with a small preview of its distribution map, and the independent distribution map page. Checked against the code and the deployed site:

| # | Gap | Where | Needed | Backend |
| :---: | --- | --- | --- | --- |
| P1 | The independent catalog page cannot be reached from the home page. `/plants` exists, but the header's Catalog link and "Browse the catalog" scroll to a home page section | `public-site/app/header.tsx`, `page.tsx`, `catalog-preview.tsx` | Link to `/plants` | None |
| P2 | A plant's own page has no preview map, only a list of areas and a link to the map | `app/(explore)/plants/[plant]/page.tsx` | A small map of where that plant is recorded, opening the full map | `/api/public/map` (BE-05) |
| P3 | The independent distribution map page cannot be reached from the home page. `/map` exists, but the header's Map link and "Explore the map" scroll to a home page section | `header.tsx`, `page.tsx`, `landing-features.tsx` | Link to `/map` | None |

Only the two built-in plants have their own page today (D11).

---

## 5. Public Website Status

| # | State |
| :---: | --- |
| L7, D11 | Done in API mode (BE-11 F5) |
| P1, P3 | Done: the header and home page links open `/plants` and `/map` |
| P2 | Done: each plant page has a small map that opens the full one |
| D10 | `/plants`, `/plants/view` and `/map` read the API; the home page still shows its two illustrated plants |
| D12 | Not changed |

---

## 6. Suggested Order

1. **L1, L2, L4, L5** before any real record is entered, since a record cannot be saved without a point.
2. **D1–D3** with the catalog wiring (BE-11 phase F2).
3. **L3, L6, S1** with review and GIS wiring (phase F3).
4. **L7, D10–D12, P1–P3** with the public website (phase F5).
