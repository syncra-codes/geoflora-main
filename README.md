# GeoFlora (Web Portal & Backend API)

**GeoFlora: A Geospatial Information System and Mobile Catalog for Philippine Medicinal Flora with Computer Vision-Based Leaf Species Identification**

> This repository houses the public GeoFlora website, the React staff portal, and the Node.js/Express API. The Flutter mobile application resides in a separate repository.

---

## 📖 Overview

GeoFlora is a digital ethnobotanical catalog and Geospatial Information System (GIS) designed to map the regional provenance, distribution density, and botanical profiles of Philippine medicinal flora across **Luzon**.

Serving as the central data hub and expert workspace of the system, this repository powers:

1. **The public website (Next.js static export):** Opens at `/` with the landing experience, two featured plant profiles, a Luzon record map, scanner preview, and information pages.
2. **The staff portal (React/Vite):** Opens at `/admin` or `/verifier` for the current Admin and Verifier previews.
3. **The Core RESTful API & Geospatial Engine (Node.js/Express):** Handles authentication, role-based access control, image metadata sanitization, geospatial queries, and data synchronization with the companion Flutter mobile app.

Open `/admin/review/triage` for the review notifications and crowd sighting triage preview.

---

## ✨ Key Features

Admin staff can preview sign-in, invitation setup, account recovery, session notices and sign-out at /admin/access/sign-in.

The Admin dashboard at /admin shows sample plant totals, review workload, publication status and activity.
Use `/admin?preview=loading`, `?preview=empty` or `?preview=error` on the dashboard to inspect its sample data states.

Sources Library now distinguishes a search with no matches, an empty collection and a failed read.
The Sources Library loading preview at `/admin/sources?preview=loading` preserves active filters and returns to the list after 800 ms.

The public site is in [`public-site/`](public-site/) and is built alongside the existing staff client. From the repository root, install with `npm ci --prefix public-site --workspaces=false` and `npm ci --prefix client --workspaces=false`, then run `npm run build:web`. The combined static output is `dist-web/`. For a Vercel project, set the repository root as the Root Directory; [`vercel.json`](vercel.json) builds the combined output and maps staff URLs to the staff bundle. Public assets and pages remain separate from staff scripts and styles.

Open `/admin/publish?preview=empty` for the Publish loading, empty, error and no-results states preview.

The public catalog currently shows two featured plants and illustrative browsing/scan experiences. App download URLs, final institutional credit, support contact, and approved publication data remain release inputs. Staff URL placement is navigation only; the current staff previews are not protected by authentication.

Open `/admin/review?view=gis` for the Catalog and GIS review queues preview.

Pull requests to `dev` run the locked staff and public installs, both lint commands, and the combined build in GitHub Actions.

