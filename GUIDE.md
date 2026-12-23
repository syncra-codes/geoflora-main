# GeoFlora Developer Guide

### AD-2.2 local revision review

Run `npm run dev:client` and open `/catalog/oleander/revise`. In Safety, choose Add source, confirm Sample et al. with `p. 21`, and Link sources. Resubmit for review opens a confirmation; Cancel returns to editing and Send to Verifier shows the local Awaiting Verifier result. A fresh visit starts the illustrative revision again. This preview does not send data to a backend.

Open `/catalog/oleander/edit?preview=error` and use Try again. Check `?preview=loading`, `?preview=read-only`, `?preview=saving` and `?preview=published` on the same route. Save a published draft, reload it and verify that the normal editor retains its own draft.

## Getting Started

### Prerequisites
- Node.js 22.12+ (the API needs Node 22 or newer)
- npm or yarn
- Local MongoDB (for the API)

### Installation

1. Clone the repository
2. Install all dependencies:
   ```bash
   npm run install:all
   ```
   *(If working only in the client workspace with the root monorepo config present, use `npm ci --prefix client --workspaces=false`.)*
3. Copy the server section of `.env.example` to `server/.env`. Set `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` to two long random strings. Start your local MongoDB.
4. Start the development servers:
   ```bash
   # Terminal 1 — Backend
   npm run dev:server
   
   # Terminal 2 — Frontend
   npm run dev:client
   ```

### Available Scripts (root)

| Script | Description |
|--------|-------------|
| `npm run install:all` | Install root, client, and server dependencies |
| `npm run dev:client` | Start Vite dev server (client) |
| `npm run dev:server` | Start Express dev server (server) |
| `npm run build:client` | Build client for production |
| `npm run lint` | Run ESLint on client |
| `npm run seed --prefix server` | Connect to the local database and seed it (the owner account and Luzon provinces; needs `SEED_ADMIN_*`) |
| `npm run seed:test-accounts --prefix server` | Local database only: one test account per sign-in state; passwords go to the ignored `server/test-accounts.local.txt` |
| `npm run reset:dev --prefix server` | Drop the local database (refuses production and remote URIs) |
| `npm test --prefix server` | API tests; needs local MongoDB and uses `MONGODB_URI_TEST` (`geoflora_test`) |

The API listens on port `5050`, and the Vite dev server forwards `/api` to it.

### Staff sign-in with the API

The sign-in is real only in API mode; otherwise the screens keep the preview sign-in below.

1. Start your local MongoDB and set up `server/.env` (step 3 above).
2. Run `npm run seed:test-accounts --prefix server`, then `npm run dev:server`.
3. Run `npm run dev:api --prefix client` and open http://localhost:5173/admin/access/sign-in.
4. Use an account from `server/test-accounts.local.txt`.

Sign-in, first-time password, sign-out, role checks and the signed-in name are connected. Password change, signed-in devices and all records are still browser samples.

Run the web tests with `npm test --prefix client`.

### Staff frontend preview

Open /admin/access/sign-in using the Figma sample harry@example.test and ExampleOnly27. Use sample values only. Try a blank form, an incorrect password, Show password, Forgot your password, or Set up your password. Test the server-driven examples by replacing sign-in with paused, disabled, unavailable, warning or expired. Sign out from the Admin rail. In preview mode, password changes, session expiry and access decisions are illustrative.

Open /admin and follow the summary and attention links to Plant Data, Review Queue, version history, the Oleander editor and Publish. The standalone staff root also opens the dashboard.

At `/admin?preview=error`, activate **Try again** to show three loading rows for 800 ms and return to the sample dashboard. Open `/admin?preview=loading` to test that transition directly or `/admin?preview=empty` for the no-activity message. These previews leave browser records unchanged. Only the preview parameter is removed on recovery.

Search for Unmatched title at /admin/sources and clear the filters. Use /admin/sources?preview=empty to add a record, or /admin/sources?preview=error to retry loading. These preview URLs preserve the stored collection.
Open `/admin/sources?preview=error&keep=yes` and activate **Try again**. Expect the Sources Library loading panel, then the list with `keep=yes` preserved. Use `/admin/sources?preview=loading` to enter directly.

Install the client with `npm ci --prefix client --workspaces=false`, then run `npm run dev:client`. Open **Plant Data → Open Oleander** for the Figma-linked editor at `/catalog/oleander/edit`. Search or filter the sample records at `/catalog`. Visit `/catalog?preview=empty` or `/catalog?preview=error` to exercise the empty and retry states. The standalone client root opens the Admin dashboard. GIS and Account Management are unavailable in this preview.

