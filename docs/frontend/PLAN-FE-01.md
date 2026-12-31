# PLAN-FE-01 — Client-Side Security Hardening, Performance Optimization & Consistency

> - **Module:** `client/`, `public-site/`, `vercel.json`
> - **Suggested Branches:** see §7
> - **Status:** Proposed `2026-12-31`, not started. Based on the full client-side code audit (`docs/audits/CLIENT-CODE-AUDIT-2026-12-31_1015-PHT.md`, kept local/untracked).

## 1. Goal

Address all 18 findings from the full client-side audit (**7 Security**, **5 Optimization**, **6 Consistencies**) across `client/`, `public-site/`, and `vercel.json` without breaking the current Vercel prototype (`main`) or mixing in backend/mobile changes.

## 2. Track 1 — Security Hardening (Priority 1)

- **SEC-01 — Encode URL path parameters across API services:**
  - Add a small `seg(value)` helper (`encodeURIComponent(String(value))`) in `client/src/services/api.js` (or shared per service).
  - Apply `seg()` to all 39 unencoded interpolations across 9 service files (matching `imports.service.js` and `releases.service.js`):
    - `accounts.service.js` (lines 22, 25, 26, 27)
    - `gis.service.js` (lines 47, 69, 72, 74, 75, 79 — also switch `?plantId=${plantId}` to `URLSearchParams`)
    - `names.service.js` (line 14)
    - `notifications.service.js` (line 27)
    - `plants.service.js` (lines 144, 146, 147, 154, 156, 157)
    - `reviews.service.js` (line 25)
    - `sources.service.js` (lines 53, 54, 55, 56, 57)
    - `triage.service.js` (lines 18, 41, 49, 53)
    - `verification.service.js` (lines 70, 71, 91, 93, 126, 131, 148, 149, 150, 153)
- **SEC-02 — Validate external `href` schemes (`safeHref`):**
  - Add `client/src/utils/safeHref.js` returning the URL only when it starts with `https://`, `http://`, or (when `allowRelativeApi: true`) `/api/`, otherwise `null`.
  - Apply `safeHref()` to `NameListLive.jsx:94` (`item.decision.link`) and `AccountsLive.jsx:148` (`request.evidenceUrl`, also updating `rel="noreferrer"` to `rel="noopener noreferrer"`).
  - Add an equivalent `safeHref()` helper in `public-site/app/public-api.ts` using `/^https?:\/\//i` and apply it in `public-site/app/(explore)/plants/view/live-plant.tsx:60`.
- **SEC-05 — Resolve `npm audit` vulnerabilities:**
  - Run `npm audit fix --prefix client` (resolves `cross-spawn` critical + `minimatch` moderate dev dependencies).
  - Run `npm audit fix --prefix public-site` (resolves `js-yaml` high + `minimatch` moderate dev dependencies).
  - Verify lockfiles and re-run all tests, lint, typecheck, and build checks.
- **SEC-06 — Cross-tab sign-out synchronization:**
  - Add an optional `storage` event listener in `client/src/services/auth.service.js` (injected via `subscribeStorage` or `window` so Node unit tests stay pure) that clears the in-memory access token and ends the session when `geoflora:signed-in` is removed in another tab.
- **SEC-07 — Client-side upload pre-validation:**
  - Add a small shared validator matching server limits from `server/config/index.js`:
    - Plant images & Verifier supporting documents: **5 MB** (`mediaMaxBytes`).
    - Excel/CSV imports: **10 MB** (`importMaxBytes`).
  - Check `file.size` and allowed MIME type / extension before constructing `FormData` in `ImportLive.jsx`, `VerifierProfileLive.jsx`, and `PlantEditorLive.jsx` / `editorParts.jsx`.
