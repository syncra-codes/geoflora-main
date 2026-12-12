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