Open `/admin/publish?preview=empty` for the Publish loading, empty, error and no-results states preview. Try /admin/publish with preview=loading, empty, error and no-results. Check Refresh, Try again, Clear filters, version history and disabled release controls.

At `/catalog/new`, save an illustrative plant draft locally or submit it for simulated Admin review. The submitted record survives reload. Starting another draft clears the completed local preview.
Open `/catalog?preview=error&keep=yes` and activate **Try again**. Expect the Plant Data loading panel, then the list with `keep=yes` preserved. Use `/catalog?preview=loading` to enter directly.

Open Sources Library at `/admin/sources` to manage illustrative citations and report source problems in browser storage. Saved sources are available in the editor picker.
Open `/admin/sources?preview=usage-empty`, `?preview=usage-error`, `?preview=usage-loading` or `?preview=usage-no-results` and select Open on Sample et al. The prototype’s Delete source label opens Report source problem without deleting anything. The no-results preview shows the illustrative filtered-view message and always offers Report problem, never Delete source.

Click the account name at the bottom of the Admin or Verifier rail to open the Account menu popover (identity, divider, **My account** / **My profile** link, Sign out). It dismisses on an outside click or Escape, and its Sign out item opens the same confirmation as the rail's sign-out control.

Open Account Management at `/admin/accounts` to preview AD-7 staff accounts (including `?preview=loading`, `empty`, `error`, and `no-results`), create a sample verifier, manage verifier access (`Disable account` / `Reset password` / `Save access`), review the pending credential change request (`/admin/accounts/verifier/credential-request`), update password and signed-in devices (`/admin/accounts/me`), and browse the immutable activity log (`/admin/accounts/activity`). All preview state is stored locally under `geoflora:ad7-accounts-preview:v1`.

## Public website and combined build

The public Next.js site is under `public-site/`; the staff Vite app remains under `client/`. Install each with `npm ci --prefix public-site --workspaces=false` and `npm ci --prefix client --workspaces=false`. Run `npm run build:web` from the root to export both into `dist-web/`, then `npm run preview:web` to check the combined routes locally at port 4173. The public home and browsing routes use the Next.js HTML. `/admin`, `/catalog`, `/verification`, and `/verifier` load the staff app through the routes in `vercel.json`. Configure a Vercel project with this repository root as its Root Directory so that file applies.

Open `/super-admin/accounts` to preview SA-7 Super Admin account oversight, including creating Admin accounts, managing Admin access (Disable/Reset/Save dialogs), My account password and signed-in devices, Sign out confirmation, and the Staff activity log with decision details. Preview state is stored locally under `geoflora:sa7-oversight-preview:v1`.

For local iteration, run `npm run dev --prefix public-site` for the public site and `npm run dev:client` for the staff preview on separate ports. The combined deployment routes are checked from `dist-web/` after `npm run build:web`. The public preview uses two featured plants and local source records; download and support destinations are pending release inputs. The staff preview is not authenticated merely because its URL is separate.

The editor uses sample data and browser storage for draft fields and linked citations. Image previews last for the current session. Review submission requires a future API integration. The preview runs without a backend or MongoDB connection.

Open `/admin/review/gis` for the Oregano GIS review preview. Check the four criteria and send the sample to verification. In a fresh tab, try returning with an empty note, then supply a note. Reload to confirm that a saved decision cannot be repeated.

The staff rail stays in view on desktop and places the sample account, Harry, at its bottom. The Plant Data → Plant Editor breadcrumb remains available while scrolling and has a clear border and linked parent. Each editor section, Profile preview, and Review readiness has its own disclosure; the right column has no outer collapse control or Illustrative entry card. The bounded right column uses a branded scroll progress rail instead of a native scrollbar. Section labels and checks reflect current field values and evidence links. The Tagalog name appears in parentheses beside the English name. On narrow screens, the rail becomes a compact sticky header, the breadcrumb remains sticky, and the editor panels join the document flow. Staff routes render without a transient route-level loading screen on refresh. Logout is only a disabled preview label until authentication is connected.

At `/catalog/oleander/edit`, choose Add source → Add a new source. Cancel to check search preservation, then save a valid citation and link it. At `/admin/texts`, filter templates, add a warning and reload to verify persistence.

Open **Review Queue** from the editor or go to `/admin/review` to walk through the resubmitted sample. Open Oleander, complete the review, and send it to the Verifier. **View Verifier-approved example** loads the illustrative handoff. In Publish, try **View blocked validation example** or publish the passing sample. Open **Version history**, choose **Roll back** for v1.2.0, and provide a reason of at least 10 characters. The restored version details show the rollback and the retained Oleander draft.

