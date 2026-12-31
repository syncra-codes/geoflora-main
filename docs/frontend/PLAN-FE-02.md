# PLAN-FE-02: Full Client-Side UI Consistency, Design-Token Unification, Responsiveness & Dynamic Content Plan

> **Status:** Draft for review (no code changes yet)
> **Scope:** Staff Portal (`client/`) and Public Website (`public-site/`)
> **Tracking PR:** PR #91 (`feat/all/real-public-data-and-plant-care`)
> **Target branch:** `dev`

---

## 1. Goal

Standardize typography, button sizes, spacing, colors, and responsive breakpoints across all 20 stylesheets in `client/src/`, remove duplicated global CSS/font imports, and close the remaining hardcoded/placeholder content gaps in `client/` and `public-site/` so every screen is visually consistent, dynamic, and straightforward to maintain across desktop, tablet, and mobile viewports.

---

## 2. Current Audit Findings

Automated inspection of `client/src/` and `public-site/app/` found:

| Area | Finding | Impact |
| --- | --- | --- |
| **Breakpoints** | **13 different `max-width` breakpoints** across 20 CSS files (`520px`, `620px`, `640px`, `680px`, `700px`, `760px`, `820px`, `960px`, `980px`, `1000px`, `1180px`, `1199px`, `1200px`). | Layouts shift unpredictably between screens as the browser resizes. |
| **Typography** | **69 hardcoded `font-size` declarations** across 12 CSS files with no shared type-scale tokens. | Headings, labels, captions, and button text vary in size across Admin, Verifier, Super Admin, and Sign-in views. |
| **Button & Control Sizes** | **44 button rules** across 13 CSS files with mixed heights (`32px`, `40px`, `42px`, `44px`, `48px`), padding, and border-radii. | Buttons and inputs look misaligned side-by-side and feel inconsistent across workflows. |
| **Colors** | **84 raw hex colors** outside `--staff-*` tokens (including 31 in `staff.css`, 9 in `oversight.css`, 9 in `verifier.css`, 7 in `accounts.css`). | Color updates and contrast tuning require hunting through multiple files. |
| **Duplicate Global Imports** | `VerifierShell.jsx` and `AdminOversight.jsx` re-import `@fontsource/*` and `staff.css` even though `client/src/main.jsx` loads them globally. | Adds redundant import noise and risks cascade ordering surprises. |
| **Dynamic Content & UX Gaps** | 1. `client/src/pages/plant-editor/editorParts.jsx:200` (`OverviewFields`) still renders hardcoded `"Plant locations in GIS · Unavailable"` even inside live `PlantEditorLive.jsx`.<br>2. `PlantEditorLive.jsx` has all 9 **"Growing and Care"** inputs (`planting`, `light`, `water`, `soil`, `maintenance`, `pests`, `harvest`, `leaves`, `fruit`) expanded by default, but `ProfilePreview` does not display them yet.<br>3. `public-site/app/(explore)/plants/live-catalog.tsx` + `explore.css`: plant cards without photos sit unevenly beside photo cards (leaving large blank whitespace) and the `Open the distribution map ↗` link sits tightly under the last card.<br>4. `public-site/app/luzon-map.tsx` + `landing-experiences.css`: the `Plant` `<select>` dropdown uses unstyled browser-default appearance and doesn't match the `Choose a province` control below it.<br>5. `public-site/app/(explore)/plants/view/live-plant.tsx` + `explore.css`: headings (`Description`, `Reported traditional uses`, `Preparation`, `Cautions`, `How to plant & care for it`, `Where it is recorded`, `Sources`) collide vertically with body text, and the planting/care section renders as a raw bulleted `<ul>` list instead of a structured grid.<br>6. `public-site/app/hero.tsx` and `public-site/app/landing-features.tsx` still contain static `"Lagundi"` / `"Lagundi and Tawa-tawa"` copy when `apiMode` is active.<br>7. `public-site/app/catalog-preview.tsx`: published plants without uploaded photos render an empty dark-green box instead of a clean botanical placeholder card. | Users see colliding headings, unstyled selects, placeholder copy, or uneven grids even when connected to live MongoDB data. |

---

## 3. Execution Plan (4 Tracks)