- **Safe non-CSP headers (default in Track 1, confirm §8 #3):**
  - Add `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` to `vercel.json`. Hold strict `Content-Security-Policy` for Track 4 so the live prototype is not disrupted.

## 3. Track 2 — Performance Optimization & Bundle Hygiene (Priority 2)

- **OPT-01 — Route-level code splitting (`React.lazy`):**
  - Convert static page imports in `client/src/App.jsx` to `React.lazy()` + `<Suspense>` grouped by workspace (Admin, Verifier, Plant Editor, GIS/Import, Publishing, Accounts, Prototype).
  - Goal: eliminate Vite's >500 kB chunk warning on the current **765.22 kB** (`213.55 kB` gzip) single bundle and defer `luzon-map.svg` (155.36 kB) and `luzon-provinces.json` (107.09 kB) to map/GIS routes.
- **OPT-02 — Debounced & cancellable live searches:**
  - Pass an `AbortSignal` from `client/src/utils/useLoad.js` into `api.request(path, { signal })` so superseded requests are aborted on cleanup.
  - Add `useDebouncedValue(value, 250)` and wire it into all 12 live search inputs (matching `public-site/app/use-public.ts`): `AccountsLive`, `GisWorkspaceLive`, `ImportLive`, `ReviewQueueLive`, `SourcePickerLive`, `SharedTextsLive`, `SourcesLibraryLive`, `VerifierHistoryLive`, `VerifierHomeLive`, `VerifierReferenceLive`, `VerifierSightingsLive`, and `CatalogLive`.
- **OPT-03 — Remove unused heavy dependencies:**
  - Uninstall `@turf/turf` (0 imports) and `react-map-gl` (0 imports) from `client/package.json`.
  - Keep replacing MUI `Dialog` / `@emotion/*` as a separate optional future item so this plan stays low-risk.
- **OPT-04 — Remove unused/duplicate assets & dead files:**
  - Delete 5 unused assets in `client/src/assets/`: `hero.png`, `react.svg`, `vite.svg`, `verifier/verifier-chevron.svg`, `verifier/verifier-info.svg`.
  - Deduplicate `client/src/assets/verifier/verifier-mark.png` (identical SHA-256 hash) by importing `client/src/assets/staff/editor-official-white-mark.png`.
  - Delete dead `client/src/App.css` (0 references) and `client/src/theme.js` (0 imports).
- **OPT-05 — WebGL cleanup check (`public-site`):**
  - Inspect `public-site/app/scan-engine.ts` and ensure `WebGLRenderer`, textures, and geometries are disposed on unmount so navigating between `/` and `/scan` does not leak GPU contexts.

## 4. Track 3 — Consistencies & Bug Fixes (Priority 3)

- **CON-03 — Duplicate error message in `ImportLive.jsx` & `PublishingLive.jsx`:**
  - Fix `why()` (`ImportLive.jsx:32`, `PublishingLive.jsx:23`) so `details[0].message` is not displayed twice alongside `errorText(error)`.
- **CON-02 — Pagination indexing consistency:**
  - Change `SharedTextsLive.jsx` from 0-based `setPage(0)` to 1-based `setPage(1)` (`(page - 1) * pageSize`) to match every other live screen.
- **CON-05 — Confirmation UX & leftover scaffolds:**
  - Replace `window.confirm` in `PlantEditor.jsx:239` with the shared dialog pattern (or defer if prototype screens are retired in Track 4).
  - Verify whether `PageHeader.jsx` and `ProtectedRoute.jsx` are still referenced; remove them if unused.
- **CON-06 — Public API error envelope (`public-site`):**
  - Update `getPublic()` in `public-site/app/public-api.ts` to parse `{ error: { code, message } }` when available, falling back to `The server answered ${response.status}.`.
- **CON-04 — Role terminology alignment:**
  - Confirm whether the owner `super_admin` keeps the `"Super Admin"` screen label (`access.js:35`, `AccountsLive.jsx`, `StaffAccess.jsx`) while non-owner `super_admin` shows `"Admin"` and `admin` shows `"Verifier"` (§8 #2).

## 5. Track 4 — Pre-Production Release Gate (Held Until Backend Hosting)

- **SEC-03 (Strict CSP):** Add a `Content-Security-Policy` header (including `frame-ancestors 'none'`) to `vercel.json` once final API and font origins are locked in.
- **SEC-04 (Fail-closed `apiMode`):** Invert `apiMode` in `client/src/services/index.js` to fail closed (or strip preview mode at build time) and remove hardcoded demo credentials (`ExampleOnly27`, `harry@example.test`, `bruce@example.test`).
- **CON-01 (Retire prototype screens):** Remove the 34 prototype/mock `.jsx` files once the live backend is hosted and `dev` is promoted to `main`.

## 6. Verification & Test-First Matrix

Every test below is written first and seen to fail before its implementation code:

| # | Behaviour | Test / Check |
| :---: | --- | --- |
| 1 | `safeHref` blocks `javascript:`, `data:`, malformed URLs; allows `http:`, `https:`, and `/api/` when opted in | New unit tests in `client/tests/safeHref.test.js` & `public-site` tests |
| 2 | All 9 updated services encode IDs containing `/`, `?`, `#`, spaces via `encodeURIComponent()` | Updated unit tests in `client/tests/*.test.js` |
| 3 | Signing out in one tab clears session state in another tab on `storage` event | New unit test in `client/tests/auth.test.js` |
| 4 | Upload validator rejects oversized files (>5 MB media, >10 MB import) and wrong MIME/extension | New unit test in `client/tests/upload.test.js` |
| 5 | `useLoad` passes `AbortSignal` and cancels superseded requests on cleanup | New unit test in `client/tests/useLoad.test.js` |
| 6 | `why()` does not duplicate `details[0].message` | Unit test covering single and multi-detail `ApiError` |
| 7 | `getPublic` parses `{ error: { code, message } }` with HTTP status fallback | Test in `public-site/tests/` |
| 8 | Client service contract stays aligned with Express routes | `server/tests/rules/client-contract.test.js` |
| 9 | Full web & audit pass | `npm test --prefix client`, `npm run lint --prefix client -- --max-warnings=0`, `npm run lint --prefix public-site -- --max-warnings=0`, `npm run typecheck --prefix public-site`, `npm run build:web` (no >500 kB warning), `npm run check:web -- --require-dist`, `npm audit --prefix client`, `npm audit --prefix public-site`, `npm run check:pr` |

## 7. Execution Order & Suggested Branches

- **Option A (default):** Execute Tracks 1–3 in **one combined PR** on branch `feat/web/fe-hardening-and-optimization` targeting `dev`. Hold Track 4 for the pre-production release PR.
- **Option B:** Three sequential PRs:
  1. `fix/web/security-hardening` (Track 1)
  2. `perf/web/bundle-and-search-optimization` (Track 2)
  3. `refactor/web/fe-consistencies` (Track 3)

## 8. Questions for Kyle

| # | Question | Default if unanswered |
| :---: | --- | --- |
| 1 | Execute Tracks 1–3 in **one combined PR** or **three sequential PRs**? | One combined PR (Track 4 held until backend hosting) |
| 2 | Keep `"Super Admin"` as the on-screen label for the owner account (distinct from regular `"Admin"`)? | Yes |
| 3 | Add safe non-CSP headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) to `vercel.json` in Track 1, or hold all `vercel.json` headers for Track 4? | Add safe non-CSP headers in Track 1; hold strict CSP for Track 4 |
