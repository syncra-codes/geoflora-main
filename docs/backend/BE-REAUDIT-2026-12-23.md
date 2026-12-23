# Backend Plan Re-audit — Frontend Treated as Complete

> - **Date:** 2026-12-23 PHT
> - **Audited:** `dev` at `6fb6f5d` — `docs/backend/`, `client/`, `public-site/`, `server/`, `PROJECT-SPECS.md`
> - **Method:** Code and document reading only. No server or database was run.
> - **Premise:** The frontend is complete. The backend plans must fit the screens as built.

## 1. Verdict

`BE-01` can start now. The plans needed corrections before `BE-02` onward: several screens had no contract, and some plan rules could not work with what the screens send. The corrections are written into `PLAN-BE-00` to `PLAN-BE-11`. Nine questions need a decision; each has a working default so the plans read complete, and each is listed with the module it blocks.

## 2. Decisions Needed

Numbers match the register in [PLAN-BE-00 §6](PLAN-BE-00.md). None of the defaults is approved yet.

| # | Conflict | Evidence | Working default | Confirm before |
| :---: | --- | --- | --- | --- |
| 10 | The UI has three staff tiers (Super Admin, Admin, Verifier). The plans have two. | `pages/super-admin/AdminOversight.jsx`, `components/StaffAccess.jsx` | Keep `super_admin` (Admin) and `admin` (Verifier). Add `users.isOwner` for Super Admin. | BE-02 |
| 11 | Records require a map point, but no screen captures latitude or longitude. | GIS record dialog in `GisWorkspace.jsx`, Excel columns in `OccurrenceImport.jsx` | `province` required, `location` optional. Store a point when the source provides one. | BE-02 |
| 12 | The plans publish exact coordinates. `PROJECT-SPECS.md` §4 requires coordinate masking on public endpoints, and the public site shows province counts only. | `PROJECT-SPECS.md`, `public-site/app/luzon-map.tsx` | Ship province counts first. Hold `/api/public/map/pins` until confirmed. | BE-05 |
| 13 | The public site states 40 species (PhilMedic). The backend and CV plans use 10 PITAHC herbs. | `public-site/app/information.ts`, `landing-content.ts` | Seed the 10 as core. The data model takes any number. | BE-01 seed |
| 14 | "Import occurrence data" queries GBIF and iNaturalist by plant. The plans excluded live API calls. | `OccurrenceImport.jsx` | Fetch on demand when the Admin runs an import. No background polling. | BE-08 |
| 15 | Sighting tiers: it is undecided whether unverified (Tier 1) sightings are ever public, and when Tier 2 appears. The triage screen also sends an approval to GIS review instead of to the Verifier's Sightings queue. | `VerifierSightings.jsx`, `ReviewFollowup.jsx` | Nothing unverified is public. Tier 2 appears at the next release. Triage hands off to Verifier Sightings. | BE-04 |
| 16 | Names & Labels reviews "dataset rows". No plan says where those rows come from. | `VerifierNames.jsx` | Seed them from a reviewed list committed with the seed script. | BE-02 |
| 17 | Decision 7 (client-side fetch with `output: "export"`) cannot serve a newly published plant: `/plants/[plant]` has `dynamicParams = false`. | `public-site/app/(explore)/plants/[plant]/page.tsx` | Add one client-rendered `/plants/view?plant=<slug>` page. | BE-11 F5 |
| 18 | The last Verifier decision can be undone for 10 seconds. It is undecided where that window is enforced. | `VerifierWorkflow.jsx`, `VerifierSightings.jsx`, `VerifierNames.jsx` | Server-side undo endpoint. Follow-on effects wait until the window closes. | BE-04 |

## 3. Plan Defects Fixed (no decision needed)

| Defect | Effect if built as written | Fixed in |
| --- | --- | --- |
| Publishing snapshotted only selected `approved` items. | Every already published item would vanish from the next release. | BE-05 |
| Releases and plant images called the media service, which was ordered ninth. | BE-05 and BE-06 could not be completed in order. | BE-00 build order, BE-09 |
| Temporary passwords were never logged, while Stage A email is console capture only. | Invited staff could not sign in locally. | BE-09 |
| `paused` was an account status. The "paused" screen is a too-many-attempts message. | Wrong screen and an unused status. | BE-02, BE-03, BE-06 |
| "Sign out other sessions" had no session storage. | It could only sign out every device, including the current one. | BE-02, BE-03 |
| Mobile never returned a rejection reason. The Verifier screen says the submitter can read it. | Submitters would not learn why. | BE-07 |
| A resubmitted entry returned to Admin review. The screen sends it to the Verifier. | Wrong queue. | BE-04 |
| `server.js` loads `.env` after `config/index.js` has already read it. | Values in `.env` are ignored. | BE-01 |

## 4. Screen Behaviour With No Contract Before This Audit

| Area | Added |
| --- | --- |
| Plant editor | Brief summary, local names, season, nine care fields, cautions, whole-plant toxicity, completeness |
| Sources and templates | Usage list, geographic-only sources, optional URL, template parts and severity |
| GIS | Municipality, barangay, confidence note, free-text source, removal at next publish, dataset and license for the public map |
| Imports | Per-row accept and reject, `ready` / `duplicate` / `closer` flags |
| Review and publish | Admin review queue, changes since the live release, suggested version, dashboard attention items |
| Verifier | Names & Labels, Reference, Review History with CSV export, changed-section markers, duplicate candidates, verified sighting counts, decision undo |
| Accounts | Sessions list, session expiry times, profession and affiliation, evidence file, return-with-note |

## 5. Screens That Do Not Cover a Backend Capability

These are not backend blockers. They are listed so nobody expects the integration to surface them.

- No list of incoming sightings for Admin triage. There is one sample triage screen.
- No screen where the Admin applies a Verifier's name decision.
- No latitude or longitude input anywhere (decision 11).
- No control that marks a source `checked`.
- The GIS record dialog offers 4 provinces. Wiring must load all 39 from the API.
- `GisReview.jsx`, `VerifierWorkflow.jsx` and the import screen still say coordinates are not stored or shown.

## 6. Differences From `PROJECT-SPECS.md`

Recorded for the capstone write-up; the plans follow the newer decisions.

- The proposal names MobileNetV3. The CV specification fixes MobileNetV4.
- The proposal mentions abundance heatmaps and TOTP two-factor sign-in. Neither has a screen; both stay out of v1.
- Coordinate masking is open (decision 12).