### Track 1 — Unified Design Tokens & Control Primitives (`client/src/components/staff.css`)
1. Add shared CSS custom properties to `.staff` in `client/src/components/staff.css`:
   - **Type scale:** `--staff-text-xs: 12px`, `--staff-text-sm: 14px`, `--staff-text-base: 16px`, `--staff-text-lg: 18px`, `--staff-text-h3: 20px`, `--staff-text-h2: 24px`, `--staff-text-h1: 32px`.
   - **Spacing scale:** `--staff-space-1: 4px`, `--staff-space-2: 8px`, `--staff-space-3: 12px`, `--staff-space-4: 16px`, `--staff-space-5: 24px`, `--staff-space-6: 32px`.
   - **Radii:** `--staff-radius-sm: 6px`, `--staff-radius-md: 10px`, `--staff-radius-lg: 14px`.
   - **Button/control heights:** `--staff-btn-sm: 36px`, `--staff-btn-md: 42px`, `--staff-btn-lg: 46px`.
2. Standardize `.staff-button`, `.staff-primary`, `.staff-secondary`, `.staff-ghost`, and `.staff-danger` with consistent padding, height, font size (`--staff-text-sm`), border-radius, and focus rings.
3. Replace hardcoded `font-size`, button heights, and duplicate raw hex colors in page CSS files with `--staff-*` tokens (`access.css`, `dashboard.css`, `accounts.css`, `oversight.css`, `verifier.css`, `verifierProfile.css`, `workflow.css`, `library.css`, `texts.css`, `editorStates.css`, `listLoading.css`).

### Track 2 — Breakpoint Consolidation & CSS Ownership (`client/src/`)
1. Consolidate all 13 `max-width` breakpoints down to **3 standard breakpoints**:
   - **Compact desktop:** `@media (max-width: 1200px)` (absorbs `1180px`, `1199px`, `1200px`)
   - **Tablet / rail drawer:** `@media (max-width: 960px)` (absorbs `820px`, `960px`, `980px`, `1000px`)
   - **Mobile:** `@media (max-width: 640px)` (absorbs `520px`, `620px`, `640px`, `680px`, `700px`, `760px`)
2. Remove duplicate `@fontsource/*` and `staff.css` imports from `client/src/pages/verifier/VerifierShell.jsx` and `client/src/pages/super-admin/AdminOversight.jsx`.
3. Audit every lazy-loaded route component in `client/src/App.jsx` to verify that every CSS dependency it relies on is imported by that page or its shared UI module (preventing direct-refresh unstyled flashes like the earlier `workflow.css` bug).

### Track 3 — Dynamic Content, Plant Editor & Public-Site Layout Polish (`client/` + `public-site/`)
1. **`client/src/pages/plant-editor/editorParts.jsx` & `PlantEditorLive.jsx`:**
   - Replace the hardcoded `"Plant locations in GIS · Unavailable"` chip in `OverviewFields` with a live link to `/admin/gis/${record.id}` showing `${record.recordCount} recorded location(s)` when in `apiMode` and editing a saved plant (keep the unavailable state only for offline preview mode or unsaved new plants).
   - Add a **"Growing and Care"** summary inside `ProfilePreview` so Admins immediately see `planting` and `maintenance` updates reflected in the preview column as they type.
2. **Public Catalog (`/plants` — `public-site/app/(explore)/plants/live-catalog.tsx` & `explore.css`):**
   - Give every plant card a uniform media frame (`aspect-ratio: 4 / 3` or matching card image ratio). When `thumbUrl` is missing, render a clean branded botanical placeholder tile (soft sage/linen surface, subtle leaf mark, consistent alignment) so all cards line up evenly in the 2-column grid instead of leaving awkward blank space beside photo cards.
   - Add clean vertical spacing between the bottom of the catalog grid and the `Open the distribution map ↗` footer link, and preserve proper top clearance under the floating glass header.
3. **Luzon Plant Atlas (`/map` — `public-site/app/luzon-map.tsx` & `landing-experiences.css`):**
   - Style the `Plant` `<select>` filter dropdown cleanly (full width, `min-height: 44px`, consistent padding, warm border, rounded radius, matching font and focus ring) so it matches the `Choose a province` control directly beneath it.
