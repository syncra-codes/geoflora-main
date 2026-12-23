# PLAN-BE-01 — Foundation, Architecture, Local Environment & Seeding

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-01`
> - **Dependencies:** None (first module)
> - **Suggested Branch:** `chore/backend/foundation-and-seed`
> - **Status:** Implemented in `chore/backend/foundation-and-seed` (`2026-12-23`); see §8

---

## 1. Scope & Goals
Establish the layered Express architecture, local MongoDB connection, Vite `/api` proxy, shared error format, required packages, environment template, and repeatable seed script so every subsequent backend module builds on a clean, testable baseline.

## 2. Current State vs Target Changes
| Area | Current State | Target State |
| --- | --- | --- |
| Entry point | `server/server.js` creates Express app and calls `app.listen()` inline | Split `server/app.js` (exports configured Express `app` for Supertest) from `server/server.js` (connects DB and starts listening) |
| Database | No Mongoose connection helper | `server/config/db.js` connects to local MongoDB via `MONGODB_URI` with clean startup/shutdown handling |
| Client dev proxy | `client/vite.config.js` has no proxy | Proxy `/api` → `http://localhost:5050` so portal talks to local API seamlessly |
| Error handling | `error.middleware.js` returns a stack trace unless `NODE_ENV=production` | Consistent JSON error envelope `{ error: { code, message, details? } }`, no stack in responses, centralized `404` handler |
| Env loading | `dotenv.config()` runs after `config/index.js` has read `process.env` | Load `.env` in its own module imported first, before any config import |
| Legacy routes | `/api/auth`, `/api/flora`, `/api/submissions`, `/api/gis` with no authentication | Remove these routes, their controllers and the `Flora` / `Submission` models; BE-02 onward adds the replacements |
| Packages | `express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `cors`, `dotenv`, `multer` (`^1.4.5-lts.1`) | Add `helmet`, `express-rate-limit`, `cookie-parser`, `nodemailer`, `sharp`, spreadsheet parser (`xlsx` or `exceljs`), validation library (`zod`), `jest`, `supertest`, `cross-env`; review/upgrade `multer` if needed |
| Seeding | None | Idempotent `server/scripts/seed.js` creating the owner `super_admin`, a sample Admin and Verifier, the 39 Luzon provinces (codes match `public-site/public/luzon-province-records.json`), sources (including PITAHC Directory of Herbs), **all 10 non-negotiable PITAHC herbs** (listed in [PLAN-BE-00](PLAN-BE-00.md)), at least 1 toxic sample plant (e.g., Oleander) for `isToxic` safety testing, safety warnings, and baseline release |

## 3. Technical Design

### 3.1 Layered Directory Structure
```text
server/
├── config/          # index.js (env parsing & defaults), db.js (Mongoose connect)
├── controllers/     # Thin HTTP handlers (parse input → call service → format response)
├── middleware/      # auth, rbac, validate, rateLimit, exif, error, notFound
├── models/          # Mongoose schemas (BE-02)
├── routes/          # public/, portal/, mobile/, media/ route groups
├── services/        # Business logic (workflow, releases, import, audit, email, media)
├── scripts/         # seed.js (idempotent), reset-dev.js (local dev/test only)
├── tests/           # Jest + Supertest suites (BE-10)
├── app.js           # Express app factory (no listen)
└── server.js        # DB bootstrap + app.listen(PORT)
```

### 3.2 Standard Response & Error Format
- Success responses return explicit resource objects or `{ data, meta }` for paginated lists (`page`, `limit`, `total`).
- Error responses use one consistent shape across every API group:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable explanation.",
      "details": [{ "field": "email", "message": "Enter a valid email address." }]
    }
  }
  ```

### 3.3 Environment Variables (`.env.example`)
Migrate existing `server/config/index.js` and root `.env.example` away from single `JWT_SECRET` / `CORS_ORIGIN`. Keep real secrets out of Git and resolve `.env` relative to `server/` (via `import.meta.url`) so `node server/server.js` from repo root and `npm run dev --prefix server` load the exact same file.

