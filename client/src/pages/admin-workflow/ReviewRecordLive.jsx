// The Admin's review of one catalog entry against the API. Review.jsx has the preview's version.
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { ActionDialog, Badge, Breadcrumb, Evidence, Notice, PageTitle, Panel } from './workflowUi'
import { ReviewStage } from './ReviewQueueLive'
import { sections } from '../plant-editor/oleander'
import { useAuth } from '../../auth/useAuth.js'
import { plants, reviews } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { decisionLabel, readiness } from '../../services/plants.service.js'
import { useLoad } from '../../utils/useLoad.js'
import './workflow.css'

// The server wants all four ticked before a plant goes to the Verifier.
const adminChecks = ['Names are complete', 'Every use has a source', 'Safety wording is clear', 'Toxic warning is present']
const care = [
  ['planting', 'How to plant it'], ['light', 'Light'], ['water', 'Water'], ['soil', 'Soil'],
  ['maintenance', 'Care and maintenance'], ['pests', 'Pests and problems'], ['harvest', 'Harvest and handling'],
  ['leaves', 'Caring for the leaf'], ['fruit', 'When it bears fruit'],
]
const when = value => new Date(value).toLocaleString()

function Field({ label, children }) {
  return <div className="workflow-read-field"><strong>{label}</strong><p className="workflow-note">{children || 'Not given'}</p></div>
}

function SectionSources({ entry, section }) {
  const links = entry.draft.evidence[section] ?? {}
  const linked = entry.sources.filter(source => source.id in links)
  if (!linked.length) return <div><Badge>No source linked</Badge></div>
  return <div className="staff-inline">{linked.map(source => <span className="staff-inline" key={source.id}>
    <Evidence>{[source.title, source.year, links[source.id]].filter(Boolean).join(' · ')}</Evidence>
    {source.blocked && <Badge tone="warning">{source.blocked}</Badge>}
  </span>)}</div>
}

function EntrySections({ entry }) {
  const { draft } = entry
  const filled = care.filter(([key]) => draft[key].trim())
  const sectionTitle = Object.fromEntries(sections)
  return (
    <div className="workflow-stack">
      <Panel id="basic" title={sectionTitle.basic}>
        <Field label="English and Tagalog names">{[draft.english, draft.tagalog].filter(Boolean).join(' · ')}</Field>
        <Field label="Scientific name">{draft.scientific}</Field>
        <Field label="Family">{draft.family}</Field>
        <Field label="Other local names">{draft.localNames}</Field>
        <Field label="Plant parts used">{draft.plantParts.join(', ')}</Field>
        {entry.imageUrl ? <>
          <img className="staff-profile-image" src={entry.imageUrl} alt={draft.english || draft.tagalog} />
          <p className="staff-caption">{[draft.imageCredit, draft.imageLicense].filter(Boolean).join(' · ') || 'No picture credit given'}</p>
        </> : <Field label="Picture">No picture uploaded</Field>}
        <SectionSources entry={entry} section="basic" />
      </Panel>
      <Panel id="overview" title={sectionTitle.overview}>
        <Field label="Brief summary">{draft.summary}</Field>
        <Field label="What it is">{draft.description}</Field>
        <Field label="Where it grows">{draft.habitat}</Field>
        {draft.season && <Field label="When">{draft.season}</Field>}
        <SectionSources entry={entry} section="overview" />
      </Panel>
      <Panel id="care" title={sectionTitle.care}>
        {filled.length ? filled.map(([key, label]) => <Field key={key} label={label}>{draft[key]}</Field>)
          : <Field label="Coverage">No care details submitted. This section is optional.</Field>}
        {(filled.length > 0 || draft.evidence.care) && <SectionSources entry={entry} section="care" />}
      </Panel>
      <Panel id="uses" title={sectionTitle.uses}>
        <Field label="Reported uses">{draft.reportedUses || 'No reported uses submitted.'}</Field>
        <Field label="Preparation notes">{draft.toxic ? 'Unavailable for toxic plants.' : draft.preparationNotes}</Field>
        {(draft.reportedUses || draft.evidence.uses) && <SectionSources entry={entry} section="uses" />}
      </Panel>
      <Panel id="safety" title={sectionTitle.safety}>
        <Field label="Toxic plant">{draft.toxic === null ? 'Not selected' : draft.toxic ? `On · ${draft.toxicParts.join(', ')}` : 'Off'}</Field>
        {draft.toxic && <Notice tone="danger" title="Warning">{draft.warning}</Notice>}
        <Field label="Who should be careful">{draft.cautions}</Field>
        {(draft.toxic || draft.evidence.safety) && <SectionSources entry={entry} section="safety" />}
      </Panel>
      <Panel id="notes" title={sectionTitle.notes}>
        {entry.reviews.length === 0 && <p>No review history yet.</p>}
        {entry.reviews.map(review => <div className="workflow-inset" key={review.id}>
          <strong>{decisionLabel(review)} · {review.reviewerName}</strong>
          <p className="staff-caption">{when(review.createdAt)}{review.undoneAt && ' · Taken back'}</p>
          {review.reason && <p className="workflow-note">{review.reason}</p>}
        </div>)}
      </Panel>
    </div>
  )
}

