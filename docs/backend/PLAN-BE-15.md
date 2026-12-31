# PLAN-BE-15 — Zero-Skip Automated Verification, Optimization & Consistency Gates

> - **Module:** CI (`.github/workflows/`), `.githooks/`, `scripts/`, `client/`, `public-site/`, `server/tests/rules/`, `INSTRUCTIONS.md`
> - **Suggested Branches:** see §8
> - **Status:** Proposed `2026-12-31`, not started. Based on the full E2E & verification audit (`docs/audits/FULL-E2E-AND-VERIFICATION-AUDIT-2026-12-31_1145-PHT.md`, kept local/untracked) and updated to enforce **zero-skip, blocking** gates across verification, optimization, and consistency.

## 1. Goal — Zero-Skip Policy

Developers should **never** be able to skip verification, optimization, or consistency rules — not even in a hurry or with `git commit --no-verify`.

- **Local layer (fast feedback):** `.githooks/` catches mistakes before a commit or push even leaves the machine.
- **Server layer (cannot be bypassed):** **Every** check is re-enforced as a **blocking** GitHub Actions gate paired with required branch-protection rules on `dev` (and `main` at release). Soft warnings that people can ignore are upgraded to **hard failures**.
- Also fixes **E2E-01** (unstyled sign-in pages after `React.lazy()` code splitting) first.

## 2. Track 0 — Immediate E2E Regression Fix (`E2E-01`)

