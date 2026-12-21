# PLAN-BE-09 — Media (Images) & Email Notification Services

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-09`
> - **Dependencies:** [PLAN-BE-01](PLAN-BE-01.md), [PLAN-BE-03](PLAN-BE-03.md), [PLAN-BE-04](PLAN-BE-04.md)
> - **Suggested Branch:** `feat/backend/media-and-email`
> - **Status:** Planned

---

## 1. Scope & Goals
Implement two supporting infrastructure services:
1. **Image Service:** Safe upload validation, EXIF/GPS metadata stripping, `sharp` resizing/compression, and local disk storage under `server/uploads/` **`(open: long-term storage)`**.
2. **Email Service:** Automatic transactional emails via `nodemailer` over SMTP **`(open: provider & free-plan limits)`** with delivery tracking and safe retry.

## 2. Image Service (`server/services/media.service.js` + `exif.middleware.js`)
- **Upload validation (`multer`):**
  - Allowed MIME types & extensions: `image/jpeg`, `image/png`, `image/webp`.
  - Size cap: `5 MB` per image (matches Plant Editor UI limit).
  - Verify magic bytes / decode via `sharp` so spoofed non-image files are rejected (`400 INVALID_IMAGE`).
- **EXIF / GPS stripping & resize:**
  - `sharp` re-encodes every uploaded image **without** calling `.withMetadata()`, stripping all EXIF/GPS/camera tags automatically before writing to disk.
  - Generate normalized WebP output (e.g., max width `1200 px` for detail view and `400 px` thumbnail for catalog cards/mobile sync).
- **Local storage layout (`UPLOAD_DIR`, default `server/uploads/`):**
  - Save under generated UUID filenames (`plants/<uuid>.webp`, `sightings/<uuid>.webp`) — never trust user-supplied filenames.
  - Serve safely via static route or download helper with strict path-traversal guard (`resolvedPath.startsWith(uploadRoot)`).
  - Keep `server/uploads/` in `.gitignore`.
- **Storage interface boundary:** Abstract `saveImage()` / `deleteImage()` behind `media.service.js` so swapping local disk for S3/R2/Cloudinary later requires zero controller changes.

## 3. Email Notification Service (`server/services/email.service.js`)
- **Transport:** `nodemailer` configured purely from `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
- **Local dev fallback:** When SMTP credentials are absent in `NODE_ENV=development` or `test`, log/capture outgoing messages safely in memory or Ethereal/Mailtrap instead of crashing workflow endpoints.
- **Notification triggers:**
  1. **Sent for Verifier review** (catalog entry or GIS record handed off to `admin`).
  2. **Changes requested / rejected** (returned to `super_admin` with summary).
  3. **Staff account invited / temporary password reset** (sends setup instructions + temporary password — never logs plaintext password).
  4. **Credential change request submitted / decided** (Verifier ↔ Admin).
- **Delivery status tracking & retry:**
  - Minimal `notifications` / delivery log record: `{ id, type, recipientEmail, subject, status: 'queued' | 'sent' | 'failed', attempts, lastError, targetType, targetId, sentAt }`.
  - **Non-blocking rule:** Email failures must **never** roll back saved workflow decisions or account updates. Failed deliveries can be retried via `POST /api/portal/admin/notifications/:id/retry` without repeating the underlying review action.

## 4. Security & Edge Cases
- Never store raw user filenames or accept SVG uploads (XSS vector).
- Never persist raw unstripped uploads to disk (process buffer in memory via `multer.memoryStorage()` → `sharp` → write clean WebP).
- Never put real SMTP credentials or passwords into source code or `LOG.md`.
- Rate-limit notification retry endpoints to respect SMTP free-plan caps.

## 5. Open Decisions
- **`(open)` Long-term image storage:** Local disk for capstone demo vs cloud object storage (S3 / Cloudflare R2 / Cloudinary) later.
- **`(open)` SMTP provider & free-plan limits:** Select provider (e.g., Mailtrap for dev, Brevo / Resend / Gmail SMTP for demo) and record daily/monthly sending limits.

## 6. Acceptance Criteria & Verification
- Uploading a JPEG containing EXIF GPS tags saves a stripped `.webp` file whose metadata contains **zero** GPS tags.
- Uploading a renamed text file (`.jpg` extension) or `> 5 MB` file returns `400` / `413`.
- Filename traversal attempts (`../../etc/passwd`) are neutralized by UUID naming and path guards.
- Simulating SMTP failure during a workflow handoff still saves the workflow transition and marks the notification `failed` so retrying succeeds later without duplicating the review decision.
