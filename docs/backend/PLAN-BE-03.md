# PLAN-BE-03 — Security, Authentication & RBAC

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-03`
> - **Dependencies:** [PLAN-BE-01](PLAN-BE-01.md), [PLAN-BE-02](PLAN-BE-02.md)
> - **Suggested Branch:** `feat/backend/auth-and-rbac`
> - **Status:** Implemented (`2026-12-23`), except `credential-request` (moved to BE-09)

---

## 1. Scope & Goals
Implement secure password hashing, short-lived JWT access tokens with refresh token rotation/revocation, authentication and RBAC middleware enforced on every portal route, global security middleware (`helmet`, strict local CORS, rate limiting, input validation), staff account guardrails, and `/api/portal/auth/*`.

## 2. Current State vs Target Changes
- Legacy `auth.controller.js` returns HTTP 501; `auth.middleware.js` and `rbac.middleware.js` are placeholders.
- Target implements full portal authentication and shared auth helpers reusable by mobile auth (`BE-07`).

## 3. Technical Design

### 3.1 Password & Token Strategy
- Hash passwords with `bcryptjs` (cost factor 10–12).
- Password policy (matches staff UI previews): minimum **10 characters**, at least **one letter** and **one number**, must differ from temporary/current password.
- **Access token:** short-lived signed JWT (`sub: userId`, `role`, `tv: tokenVersion`).
- **Refresh token:** signed with a separate `JWT_REFRESH_SECRET` (or opaque hashed token stored per session/device), rotated on refresh, invalidated immediately when `tokenVersion` increments (password change, password reset, disable account, sign out all devices).
- **Token lifetimes (decided):** Portal `15m` access / `7d` refresh; Mobile `30m` access / `30d` refresh.

### 3.2 Middleware Stack
- `app.set('trust proxy', config.trustProxy)` (`0` locally on laptop; `1` when deployed to **Render** behind HTTPS proxy so `express-rate-limit` reads real client IPs and `Secure` cookies work in production).
- `helmet()` enabled globally with sane defaults.
- `cookie-parser()` for reading `HttpOnly` refresh cookies on web portal endpoints.
- `cors({ origin: allowlistFn, credentials: true })` parsing comma-separated `CORS_ORIGINS` (`http://localhost:5173`, `http://localhost:3000` locally, plus Vercel `main` production/preview origin(s) when connected to **Render** in Stage B if called cross-origin).
- **Cookie attributes by deployment mode:**
  - Same-origin proxy mode (Vite `/api` proxy locally **and** recommended Vercel `/api/:path*` rewrite → **Render** in Stage B): `HttpOnly; SameSite=Lax` (add `Secure` in HTTPS production).
  - Direct cross-origin **Render** domain (no Vercel rewrite): requires `HttpOnly; SameSite=None; Secure` over HTTPS (or Bearer refresh tokens).
- `express-rate-limit`:
  - Strict limiter on login, password reset/setup, and refresh endpoints.
  - Dedicated limiter on mobile sighting submissions (`BE-07`).
- Input validation middleware (`validate(schema)`) rejecting unknown or malformed fields with `400 VALIDATION_ERROR`.
- `requireAuth`: verifies JWT, checks user still exists, `status === 'active'`, and `tokenVersion` matches.
- `requireRole(...roles)`: verifies `req.user.role` is allowed, returning `403 FORBIDDEN` otherwise.

### 3.3 Portal Auth Endpoints (`/api/portal/auth/*`)
| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/portal/auth/login` | Public (rate-limited, portal-only users) | Authenticate `super_admin` or `admin`; reject `mobile_user` with `403`; return `ACCOUNT_DISABLED`, `PASSWORD_CHANGE_REQUIRED` or `429 TOO_MANY_ATTEMPTS` (the UI's disabled, setup and paused screens) |
| `POST` | `/api/portal/auth/refresh` | Valid refresh token | Rotate and issue new access + refresh tokens |
| `POST` | `/api/portal/auth/logout` | Authenticated | Revoke current refresh token / session |
| `POST` | `/api/portal/auth/setup-password` | `mustChangePassword` token | First sign-in or post-reset temporary password replacement |
| `POST` | `/api/portal/auth/change-password` | Authenticated | Replace current password; increment `tokenVersion` (invalidate other sessions) |
| `GET` | `/api/portal/auth/me` | Authenticated | Return current staff profile, role, `isOwner`, access level, profession and affiliation |
| `GET` | `/api/portal/auth/sessions` | Authenticated | List signed-in devices: label, last active, current flag |
| `POST` | `/api/portal/auth/sessions/revoke-others` | Authenticated | Revoke every session except the current one |
| `POST` | `/api/portal/auth/credential-request` | `admin` (Verifier) | Multipart: requested profession and affiliation, reason, evidence file (PDF, JPG or PNG up to 5 MB) |

### 3.4 Mandatory Staff Account Safeguards
- **No public staff sign-up:** `/api/portal/auth/register` does **not** exist.
- **Immutable Admin display name:** `super_admin` cannot edit their own `displayName` so audit logs remain accurate.
- **Last active `super_admin` protection:** Attempting to disable or downgrade the last `status: 'active'` `super_admin` returns `409 CONFLICT` (`LAST_SUPER_ADMIN`).
- **Session expiry:** `login`, `refresh` and `me` return `accessExpiresAt` and `sessionExpiresAt` so the UI can show its ending-soon and expired screens.
- **Owner protection:** only an owner manages `super_admin` accounts; the owner cannot be disabled or demoted.
- **Read-only accounts:** `accessLevel: 'read_only'` denies every mutation with `403 READ_ONLY_ACCESS`, except the user's own password and sessions.
- **Role-boundary enforcement:** Every `/api/portal/admin/*` route requires `super_admin`; every `/api/portal/verifier/*` route requires `admin` (explicitly decide if `super_admin` may read verifier queues — default is strict separation).
- **Generic auth errors:** Invalid email/password returns the same generic `401 INVALID_CREDENTIALS` message to prevent account enumeration.

## 4. Processes & Operations
- Staff onboarding: `super_admin` creates account → temporary password issued → email sent via `BE-09` → user completes `/setup-password` on first login before accessing workspace routes.
- Account lock/disable flow: updating `status` to `disabled` revokes all sessions, increments `tokenVersion` and writes an `auditLogs` entry (`BE-04`).

## 5. Open Decisions
- None — JWT lifetimes (`15m`/`7d` portal, `30m`/`30d` mobile) and `HttpOnly; SameSite=Lax` cookie transport (same-origin Vite `/api` proxy locally and Vercel `/api/:path*` rewrite → Render in Stage B) are **decided**.

## 5.1 Implementation Decisions
- The refresh token is random and stored only as an HMAC (keyed with `JWT_REFRESH_SECRET`), in the `gf_refresh` cookie.
- A session ends 7 days after sign-in; refreshing does not extend it. A replaced token used again more than 10 seconds later ends the session.
- Every request reads the session and account, so signing out or disabling takes effect at once.
- Failed attempts per 15 minutes: 10 per email, 30 per address. Successful requests are not counted.
- Sign-in with a temporary password returns `403 PASSWORD_CHANGE_REQUIRED` with a 15-minute `details.setupToken`; `setup-password` takes `{ setupToken, newPassword }`.
- The account guards are in `server/services/accountGuards.js`; the BE-06 account routes call them. A read-only Admin does not count as an active Admin for `LAST_SUPER_ADMIN`.
- `credential-request` needs a file upload, so it is built with the media service (BE-09).

## 6. Acceptance Criteria & Verification
- Unauthenticated calls to any `/api/portal/admin/*` or `/api/portal/verifier/*` route return `401`.
- `admin` (Verifier) calling a `super_admin` (Admin) route returns `403`.
- `mobile_user` calling `/api/portal/auth/login` returns `403`.
- Disabling the last active `super_admin` returns `409`.
- Admin self-rename attempt is rejected (`403` / `400`).
- Rate limiter returns `429` after exceeding configured login threshold.
- Changing password revokes prior refresh tokens.
- Revoking other sessions leaves the current one signed in.
- A non-owner `super_admin` cannot create or change a `super_admin` account (`403`).
