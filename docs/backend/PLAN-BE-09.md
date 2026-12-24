# PLAN-BE-09 — Media (Images) & Email Notification Services

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-09`
> - **Dependencies:** §2 media: [PLAN-BE-01](PLAN-BE-01.md), [PLAN-BE-03](PLAN-BE-03.md). §3 email: [PLAN-BE-04](PLAN-BE-04.md)
> - **Suggested Branches:** `feat/backend/media` (built before BE-05), then `feat/backend/email`
> - **Status:** Implemented

---

## 1. Scope & Goals
Implement two supporting infrastructure services:
1. **Image Service (MongoDB GridFS):** Safe in-memory upload validation, optional EXIF GPS fallback read, full EXIF/XMP/IPTC metadata stripping, `sharp` WebP resizing/compression, binary persistence inside **MongoDB GridFS** (`media` bucket), and controlled streaming via `GET /api/media/:fileId`.
2. **Email Service:** Automatic transactional emails via `nodemailer` over SMTP (Stage A local dev: **console/in-memory capture**; live SMTP provider **`(open)` before Stage B Render deployment**) with delivery tracking and safe retry.

## 2. Image Service (`server/services/media.service.js` + `exif.middleware.js` + `routes/media.routes.js`)
- **Upload validation (`multer.memoryStorage()`):**
  - Review/upgrade `server/package.json` `multer` (`^1.4.5-lts.1`) for current security patches during `BE-01`/`BE-09`.
  - Allowed MIME types & extensions: `image/jpeg`, `image/png`, `image/webp`.
  - Size cap: `MEDIA_MAX_BYTES` (default `5 MB`, matches Plant Editor UI limit).
  - Verify magic bytes / decode via `sharp` so spoofed non-image files are rejected (`400 INVALID_IMAGE`).
- **Credential evidence:** also accept `application/pdf` for credential requests only. Store it unchanged with `ownerType: 'credential'`, always `restricted`, readable by Admins and the requester, and served as an attachment.
- **Optional EXIF GPS extraction & full metadata stripping:**
  - When a sighting upload omits explicit coordinates, an EXIF helper may read GPS `{ lat, lng }` in memory **before** image processing to populate `location` (`BE-07`).
  - `sharp` then re-encodes every uploaded image **without** calling `.withMetadata()`, stripping all EXIF/GPS/XMP/IPTC/camera/owner tags from the stored image bytes automatically.
  - Generate normalized WebP outputs: full detail view (`max width 1200 px`) and thumbnail (`max width 400 px`).
- **MongoDB GridFS persistence (`MEDIA_BUCKET_NAME`, default `media`):**
  - Stream WebP buffers directly into `mongoose.mongo.GridFSBucket` (`media.files` and `media.chunks`) — no local disk files, no 16 MB BSON document bloat, and included automatically in MongoDB backups.
  - Generate UUID filenames (`plants/<uuid>.webp`, `sightings/<uuid>.webp`) — never trust user-supplied filenames.
  - Store metadata: `{ ownerType: 'plant' | 'sighting' | 'credential', ownerId, variant: 'full' | 'thumb', visibility: 'public' | 'restricted', uploadedBy }`.
  - New uploads default to `visibility: 'restricted'`; publishing or rolling back a release (`BE-05`) calls `reconcilePublicVisibility(liveFileIds)` so referenced files in the active live release are `'public'` and files outside the active release revert to `'restricted'`.
  - **Retention rule:** Never hard-delete GridFS files still referenced by any historical `releaseItems` snapshot so release rollbacks never produce broken images.
- **Controlled media serving (`GET /api/media/:fileId`):**
  - Validate `fileId` is a valid `ObjectId` (`400`/`404` otherwise).
  - Access check: allow unauthenticated read **only** when `metadata.visibility === 'public'`. When `'restricted'`, require authenticated `super_admin` / `admin` or the owning `uploadedBy` `mobile_user` (return `403`/`404` otherwise).
  - **Vercel Stage B note:** Using a `/api/:path*` proxy rewrite in `vercel.json` keeps `<img src="/api/media/:fileId">` same-origin on Vercel so `HttpOnly` auth cookies work automatically for `restricted` draft/pending images.
  - Stream bytes with `Content-Type: image/webp`, `ETag`, `Cache-Control` (`public, max-age=31536000, immutable` for public snapshots; `private, no-store` for restricted), and `X-Content-Type-Options: nosniff`. Never emit `uploadedBy` or user info in headers.
- **Storage interface boundary:** Abstract `saveImage()`, `getImageStream()`, `reconcilePublicVisibility()`, and `deleteImage()` behind `media.service.js` so swapping MongoDB GridFS for S3/R2/Cloudinary post-capstone requires zero controller changes.

### As Built (§2)

- `media.service.js` has `saveImage`, `saveEvidence`, `findFile`, `openFile`, `canView`, `reconcilePublicVisibility` and `deleteImage`. BE-06 uploads plant pictures through `receiveFile`; BE-07 puts it and `readGps` on the sighting route.
- The type is taken from the file's first bytes. Pictures over 50 million pixels are refused, and a photo is turned upright before its details are dropped.
- Both sizes are encoded before either is stored.
- Staff see private files with their Bearer token or with the `gf_media` cookie, a read-only token that is sent only to `/api/media` and ends with the session. The refresh cookie keeps its narrower path.
- Every refusal is `404`, so a private file looks the same as a missing one.
- A file held by any release cannot be deleted (`409 FILE_IN_RELEASE`). This reads `snapshot.imageFileId` and `snapshot.thumbFileId`, so BE-05 snapshots must keep those names.
- App users reading their own private photo needs the mobile token from BE-07.

## 3. Email Notification Service (`server/services/email.service.js`)
- **Transport:** `nodemailer` configured purely from `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
- **Stage A local dev mode (decided):** Capture outgoing messages safely via console/in-memory log when SMTP credentials are absent in `NODE_ENV=development` or `test` — all records still persist in `notifications` so delivery tracking and retry endpoints work end-to-end without blocking local development.
- **Temporary passwords in Stage A:** when capturing to the console and `NODE_ENV !== 'production'`, print the full invite, including the temporary password, to the local console only. Never store it in `notifications`, `auditLogs` or a response.
- **Notification triggers:**
  1. **Sent for Verifier review** (catalog entry or GIS record handed off to `admin`).
  2. **Changes requested / rejected** (returned to `super_admin` with summary).
  3. **Staff account invited / temporary password reset** (sends setup instructions + temporary password; the password is never persisted or logged outside the Stage A console capture above).
  4. **Credential change request submitted / decided** (Verifier ↔ Admin).
