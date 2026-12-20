### 2026-12-20 PHT — VR-2 Read-only access

* **Author / Contributor:** Mark (cwossant) with Codex
* **Category:** Feature · `feat/web/verifier-read-only`
* **Summary:** Open plant content, verify decisions and edits stay disabled, then return to Dashboard. Open `/verification/entry/oleander?preview=readonly` in the local English staff preview. Illustrative browser data only.
* **Files:** client/src/pages/verifier/VerifierWorkflow.jsx and docs/screenshots/verifier-read-only-*.webp.
* **Validation:** npm run lint, npm run lint --prefix public-site and npm run build:web passed with the existing bundle advisory. Chromium desktop, tablet, phone and simulated 75% zoom.
* **Bruce frames:** 153:3020.
