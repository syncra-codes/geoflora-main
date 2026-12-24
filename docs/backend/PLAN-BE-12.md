# PLAN-BE-12 — Automated Backend Checks

> - **Module:** Testing and CI for `server/`
> - **Suggested Branches:** one per step, see §5
> - **Status:** Approved by Kyle `2026-12-24`. C2 to C7 built. C1 is a repository setting for Kyle; C8 waits for the next release (§8, question 3). §§2–3 describe the state before this work.

## 1. Goal

A backend change should not reach `dev` until a machine has shown that it works, and every new piece of work should say how it will be checked **before** any code is written.

## 2. What Already Runs

[PLAN-BE-10](PLAN-BE-10.md) built the tests, so this plan does not start from zero. These run on every pull request into `dev` (`.github/workflows/web-validation.yml`):

| GitHub job | What it checks | Required to merge? |
| --- | --- | :---: |
| `server-tests` | The server test suite against a throwaway MongoDB (664 tests, about 2½ minutes) | **No** |
| `build-and-lint` | Staff portal lint and tests, public website lint and types, the combined build | Yes |
| `repo-guardrails` | Branch and commit names, PR template, no secrets or build output, no conflict markers | Yes |

Inside the server tests, three already guard future work:

- `rules/route-access.test.js` reads every route from Express, so a new route with no sign-in or role check fails.
- `rules/runbook.test.js` follows one plant from draft to the website and the app, then rolls it back.
- `rules/server.test.js` starts the real server and calls `/health`.

## 3. What Is Missing

| # | Gap | What can go wrong today |
| :---: | --- | --- |
| G1 | `server-tests` is not a required check | A pull request with failing backend tests can be merged |
| G2 | Nothing runs on pull requests into `main` | The branch that deploys the live site has no checks |
| G3 | The server code is not linted | Unused or undefined names are only found if a test reaches that line |
| G4 | Nothing compares the screens with the server | A screen can call a route that does not exist and every check passes |
| G5 | Coverage is not measured | New code with no test looks the same as tested code |
| G6 | Server code can change with no test change | Nothing points it out to the reviewer |
| G7 | No single command runs the backend checks before a push | Failures are found on GitHub instead of locally |
| G8 | Dependency advisories are not checked | A known vulnerability can sit unnoticed (none today: `npm audit` found 0 on `2026-12-24`) |

## 4. Checks To Add

Each check is done only when it has been **seen to fail**: break something on purpose, watch the check go red, undo it. A check that has never failed has not been shown to work.

| # | Closes | Check | How | Done when |
| :---: | :---: | --- | --- | --- |
| C1 | G1 | Require `server-tests` before merging | GitHub ruleset `dev-2`: add `server-tests` to the required checks. A repository setting, no code | A pull request with a failing server test cannot be merged |
| C2 | G3 | Lint the server | Add ESLint to `server/` (**new development dependency**), fix what it reports, run it in `server-tests` with no warnings allowed | An unused variable turns the job red |
| C3 | G7 | One local command | `npm run check:backend` at the root: server lint, then server tests. Needs local MongoDB running, as the tests do now | It fails when either step fails |
| C4 | G4 | Screens match the server | New `server/tests/rules/client-contract.test.js`, see below | Renaming a route turns the test red and names the screen's call |
| C5 | G5 | Coverage cannot drop | Jest's built-in coverage. Measure first, then set the floor at today's numbers, rounded down | A new untested file lowers coverage below the floor and fails |
| C6 | G6 | Warn when server code changes with no test | A warning (not a failure) in `scripts/ci-guardrails.mjs` | The warning appears on a pull request that changes only `server/` code |
| C7 | G8 | Dependency audit | A separate CI job: `npm audit --omit=dev --audit-level=high`. **Not required**, so a new advisory does not block unrelated work | The job reports advisories and goes red on a high one |
| C8 | G2 | Checks on `main` | Run the workflow on pull requests into `main` too, then require the same checks there. `repo-guardrails` must first accept a release pull request: today it rejects a branch named `dev` | A release pull request runs all jobs and cannot merge while one fails |

### C4 in detail

The staff portal's API calls are all in `client/src/services/`, where each file builds its calls on an `api` object it is given. The test gives each one a stand-in that only writes down the method and path, calls every function, and checks each pair against the routes read from Express. A function that records no call fails the test, so a new one cannot be skipped.

For the public website, the test reads the paths passed to `getPublic` and `usePublic` and checks them the same way.

**Limit:** this proves a route exists for each call. It does not prove that the data sent and returned has the right shape. The server tests and browser checks still cover that.

## 5. Order of Work

| Step | Checks | Branch | Who |
| :---: | --- | --- | --- |
| 1 | C1 | none (GitHub setting) | Kyle, can be done today without any code |
| 2 | C2, C3 | `chore/backend/server-lint-and-check` | Pull request |
| 3 | C4 | `test/backend/client-contract` | Pull request |
| 4 | C5, C6, C7 | `chore/ci/coverage-and-audit` | Pull request |
| 5 | C8 | `chore/ci/checks-on-main` | Pull request, plus a GitHub setting on `main` |

## 6. How New Backend Work Goes From Here

1. The plan for the work has a **Checks** section: each behaviour in plain words, and the test that will show it.
2. Kyle reviews the plan. No code yet.
3. The test is written first and seen to fail.
4. The code is written until the test passes.
5. The pull request names those tests under **How is it tested?**

Step 2 of §5 also writes this into [INSTRUCTIONS.md](../../INSTRUCTIONS.md), so it applies to everyone working in the repository.

## 7. Not Included

- Clicking through the screens in a real browser automatically (needs a new tool such as Playwright, and is heavy on a small laptop).
- The mobile app, which is not in this repository. The server side of its API is already tested.
- Monitoring a hosted server, since the server is not hosted yet.
- Load or speed testing.

## 8. To Decide At Review

| # | Question | Default if not answered |
| :---: | --- | --- |
| 1 | May ESLint be added to `server/` as a new development dependency (C2)? | Yes |
| 2 | Should missing tests only warn (C6), or block the merge? | Warn |
| 3 | Do you want checks on `main` (C8) now, or at the next release? | At the next release |