- `PORT=5050`
- `NODE_ENV=development`
- `MONGODB_URI=mongodb://127.0.0.1:27017/geoflora` *(Stage A local MongoDB on Kyle's laptop; swap to Atlas `mongodb+srv://...` when deploying `server/` to **Render** in Stage B)*
- `MONGODB_URI_TEST=mongodb://127.0.0.1:27017/geoflora_test`
- `CORS_ORIGINS=http://localhost:5173,http://localhost:3000` *(comma-separated allowlist covering local Vite `client/` + Next `public-site/`; add the Vercel `main` production/preview origin(s) when deploying to **Render** in Stage B if cross-origin)*
- `TRUST_PROXY=0` *(`0` locally on laptop; set `1` when deployed on **Render** behind HTTPS proxy so `express-rate-limit` reads real client IPs and `Secure` cookies work)*
- `JWT_ACCESS_SECRET=` / `JWT_REFRESH_SECRET=`
- `JWT_PORTAL_ACCESS_TTL=15m` / `JWT_PORTAL_REFRESH_TTL=7d` *(decided in BE-03)*
- `JWT_MOBILE_ACCESS_TTL=30m` / `JWT_MOBILE_REFRESH_TTL=30d` *(decided in BE-03)*
- `SEED_ADMIN_EMAIL=` / `SEED_ADMIN_PASSWORD=` / `SEED_ADMIN_NAME=`
- `SMTP_HOST=` / `SMTP_PORT=` / `SMTP_USER=` / `SMTP_PASS=` / `SMTP_FROM=` *(optional in Stage A — console/in-memory capture locally; live provider before Stage B Render deploy, BE-09)*
- `MEDIA_BUCKET_NAME=media` / `MEDIA_MAX_BYTES=5242880` *(MongoDB GridFS, BE-09)*

## 4. Processes & Operations
- **Local startup:** start local MongoDB → run `npm run seed --prefix server` (safe to rerun) → run `npm run dev:server` and `npm run dev:client`.
- **Env hygiene & media storage:** ensure `.env` / `server/.env` are ignored in `.gitignore`. Uploaded plant and sighting images are stored directly inside MongoDB GridFS (`media.files` / `media.chunks`), not on the local filesystem.
- **Request flow rule:** route → middleware (`auth`, `rbac`, `validate`, `rateLimit`) → controller → service → model. Controllers never contain raw Mongoose aggregation or business state rules.

## 5. Security & Edge Cases
- Fail fast on startup if required secrets (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) are missing in non-test mode.
- Never log secrets, raw passwords, or full Authorization headers.
- Do not expose stack traces in error responses when `NODE_ENV === 'production'`.
- Guard `reset-dev.js` so it refuses to run if `NODE_ENV === 'production'` or the DB URI is not local.

## 6. Open Decisions
- None blocking BE-01 directly (choice between `zod` vs `joi` and `xlsx` vs `exceljs` can be finalized in the BE-01 PR).

## 7. Acceptance Criteria & Verification
- `server/app.js` exports `app` without binding a port; `GET /health` responds `200` with `{ status: 'ok', service: 'geoflora-api' }`.
- Unknown routes return `404` using the standard error envelope.
- `server/config/db.js` connects to local MongoDB cleanly and exits gracefully on `SIGINT`/`SIGTERM`.
- `client/vite.config.js` proxies `/api` to `http://localhost:5050`.
- `node server/scripts/seed.js` succeeds twice in a row with zero duplicate records.
- Jest + Supertest smoke test confirms `GET /health` and `404` envelope pass.
- A value set only in `.env` (for example `PORT`) takes effect when the server starts.
- The seed script is delivered in two steps: BE-01 adds the script and database connection; BE-02 fills it once the models exist.

## 8. Implementation Notes (`2026-12-23`)
- **Port `5050`, not `5000`:** on Kyle's laptop Windows reserves `5000` for Laravel Herd's helper service, and macOS uses it for AirPlay. Node cannot open it.
- **Mongoose 9:** every Mongoose 8 release depends on a MongoDB driver with published advisories. No code depended on version 8 yet.
- **Validation library:** `zod`.
- **Spreadsheet parser:** `exceljs` is the choice, installed with BE-08. It pulls in an `unzipper` release with a published advisory, so it stays out until it is used.
- **Not wired yet:** `cookie-parser` and `express-rate-limit` (BE-03), `multer` and `sharp` (BE-09), `nodemailer` (BE-09).
- **CI:** the server tests do not run in GitHub Actions yet (open in [PLAN-BE-10](PLAN-BE-10.md)).