function jump(event, id) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const section = document.getElementById(id)
  if (!section) return
  event.preventDefault()
  window.history.replaceState(window.history.state, '', event.currentTarget.hash)
  section.querySelector('h2')?.focus({ preventScroll: true })
  section.scrollIntoView({ block: 'start' })
}

const notices = {
  draft: ['info', 'Draft', 'It has not been submitted for review.'],
  changes_requested: ['warning', 'Returned with notes', 'It comes back here when it is resubmitted.'],
  in_verifier_review: ['info', 'With the Verifier', 'It cannot be changed until the Verifier decides.'],
  approved: ['success', 'Verifier approved', 'It waits for the next release.'],
  published: ['success', 'Published', 'It is part of the live release.'],
}

function Review({ entry, onDecided, reload }) {
  const { user } = useAuth()
  const [checks, setChecks] = useState(() => adminChecks.map(() => false))
  const [modal, setModal] = useState(null)
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const { draft, status } = entry
  const name = draft.tagalog || draft.english
  const readOnly = user?.accessLevel === 'read_only'
  const actionable = status === 'in_admin_review' && !readOnly
  const ticked = checks.filter(Boolean).length
  const missing = readiness(draft, entry.sources).filter(([passed]) => !passed).map(([, , text]) => text)
  const problem = entry.sources.some(source => source.blocked === 'Problem found' &&
    Object.values(draft.evidence).some(links => source.id in links))
  if (problem) missing.push('A linked source has a reported problem')
  const submitted = entry.reviews.filter(review => review.decision === 'submitted' && !review.undoneAt).at(-1)
  const notice = notices[status]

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
    <>
      <PageTitle title={name} description={[draft.scientific, 'Catalog entry'].filter(Boolean).join(' · ')}
        action={<Link to={`/catalog/${entry.id}/edit`} className="staff-button">Open in the editor</Link>} />
      <div className="staff-panel workflow-live"><ReviewStage stage={status} />
        {submitted && <p className="staff-caption">Submitted {when(submitted.createdAt)} · {submitted.reviewerName}</p>}
      </div>
      {notice && <Notice tone={notice[0]} title={notice[1]}>{notice[2]}</Notice>}
      {readOnly && <Notice tone="danger" title="Read-only access">Your account can view this review but not decide or comment.</Notice>}
      {actionable && missing.length > 0 && <Notice tone="warning" title="Not ready for the Verifier">{missing.join('. ')}. Return it with notes.</Notice>}
      <nav className="staff-panel workflow-jumps" aria-label="On this page">
        <strong>On this page</strong>
        <div>{[...sections.filter(([id]) => id !== 'sources'), ['review-checks', actionable ? 'Review checks' : 'Comments']].map(([id, title]) => (
          <a key={id} href={`#${id}`} onClick={event => jump(event, id)}>{title}</a>
        ))}</div>
      </nav>
      <div className="workflow-columns workflow-review-columns">
        <EntrySections entry={entry} />
        <aside className="workflow-stack" aria-label="Review decisions and comments">
          {actionable && <>
            <Panel title="Admin review checks" id="review-checks">
              <p>All required checks must pass before sending.</p>
              <div className="workflow-stack workflow-check-group">{adminChecks.map((label, index) => (
                <label className="staff-part" key={label}><input type="checkbox" checked={checks[index]}
                  onChange={event => setChecks(before => before.map((value, at) => at === index ? event.target.checked : value))} />{label}</label>
              ))}</div>
              <Badge tone={ticked === checks.length ? 'success' : 'warning'}>{ticked} of {checks.length} checked</Badge>
            </Panel>
            <Panel title="Decision">
              <div><button type="button" className="staff-button staff-primary" disabled={ticked !== checks.length || missing.length > 0}
                onClick={() => open('send')}>Approve and send to verifier</button></div>
              <div><button type="button" className="staff-button" onClick={() => open('return')}>Return with notes</button></div>
              <p className="staff-caption">The Verifier decision is required before {name} can reach Publish.</p>
            </Panel>
          </>}
          <Panel title="Comments" id={actionable ? 'comments' : 'review-checks'}>
            {entry.comments.length === 0 && <p>No comments yet.</p>}
            {entry.comments.map(item => <div className="workflow-inset" key={item.id}>
              <strong>{item.authorName}</strong><p className="staff-caption">{when(item.createdAt)}</p><p className="workflow-note">{item.body}</p>
            </div>)}
            {!readOnly && <form className="workflow-stack" onSubmit={async event => {
              event.preventDefault()
              if (!comment.trim() || busy) return
              if (await run(() => reviews.comment(entry.id, comment))) {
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
        </aside>
      </div>
      {modal === 'send' && <ActionDialog title={`Send ${name} to the Verifier?`} confirm="Send to Verifier" onClose={close}
        error={error} disabled={busy}
        onConfirm={() => decide(() => reviews.sendToVerifier(entry.id, checks), 'Sent to the Verifier.')}>
        <p>The entry is locked until the Verifier decides.</p>
      </ActionDialog>}
      {modal === 'return' && <ActionDialog title={`Return ${name} with notes`} confirm="Return with notes" onClose={close}
        error={error} disabled={busy || reason.trim().length < 10}
        onConfirm={() => decide(() => reviews.returnWithNotes(entry.id, reason), 'Returned with notes.')}>
        <p>The notes show in the editor until it is resubmitted.</p>
        <label className="staff-field">Notes *<textarea name="return-note" autoComplete="off" data-initial-focus
          placeholder="Say what needs to change." value={reason} onChange={event => setReason(event.target.value)}
          maxLength={500} required aria-describedby="return-minimum" /></label>
        <p id="return-minimum" className="staff-caption">At least 10 characters required.</p>
      </ActionDialog>}
    </>
  )
}

export default function ReviewRecordLive() {
  const { id } = useParams()
  const [message, setMessage] = useState('')
  const load = useCallback(() => plants.get(id), [id])
  const { data, error, reload } = useLoad(load)
  const entry = data?.id === id ? data : undefined

  return (
    <StaffShell area="Review Queue">
      <Breadcrumb area="Review Queue" to="/admin/review" current="Catalog review" />
      <div><Link to="/admin/review" className="staff-button staff-subtle">← Review Queue</Link></div>
      {message && <p role="status" className="staff-notice staff-neutral">{message}</p>}
      {entry ? <Review key={id} entry={entry} reload={reload} onDecided={done => { setMessage(done); reload() }} />
        : <section className="staff-panel workflow-panel">
          <h1 className="staff-panel-title" role={error ? 'alert' : 'status'}>{error ? 'The entry could not load' : 'Loading the entry…'}</h1>
          {error && <><p>{errorText(error)}</p><div><button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button></div></>}
        </section>}
    </StaffShell>
  )
}
