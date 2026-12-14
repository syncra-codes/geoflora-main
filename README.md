# GeoFlora (Web Portal & Backend API)

**GeoFlora: A Geospatial Information System and Mobile Catalog for Philippine Medicinal Flora with Computer Vision-Based Leaf Species Identification**

> *Note: This repository strictly houses the **React Web Curation & Analytics Portal** and the **Node.js/Express Backend API** for the GeoFlora capstone project. The Flutter mobile application resides in a separate repository.*

---

## 📖 Overview

GeoFlora is a digital ethnobotanical catalog and Geospatial Information System (GIS) designed to map the regional provenance, distribution density, and botanical profiles of Philippine medicinal flora across **Luzon**.

Serving as the central data hub and expert workspace of the system, this repository powers:

1. **The Expert Curation & Analytics Web Portal (React):** Allows ethnobotanists, researchers, and administrators to review AI pre-screened leaf submissions, manage the medicinal flora catalog, and visualize Luzon-wide regional provenance and abundance heatmaps.
2. **The Core RESTful API & Geospatial Engine (Node.js/Express):** Handles authentication, role-based access control, image metadata sanitization, geospatial queries, and data synchronization with the companion Flutter mobile app.

---

## ✨ Key Features

The staff preview opens **Plant Data** at `/catalog`. Choose **Edit Oleander sample** to open the editor, profile preview, and source picker. Draft fields and citations save locally in the browser. See [the developer guide](GUIDE.md#staff-frontend-preview) for setup.

Sources Library at `/admin/sources` supports finding, adding, editing and flagging illustrative sources.

The editor keeps its clearly edged breadcrumb and desktop navigation in view while scrolling. Each long section, Profile preview, and Review readiness collapses independently. The right column has a bounded scroll area with a custom progress rail. Completion labels update with fields and linked evidence, and the Tagalog name appears in parentheses beside English. Staff pages load directly on refresh without a route-level placeholder.

The connected Oleander Admin preview starts at `/admin/review`. Its Catalog queue has combined plant search, stage filtering, date/name sorting, and a reset; the Catalog/GIS switch sits above the queue panel like the Publish view switch. The preview covers review, release checks, publishing, version history, and restoring v1.2.0. The sample release history and rollback record are saved locally.

Bruce's B1 Verifier frontend preview starts at `/verification`. It follows the approved light Figma split across dashboard, Catalog/GIS queues, entry and distribution review, reason dialogs, comments, and decision outcomes. It uses illustrative local records and browser storage; server-side verification and the Admin handoff are still integration work. See [the developer guide](GUIDE.md#staff-frontend-preview).

* **Geospatial Provenance & Abundance Mapping:** Visualizes where medicinal plants originate and tracks regional distribution densities across Luzon provinces using Mapbox GL JS, Turf.js, and administrative shapefiles.
* **Expert Verification Queue:** Structured moderation workflow for researchers and curators to validate leaf submissions pre-screened by the mobile app's computer vision model (MobileNetV3).
* **Medicinal Flora Catalog Management:** Full CRUD interface for managing taxonomic data, local vernacular names, traditional therapeutic preparations, plant parts utilized, and regional abundance metrics.
* **Privacy & Security by Design:**
  * **Three-Tier Role-Based Access Control (RBAC):** Distinct permission scopes for standard users (`User`), botanical verifiers (`Conservationist`/`Curator`), and system administrators (`Admin` with planned TOTP 2FA).
  * **Automated EXIF Stripping & Coordinate Masking:** Removes sensitive device metadata upon upload and enforces server-side coordinate masking on public-facing spatial endpoints.
* **Offline-First Sync Support:** REST endpoints engineered to handle batched background uploads and conflict resolution from the companion mobile client's local SQLite/Drift queue.

---

## 🛠️ Tech Stack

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
