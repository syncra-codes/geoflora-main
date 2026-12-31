# Repository Instructions

These instructions apply to all development work in this repository (both human contributors and coding agents).

## Documentation maintenance rules

1. **Keep `LOG.md` current (newest at the top).** Record every action made in this codebase, including file creation, edits, configuration changes, dependency changes, validation commands, and relevant outcomes. Always keep entries in strict **reverse-chronological order (newest first)** by adding new entries **directly under `## 📋 Changelog Entries`** — never above that heading and never appended at the bottom. Include the date, action, affected paths, and result.
2. **Keep `CODEMAP.md` current.** Update it whenever the repository structure, module responsibilities, routes, dependencies, or important data flows change. It is the maintained index for developers and agents, so describe the current codebase rather than planned work.
3. **Keep `README.md` accurate.** Update project setup, scripts, architecture, and usage information when those details change. Do not retain template or placeholder claims that are not implemented.
4. **Cross-reference documentation.** When a change affects the project overview or code structure, update all related documentation in the same change.

## Development rules

- Inspect the relevant existing files before editing.
- For staff frontend routes, render the working page immediately on refresh. Do not add a transient full-screen "Loading plant editor" or similar route placeholder when the page is available synchronously; reserve loading states for real asynchronous work.
- On long staff forms, keep the rail and breadcrumb visible during document scroll. Give each content section and each support card its own accessible disclosure button; do not collapse the entire support column at once. Bound independent side-column scrolling and draw a branded progress indicator instead of exposing the browser's default scrollbar. Keep the signed-in account separate from navigation at the bottom of the rail.
- Derive section completion labels and readiness checks from the current form values and linked evidence. Update them as the user edits; never use static checkmarks as a substitute for state. Display the Tagalog name in parentheses immediately after the English name when both are present. Keep the sticky breadcrumb visually distinct from the page surface with a clear edge and link treatment.
- For staff queues with mutually exclusive views, place the shared segmented view switch above the content panel. Keep labeled search, stage, and sort controls together inside the panel, align their control bottoms, and provide a clear reset that restores the default order. Filter and sort the displayed rows, including empty-state and result-count feedback.
- Check staff web screens at 1440 × 900, 1920 × 1080, 1600 × 900, and 1366 × 768, plus 768 px tablet and 390 px phone widths. Inspect a 75% zoom-out view on desktop for readable text, visible actions, wrapping, sticky navigation, and horizontal overflow. Keep body and supporting labels legible as the available width and height change; let long content scroll instead of clipping it.
- Prefer small, focused changes that preserve existing behavior.
- Follow the conventions already used by the project.
- Run the narrowest applicable validation command after code changes.
- Report validation results and any known limitations in `LOG.md`.

## Backend work

New work in `server/` is checked before it is coded ([PLAN-BE-12](docs/backend/PLAN-BE-12.md)):

1. The plan for the work has a **Checks** section: each behaviour in plain words, and the test that will show it.
2. The plan is reviewed before any code is written.
3. The test is written first and seen to fail.
4. The code is written until the test passes.
5. The pull request names those tests under **How is it tested?**

Before pushing, run `npm run check:backend` (server lint, then the server tests). The tests need a local MongoDB.

---

## Version Control & Workflow Rules (Syncra)

For the entirety of the GeoFlora capstone project (both Mobile and Web repositories), all contributors and agents must follow these rules:

1. **One module, one branch, one pull request:** Every assigned module must be built on a separate branch created from `dev`. Never work or commit directly on `main` or `dev`.
2. **Follow the existing code:** Before writing something new, inspect the codebase for a component or helper that already exists. If the project already has a UI pattern (e.g., a dropdown, notice, or segmented control), extract or reuse a shared component under `client/src/components/` rather than redeclaring it per page.
3. **Test before asking for review:** Verify in all three supported languages (once localization is active) and on both desktop and phone viewport sizes. Compare the implementation against the module requirements and confirm the UI matches the Figma design 1:1 and works locally before opening a PR.
4. **Protect secrets:** Never commit `.env` files, API keys, tokens, or personal planning `.md` files. If you create a personal planning `.md` file for a module, add it to `.gitignore` and exclude it from the PR.
5. **Ask early:** If you encounter any blockers requiring input from other team members, communicate early so subsequent sprints are not delayed.

## Branching

- `main` — Default release branch.
- `dev` — Integration and PR testing branch.
- `<type>/<platform>/<short-description>` — Module branches created from `dev` for each assigned task.
  - Examples: `feat/web/plant-category-section`, `fix/web/plant-category-section`, `docs/web/syncra-workflow-guide`

## Commit Messages

Start every commit message with a type prefix from the table below, followed by an optional scope and a clear summary of what the change does (and why, if useful). Someone reading the history should understand the change without opening the code.

| Type (branch and commit) | Use it when you |
| --- | --- |
| `feat` | Add a new page, section, component, or feature |
| `fix` | Fix a bug |
| `update` | Change existing text, metadata, or content |
| `style` | Change only the look (spacing, colors, layout) |
| `refactor` | Restructure code without changing what it does |
| `test` | Add or change tests |
| `docs` | Change documentation |
| `chore` | Change tooling, packages, or configuration |

Examples:
- **Good:** `fix: keep the footer logo sharp on high-resolution screens`
- **Good:** `feat(home): add the partner logos to the logo bar`
- **Bad:** `fix: stuff`
- **Bad:** `update`