4. **Public Plant Profile (`/plants/view` — `public-site/app/(explore)/plants/view/live-plant.tsx` & `explore.css`):**
   - Fix colliding headings and missing vertical rhythm between `Description`, `Reported traditional uses`, `Preparation`, `Cautions`, `How to plant & care for it`, `Where it is recorded`, and `Sources` (clear section spacing, `line-height`, `margin-bottom`, and subtle dividers).
   - Replace the raw default `<ul><li>` bullet list under **"How to plant & care for it"** with a clean structured 2-column care card/definition grid (`How to plant`, `Sunlight`, `Watering`, `Soil`, `Care & maintenance`, `Pests & diseases`, `Harvesting`) that stacks smoothly on mobile.
   - Give the `Where it is recorded` mini-map balanced width and breathing room above `Sources`, and handle the no-photo hero state cleanly.
5. **`public-site/app/catalog-preview.tsx`:**
   - Render a clean styled botanical placeholder card when a live published plant has no uploaded photo (`imageUrl`/`thumbUrl` missing) instead of an empty dark-green box.
6. **`public-site/app/landing-features.tsx` & `hero.tsx`:**
   - Remove hardcoded `"Lagundi and Tawa-tawa"` text in `apiMode` so live public pages reflect database-driven content cleanly.

### Track 4 — Automated Guardrails & Verification
1. Add assertions to `client/tests/rules.test.js`:
   - Enforce only the 3 approved `max-width` breakpoints (`1200px`, `960px`, `640px`) across `client/src/**/*.css`.
   - Forbid duplicate `@fontsource/*` imports outside `client/src/main.jsx`.
   - Confirm CSS chunk size remains under the `35 kB` budget in `verify-web-integrity.mjs`.
2. Run verification once before finalizing PR #91:
   - `npm run check:web:all`
   - `npm run check:pr`
   - Playwright E2E smoke across desktop (`1440×900`, `1366×768`), tablet (`768×900`), and mobile (`390×844`) — checking button alignment, typography consistency, zero horizontal overflow, and direct refreshes on `/catalog`, `/admin`, `/admin/sources`, `/admin/texts`, and `/plants`.

---

## 4. Checks & Acceptance Criteria

| Check | Expected Result |
| --- | --- |
| CSS breakpoints in `client/src/**/*.css` | Only `1200px`, `960px`, and `640px` used (down from 13). |
| Global font/CSS imports | `@fontsource/*` and `staff.css` imported only in `client/src/main.jsx`. |
| Button & input heights | All standard buttons match `--staff-btn-sm` (`36px`), `--staff-btn-md` (`42px`), or `--staff-btn-lg` (`46px`). |
| Live plant editor GIS chip | Shows real `recordCount` and links to `/admin/gis/:plantId` for saved plants in `apiMode`. |
| Live plant editor care preview | Editing **"How to plant it"** or **"Care and maintenance"** updates `ProfilePreview` immediately. |
| Public `/plants` catalog grid | Uniform media frame across all cards (clean botanical placeholder when photo is missing), proper spacing before `Open the distribution map ↗`, and clear header spacing. |
| Public `/map` plant filter | Styled full-width `Plant` dropdown matching the `Choose a province` control directly below it. |
| Public `/plants/view` profile | Proper spacing/dividers between all headings and body text, 2-column care grid (no raw `<ul>` bullets), and balanced `Where it is recorded` mini-map spacing. |
| Automated checks | `npm run check:web:all`, `npm run check:pr`, and `npm run test:e2e` pass with zero warnings/errors. |

---

## 5. Open Decisions

1. **Execution scope:** Run all **4 tracks** in one pass on PR #91, or start with **Tracks 1 + 2** (tokens, buttons, fonts, breakpoints) first and do Tracks 3 + 4 after review?
2. **Dark-mode toggle:** Keep the Staff Portal strictly light mode (matching current `color-scheme: light` and Figma), or plan a future dark mode? *(Default: strictly light mode.)*

---

## 6. Post-Execution Figma Sync Reminder

After executing `PLAN-FE-02`, remind **Kyle** to mirror these visual updates in Figma (on his `KYLE MIN FIXES` page):
- Standardized Staff Portal type scale (`--staff-text-*`) and button sizes (`--staff-btn-sm/md/lg`).
- Live GIS link chip & **"Growing and Care"** summary inside the Plant Editor `ProfilePreview`.
- Uniform `/plants` catalog card frame with branded no-photo botanical placeholder tile and updated bottom link spacing.
- Styled full-width `Plant` dropdown on `/map` matching `Choose a province`.
- Updated `/plants/view` profile section spacing/dividers, 2-column **"How to plant & care for it"** grid, and balanced mini-map spacing.
