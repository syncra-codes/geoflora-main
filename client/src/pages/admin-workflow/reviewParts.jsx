// What the Admin's two review screens share: the state notice, the decision and the comments.
import { useState } from 'react'
import { ActionDialog, Badge, Panel } from './workflowUi'
import { errorText } from '../../services/api.js'
import { when } from './reviewText.js'

/**
 * The column beside a review: the four checks and the decision while it waits for the Admin, then
 * the comments. `onSend(checks)`, `onReturn(reason)` and `onComment(body)` call the server.
 * With `onReject(reason)` the Admin can also turn it down for good.
 */
export function AdminDecisions({ name, actionable, readOnly, checkLabels, ready, footnote, comments, onSend, onReturn,
  onReject, onComment, onDecided, reload,
  returnHelp = 'The notes show to whoever edits it next, until it is resubmitted.' }) {
  const [checks, setChecks] = useState(() => checkLabels.map(() => false))
  const [modal, setModal] = useState(null)
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ticked = checks.filter(Boolean).length

  async function run(task) {
    setBusy(true)
    setError('')
    try {
      await task()
      return true
    } catch (caught) {
      setError(errorText(caught))
      return false
    } finally {
      setBusy(false)
    }
  }
  function open(type) {
    setError('')
    setReason('')
    setModal(type)
  }
  async function decide(task, done) {
    if (!await run(task)) return
    setModal(null)
    onDecided(done)
  }
  const close = () => { setError(''); setModal(null) }

  return (
    <aside className="workflow-stack" aria-label="Review decisions and comments">
      {actionable && <>
        <Panel title="Admin review checks" id="review-checks">
          <p>All required checks must pass before sending.</p>
          <div className="workflow-stack workflow-check-group">{checkLabels.map((label, index) => (
            <label className="staff-part" key={label}><input type="checkbox" checked={checks[index]}
              onChange={event => setChecks(before => before.map((value, at) => at === index ? event.target.checked : value))} />{label}</label>
          ))}</div>
          <Badge tone={ticked === checks.length ? 'success' : 'warning'}>{ticked} of {checks.length} checked</Badge>
        </Panel>
        <Panel title="Decision">
          <div><button type="button" className="staff-button staff-primary" disabled={ticked !== checks.length || !ready}
            onClick={() => open('send')}>Approve and send to verifier</button></div>
          <div><button type="button" className="staff-button" onClick={() => open('return')}>Return with notes</button></div>
          {onReject && <div><button type="button" className="staff-button staff-danger-text" onClick={() => open('reject')}>Reject</button></div>}
          <p className="staff-caption">{footnote}</p>
        </Panel>
      </>}
      <Panel title="Comments" id={actionable ? 'comments' : 'review-checks'}>
        {comments.length === 0 && <p>No comments yet.</p>}
        {comments.map(item => <div className="workflow-inset" key={item.id}>
          <strong>{item.authorName}</strong><p className="staff-caption">{when(item.createdAt)}</p><p className="workflow-note">{item.body}</p>
        </div>)}
        {!readOnly && <form className="workflow-stack" onSubmit={async event => {
          event.preventDefault()
          if (!comment.trim() || busy) return
          if (await run(() => onComment(comment))) {
            setComment('')
            reload()
          }
        }}>
          <label className="staff-field">Add comment<textarea name="comment" autoComplete="off" placeholder="Write a comment"
            value={comment} maxLength={500} onChange={event => setComment(event.target.value)} /></label>
          <div className="staff-evidence-row"><span className="staff-caption">{comment.length} / 500</span>
            <button className="staff-button staff-primary" type="submit" disabled={busy || !comment.trim()}>Add comment</button></div>
          {!modal && error && <p role="alert" className="staff-danger-text">{error}</p>}
        </form>}
      </Panel>
      {modal === 'send' && <ActionDialog title={`Send ${name} to the Verifier?`} confirm="Send to Verifier" onClose={close}
        error={error} disabled={busy} onConfirm={() => decide(() => onSend(checks), 'Sent to the Verifier.')}>
        <p>It is locked until the Verifier decides.</p>
      </ActionDialog>}
      {modal === 'return' && <ActionDialog title={`Return ${name} with notes`} confirm="Return with notes" onClose={close}
        error={error} disabled={busy || reason.trim().length < 10}
        onConfirm={() => decide(() => onReturn(reason), 'Returned with notes.')}>
        <p>{returnHelp}</p>
        <label className="staff-field">Notes *<textarea name="return-note" autoComplete="off" data-initial-focus
          placeholder="Say what needs to change." value={reason} onChange={event => setReason(event.target.value)}
          maxLength={500} required aria-describedby="return-minimum" /></label>
        <p id="return-minimum" className="staff-caption">At least 10 characters required.</p>
      </ActionDialog>}
      {modal === 'reject' && <ActionDialog title={`Reject ${name}?`} confirm="Reject" onClose={close}
        error={error} disabled={busy || reason.trim().length < 10}
        onConfirm={() => decide(() => onReject(reason), 'Rejected.')}>
        <p>This is final. The reason stays with it for other staff.</p>
        <label className="staff-field">Reason *<textarea name="reject-reason" autoComplete="off" data-initial-focus
          value={reason} onChange={event => setReason(event.target.value)} maxLength={500} required aria-describedby="reject-minimum" /></label>
        <p id="reject-minimum" className="staff-caption">At least 10 characters required.</p>
      </ActionDialog>}
    </aside>
  )
}
