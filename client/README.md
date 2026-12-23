# GeoFlora Web Portal Client

React + Vite + Material UI frontend workspace for the GeoFlora curation portal and geospatial dashboard.

- `/admin/accounts` — AD-7 Account Management preview (`/admin/accounts/me`, `/admin/accounts/activity`, `/admin/accounts/:id`, `/admin/accounts/:id/credential-request`, `/admin/accounts/outcome/:kind`)

## Setup & Scripts

- `/super-admin/accounts` — SA-7 Super Admin account oversight preview (`/super-admin/accounts/me`, `/super-admin/accounts/activity`, `/super-admin/accounts/:id`)

Install dependencies from the repository root (without workspace hoisting conflicts):

```bash
npm ci --prefix client --workspaces=false
```

Available scripts (run via `npm run <script> --prefix client` or from root):

- `dev` (`npm run dev:client` from root) — Start Vite development server
- `lint` (`npm run lint` from root) — Run ESLint across `client/`
- `build` (`npm run build:client` from root) — Build production bundle into `client/dist/`
- `preview` — Preview the built bundle locally

- `/verification/profile` — VR-7 Verifier profile & security (`/verification/profile/devices`, `/verification/profile/credential-change`)

## Current Staff Preview Routes
- `/admin/review?view=gis` — Catalog and GIS review queues

- `/catalog?preview=loading` — Plant Data loading preview
- `/catalog` — Plant Data entry point
- `/admin/access/sign-in` — Admin sign-in preview, password setup and recovery
- `/admin` — Admin dashboard with sample metrics and review shortcuts
  - Append `?preview=loading`, `?preview=empty` or `?preview=error` to test dashboard states and retry.
- `/verifier` — Verifier entry; redirects to `/verification`
- `/catalog/oleander/edit?preview=published` — Oleander editor states
- `/catalog/oleander/edit` — Oleander Plant Editor, profile preview, and citation source picker
- `/admin/sources?preview=usage-empty` — Source details usage states preview
- `/admin/review` — Admin Review Queue (and `/admin/review/oleander`)
- `/admin/sources?preview=loading` — Sources Library preview
- `/admin/publish` — Publish validation, release result, and version history (`/admin/publish/history`)
- `/verification/access/sign-in` — Verifier sign-in preview, password setup and recovery
- `/verification` — Bruce B1 Verifier dashboard
- `/admin/review/triage` — review notifications and crowd sighting triage
- `/verification/queue` and `/verification/queue/gis` — Catalog and GIS review queues
- `/admin/review/gis` — Oregano GIS review
- `/verification/entry/oleander` and `/verification/record/rizal` — Sample entry and distribution reviews
- `/admin/texts` — Source picker and shared app texts
- `/verification/names` — VR-5 Names and Labels dataset-name review and decisions
- `/verification/reference` — VR-6 Reference (Plants / Locations / Sources, read only), `/verification/reference/plant/:id/:section` for plant detail
- `/verification/history` — VR-7.1 Review History (recorded decisions and evidence)
- `/verification/sightings`, `/verification/sightings/counts` — B2 Crowd Sighting Verification queue, review, and verified counts

The Verifier preview saves its sample checks, comments, and decisions in browser storage. It has no Verifier API integration or cross-role Admin state sync yet. See the root [GUIDE.md](../GUIDE.md#staff-frontend-preview) for the walkthrough and status variants.
- `/admin/publish?preview=empty` — Publish loading, empty, error and no-results states

## Contributor Guidelines

Before making changes or opening a pull request, read the root documentation:

- [../INSTRUCTIONS.md](../INSTRUCTIONS.md) — Syncra branching (`<type>/web/<short-description>` from `dev`), commit message prefixes, secrets protection, and required PR template rules
- [../GUIDE.md](../GUIDE.md) — Full developer setup, UI conventions, and PR workflow quick reference
- [../CODEMAP.md](../CODEMAP.md) — Module responsibilities and data flows
