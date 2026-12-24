# PLAN-BE-04 — Workflow Engine & Audit Log Service

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Module ID:** `BE-04`
> - **Dependencies:** [PLAN-BE-02](PLAN-BE-02.md), [PLAN-BE-03](PLAN-BE-03.md)
> - **Suggested Branch:** `feat/backend/workflow-and-audit`
> - **Status:** Implemented (`feat/backend/workflow-and-audit`); decisions 15 and 18 use their listed defaults

---

## 1. Scope & Goals
Centralize the canonical review state machine (`Draft` → `Published`) for catalog entries (`plants`), occurrence records (`records`), and crowd sightings (`sightings`), enforce all transition and readiness rules server-side, and provide an append-only `auditLogs` service recording who changed what and when.

## 2. Canonical Status Model
| Status Key | Screen Label | Meaning |
| --- | --- | --- |
| `draft` | Draft | Editable work-in-progress prepared by Admin (`super_admin`) |
| `in_admin_review` | Awaiting admin | Submitted or triaged, awaiting Admin check before handoff |
| `in_verifier_review` | Awaiting verifier | Handed off to Verifier (`admin`); locked from Admin editing until returned |
| `changes_requested` | Changes requested | Returned with mandatory reason (min 10 chars) for correction |
| `approved` | Verifier approved | Passed verification; ready for Admin release publication (**does not publish itself**) |
| `published` | Published | Included in a live release snapshot (`BE-05`) |

## 3. Role-Gated Transition Matrix
All transitions run inside `server/services/workflow.service.js` — controllers never assign `status` directly.

| From | To | Allowed Role | Required Guard / Payload |
| --- | --- | --- | --- |
| `draft` | `in_admin_review` | `super_admin` | Required fields present; if `isToxic`, warning + safety source required |
| `in_admin_review` | `in_verifier_review` | `super_admin` | 4 Admin review checks all `true`; no linked source flagged `problem_found` |
| `in_admin_review` | `changes_requested` | `super_admin` | `reason` (10–500 chars) |
| `in_verifier_review` | `approved` | `admin` | 4 Verifier review checks all `true` |
| `in_verifier_review` | `changes_requested` | `admin` | `reason` (10–500 chars); request changes, reject or flag, recorded as the review's `decision` |
| `changes_requested` | `in_verifier_review` | `super_admin` | Only when the Verifier returned it (`returnedByRole: 'admin'`); re-run readiness checks |
| `changes_requested` | `in_admin_review` | `super_admin` | When the Admin review returned it; re-run readiness checks |
| `approved` | `published` | `super_admin` (via Releases `BE-05` only) | Included in atomic release publish |

*(Editing an already-`published` plant or record moves the mutable copy back to `draft` without altering the live `releaseItems` snapshot.)*

### 3.1 Crowd Sightings (two-step; decision 15)
| From | To | Allowed Role | Payload |
| --- | --- | --- | --- |
| `submitted` | `in_verifier_review` | `super_admin` | 4 triage checks all `true` (photo usable, location plausible, not a duplicate, species match reasonable) |
| `submitted` / `returned` | `returned` / `rejected` | `super_admin` | `triageNote` (10–500); the submitter is not notified |
| `in_verifier_review` | `approved` (Tier 2) | `admin` | 3 checks all `true` (species matches photo, province plausible, photo is clear evidence) |
| `in_verifier_review` | `kept_unverified` (Tier 1) | `admin` | none |
| `in_verifier_review` | `rejected` | `admin` | `rejectionReason` (required, max 500); the submitter can read it |

Tier is derived: `approved` is Tier 2, everything else is Tier 1. An approved sighting is promoted to a `record` with status `approved`, so it goes live at the next release.

### 3.2 Undo (decision 18)
Verifier decisions on entries, records, sightings and name issues set `undoUntil = now + 10 s`. The same reviewer may call `POST /api/portal/verifier/decisions/:reviewId/undo`, which restores `previousStatus` and writes a second audit entry. Notifications, sighting promotion and publish eligibility wait until the window closes. The server allows 2 s of network slack.

## 4. Readiness Gates (Server-Enforced)
- **Catalog plant entry** (same list as the editor): `englishName`, `tagalogName`, `scientificName` and at least one part used; `summary`; `isToxic` chosen; `description` and `habitat`; a usable source (not geographic-only, not `problem_found`) on both `basic` and `overview`. If toxic: toxic parts, a `safety` source, `toxicWarningText`, and empty `preparationNotes`.
- **Completeness:** `completeness` is the rounded percentage of those checks that pass, stored on every save so the catalog list can filter on it.
- **Admin review checks:** catalog — names complete, every use has a source, safety wording clear, toxic warning present. GIS — record complete, every claim sourced, safety wording visible where required, no blocking source problem.
- **Unblocked sources:** Any linked source with `checkStatus === 'problem_found'` blocks handoff to `in_verifier_review` and blocks release publication.
- **Occurrence record:** valid `plantId`, `location` (GeoJSON `Point` inside Luzon), matching `provinceId`, `sourceLabel`, `observationYear`, `confidence`.
- **Crowd sighting promotion:** when an approved sighting is promoted into `records`, copy `location`, `provinceId`, and photo reference (`imageFileId` / `thumbFileId`) — **do not** copy `userId` or submitter display name onto public-facing fields.

## 5. Immutable Audit Log Service (`server/services/audit.service.js`)
- `recordAudit({ actor, action, targetType, targetId, summary, metadata })` (`metadata` carries the reviewer's `note` and the `checks` shown in the activity detail dialog):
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
- Two-step crowd sighting approval is **decided**. Its tiers, visibility and hand-off (decision 15) and the undo window (decision 18) are `(open)`.

## 8. Acceptance Criteria & Verification
- Invalid jumps (e.g., `draft` → `published`, `in_verifier_review` → `published`) return `409 INVALID_TRANSITION`.
- Verifier approval sets `status: 'approved'` and **never** alters the live release.
- Transitioning with fewer than 4 checks or a `< 10` char rejection reason returns `400 VALIDATION_ERROR`.
- Every successful transition writes both a `reviews` document and an `auditLogs` document.
- No HTTP endpoint modifies or deletes `auditLogs` rows.

## 9. As Built
- **Step names:** `submit`, `send_to_verifier`, `return_with_notes`, `resubmit`, `approve`, `request_changes`, `reject` (entries), `flag` (records) and `reopen`. Sightings: `triage_approve`, `triage_return`, `triage_reject`, `approve`, `keep_unverified`, `reject`.
- `send_to_verifier` also re-runs the readiness checks, because an entry can be edited while it waits for the Admin.
- `reopen` covers `approved` as well as `published`, so edited content is always reviewed again.
- A sighting must be matched to a catalog plant before `triage_approve`, because a record cannot exist without one.
- A record made from a sighting gets `confidence: medium`, since the app sends none.
- **For BE-05:** promotion is not on a timer. Call `promoteSettledSightings(actor)` before listing what waits for publishing, and leave out plants and records whose latest decision can still be undone.
- **For BE-06:** add the transition routes, store `completeness` on every save with `catalogReadiness`, and refuse edits while `in_verifier_review`.
- **No transaction:** the local MongoDB is a single server. Every check runs first, the status moves in one guarded write, then the review and log are added. A crash in between would leave a status change without its log; Atlas (Stage B) can wrap them in a transaction.
- Name-issue decisions and their undo came with the names routes (BE-06), and review emails with BE-09 §3.
