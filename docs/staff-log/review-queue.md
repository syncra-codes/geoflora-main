# AD-5.1 Review Queue

## 2026-12-20 · Reviewer fixes

- Added the GIS sample row's `submittedAt` value and made date sorting tolerate missing dates.
- Catalog/GIS tab changes now clear preview state without showing an artificial loading delay. Clear filters remains synchronous; explicit loading previews and retry still use the loading state.
- Synced the branch with the current `dev` commit (`faec4df`) and retained the shared workflow helpers and documentation updates.
- Validation: pending.
