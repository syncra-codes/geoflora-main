// The column beside a Verifier's review: the four checks, the decision and the comments.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActionDialog, Badge, Panel } from '../admin-workflow/workflowUi'
import LeaveGuard from './LeaveGuard'
import { verification } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { when } from '../admin-workflow/reviewText.js'

/**
 * `kind` is 'entry', 'record' or 'sighting'. `choices` are the decisions besides approval, each
 * { decision, button, title, confirm, done, destructive, body }. One needs a reason unless it has a
 * `body` that says what it does.
 */
export function VerifierDecisions({ kind, id, name, actionable, readOnly, checkLabels, approve, choices, note, comments, reload, approveHelp }) {
  const navigate = useNavigate()
  const [checks, setChecks] = useState(() => checkLabels.map(() => false))
  const [modal, setModal] = useState(null)
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ticked = checks.filter(Boolean).length
  const close = () => { setModal(null); setError('') }
  const open = choice => { setModal(choice); setReason(''); setError('') }

  async function decide() {
    setBusy(true)
    setError('')
    try {
      const fields = modal.decision === 'approve' ? { checks } : modal.body ? {} : { reason }
      const result = await verification.decide(kind, id, modal.decision, fields)
      navigate(`/verification/outcome/${kind}/${id}`,
        { state: { reviewId: result.reviewId, undoUntil: result.undoUntil, title: modal.done, name, approved: modal.decision === 'approve' } })
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }

  async function addComment(event) {
    event.preventDefault()
    if (!comment.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      await verification.comment(kind, id, comment)
      setComment('')
      reload()
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside className="verifier-entry-actions" aria-label="Review checks, decision and comments">
      {actionable && <>
        <Panel title="Verifier review checks" id="review-checks">
          <p>Complete every required check to enable approval.</p>
          {checkLabels.map((label, index) => <label className="verifier-check" key={label}>
            <input type="checkbox" checked={checks[index]}
              onChange={event => setChecks(before => before.map((value, at) => at === index ? event.target.checked : value))} />{label}</label>)}
          <Badge tone={ticked === checks.length ? 'success' : 'info'}>{ticked} of {checks.length} checked</Badge>
        </Panel>
        <Panel title="Decision">
          <div className="verifier-button-stack">
            <button type="button" className="staff-button staff-primary" disabled={ticked !== checks.length}
              onClick={() => open({ decision: 'approve', ...approve })}>{approve.button}</button>
            {choices.map(choice => <button key={choice.decision} type="button"
              className={choice.destructive ? 'staff-button workflow-destructive' : 'staff-button'}
              onClick={() => open(choice)}>{choice.button}</button>)}
          </div>
          <p className="staff-caption">{note}</p>
        </Panel>
      </>}
      <Panel title="Comments">
        <LeaveGuard dirty={Boolean(comment.trim())} onDiscard={() => setComment('')} />
        {comments.length === 0 && <p>No comments yet.</p>}
        {comments.map(item => <div className="verifier-admin-comment" key={item.id}>
          <strong>{item.authorName}</strong><p className="staff-caption">{when(item.createdAt)}</p><p>{item.body}</p>
        </div>)}
        {!readOnly && <form onSubmit={addComment}>
          <label className="staff-field">Add comment<textarea name="comment" autoComplete="off" maxLength={500}
            placeholder="Write a comment" value={comment} onChange={event => setComment(event.target.value)} /></label>
          <div className="verifier-comment-action"><span className="staff-caption">{comment.length} / 500</span>
            <button type="submit" className="staff-button" disabled={busy || !comment.trim()}>Add comment</button></div>
          {!modal && error && <p role="alert" className="staff-danger-text">{error}</p>}
        </form>}
      </Panel>
      {modal && <ActionDialog title={modal.title} confirm={modal.confirm} onClose={close} onConfirm={decide}
        error={error} destructive={modal.destructive} className="verifier-dialog"
        disabled={busy || (modal.decision !== 'approve' && !modal.body && reason.trim().length < (modal.minimum ?? 10))}>
        {modal.decision === 'approve' ? <p>{approveHelp ?? 'All checks are complete. Verification does not publish; the Admin does that separately.'}</p>
          : modal.body ? <p>{modal.body}</p>
          : <><p>{modal.explain ?? `${name} goes back to the Admin with your reason.`}</p>
            <label className="staff-field">Reason *<textarea name="reason" autoComplete="off" data-initial-focus maxLength={500}
              placeholder={modal.placeholder ?? 'Explain what the Admin should fix'} value={reason} onChange={event => setReason(event.target.value)} /></label>
            <p className="staff-caption">{modal.minimum === 1 ? 'Required' : 'At least 10 characters'} · {reason.length} / 500</p></>}
      </ActionDialog>}
    </aside>
  )
}

export function Field({ label, children }) {
  return <div className="verifier-read-field"><strong>{label}</strong><p className="workflow-note">{children || 'Not given'}</p></div>
}

export function History({ reviews }) {
  return (
    <Panel title="Review history" id="review-history">
      {reviews.length === 0 && <p>No review history yet.</p>}
      {reviews.map(review => <div className="verifier-admin-comment" key={review.id}>
        <strong>{review.label} · {review.reviewerName}</strong>
        <p className="staff-caption">{when(review.createdAt)}{review.undoneAt && ' · Taken back'}</p>
        {review.reason && <p>{review.reason}</p>}
      </div>)}
    </Panel>
  )
}

export function Loading({ what, error, reload }) {
  return (
    <section className="staff-panel workflow-panel">
      <h1 className="staff-panel-title" role={error ? 'alert' : 'status'}>{error ? `${what} could not load` : `Loading ${what.toLowerCase()}…`}</h1>
      {error && <><p>{errorText(error)}</p><div><button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button></div></>}
    </section>
  )
}