## Pull Request Template (Required)

Every pull request must use [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md). **Every section must be completed**; incomplete PRs will not be reviewed.

| Section | What to write |
| --- | --- |
| **Description** | What changed and why in 2–3 sentences, plus the Jira link, Related Task / Issue, Module, and Platform (`Web` / `Mobile` / `Both`). |
| **How is it tested?** | The pages and languages checked, desktop and phone viewport results, and screenshots for any visual change. |
| **Dependencies** | Anything else required for the change to work (related PRs, packages, APIs, env/config), or `N/A`. |
| **Notes** | Limitations, open questions, or follow-up tickets. Write `None` if there are none. |
| **Blockers** | Unresolved bugs, missing requirements, or pending dependencies preventing completion, review, or merging. Write `None` if there are none. |
| **Checklist** | Tick only what you actually completed. If an item does not apply, write `(not applicable)` next to it. |

## Reviews & After Merging

1. Add the other developers as reviewers on the PR; **Yhvhan** or **Kyle** merges approved PRs into `dev`.
2. Wait for GitHub checks (lint and tests) to pass. If a check fails, inspect Details, fix the issue, commit, and push to the same branch.
3. Read all review comments, reply to every comment with a fix or question, and push fixes as new commits on the same branch.
4. If `dev` has moved ahead and your branch has conflicts, run `git pull origin dev`, resolve conflicts locally, re-test, and push.
5. **After merging (mandatory general rule for developers and AI agents):** Immediately after any PR is merged into `dev`, sync your local `dev` branch to GitHub (`git checkout dev && git pull --ff-only origin dev && git fetch --prune`) and delete the merged module branch locally and remotely. Always create new branches from an up-to-date `origin/dev` so merged docs and code (such as sample-data docs or plans) are never unexpectedly missing locally.

### Automated CI Guardrails (`.github/workflows/web-validation.yml`)

Every PR targeting `dev` (plus pushes to `dev` and manual `workflow_dispatch` runs) runs these blocking jobs automatically (outdated runs are canceled on new pushes):

1. **`repo-guardrails` (`npm run check:pr`):**
   - Validates branch naming (`<type>/<platform>/<short-description>` — `dev` → `main` release PRs allowed), Conventional Commit subjects, full Syncra PR template headings, non-empty `## How is it tested?`, and zero unchecked `- [ ]` boxes in `## Checklist`.
   - **Blocks** `.env` secrets, private keys, `node_modules/`, `dist-web/`, `server/uploads/`, `docs/audits/`, `.local-test/`, added diff secret patterns (`mongodb+srv://`, private key blocks, `ghp_`, `AIza`, `sk-`), whitespace/conflict formatting errors (`git diff --check`), unresolved conflict markers, and AI attribution trailers/footers in commits, PRs, or `LOG.md`.
   - **Blocks** PRs that change code in `server/`, `client/src/`, or `public-site/app/` without a test change in that workspace, or that change any code/scripts/CI without updating `LOG.md`.
   - Posts non-blocking advisories when a PR is behind `origin/dev` or edits high-collision shared files.
2. **`server-tests`:** lints `server/` (`--max-warnings=0`), then runs the server tests against a throwaway MongoDB with coverage floors (`98/96/99/98%`).
3. **`dependency-audit`:** runs `npm audit --omit=dev --audit-level=high` across `server/`, `client/`, and `public-site/`.
4. **`build-and-lint`:**
   - Checks script syntax (`npm run check:scripts`).
   - Runs warning-free ESLint (`--max-warnings=0`, `no-console: "error"`, `no-alert: "error"` on live code) on `client/` and `public-site/`.
   - Runs `client` and `public-site` tests with built-in Node 22 coverage floors (`test:coverage`), including architectural/security/optimization rule tests (`client/tests/rules.test.js`, `public-site/tests/rules.test.mjs`).
   - Runs TypeScript typecheck on `public-site/`.
   - Builds the combined website (`npm run build:web`) and verifies core routes, `AccountMenu` links, `vercel.json` rewrites + security headers, unused `public-site` dependencies, and bundle-size budgets (`≤ 350 kB` JS chunk, `≤ 35 kB` CSS chunk) via `npm run check:web -- --require-dist`.
5. **`e2e-smoke`:** runs Playwright (`tests/e2e/smoke.spec.mjs`) against `dist-web/` on desktop (`1440×900`) and mobile (`390×844`), asserting zero console/page/HTTP errors, zero broken visible images, zero horizontal overflow, and styled staff sign-in screens.

Local Git hooks live in `.githooks/` (enabled automatically by `npm install` via `"prepare": "git config core.hooksPath .githooks || true"`). They stay fast/instant for everyday commits and WIP pushes (`pre-commit`, `commit-msg`, and `pre-push` running only `scripts/ci-guardrails.mjs`) so low-spec devices are not slowed down. Even if bypassed locally with `--no-verify`, GitHub Actions re-runs every blocking check before merge.

Full local verification only needs to run **once right before opening or finalizing a PR** (not on every commit or WIP push):
- `npm run check:web:all` (scripts syntax, client & public-site lint, tests + coverage floors, typecheck, `build:web`, `check:web -- --require-dist`)
- `npm run check:pr`
- `npm run check:backend` (when `server/` changes)
- `npm run test:e2e` (optional locally; always required in CI)
