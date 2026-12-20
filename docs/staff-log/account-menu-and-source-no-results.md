# AD Account menu, VR Account menu, AD-4.2 Source details no-results

## 2026-12-20 · Initial implementation

- Added `components/useSignOutDialog.jsx`, extracting the shared sign-out confirmation state from `StaffSignOut` so it can be reused by a menu item, not only a standalone button.
- Added `components/AccountMenu.jsx`: a chevron-triggered popover anchored above the rail identity, showing name/role, a divider, and a Sign out item; dismisses on outside click or Escape. Wired into `components/StaffShell.jsx` (Admin) and `pages/verifier/VerifierShell.jsx` (Verifier), replacing the always-visible identity block and separate Sign out button. Matches the live Figma `🟢 AD · Account menu · Sign out hidden` (`812:11732`) and `🟢 VR · Account menu · Sign out hidden` (`812:11740`).
- Added a `usage-no-results` preview state to `pages/sources/SourceDialog.jsx` ("No matching plant uses found" / "Close this dialog to adjust the filter and see other uses.", with the illustrative-deletion note replaced and Report problem always offered). Matches the live Figma `🟢 AD-4.2 · Source details · Used in · no-results · Draft for analyst review` (`1131:15108`).
- Validation: `npm run lint` and `npm run build:client` passed. Local Vite smoke build only; interactive browser verification not run this session.
- Branch: `feat/web/account-menu-and-source-no-results` from `dev`.
