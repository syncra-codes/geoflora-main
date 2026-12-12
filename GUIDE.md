# GeoFlora Developer Guide

## Getting Started

### Prerequisites
- Node.js 20.19+ or 22.12+ for Vite 8
- npm or yarn
- MongoDB Atlas account (for database)

### Installation

1. Clone the repository
2. Install all dependencies:
   ```bash
   npm run install:all
   ```
   *(If working only in the client workspace with the root monorepo config present, use `npm ci --prefix client --workspaces=false`.)*
3. Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```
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

### Staff frontend preview

Install the client with `npm ci --prefix client --workspaces=false`, then run `npm run dev:client`. Open **Plant Data → Edit Oleander sample** or visit `/catalog/oleander/edit`. The root opens Plant Data. Dashboard, GIS, Sources Library, and Account Management are unavailable in this preview.

The editor uses sample data and browser storage for draft fields and linked citations. Image previews last for the current session. Review submission requires a future API integration. The preview runs without a backend or MongoDB connection.

Open **Review Queue** from the editor or go to `/admin/review` to walk through the resubmitted sample. Open Oleander, complete the review, and send it to the Verifier. **View Verifier-approved example** loads the illustrative handoff. In Publish, try **View blocked validation example** or publish the passing sample. Open **Version history**, choose **Roll back** for v1.2.0, and provide a reason of at least 10 characters. The restored version details show the rollback and the retained Oleander draft.

The Admin walkthrough uses the browser storage key `geoflora:oleander-admin-preview:v1`. A fresh browser context starts at Awaiting admin. Publishing and rollback update the local sample history.

Bruce's B1 Verifier preview starts at `/verification`. The dashboard leads to Catalog and GIS queues, Oleander/Pandan entry review, and named distribution review. Check all four requirements to enable approval; Request changes, Reject, and Flag require at least 10 characters. Source preview, comments, decision outcomes, and a ten-second undo are interactive. The Verifier preview uses `geoflora:b1-verifier-preview:v1` in browser storage. Use `?preview=loading`, `empty`, `error`, `no-results`, `readonly`, `saving`, or `save-error` on a Verifier URL to inspect the Figma status variants.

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
- `VITE_API_BASE_URL` — Client API base URL
- `VITE_MAPBOX_ACCESS_TOKEN` — Mapbox access token for maps