- **E2E-01 — Load `staff.css` & fonts on entry:**
  - Move `./components/staff.css` and the `@fontsource/manrope` + `@fontsource/poppins` imports into `client/src/main.jsx` (or import them in `StaffAccess.jsx`) so `/admin/access/sign-in` and `/verification/access/sign-in` render fully styled when visited directly under `React.lazy()` code splitting.
  - Follow-up UI polish items (**E2E-02** mobile tables, **E2E-03** public mobile navbar collision, **E2E-04** 2-line table cell spacing, **E2E-05** copy/shell drift) stay cleanly queued for a separate UI PR (confirm §9 #4).

## 3. Track 1 — Zero-Skip CI, Blocking Guardrails & Local Hooks (`V1`–`V6`)

- **V1 — Run `public-site` tests in CI (blocking):**
  - Add `npm test --prefix public-site` to the `build-and-lint` job in `.github/workflows/web-validation.yml`.
- **V2 — Audit all 3 workspaces (`server/`, `client/`, `public-site/`):**
  - Expand `dependency-audit` to run `npm audit --omit=dev --audit-level=high` across `server/`, `client/`, and `public-site/` (**blocking** on `critical`; confirm `high` in §9 #3).
- **V3 — Hard-blocking `scripts/ci-guardrails.mjs` (no ignorable warnings):**
  - **Missing tests = FAIL:** Any change to `server/` (non-test `.js`), `client/src/` (`.js`/`.jsx`), or `public-site/app/` (`.ts`/`.tsx`) with no test change in that workspace **fails CI**. *(Pure `.css`/`.md`/asset-only changes exempt.)*
  - **Missing `LOG.md` entry = FAIL:** Any PR touching code (`server/`, `client/`, `public-site/`, `scripts/`, `.github/`) without updating `LOG.md` **fails CI**.
  - **Incomplete PR template / unchecked checklist = FAIL:** Empty `## How is it tested?` body or any unchecked `- [ ]` box in `## Checklist` **fails CI**.
  - **Forbidden files & secret content scan = FAIL:** Block `docs/audits/**`, `.local-test/**`, `.env*`, and private keys, **and** scan added diff lines for `mongodb+srv://`, `BEGIN (RSA|OPENSSH|EC|PRIVATE) KEY`, `ghp_`, `AIza`, and `sk-`.
  - **Zero AI attribution = FAIL:** Reject AI co-author trailers and `Generated with` footers in commit subjects, commit bodies, PR descriptions, and added `LOG.md` lines.
- **V4 — Unified root check scripts & `scripts/*.mjs` strict lint:**
  - Add `check:web:all` (client + public-site lint, tests, typecheck, `build:web`, `check:web -- --require-dist`) and `check:all` (`check:pr` + `check:web:all` + `check:backend`) to root `package.json`.
  - Lint `scripts/*.mjs` in CI with strict zero-warning checking (`eslint --max-warnings=0`).
- **V5 — Post-merge & manual CI triggers:**
  - Add `push: branches: [dev]` and `workflow_dispatch:` to `.github/workflows/web-validation.yml` so back-to-back merges into `dev` are always verified.
- **V6 — Mandatory local Git hooks (`.githooks/` via root `prepare` script):**
  - `pre-commit`: blocks forbidden files, conflict markers, and runs ESLint on staged JS/JSX/TS/TSX files.
  - `commit-msg`: enforces Conventional Commits and blocks AI attribution before the commit is even created.
  - `pre-push`: runs `npm run check:pr` plus fast `client` and `public-site` tests.
  - *Anti-bypass guarantee:* Local hooks exist for speed only; GitHub Actions re-runs every check so `--no-verify` still cannot merge into `dev` or `main`.

## 4. Track 2 — Mandatory Optimization, Consistency & Security Rule Gates (`V7`–`V11`)

- **V7 — Hard Optimization Rules (blocking CI failures):**
  - **Bundle-size budget (`verify-web-integrity.mjs --require-dist`):** Largest JS chunk **≤ 350 kB** uncompressed (today: 292.73 kB) and largest CSS chunk **≤ 30 kB**. Exceeding the budget **fails CI**.
  - **Mandatory route code splitting (`client/tests/rules.test.js`):** Every page component in `client/src/App.jsx` **must** use `React.lazy()`. Static page imports **fail CI**.
  - **Zero unused dependencies:** Automated check ensuring every package listed in `client/package.json` and `public-site/package.json` `dependencies` is actually imported in source. Unused packages **fail CI**.
  - **Zero unused/duplicate assets & image size cap:** Automated check failing on unreferenced files in `client/src/assets/`, duplicate SHA-256 asset hashes, or new static images **> 500 kB**.
  - **Mandatory search debouncing:** Every `*Live.jsx` file containing `type="search"` **must** use `useDebouncedValue`.
- **V8 — Hard Consistency & Security Rules (`client/tests/rules.test.js` + strict ESLint):**
  - Enforce ESLint `--max-warnings=0` with `no-console: "error"` and `no-alert: "error"` in `client/src/` (live screens) and `public-site/app/`.
  - Fail automatically on:
    - Any `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval(`, or `new Function` in `client/src/`
    - Any `target="_blank"` missing `rel="noopener noreferrer"`
    - Any unguarded external `href={...}` bypassing `safeHref()` in `*Live.jsx`
    - Any unencoded `${id}` / `${plantId}` path interpolation in `client/src/services/*.service.js`
    - Any `localStorage` / `sessionStorage` call in `*Live.jsx` or `services/` (except the `geoflora:signed-in` flag in `auth.service.js`)
    - Any 0-based `useState(0)` pagination in `*Live.jsx`
    - Any raw `error.message` display in `*Live.jsx` instead of `errorText()` / `errorLines()`
    - `StaffAccess.jsx` losing access to `staff.css` (permanently guards **E2E-01**)
  - Assert `vercel.json` retains `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`.
- **V9 — Mandatory Coverage Floors Across All 3 Workspaces:**
  - `server/`: retain Jest `98 / 96 / 99 / 98%` floor.
  - `client/`: add Node 22 `--experimental-test-coverage` floor on `client/src/{services,utils}/` (measured first, floored just below baseline).
  - `public-site/`: add Node 22 `--experimental-test-coverage` floor on `public-site/app/{atlas-data,public-api}.ts`.
- **V10 — Deepen `server/tests/rules/client-contract.test.js`:**
  - Add spot checks for key query parameter names and paginated `{ data, meta: { total } }` envelopes.
- **V11 — Update `INSTRUCTIONS.md` & contributor docs:**
  - Document every blocking rule, hook setup, and optimization budget so developers and agents know the bar upfront.

## 5. Track 3 — Mandatory Headless Browser E2E Smoke Suite (`V12`–`V13`)

- **V12 — Static `dist-web/` Playwright smoke test (`e2e-smoke`, required CI check):**
  - Add `@playwright/test` as a dev dependency (runs in GitHub Actions so small laptops stay fast; runnable locally on demand via `npm run test:e2e`).
  - Boots `node scripts/preview-web.mjs` and visits key public, Admin, Super Admin, and Verifier routes at `1440×900` and `390×844`, failing CI on:
    - Any console error or uncaught page error
    - Any failed chunk/asset request (HTTP 4xx/5xx)
    - Any broken visible `<img>` element
    - Any page-level horizontal overflow
    - Missing computed styles on `/admin/access/sign-in` and `/verification/access/sign-in` (guards **E2E-01**)
- **V13 — Live full-stack Playwright E2E smoke test (GitHub Actions):**
  - Spins up MongoDB + Express API + built web app, signs in with a seeded account, loads `/catalog` and `/admin/review`, and confirms real API data renders cleanly.

## 6. Track 4 — GitHub Ruleset Lock-Down (`V14`)

- **Lock `dev` ruleset (`dev-2`, Kyle in GitHub Settings):**
  - Require pull request before merging; block direct push and force-push.
  - Require **all** core checks: `repo-guardrails`, `build-and-lint`, `server-tests`, and `e2e-smoke` (+ `dependency-audit` if strict mode chosen in §9 #3).
  - Require conversation resolution before merging.
- **Lock `main` at next release (`PLAN-BE-12` C8):**
  - Add `main` to `web-validation.yml` `pull_request.branches`.
  - Allow `dev` → `main` release PRs in `scripts/ci-guardrails.mjs`.
  - Apply the same required-check ruleset to `main`.

## 7. Checks Matrix (Every Gate Must Be Seen To Fail First)

| # | Gate | How to prove it blocks |
| :---: | --- | --- |
| 1 | `E2E-01` fix | Visit `/admin/access/sign-in` directly; verify styled card + non-overlapping `Show password` |
| 2 | `V1` `public-site` tests in CI | Temporarily break an assertion in `public-site/tests/public-api.test.mjs`; verify `build-and-lint` fails |
| 3 | `V2` multi-workspace audit | Confirm `dependency-audit` checks `server/`, `client/`, and `public-site/` and fails on high/critical |
| 4 | `V3` hard-blocking guardrails | Stage fake `docs/audits/test.md`, fake `ghp_` token, PR missing `LOG.md`, and code PR missing tests; verify each **fails** `check:pr` |
| 5 | `V6` local Git hooks | Try committing a forbidden file, bad commit subject, or AI trailer; verify hook blocks before commit |
| 6 | `V7` optimization gates | Add a fake static page import, unused dependency, or lower JS budget to 100 kB; verify CI **fails** |
| 7 | `V8` consistency/security rules | Add `target="_blank"` without `noopener`, `useState(0)`, or `console.log` in `*Live.jsx`; verify rule test & ESLint **fail** |
| 8 | `V9` coverage floors | Confirm `test:coverage` passes above floor on `server/`, `client/`, and `public-site/` and fails when dropped |
| 9 | `V12` Playwright `e2e-smoke` | Temporarily remove `staff.css` or break a lazy route; verify `e2e-smoke` turns red |

## 8. Execution Order & Suggested Branches

1. `fix/web/signin-styles-after-lazy` — Track 0 (**E2E-01** immediate fix).
2. `chore/ci/zero-skip-guardrails-and-hooks` — Track 1 (**V1**–**V6**).
3. `test/web/mandatory-rules-and-budgets` — Track 2 (**V7**–**V11**).
4. `test/web/playwright-e2e-smoke` — Track 3 (**V12**–**V13**).
5. `chore/ci/checks-on-main` — Track 4 (**V14**, at next release to `main`).

## 9. Questions for Kyle (Strict Defaults Set)

| # | Question | Strict Default if Unanswered |
| :---: | --- | --- |
| 1 | May `@playwright/test` be added as a dev dependency for required `e2e-smoke` CI checks (Track 3)? | **Yes** (runs in CI; local run optional) |
| 2 | Confirm missing tests (code PRs) and missing `LOG.md` updates should **BLOCK** merges instead of warning (`V3`)? | **Block** |
| 3 | Make `dependency-audit` **block** merges on `critical` and `high` runtime advisories across all 3 workspaces (`V2`)? | **Block on critical & high** |
| 4 | Fix **E2E-01** right away in Track 0, and queue **E2E-02**–**E2E-05** (mobile tables/navbar/copy) in a separate UI polish PR? | **Yes** |
