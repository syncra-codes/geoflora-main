# PLAN-FE-02: Full Client-Side UI Consistency, Dashboard Redesign, Navigation, Form Guards & Public Polish Plan

> **Status:** Draft for review (no code changes yet)
> **Scope:** Staff Portal (`client/`), targeted Verifier-notification endpoint (`server/`), and Public Website (`public-site/`)
> **Tracking PR:** PR #91 (`feat/all/real-public-data-and-plant-care`)
> **Target branch:** `dev`
> **Companion audit:** Local untracked report `docs/audits/VISUAL-UX-AUDIT-2026-12-31_1516-PHT.md`

---

## 1. Goal

Turn the Staff Portal and Public Website from wireframe-like, inconsistent screens into a clean, cohesive, easy-to-maintain interface — fixing button sizes & placement, font scale, harsh borders, cramped popups, redundant navigation, misleading `Save draft` behavior, crowdsource record visibility, and public-site layout collisions.

---

## 2. Summary of Visual & Code Audit Findings

| Category | Key Findings |
| --- | --- |
| **CSS Consistency** | **13 different `max-width` breakpoints**, **69 hardcoded `font-size` values**, **44 button rules** (`32px–48px`), and **84 raw hex colors** across 20 CSS files in `client/src/`. Duplicate `@fontsource/*` and `staff.css` imports in `VerifierShell.jsx` and `AdminOversight.jsx`. |
| **Page Chrome & Buttons** | Giant full-width white rounded breadcrumb card (`Admin > Plant Data`) wastes vertical space; primary CTAs (`Add plant`, `Add source`, `Import for this plant`) sit misaligned under subtitles or below tables; table **`Open`** buttons stretch unnecessarily wide. |
| **Admin Dashboard** | Harsh `#71695c` borders, uneven `2fr 1fr 1fr` KPI grid, missing `tabular-nums`, raw 5-status text dump (`.dashboard-progress` bar exists in CSS but isn't rendered), cramped activity feed timestamps, and no top-right quick CTA. |
| **Navigation** | Fixed wide sidebar with no **Collapse / Expand / Auto** toggle, plus redundant `"Back to catalog"` / bottom `"Back to GIS"` buttons where the persistent sidebar already navigates. |
| **Modals & Forms** | Cramped `SourceDetails` modal with nested bordered box and competing buttons; `Edit source` lacks a checklist to unlink plants (with Verifier notification safeguard); `PlantEditorLive` **`Save draft`** succeeds on an empty/unchanged form (`!dirty`), misleading users; `OverviewFields` still says `"Plant locations in GIS · Unavailable"` in live mode; `ProfilePreview` omits `"Growing and Care"`. |
| **Tables & Crowdsource** | 2-row filter sprawl on `/catalog` pushes rows down; `GisPlantLive` (`/admin/gis/:plantId`) records table cannot clearly display **crowdsource/sighting submissions** (no origin badge, submitter code, photo thumbnail, or matched pending sightings link). |
| **Public Site** | `/plants` grid looks uneven when only some plants have photos; `/map` `Plant` `<select>` is unstyled; `/plants/view` headings collide vertically with body copy and care items render as raw `<ul>` bullets; `CatalogPreview` shows an empty box for no-photo plants; static `"Lagundi and Tawa-tawa"` copy remains in `apiMode`. |

---

## 3. Execution Plan (5 Tracks)

### Track 1 — Design System, Typography, Buttons & Page Chrome (`client/`)
1. Add shared design tokens to `.staff` in `client/src/components/staff.css`:
   - **Type scale:** `--staff-text-xs: 12px`, `--staff-text-sm: 14px`, `--staff-text-base: 16px`, `--staff-text-lg: 18px`, `--staff-text-h3: 20px`, `--staff-text-h2: 24px`, `--staff-text-h1: 32px`.
   - **Spacing scale (8pt rhythm):** `--staff-space-1: 4px`, `--staff-space-2: 8px`, `--staff-space-3: 12px`, `--staff-space-4: 16px`, `--staff-space-5: 24px`, `--staff-space-6: 32px`.
   - **Radii:** `--staff-radius-sm: 6px`, `--staff-radius-md: 10px`, `--staff-radius-lg: 14px`.
   - **Button/control heights:** `--staff-btn-sm: 36px`, `--staff-btn-md: 42px`, `--staff-btn-lg: 46px`.
2. Replace heavy wireframe borders (`#71695c` on cards/panels) with subtle hairline borders (`--staff-line`) and unify `.staff-button`, `.staff-primary`, `.staff-secondary`, `.staff-ghost`, and `.staff-danger`.
3. **Compact inline `Breadcrumb`:** Replace the giant full-width white rounded breadcrumb card in `workflowUi.jsx` with a lightweight inline trail (`Admin › Plant Data`) sitting directly above the page heading.
4. **Right-aligned `PageTitle` CTAs:** Place primary page actions (`Add plant`, `Add source`, `Import occurrence data`, `Excel bulk import`, `Import for this plant`) consistently on the right side of the `PageTitle` header row (wrapping cleanly below on mobile).
5. **Compact row `Open` buttons:** Size table `Action` buttons to `width: auto; min-width: 72px; height: var(--staff-btn-sm)` right-aligned inside the `Action` column across `/catalog`, `/admin/gis`, and `/admin/gis/:plantId`.
6. **Consolidate breakpoints (13 → 3):** Use only `@media (max-width: 1200px)`, `@media (max-width: 960px)`, and `@media (max-width: 640px)` across all `client/src/**/*.css`.
7. Remove duplicate `@fontsource/*` and `staff.css` imports from `VerifierShell.jsx` and `AdminOversight.jsx`.

### Track 2 — Admin Dashboard Redesign & Collapsible Navigation (`client/`)
1. **Admin Dashboard (`DashboardLive.jsx` & `dashboard.css`):**
   - Welcome header with role eyebrow, concise title, and top-right quick-action CTA (`Add plant` / `Open Review Queue`).
   - Balanced KPI card row with `font-variant-numeric: tabular-nums` hero numbers, subtle borders, the live segmented `.dashboard-progress` status bar inside **Plant records** (plus clean legend counts instead of a run-on sentence), and bottom-aligned secondary links.
   - Two-column lower section (`Needs your attention` actionable task rows on the left; `Recent activity` clean timeline list with subtle dividers and neatly aligned timestamps on the right).
2. **Collapsible Sidebar (`StaffShell.jsx` & `VerifierShell.jsx`):**
   - Add a sidebar mode toggle supporting **Expanded (`240px`)**, **Collapsed (`68px` icon-only with tooltips)**, and **Auto** (expands on wide desktop, auto-collapses on compact/tablet widths).
3. **Clean Navigation:**
   - Remove redundant `"Back to catalog"` links on top-level sidebar pages (such as `Sources Library`) and move bottom-stranded buttons like `Back to GIS` / `Import for this plant` out of the table footer (the inline breadcrumb and `PageTitle` handle both).

### Track 3 — Tables, Modals, Form Safeguards & Crowdsource Support (`client/` + targeted `server/`)
1. **Single-row Table Toolbar (`/catalog` & list views):**
   - Consolidate the 2-row filter sprawl into a clean single-row toolbar: Search input + `Filters` toggle popover/drawer + `Sort by` + active filter pills with a single inline `Clear` action.
2. **Redesigned `SourceDetails` Modal (`SourcesLibraryLive.jsx`):**
   - Replace the cramped nested bordered box with clean hierarchy: header with source status badge, readable metadata block, clean scrollable `Used in` list, and one organized footer action bar (`Close`, secondary `Mark as checked` / `Report problem`, primary `Edit source`).
3. **Manage Linked Plants in `Edit source` (with Verifier Notification Safeguard):**
   - Add an easy checklist inside `Edit source` to check/uncheck plants that cite the source.
   - **Safety rule:** Unlinking a source from any plant that is already `approved` or `published` must **notify the Verifier** (queue a notification / audit log entry and flag the entry for re-review) so verified citations are never silently dropped.
   - Requires a small, tested server endpoint/service handler (with Jest smoke + rule test).
4. **Plant Editor `Save draft` Guard (`PlantEditorLive.jsx`):**
   - Disable **`Save draft`** when `!dirty` (showing a clear `No changes` / `Saved` state) and block saving an empty brand-new plant without at least an English or Tagalog name, showing inline validation feedback instead of falsely displaying `"Draft saved."`.
5. **Crowdsource-Ready GIS Records Table (`GisPlantLive` in `GisWorkspaceLive.jsx`):**
   - Upgrade `/admin/gis/:plantId` records table to clearly display **crowdsource/sighting submissions**: add a **`Source type` badge** (`Sighting` / `Crowdsource` vs `Manual`, `GBIF`, `iNaturalist`, `Excel`), show submitter code / small photo thumbnail when present on sighting-derived records, and include a clear link/section for pending crowd sightings matched to that plant.
6. **Live Plant Editor Preview & GIS Link (`editorParts.jsx` & `PlantEditorLive.jsx`):**
   - Replace hardcoded `"Plant locations in GIS · Unavailable"` with a live link to `/admin/gis/${record.id}` showing `${record.recordCount} recorded location(s)` when editing a saved plant in `apiMode`.
   - Display **"Growing and Care"** summary (`planting` and `maintenance`) inside `ProfilePreview` so Admins see care edits update live.

### Track 4 — Public Website Layout & Dynamic Polish (`public-site/`)
1. **Public Catalog (`/plants` — `live-catalog.tsx` & `explore.css`):**
   - Uniform card media frame (`aspect-ratio: 4 / 3`) with a clean botanical placeholder tile when `thumbUrl` is missing so cards align evenly across the 2-column grid.
   - Proper spacing between the last row and `Open the distribution map ↗`.
2. **Luzon Plant Atlas (`/map` — `luzon-map.tsx` & `landing-experiences.css`):**
   - Style the `Plant` `<select>` dropdown (`width: 100%`, `min-height: 44px`, padding, warm border, radius, matching font/focus ring) to match `Choose a province`.
3. **Public Plant Profile (`/plants/view` — `live-plant.tsx` & `explore.css`):**
   - Fix colliding headings and add clean vertical rhythm/dividers between `Description`, `Reported traditional uses`, `Preparation`, `Cautions`, `How to plant & care for it`, `Where it is recorded`, and `Sources`.
   - Replace the raw `<ul>` bullet list under **"How to plant & care for it"** with a clean 2-column care grid (stacks to 1 column on mobile).
   - Give the `Where it is recorded` mini-map balanced width and spacing above `Sources`.
4. **`CatalogPreview`, `landing-features.tsx` & `hero.tsx`:**
   - Render a clean botanical placeholder card when a live plant has no uploaded photo.
   - Remove remaining static `"Lagundi and Tawa-tawa"` copy in `apiMode`.

### Track 5 — Automated Guardrails & Verification
1. Add assertions in `client/tests/rules.test.js`:
   - Enforce only the 3 approved breakpoints (`1200px`, `960px`, `640px`).
   - Forbid duplicate `@fontsource/*` imports outside `client/src/main.jsx`.
   - Keep CSS ownership rules (`workflowUi.jsx` imports `workflow.css`).
2. Add tests for:
   - `Save draft` disabled/guarded on empty or unchanged forms.
   - Unlinking a source from an `approved`/`published` plant notifying the Verifier.
   - `GisPlantLive` rendering `Source type` badges for crowdsource/sighting records.
3. Run once before finalizing PR #91:
   - `npm run check:web:all`
   - `npm run check:backend` (for the unlink-source server route)
   - `npm run check:pr`
   - Playwright E2E smoke across desktop (`1440×900`, `1366×768`), tablet (`768×900`), and mobile (`390×844`).

---

## 4. Checks & Acceptance Criteria

| Check | Expected Result |
| --- | --- |
| CSS breakpoints in `client/src/**/*.css` | Only `1200px`, `960px`, and `640px` used (down from 13). |
| Global font/CSS imports | `@fontsource/*` and `staff.css` imported only in `client/src/main.jsx`. |
| Breadcrumb & `PageTitle` CTAs | Inline breadcrumb (no giant card); primary buttons right-aligned in header row; no stranded bottom buttons. |
| Table `Open` buttons & toolbar | Compact `Open` buttons (`~72px` wide, `36px` tall); single-row search/filter toolbar on `/catalog`. |
| Admin Dashboard | Balanced KPI cards with `tabular-nums`, live `.dashboard-progress` bar, soft borders, clean activity timeline. |
| Collapsible Sidebar | Toggleable between Expanded, Collapsed (icon-only), and Auto; redundant `"Back to catalog"` links removed. |
| `SourceDetails` & `Edit source` | Clean single-layer modal; checklist to unlink plants notifies Verifier when unlinking from `approved`/`published` entries. |
| `Save draft` guard | Disabled when unchanged; refuses empty new plant without a name. |
| GIS crowdsource table | Shows `Source type` badge (`Sighting` / `Crowdsource` vs `Manual`/`GBIF`/`iNaturalist`/`Excel`), photo/submitter info when present, and pending sightings link. |
| Public `/plants`, `/map`, `/plants/view` | Uniform card frames + placeholder, styled `Plant` `<select>`, clean heading spacing, 2-column care grid, balanced mini-map. |
| Automated checks | `npm run check:web:all`, `npm run check:backend`, `npm run check:pr`, and `npm run test:e2e` pass. |

---

## 5. Open Decisions

1. **Execution order:** Run all **5 tracks** in one pass on PR #91, or start with **Tracks 1 + 2** (Design System, Dashboard Redesign, Collapsible Sidebar) first and do **Tracks 3–5** next?
2. **Dark mode:** Keep Staff Portal strictly light mode *(default)*?

---

## 6. Deferred / Future Enhancements (Do NOT Execute Yet)

- **Mapbox + Natural Earth Boundary Overlay:** Replace or enhance the shallow standalone Natural Earth SVG map on both the public atlas (`/map`) and Staff Portal GIS workspace (`/admin/gis`) by overlaying the local Natural Earth Luzon province boundary GeoJSON on top of a Mapbox basemap. Deferred until Mapbox API key, billing/free-tier quota, and deployment config are decided.

---

## 7. Post-Execution Figma Sync Reminder

After executing `PLAN-FE-02`, remind **Kyle** to mirror these visual updates on his **`KYLE MIN FIXES`** Figma page:
- Inline Breadcrumb + right-aligned `PageTitle` CTA buttons + compact `Open` table buttons.
- Standardized type scale (`--staff-text-*`) and button sizes (`--staff-btn-sm/md/lg`).
- Redesigned Admin Dashboard KPI cards (`tabular-nums`, status progress bar, soft borders, activity timeline).
- Collapsible Sidebar (Expanded / Collapsed / Auto) and removal of redundant `"Back to catalog"` links.
- Single-row Table Toolbar on `/catalog`.
- Redesigned `SourceDetails` modal and `Edit source` linked-plants checklist.
- Crowdsource-ready GIS records table (`Source type` badge, photo/submitter details, pending sightings link).
- Live GIS link chip & `"Growing and Care"` summary in Plant Editor `ProfilePreview`.
- Public `/plants` uniform card grid + no-photo placeholder, styled `/map` `Plant` dropdown, and `/plants/view` heading spacing + 2-column care grid.
