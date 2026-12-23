### `[2026-12-21 PHT]` — Implement VR-5 Names and Labels preview
* **Category:** `Feat`
* **Summary:** Implemented the VR-5 Names and Labels dataset-name review flow at `/verification/names`: search/issue-filter queue, Open decision dialog with 4 decision options (Use a different species, Use a corrected spelling, Keep as in the dataset, Cannot decide yet), required evidence/reason, optional evidence link, and loading/empty/error/no-results preview states.
* **Files changed:** `client/src/pages/verifier/VerifierNames.jsx`, `verifierModulesData.js`, `VerifierPreviewState.jsx`, `verifierPreviewUtil.js`, `VerifierShell.jsx`, `VerifierWorkflow.jsx`, `CODEMAP.md`, `GUIDE.md`, `LOG.md`.
* **Figma:** `1212:13844` (main), `1212:14580/14711/14839/14970` (loading/empty/error/no-results), `1213:14139/14282/14425/14568` (4 decision options), `1216:16040/16183/16326/16469` (decision-options expanded panel variant), `1214:14320/14449/14578`, `1284:14820` (decision-saved/remains-open confirmations).
* **Validation:** `npm run lint` passed (0 errors, 0 warnings); `npm run build:web` and `npm run check:web` passed. Visual/responsive browser checks are pending (not performed this session).
* **Branch:** `feat/web/verifier-reference-and-sighting-modules` from `dev`.
