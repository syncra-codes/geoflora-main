# AD Account menu, VR Account menu, AD-4.2 Source details no-results

## 2026-12-20 · Initial implementation

- Added `components/useSignOutDialog.jsx`, extracting the shared sign-out confirmation state from `StaffSignOut` so it can be reused by a menu item, not only a standalone button.
- Added `components/AccountMenu.jsx`: a chevron-triggered popover anchored above the rail identity, showing name/role, a divider, optional **My account** (`/admin/accounts/me`) / **My profile** (`/verification/profile`) link, and a Sign out item; dismisses on outside click or Escape. Wired into `components/StaffShell.jsx` (Admin) and `pages/verifier/VerifierShell.jsx` (Verifier). Matches the live Figma `🟢 AD · Account menu · Sign out hidden` (`812:11732`) and `🟢 VR · Account menu · Sign out hidden` (`812:11740`).
- Added a `usage-no-results` preview state to `pages/sources/SourceDialog.jsx` ("No matching plant uses found" / "Close this dialog to adjust the filter and see other uses.", with the illustrative-deletion note replaced and Report problem always offered). Matches the live Figma `🟢 AD-4.2 · Source details · Used in · no-results · Draft for analyst review` (`1131:15108`).
- Integration fixes: resolved `VerifierShell.jsx` merge conflict with PR #28, preserved **My account** and **My profile** links inside `AccountMenu`, restored the rail `border-top` divider on `.staff-account-trigger`, constrained popover width to `min(196px, 100%)`, and moved the `LOG.md` entry under `## 📋 Changelog Entries`.
- Validation: `npm run lint`, `npm run build:client`, and `git diff --check` passed. Verified in browser at `1440×900` and `390×844` across `/admin`, `/admin/accounts/me`, `/verification`, `/verification/profile`, and `/admin/sources?preview=usage-no-results` with zero console errors or horizontal overflow.
- Branch: `feat/web/account-menu-and-source-no-results` from `dev`.
