# PLAN-BE-14 — Hybrid Repository Cleanup & Polish

> - **Module:** `server/` and `client/`
> - **Suggested Branches:** see §5
> - **Status:** Proposed `2026-12-31`, not started. Pairs with `PLAN-BE-13` (PR #83).

## 1. Goal

Clean up all remaining non-production code, UI, and polish gaps in this repository in one coordinated hybrid pass alongside `PLAN-BE-13` (PR #83), without mixing in production hosting, mobile app work, or capstone paper edits.

## 2. What Is Included (3 Tracks)

### Track 1 — Preview Copy & Legacy Scaffold Cleanup (web only)

- **Outdated coordinate copy (`M3`):** Replace the stale "no precise coordinates are stored" text in `client/src/pages/admin-workflow/GisReview.jsx` (line 51) and `client/src/pages/verifier/VerifierWorkflow.jsx` (line 211) with accurate wording that exact coordinates are stored and published while uploader identity stays hidden.
- **Unused legacy scaffolds (`PLAN-BE-11 §4.7`):** Delete unrouted legacy files (`client/src/components/AppShell.jsx`, `client/src/pages/AdminPanel.jsx`, `client/src/pages/MapView.jsx`, `client/src/pages/VerificationQueue.jsx`) and remove their re-exports from `client/src/components/index.js` and `client/src/pages/index.js`.
- **Docs cleanup:** Remove the duplicate `tests/` line under `server/` in `CODEMAP.md`.

### Track 2 — Plant Editor Completeness (hybrid server + web)

- **Server (`server/routes/portal/plants.routes.js`, `server/services/plant.service.js`):**
  - Add `DELETE /api/portal/admin/plants/:id/image`.
  - Uses `saveEdit` so an `approved` or `published` plant returns to `draft` for re-review; refuses `in_verifier_review` (`409`) and `read_only` accounts (`403`).
  - Clears `imageFileId`, `thumbFileId`, `imageCredit`, and `imageLicense`.
  - Discards the old GridFS files best-effort — if a published release still references them (`FILE_IN_RELEASE`), leave them intact so rollback keeps working.
  - Writes an immutable audit log entry.
- **Web (`client/src/pages/plant-editor/PlantEditorLive.jsx`, `client/src/services/plants.service.js`):**
  - Add a **Scientific synonyms** (`scientificSynonyms`, `D4`) comma-separated input under Basic Information (already supported by the server).
  - Add a **Remove picture** button with confirmation under Basic Information, wired to `DELETE /api/portal/admin/plants/:id/image`.
  - Add a **Post comment** box in Review Notes, wired to the existing `POST /api/portal/admin/plants/:id/comments`.
  - Add `removeImage(id)` and `comment(id, body)` to `plants.service.js` and list both in `server/tests/rules/client-contract.test.js`.

### Track 3 — Admin Workflow Convenience (hybrid server + web)

- **Server (`server/routes/portal/imports.routes.js`, `server/services/import.service.js`):**
  - Add `GET /api/portal/admin/imports` returning a paged summary list of `ImportBatch` documents (newest first: `id`, `origin`, `sourceLabel`, `fileName`, `status`, `counts`, `createdAt`).
  - Omit the full `rows[]` array from list responses so pages stay small and fast.
- **Web (`client/src/pages/admin-workflow/ImportLive.jsx`, `client/src/services/imports.service.js`, `client/src/pages/accounts/AccountsLive.jsx`):**
  - Add a **Recent imports** list on `ImportLive.jsx` wired to `imports.list(page)` so Admins can reopen staged or closed batches without relying on the URL.
  - Add a **Person (`actorId`) filter** dropdown on the Activity Log in `AccountsLive.jsx` (the server's `GET /api/portal/admin/audit-logs` already accepts `actorId`).
  - Register `imports.list` in `server/tests/rules/client-contract.test.js`.

## 3. Pairing With `PLAN-BE-13` (PR #83)

`PLAN-BE-13` covers the two missing operational actions:

- **M1:** Mark a source as checked (`feat/web/mark-source-checked`).
- **M2:** Apply a Verifier's name decision (`feat/backend/apply-name-decision` + `feat/web/apply-name-decision`).

Once both plans are approved, both can execute back-to-back in a single pass. Default recommendation (§7): keep them as **two clean sequential PRs** (PR 1: `PLAN-BE-13`, PR 2: `PLAN-BE-14`) so review and rollback stay straightforward while still finishing together.

## 4. Checks

Every test below is written first and seen to fail before its implementation code (per `PLAN-BE-12` / `INSTRUCTIONS.md`):

| # | Behaviour | Test / Check |
| :---: | --- | --- |
| 1 | `DELETE /api/portal/admin/plants/:id/image` clears image refs & credit/license, returns `approved`/`published` plants to `draft`, logs an audit entry | New smoke tests in `server/tests/smoke/portal-catalog.test.js` |
| 2 | Removing an image still referenced by a release succeeds on the plant without throwing `FILE_IN_RELEASE` and preserves the GridFS file | Smoke test checking the plant is updated while `findFile` still exists |
| 3 | Removing an image while `in_verifier_review` returns `409`; `read_only` Admin and Verifier get `403`; unauthenticated gets `401` | Smoke tests + automatic coverage in `server/tests/rules/route-access.test.js` |
| 4 | `GET /api/portal/admin/imports` returns newest-first paged batch summaries with `counts` and no `rows` array; refuses Verifier (`403`) and signed-out (`401`) | New smoke tests in `server/tests/smoke/portal-imports.test.js` + `route-access.test.js` |
| 5 | Every new client service method (`plants.removeImage`, `plants.comment`, `imports.list`) matches a real Express route | `server/tests/rules/client-contract.test.js` (fails before listing, then passes) |
| 6 | `scientificSynonyms` round-trips cleanly between editor draft and API body; `removeImage`, `comment`, `imports.list`, and `actorId` filter send expected requests | Client unit tests in `client/tests/plants.test.js`, `client/tests/imports.test.js`, and `client/tests/accounts.test.js` |
| 7 | No unused imports remain after removing the 4 legacy scaffold files | Strict lint, build, and `check:web` |
| 8 | Full automated & manual pass | `fnm exec --using=22 cmd /c npm run check:backend`, client & public-site lint (`--max-warnings=0`), `public-site` typecheck, `npm run build:web`, `npm run check:web`, `npm run check:pr`, and manual walkthrough via `npm run local` (including `PLAN-BE-10 §5` runbook) |

## 5. Execution Order & Branches

1. Kyle reviews & merges **PR #83** (`PLAN-BE-13`) and this plan PR (**`PLAN-BE-14`**), confirming §7 defaults.
2. Execute **`PLAN-BE-13`** (M1 Mark source checked + M2 Apply name decision).
3. Execute **`PLAN-BE-14`** on branch `feat/all/repo-cleanup-and-polish` (all 3 tracks above + tests + docs updates in `FRONTEND-GAPS.md`, `OPEN-ITEMS-KYLE.md`, `CODEMAP.md`, `LOG.md`).

## 6. Out of Scope (Not Included Here)

- Production hosting, secrets, SMTP provider, and database backups (`A3`, `A4`, `D4`, `S1`, `S3`, `S4`, `S5`).
- Real plant content entry (`A7`).
- GitHub ruleset setting for required `server-tests` (`A1`).
- Promoting `dev` → `main` and adding CI checks on `main` (`A2`, `BE-12 C8`).
- Home page `"40 species"` text and 2 illustrated plants (`M4`, waits on `P3`).
- Capstone paper edits (`P1`–`P6`) and placeholder website copy (`A8`).
- Mobile app integration, deferred mobile auth features, and MobileNetV4 model (`A5`, `A6`, `S2`).
- Admin 10-second Undo UI (`D2` covers Verifier undo).

## 7. Questions for Kyle

| # | Question | Default if unanswered |
| :---: | --- | --- |
| 1 | Execute `PLAN-BE-13` + `PLAN-BE-14` as **two sequential PRs** or **one combined hybrid PR**? | Two sequential PRs (done back-to-back in one pass) |
| 2 | Keep `M4` (home page `"40 species"` & 2 illustrated plants) out of this pass until `P3` is decided? | Yes |
| 3 | Delete the 4 unused legacy scaffold files (`AdminPanel.jsx`, `MapView.jsx`, `VerificationQueue.jsx`, `AppShell.jsx`)? | Yes |
