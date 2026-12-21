# PLAN-BE-04 — Workflow Engine & Audit Log Service

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-04`
> - **Dependencies:** [PLAN-BE-02](PLAN-BE-02.md), [PLAN-BE-03](PLAN-BE-03.md)
> - **Suggested Branch:** `feat/backend/workflow-and-audit`
> - **Status:** Planned

---

## 1. Scope & Goals
Centralize the canonical review state machine (`Draft` → `Published`) for catalog entries (`plants`), occurrence records (`records`), and crowd sightings (`sightings`), enforce all transition and readiness rules server-side, and provide an append-only `auditLogs` service recording who changed what and when.

## 2. Canonical Status Model
| Status Key | Screen Label | Meaning |
| --- | --- | --- |
| `draft` | Draft | Editable work-in-progress prepared by Admin (`super_admin`) |
| `in_admin_review` | In admin review | Submitted or triaged, awaiting Admin check before handoff |
| `in_verifier_review` | In verifier review | Handed off to Verifier (`admin`); locked from Admin editing until returned |
| `changes_requested` | Changes requested | Returned with mandatory reason (min 10 chars) for correction |
| `approved` | Approved | Passed verification; ready for Admin release publication (**does not publish itself**) |
| `published` | Published | Included in a live release snapshot (`BE-05`) |

## 3. Role-Gated Transition Matrix
All transitions run inside `server/services/workflow.service.js` — controllers never assign `status` directly.

| From | To | Allowed Role | Required Guard / Payload |
| --- | --- | --- | --- |
| `draft` | `in_admin_review` | `super_admin` | Required fields present; if `isToxic`, warning + safety source required |
| `in_admin_review` | `in_verifier_review` | `super_admin` | 4 Admin review checks all `true`; no linked source flagged `problem_found` |
| `in_admin_review` | `changes_requested` | `super_admin` | `reason` (10–500 chars) |
| `in_verifier_review` | `approved` | `admin` | 4 Verifier review checks all `true` |
| `in_verifier_review` | `changes_requested` | `admin` | `reason` (10–500 chars) |
| `in_verifier_review` | `draft` *(optional reject)* | `admin` | `reason` (10–500 chars) — non-destructive return |
| `changes_requested` | `in_admin_review` | `super_admin` | Re-run readiness checks |
| `approved` | `published` | `super_admin` (via Releases `BE-05` only) | Included in atomic release publish |

*(Crowd sightings use two additional status values outside catalog authoring: initial `submitted` from mobile and terminal `rejected` with a 10+ char `rejectionReason`. Confirmed **two-step approval**: Admin (`super_admin`) triages first (`submitted` → `in_admin_review` → `in_verifier_review` or `rejected`), then Verifier (`admin`) approves (`in_verifier_review` → `approved`, promoted into `records`) or requests changes. Editing an already-`published` plant transitions the mutable `plants` draft back to `draft` for re-review without altering the active `releaseItems` snapshot.)*

## 4. Readiness Gates (Server-Enforced)
- **Catalog plant entry:** `englishName`, `scientificName`, `description`, `habitat`, at least one linked source for `basic` and `overview`; if `isToxic === true`, `toxicWarningText` and a linked `safety` source are required and `preparationNotes` must be empty.
- **Unblocked sources:** Any linked source with `checkStatus === 'problem_found'` blocks handoff to `in_verifier_review` and blocks release publication.
- **Occurrence record:** valid `plantId`, valid GeoJSON `Point` `location` (`lng` in `[-180, 180]`, `lat` in `[-90, 90]`), valid `provinceId`, `observationYear`, `confidence`; `sourceId` required for `GBIF`/`iNaturalist`/`Excel`/`Manual` and optional (or system `"Community sighting"` source) for `sourceType: 'Sighting'`.
- **Crowd sighting promotion:** when an approved sighting is promoted into `records`, copy `location`, `provinceId`, and photo reference (`imageFileId` / `thumbFileId`) — **do not** copy `userId` or submitter display name onto public-facing fields.

## 5. Immutable Audit Log Service (`server/services/audit.service.js`)
- `recordAudit({ actor, action, targetType, targetId, summary, metadata })`:
  - Snapshots `actorName` and `actorRole` at write time so later changes never alter historical logs.
  - Strips sensitive fields (`password`, `passwordHash`, `token`, `refreshToken`) before persisting `metadata`.
  - Exposes **no** `update` or `delete` API or service methods (append-only).
- Read endpoint (`super_admin` only): `GET /api/portal/admin/audit-logs` with filters (`actorId`, `action`, `targetType`, `dateFrom`, `dateTo`, pagination).

## 6. Processes & Operations
- Every workflow transition executes inside one service method that:
  1. Loads current entity and verifies expected current status (optimistic concurrency / invalid-transition `409 CONFLICT`).
  2. Checks caller role and readiness guards.
  3. Persists updated status + `reviews` entry (and comment if supplied).
  4. Writes immutable `auditLogs` entry.
  5. Enqueues optional email notification hook (`BE-09`) **outside** the critical state write so email outages never roll back a saved decision.

## 7. Open Decisions
- None — two-step crowd sighting approval (Admin `super_admin` triage → Verifier `admin` final approval) is **decided**.

## 8. Acceptance Criteria & Verification
- Invalid jumps (e.g., `draft` → `published`, `in_verifier_review` → `published`) return `409 INVALID_TRANSITION`.
- Verifier approval sets `status: 'approved'` and **never** alters the live release.
- Transitioning with fewer than 4 checks or a `< 10` char rejection reason returns `400 VALIDATION_ERROR`.
- Every successful transition writes both a `reviews` document and an `auditLogs` document.
- No HTTP endpoint modifies or deletes `auditLogs` rows.