The staff preview opens **Plant Data** at `/catalog`. Filter the sample records and choose **Open** on the Changes requested Oleander row to open the editor, profile preview, and source picker. Draft fields and citations save locally in the browser. See [the developer guide](GUIDE.md#staff-frontend-preview) for setup.
The Plant Data loading preview at `/catalog?preview=loading` preserves active filters and returns to the list after 800 ms.

Sources Library at `/admin/sources` supports finding, adding, editing and flagging illustrative sources.
Source details for Sample et al. now previews loading, unused and failed reference lookups.

The editor keeps its clearly edged breadcrumb and desktop navigation in view while scrolling. Each long section, Profile preview, and Review readiness collapses independently. The right column has a bounded scroll area with a custom progress rail. Completion labels update with fields and linked evidence, and the Tagalog name appears in parentheses beside English. Staff pages load directly on refresh without a route-level placeholder.
* **Oleander editor states:** Preview loading, retry, published draft editing, read-only access and saving on the existing Oleander editor.

The connected Oleander Admin preview starts at `/admin/review`. Its Catalog queue has combined plant search, stage filtering, date/name sorting, and a reset; the Catalog/GIS switch sits above the queue panel like the Publish view switch. The preview covers review, release checks, publishing, version history, and restoring v1.2.0. The sample release history and rollback record are saved locally.

Verifier staff can preview sign-in, invitation setup, account recovery, session notices and sign-out at /verification/access/sign-in.

Bruce's B1 Verifier frontend preview starts at `/verification`. It follows the approved light Figma split across dashboard, Catalog/GIS queues, entry and distribution review, reason dialogs, comments, and decision outcomes. It uses illustrative local records and browser storage; server-side verification and the Admin handoff are still integration work. See [the developer guide](GUIDE.md#staff-frontend-preview).

Open `/admin/review/gis` for the Oregano GIS review preview.

* **Geospatial Provenance & Abundance Mapping:** Visualizes where medicinal plants originate and tracks regional distribution densities across Luzon provinces using Mapbox GL JS, Turf.js, and administrative shapefiles.
* **Expert Verification Queue:** Structured moderation workflow for researchers and curators to validate leaf submissions pre-screened by the mobile app's computer vision model (MobileNetV3).
* **Medicinal Flora Catalog Management:** Full CRUD interface for managing taxonomic data, local vernacular names, traditional therapeutic preparations, plant parts utilized, and regional abundance metrics.
* **Source picker and shared app texts:** Create a citation inside the editor picker without losing draft changes. Manage illustrative warning templates separately at `/admin/texts`.
* **Privacy & Security by Design:**
  * **Three-Tier Role-Based Access Control (RBAC):** Distinct permission scopes for standard users (`User`), botanical verifiers (`Conservationist`/`Curator`), and system administrators (`Admin` with planned TOTP 2FA).
  * **Automated EXIF Stripping & Exact Locations:** Removes sensitive device metadata upon upload, keeps exact coordinates for records and map pins, and never publishes who uploaded them. *(Planned; see `docs/backend/`.)*
* **Offline-First Sync Support:** REST endpoints engineered to handle batched background uploads and conflict resolution from the companion mobile client's local SQLite/Drift queue.

---

## ▶️ Try It Locally

One command starts the API, the staff portal and the public website against a local test database with made-up content: `npm run local`. See [docs/backend/LOCAL-TEST.md](docs/backend/LOCAL-TEST.md).

---

## 🛠️ Tech Stack

### Public website
* **Framework:** Next.js App Router with static export, React, and TypeScript

### Frontend (Web Portal)
* **Framework:** React (deployed on Vercel)
* **GIS & Spatial Visualization:** Mapbox GL JS (`react-map-gl`), Turf.js
* **Styling & UI:** Material UI (MUI)

### Backend (API & Database)
* **Runtime & Framework:** Node.js, Express.js (deployed on Render)
* **Database:** MongoDB Atlas with `2dsphere` geospatial indexing
* **Authentication & Security:** JSON Web Tokens (JWT), Role-Based Access Control (RBAC), EXIF metadata sanitization
* **Image Storage:** *[Add storage provider, e.g., Cloudinary / AWS S3 / Firebase Storage]*

---

## 📂 Repository Structure

```text
geoflora-web-backend/
├── .github/
│   └── PULL_REQUEST_TEMPLATE.md  # Required PR template for all modules
├── public-site/            # Next.js public landing, atlas, catalog preview, information pages
├── scripts/                # Combined build and local preview helpers
├── vercel.json             # Root deployment build and staff route rewrites
├── client/                 # React Web Curation & GIS Portal
│   ├── public/
│   ├── src/
│   │   ├── assets/staff/   # Figma brand and icon assets for Admin screens
│   │   ├── assets/verifier/ # Figma assets for Bruce B1 navigation
│   │   ├── components/     # Reusable UI, StaffShell, & Map components
│   │   ├── pages/          # Catalog, plant editor, admin workflow, & scaffolds
│   │   ├── services/       # Axios/Fetch API wrappers
│   │   └── utils/          # GeoJSON & Turf.js helpers
│   ├── README.md
│   └── package.json
│
├── server/                 # Node.js / Express REST API
│   ├── config/             # MongoDB Atlas & environment configurations
│   ├── controllers/        # Route handlers (Auth, Flora, Submissions, GIS)
│   ├── middleware/         # JWT verification, RBAC guards, EXIF stripping
│   ├── models/             # Mongoose schemas (with 2dsphere indexes)
│   ├── routes/             # Express API route definitions
│   └── server.js           # Entry point
│
├── docs/                   # Module planning docs
├── CODEMAP.md              # Codebase structure index
├── GUIDE.md                # Developer setup & PR quick reference
├── INSTRUCTIONS.md         # Repo maintenance & Syncra Git/PR workflow rules
├── LOG.md                  # Chronological development log
├── PROJECT-SPECS.md        # Capstone project specifications
├── .env.example
├── .gitignore
├── LICENSE
├── package.json
└── README.md
```

---

## 🤝 Contributing & Version Control

All contributors and coding agents follow the **Syncra Version Control & PR Rules** documented in [INSTRUCTIONS.md](INSTRUCTIONS.md#version-control--workflow-rules-syncra) and [GUIDE.md](GUIDE.md#version-control--pr-workflow):

* **One module, one branch, one PR:** Branch from `dev` using `<type>/web/<short-description>` (e.g., `feat/web/plant-category-section`, `fix/web/staff-notice-styles`, `docs/web/syncra-workflow-guide`). Never commit directly to `main` or `dev`.
* **Commit format:** Prefix commits with `feat`, `fix`, `update`, `style`, `refactor`, `test`, `docs`, or `chore` and a clear summary.
* **Required PR template:** Complete every section of [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) before requesting review.
* **Protect secrets:** Never commit `.env` files, keys, tokens, or personal planning `.md` notes (add personal planning `.md` files to `.gitignore`).
* **Reviews & merge:** Add teammates as reviewers, ensure all checks pass, reply to all comments, and have **Yhvhan** or **Kyle** merge into `dev`. Pull `dev` and delete the module branch after merging.
# AD-2.2 local preview

Run `npm run dev:client` and visit `/catalog/oleander/revise` to review the green Oleander revision flow. See `GUIDE.md` for testing steps. Backend submission is not connected.