The Review Queue puts the Catalog/GIS view switch above its white content panel, matching Publish. Catalog has search by plant or scientific name, a stage filter, and sort by submission date or plant name. These controls combine; **Clear filters** restores the initial rows and oldest-first order. GIS supports the same filters and named-place search on the Oregano sample.

Open `/admin/review?view=gis` for the Catalog and GIS review queues preview. Search for Antipolo in GIS, switch to Catalog and filter by stage. Test both views with preview=loading, empty, error and no-results. Try again and Clear filters restore the queue through an 800 ms loading state.

Staff text uses a 16–18 px responsive body scale, with supporting labels at least 14 px in the current frontend. The editor header stacks its actions below the plant title when the viewport is 1199 px or narrower. Review at 1440 × 900, 1920 × 1080, 1600 × 900, 1366 × 768, 768 px tablet, and 390 px phone; also inspect a 75% desktop zoom-out view for text, controls, sticky regions, and overflow. The current Figma editor and queue frames still need a design sync for these newer frontend revisions.

Open `/admin/review/triage` for the review notifications and crowd sighting triage preview. Open /admin/review/notification?preview=failed and retry. Verify queued then sent. In triage, toggle checks, add a comment and use Return with notes to open rejection. Test short notes, cancellation and confirmation.

The Admin walkthrough uses the browser storage key `geoflora:oleander-admin-preview:v1`. A fresh browser context starts at Awaiting admin. Publishing and rollback update the local sample history.

Open /verification/access/sign-in using the Figma sample bruce@example.test and ExampleOnly27. Use sample values only. Try a blank form, an incorrect password, Show password, Forgot your password, or Set up your password. Test the server-driven examples by replacing sign-in with paused, disabled, unavailable, warning or expired. Sign out from the Verifier rail. In preview mode, password changes, session expiry and access decisions are illustrative.

Bruce's B1 Verifier preview starts at `/verification`. The dashboard leads to Catalog and GIS queues, Oleander/Pandan entry review, and named distribution review. Check all four requirements to enable approval; Request changes, Reject, and Flag require at least 10 characters. Source preview, comments, decision outcomes, and a ten-second undo are interactive. The Verifier preview uses `geoflora:b1-verifier-preview:v1` in browser storage. Use `?preview=loading`, `empty`, `error`, `no-results`, `readonly`, `saving`, or `save-error` on a Verifier URL to inspect the Figma status variants.

VR-7 Verifier Profile & Security is available from the Bruce account card at the bottom of the Verifier rail or directly at `/verification/profile`, `/verification/profile/devices`, and `/verification/profile/credential-change`. It includes password validation, show/hide passwords, signed-in devices sign-out confirmation, and the credential change request submission preview.

VR-5 Names and Labels is at `/verification/names` from the Verifier rail. Search dataset rows, filter by Open/Decided, and Open decision to record one of four decisions (Use a different species, Use a corrected spelling, Keep as in the dataset, Cannot decide yet) with required evidence and an optional link; the Verifier records a decision and the Admin applies any name change. Use `?preview=loading`, `empty`, `error`, or `no-results` to inspect the Figma status variants. Local decisions persist under `geoflora:vr5-names-preview:v1`.

VR-6 Reference is at `/verification/reference` from the Verifier rail (Plants / Locations / Sources segmented tabs, read only). Open plant for the plant-detail sub-tabs (Basic Information, Overview, Growing and Care, Reported Uses, Safety, Sources, Review Notes); open Distribution records from the Sources sub-tab, or Open source from a Sources-tab row for source details. Use `?preview=loading`, `empty`, `error`, or `no-results` on any of the three tabs or the plant detail route.

VR-7.1 Review History is at `/verification/history` from the Verifier rail. Search recorded decisions, filter by decision outcome, View details for a decision's reviewer/date/evidence note, and Export filtered rows for the export-ready confirmation. Use `?preview=loading`, `empty`, `error`, or `no-results` to inspect the Figma status variants.

B2 Crowd Sighting Verification is at `/verification/sightings` from the Verifier rail (Queue / Verified counts segmented tabs). Review opens a submitted sighting; complete all three review checks (Species matches the photo, Province is plausible, Photo is clear evidence) to enable Confirm Tier 2, or Reject with the sighting removed from the queue. Open counts on the Verified counts tab shows the counts-detail dialog. Use `?preview=loading`, `empty`, `error`, or `no-results` on the queue, counts, or review routes. Local decisions persist under `geoflora:b2-sightings-preview:v1`.

