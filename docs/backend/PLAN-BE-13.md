# PLAN-BE-13 — The Two Missing Actions

> - **Module:** `server/` and `client/`
> - **Suggested Branches:** one per step, see §5
> - **Status:** Proposed `2026-12-31`, not started. Waiting on the answers in §7.

## 1. Goal

Finish two things the system can half do:

- **Mark a source as checked** (M1 in [OPEN-ITEMS-KYLE](../OPEN-ITEMS-KYLE.md)).
- **Apply a Verifier's name decision** (M2).

Neither has a Figma screen. Both reuse the existing panels, dialogs and buttons.

## 2. What exists now

| Piece | Source check | Name decision |
| --- | --- | --- |
| Server | `PATCH /api/portal/admin/sources/:id` takes `checkStatus` of `checked` or `unchecked`, and clears any reported problem | The Verifier records a decision. No Admin route can read or apply it |
| Screen | Shows the status. No way to change it | The Verifier's screen says "The Admin applies any name change". The Admin has no screen |

A name question is raised when an import or a sighting uses a name no catalog entry has.

## 3. Mark a source as checked

Screen only. No server change.

- In **Source details**, a **Mark as checked** button shows unless the source is already checked.
- If the source has a reported problem, a confirmation says that this also clears the problem, and that entries citing it can be published again.
- `client/src/services/sources.service.js` gets `markChecked(id)`, and the contract test lists it.
- A read-only account cannot do it (the server already refuses).

"Checked" is only a record that someone looked. Publishing is blocked by a reported problem, not by a source being unchecked, and this plan does not change that.

## 4. Apply a name decision

### 4.1 What applying means

The Admin picks the catalog entry the name refers to. The system then:

1. **Remembers the name for that entry**, so later spreadsheet imports match it without asking again. Rows still wait for the Admin to accept them.
2. **Only if the Admin ticks it, lists the name publicly** under the entry's other local names. This is a normal edit: an approved or published entry goes back to draft and is reviewed again.

| Verifier's decision | Remembered for matching | Can be listed publicly |
| --- | :---: | :---: |
| Keep this name | Yes | Yes |
| Use a different species | Yes | Yes |
| Use a corrected spelling | Yes | No, it is a misspelling |
| Cannot decide yet | Stays open, nothing to apply | |

If the plant is not in the catalog yet, the Admin adds it first, then applies the name to it.

### 4.2 Server

- `NameIssue` gets `applied: { plantId, by, at }`.
- `GET /api/portal/admin/names?applied=false` lists decided names waiting to be applied.
- `POST /api/portal/admin/names/:id/apply` with `{ plantId, listAsLocalName }`.
- The import name matcher also reads applied names.
- The activity log records each one.

Refused when: the name is still open; the Verifier's ten-second undo has not passed; a corrected spelling asks to be listed; or the entry is with the Verifier and would have to change.

Applying again with another entry replaces the earlier choice. A local name already added to the wrong entry is removed in the editor.

### 4.3 Screen

A **Names** tab on the Review Queue, beside **Sightings**, with a count. Each row shows the name, the decision, the corrected name, the reason, the evidence link and who decided. **Apply** opens a dialog: pick the entry (preselected when the corrected name matches one), and the tick box from §4.1. The Verifier's Names screen shows which entry a name was applied to.

## 5. Order and checks

Test first; each check must be seen to fail before the code exists.

| Step | Work | Done when | Branch |
| :---: | --- | --- | --- |
| 1 | Mark a source checked (§3) | The contract test fails for `markChecked`, then passes; checked by hand in `npm run local`, including a source with a problem | `feat/web/mark-source-checked` |
| 2 | Server for names (§4.2) | Tests for each row of the §4.1 table and each refusal; an import of an applied name matches its entry; the Verifier role gets `403` | `feat/backend/apply-name-decision` |
| 3 | Names tab (§4.3) | The contract test passes; checked by hand in `npm run local`: import, decide, apply, import again | `feat/web/apply-name-decision` |

When built, update FRONTEND-GAPS (S2, S3), LOCAL-TEST and OPEN-ITEMS-KYLE (M1, M2).

## 6. Not included

- Fixing import rows already held: upload the file again after applying.
- Suggesting the entry for a sighting: the Admin still picks it at triage.
- Emails about name decisions.

## 7. Questions for Kyle

| # | Question | Default if unanswered |
| :---: | --- | --- |
| 1 | Should a misspelling ever be listed publicly? | No |
| 2 | Should a "different species" decision also be remembered for matching? | Yes, since imported rows are still reviewed |
| 3 | Where should the Admin's list live? | A Names tab on the Review Queue |