- **Delivery status tracking & retry:**
  - Minimal `notifications` / delivery log record: `{ id, type, recipientEmail, subject, status: 'queued' | 'sent' | 'failed', attempts, lastError, targetType, targetId, sentAt }`.
  - **Non-blocking rule:** Email failures must **never** roll back saved workflow decisions or account updates. Failed deliveries can be retried via `POST /api/portal/admin/notifications/:id/retry` without repeating the underlying review action.

### As Built (§3)

- `email.service.js` sends through SMTP when `SMTP_HOST` is set. Without it, development prints the message on the console and production marks it `failed`.
- Built with BE-06: the invite, password reset, and credential request submitted and decided. Each is logged in `notifications` without its text.
- Review emails: sending an entry or map record to review emails every Verifier who can make changes. A Verifier returning, rejecting or flagging one emails the Admin who sent it, or every Admin if that account can no longer make changes. Approvals send nothing, and neither do sightings or name decisions.
- An email about a Verifier's decision waits as `queued` until the undo window has closed (about 13 s), and an undo deletes it. The server looks for due emails every 10 s and when it starts, so it arrives up to about 25 s after the decision.
- The text is stored (never returned by the API) so a failed email can be retried: `GET /api/portal/admin/notifications` and `POST /:id/retry`, at most 10 retries a minute for each Admin. An invite or reset holds a password, so its text is not stored; reset the password again instead.
- An email still `queued` with an attempt made, left by a server that stopped while sending, is not retried by itself.

## 4. Security & Edge Cases
- Never store raw user filenames or accept SVG uploads (XSS vector).
- Never persist raw unstripped uploads anywhere (process buffer in memory via `multer.memoryStorage()` → optional GPS read → `sharp` strip/resize → stream clean WebP to MongoDB GridFS).
- Never put real SMTP credentials or passwords into source code or `LOG.md`.
- Rate-limit notification retry endpoints to respect SMTP free-plan caps.

## 5. Open Decisions
- **Image storage (decided for v1):** MongoDB GridFS (`media` bucket) with `sharp` WebP compression. Revisit cloud object storage (S3 / Cloudflare R2 / Cloudinary) only if post-capstone traffic outgrows MongoDB storage.
- **Stage A email capture (decided):** Console / in-memory log capture during local development (with full `notifications` DB tracking and retry support).
- **`(open)` Stage B live SMTP provider & free-plan limits:** Choose provider (e.g., Brevo / Resend / Gmail SMTP / Mailtrap) and record daily/monthly sending limits before deploying `server/` to **Render**.

## 6. Acceptance Criteria & Verification
- Uploading a JPEG containing EXIF GPS/camera tags optionally returns GPS `{ lat, lng }` for sighting placement, and persists WebP full + thumbnail files inside MongoDB `media.files` / `media.chunks` whose binary metadata contains **zero** EXIF/GPS/camera tags.
- Unauthenticated `GET /api/media/:fileId` returns `403`/`404` for `restricted` draft/pending images and `200 image/webp` (with zero uploader headers) once marked `public` by a live release.
- Uploading a renamed text file (`.jpg` extension), SVG, or `> 5 MB` file returns `400` / `413`.
- Simulating SMTP failure during a workflow handoff still saves the workflow transition and marks the notification `failed` so retrying succeeds later without duplicating the review decision.