The B1 records, citations, and decisions are illustrative. This module has no Verifier API or role enforcement yet, and its local decisions do not change the separate Admin workflow state or publish anything. Replace sample evidence and connect the H1 → B1 → H2 handoff before release acceptance.

## Project Structure

The repository is a monorepo with two workspaces:

- **`/client`** — React frontend (Vite + Material UI) deployed on Vercel
- **`/server`** — Node.js/Express backend (Deployed on Render)

## Development Rules

1. Inspect existing files before editing.
2. Make small, focused changes that preserve existing behavior.
3. Follow conventions already used in the project.
4. Run the narrowest applicable validation after code changes.
5. Record every action in `LOG.md` with date, action, affected paths, and result.
6. Keep `CODEMAP.md`, `GUIDE.md`, and `README.md` in sync with structural changes.
7. Keep navigation and actions for unimplemented screens non-interactive and out of the keyboard tab order. Use the shared control height and alignment for staff filter rows, and check that controls align and wrap at desktop and narrow widths.
8. Reuse `.staff-segment` for mutually exclusive staff views. Keep the control border around the warm track and the forest border around the selected segment. Use `aria-current` for links and `aria-pressed` for local view buttons.
9. Reuse `.staff-notice` with the staff danger, warning, information, or success class. Use the Figma palette with a uniform 1.5 px inset outline, 10 px corner radius, 12 px padding inside the outline, 10 px icon gap, and Manrope 13 px bold titles with 12 px medium messages. Let notices grow when text wraps.
10. Follow the Syncra branching, commit message, secrets protection, and PR template rules in [INSTRUCTIONS.md](INSTRUCTIONS.md#version-control--workflow-rules-syncra).
11. For new staff frontend work, use the shared sticky rail and clearly edged breadcrumb where a page scrolls, and keep account actions separated at the rail bottom. Put accessible, independent collapse controls on each long content section and support card, not on the entire support column. Give side columns a bounded height and branded scroll progress rail; avoid trapping document scroll on narrow screens. Derive completion indicators from current fields and evidence, and show the Tagalog name in parentheses beside the English name.
12. Do not show a route-level loading placeholder for a synchronously available staff page on refresh. Show loading feedback only for actual asynchronous operations.

## Version Control & PR Workflow

See [INSTRUCTIONS.md](INSTRUCTIONS.md#version-control--workflow-rules-syncra) for the full Syncra specification. Quick reference for contributors and agents:

1. **Create a module branch from `dev`:**
   ```bash
   git checkout dev
   git pull origin dev
   git checkout -b <type>/web/<short-description>
   ```
   Use one module per branch and PR (e.g., `feat/web/plant-category-section`, `fix/web/staff-notice-styles`, `docs/web/syncra-workflow-guide`).
2. **Reuse components & test locally:** Check `client/src/components/` before creating new UI primitives, verify desktop and phone viewports (and all 3 languages when applicable), and confirm `npm run lint` and `npm run build:client` pass. Never commit `.env` files, keys, tokens, or personal planning `.md` files.
3. **Commit with a valid Syncra type prefix:** `feat`, `fix`, `update`, `style`, `refactor`, `test`, `docs`, or `chore` (e.g., `feat(home): add the partner logos to the logo bar`).
4. **Open a PR against `dev`:** Complete every section of [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) (Description + Jira link, How is it tested? + screenshots, Dependencies, Notes, Blockers, and Checklist with `(not applicable)` where needed). Add reviewers and wait for checks and review feedback before **Yhvhan** or **Kyle** merges to `dev`.
5. **Sync if `dev` moves ahead & clean up after merge:**
   ```bash
   # If conflicts occur while PR is open
   git pull origin dev
   # Resolve conflicts, re-test, commit, and push

   # After PR is merged into dev
   git checkout dev
   git pull origin dev
   git branch -d <type>/web/<short-description>
   ```

## Key Directories

### Client
- `src/components/` — Shared UI components
- `src/pages/` — Route-level page views
- `src/services/` — API service layer
- `src/utils/` — Pure helper functions

### Server
- `config/` — Environment configuration
- `controllers/` — Request handlers
- `middleware/` — Auth, RBAC, error handling, EXIF
- `models/` — Mongoose schemas
- `routes/` — Express route definitions

## Environment Variables

See `.env.example` for the full list. Required minimum:
- `PORT` — Server port
- `MONGODB_URI` — MongoDB Atlas connection string
- `JWT_SECRET` — Secret for signing JWT tokens
- `VITE_API_MODE` — `preview` (default) or `api`; set it in `client/.env.local`
- `VITE_MAPBOX_ACCESS_TOKEN` — Mapbox access token for maps
