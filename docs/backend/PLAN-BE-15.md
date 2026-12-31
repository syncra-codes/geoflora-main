# PLAN-BE-15 — Automated Verification, E2E Smoke Checks & Regression Fix

> - **Module:** CI (`.github/workflows/`), `scripts/`, `client/`, `public-site/`, `server/tests/rules/`
> - **Suggested Branches:** see §6
> - **Status:** Proposed `2026-12-31`, not started. Based on the full E2E & verification audit (`docs/audits/FULL-E2E-AND-VERIFICATION-AUDIT-2026-12-31_1145-PHT.md`, kept local/untracked).

## 1. Goal

Close all 12 automated verification gaps (`V1`–`V12`) and fix the high-priority CSS regression caught by the live E2E audit (`E2E-01`: unstyled sign-in pages after `React.lazy()` code splitting), so every change to `server/`, `client/`, `public-site/`, or `scripts/` is automatically proven consistent and working before it reaches `dev` or `main`.

## 2. Track 0 — Immediate E2E Regression Fix (Do First)

- **E2E-01 — Load `staff.css` & fonts on entry (fix unstyled sign-in pages):**
  - Move `./components/staff.css` and the `@fontsource/manrope` + `@fontsource/poppins` imports into `client/src/main.jsx` (or import them in `StaffAccess.jsx`) so `/admin/access/sign-in` and `/verification/access/sign-in` render fully styled even when visited directly under `React.lazy()` code splitting.
  - Note: **E2E-02** (mobile `/catalog` & `/admin/gis` tables), **E2E-03** (public mobile navbar collision), **E2E-04** (2-line table cell spacing), and **E2E-05** (copy/shell polish) are tracked cleanly for follow-up UI PRs (confirm §7 #3).

## 3. Track 1 — CI & Guardrail Hardening (`V1`–`V5`, zero new heavy deps)

- **V1 — Run `public-site` tests in CI:** Add `npm test --prefix public-site` to the `build-and-lint` job in `.github/workflows/web-validation.yml`.
- **V2 — Audit `client/` and `public-site/` dependencies too:** Expand the non-required `dependency-audit` job to run `npm audit --omit=dev --audit-level=high` across `server/`, `client/`, and `public-site/`.
- **V3 — Harden `scripts/ci-guardrails.mjs`:**
  - Block committing `docs/audits/**` and `.local-test/**` in `FORBIDDEN_FILE_RULES`.
  - Scan added diff lines for obvious secret patterns (`mongodb+srv://`, `BEGIN (RSA|OPENSSH|EC|PRIVATE) KEY`, `ghp_`, `AIza`).
  - Catch `AI_FOOTER_RE` (`Generated with ...`) in commit message bodies, not only PR bodies.
  - Add non-blocking warnings when `client/src/` or `public-site/app/` changes with no test change, and when code changes without a `LOG.md` entry.
- **V4 — Root check scripts & `scripts/*.mjs` lint:**
  - Add `check:web:all` (runs client + public-site lint, tests, typecheck, `build:web`, `check:web -- --require-dist`) and `check:all` (`check:pr` + `check:web:all` + `check:backend`) to root `package.json`.
  - Lint `scripts/*.mjs` in CI (e.g. `node --check scripts/*.mjs` syntax gate or ESLint config).
- **V5 — Post-merge & manual CI triggers:**
  - Add `push: branches: [dev]` and `workflow_dispatch:` to `.github/workflows/web-validation.yml` so back-to-back merges into `dev` are always verified.

## 4. Track 2 — Client Rule Tests, Coverage Floor & Bundle Budget (`V6`–`V9`)

- **V6 — Client security & architecture rule test (`client/tests/rules.test.js`):**
  - Mirror `server/tests/rules/` with static checks that fail on:
    - Any `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval(`, or `new Function` in `client/src/`
    - Any `target="_blank"` missing `rel="noopener noreferrer"`
    - Any `localStorage`/`sessionStorage` call added inside `*Live.jsx` or `client/src/services/` (except the `geoflora:signed-in` flag in `auth.service.js`)
    - Unencoded `${id}` / `${plantId}` interpolations in `client/src/services/*.service.js`
    - `StaffAccess.jsx` losing access to `staff.css` (guards against **E2E-01** regressing)
- **V7 — Bundle-size budget & `vercel.json` security headers in `verify-web-integrity.mjs`:**
  - Fail `verify-web-integrity.mjs --require-dist` if the largest `dist-web/assets/*.js` chunk exceeds **350 kB** (today: 292.73 kB).
  - Assert `vercel.json` still includes `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`.
- **V8 — Client coverage floor on core helpers:**
  - Add `test:coverage` script using Node 22's built-in `--experimental-test-coverage` scoped to `client/src/services/` and `client/src/utils/`, measured first and floored slightly below baseline.
- **V9 — Deepen `client-contract.test.js`:**
  - Extend `server/tests/rules/client-contract.test.js` with spot checks validating key query parameter names and paginated `{ data, meta: { total } }` envelopes.

## 5. Track 3 — Automated Headless Browser E2E Smoke Suite (`V10`–`V11`)

- **V10 — Static `dist-web/` Playwright smoke test (CI job + optional local run):**
  - Add `@playwright/test` as a dev dependency (runs in GitHub Actions so Kyle's 2-core laptop stays fast; runnable locally on demand via `npm run test:e2e`).
  - Boots `node scripts/preview-web.mjs` and visits key public, Admin, Super Admin, and Verifier routes at `1440×900` and `390×844`, asserting:
    - 0 console errors & 0 uncaught page errors
    - 0 failed chunk/asset requests (HTTP 4xx/5xx)
    - 0 broken visible `<img>` elements
    - 0 page-level horizontal overflow
    - Sign-in page actually has computed styles loaded (guards **E2E-01**)
- **V11 — Live full-stack E2E smoke test (GitHub Actions):**
  - Spins up MongoDB + Express API + built web app, signs in with a seeded account, loads `/catalog` and `/admin/review`, and confirms real API data renders cleanly.

## 6. Track 4 — Release Protection (`V12`, carries forward `PLAN-BE-12` C1 & C8)

- **C1 (Kyle, GitHub setting):** Add `server-tests` to required checks on `dev-2` ruleset (`OPEN-ITEMS-KYLE.md` **A1**).
- **C8 (release PR to `main`):** Add `main` to `web-validation.yml` `pull_request.branches` and allow branch `dev` → `main` release PRs in `scripts/ci-guardrails.mjs`.

## 7. Checks Matrix (Every Check Must Be Seen To Fail First)

| # | Check | How to prove it fails |
| :---: | --- | --- |
| 1 | `E2E-01` fix | Visit `/admin/access/sign-in` directly and verify styled card + non-overlapping `Show password` |
| 2 | `V1` `public-site` tests in CI | Temporarily break an assertion in `public-site/tests/public-api.test.mjs`, verify `build-and-lint` turns red |
| 3 | `V2` multi-workspace audit | Verify `dependency-audit` logs audit results for all 3 workspaces (`server`, `client`, `public-site`) |
| 4 | `V3` guardrails | Test staging a fake `docs/audits/test.md` and a fake `ghp_` token string in diff, verify `check:pr` rejects both |
| 5 | `V6` client rule tests | Temporarily add `target="_blank"` without `noopener`, verify `client/tests/rules.test.js` fails |
| 6 | `V7` bundle budget + headers | Lower budget to 100 kB temporarily (and remove a header), verify `check:web -- --require-dist` fails |
| 7 | `V8` client coverage floor | Verify `npm run test:coverage --prefix client` passes above floor and fails below it |
| 8 | `V10` Playwright smoke | Temporarily break a lazy route import or remove `staff.css`, verify Playwright catches it |

## 8. Execution Order & Branches

1. `fix/web/signin-styles-after-lazy` — Track 0 (**E2E-01** immediate fix).
2. `chore/ci/guardrails-and-web-checks` — Track 1 (**V1**–**V5**).
3. `test/web/client-rules-and-budget` — Track 2 (**V6**–**V9**).
4. `test/web/playwright-e2e-smoke` — Track 3 (**V10**–**V11**).
5. `chore/ci/checks-on-main` — Track 4 (**V12**, at next release to `main`).

## 9. Questions for Kyle

| # | Question | Default if unanswered |
| :---: | --- | --- |
| 1 | May `@playwright/test` be added as a dev dependency for automated browser E2E smoke tests in CI (Track 3)? | Yes (runs in CI; local run optional) |
| 2 | Should missing tests on `client/`/`public-site/` changes and missing `LOG.md` updates **warn** or **block** (V3)? | Warn (matching `PLAN-BE-12 §8`) |
| 3 | Fix **E2E-01** (unstyled sign-in) right away in Track 0, and queue **E2E-02**–**E2E-05** (mobile tables/navbar/copy) in a separate UI polish PR? | Yes |
