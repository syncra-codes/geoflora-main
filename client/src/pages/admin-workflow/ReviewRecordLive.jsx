// The Admin's review of one catalog entry against the API. Review.jsx has the preview's version.
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { Badge, Breadcrumb, Evidence, Notice, PageTitle, Panel } from './workflowUi'
import { AdminDecisions } from './reviewParts'
import { statusNotice, when } from './reviewText.js'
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

function Review({ entry, onDecided, reload }) {
  const { user } = useAuth()
  const { draft, status } = entry
  const name = draft.tagalog || draft.english
  const readOnly = user?.accessLevel === 'read_only'
  const actionable = status === 'in_admin_review' && !readOnly
  const missing = readiness(draft, entry.sources).filter(([passed]) => !passed).map(([, , text]) => text)
  const problem = entry.sources.some(source => source.blocked === 'Problem found' &&
    Object.values(draft.evidence).some(links => source.id in links))
  if (problem) missing.push('A linked source has a reported problem')
  const submitted = entry.reviews.filter(review => review.decision === 'submitted' && !review.undoneAt).at(-1)
  const notice = statusNotice(status)

  return (
    <>
      <PageTitle title={name} description={[draft.scientific, 'Catalog entry'].filter(Boolean).join(' · ')}
        action={<Link to={`/catalog/${entry.id}/edit`} className="staff-button">Open in the editor</Link>} />
      <div className="staff-panel workflow-live"><ReviewStage stage={status} />
        {submitted && <p className="staff-caption">Submitted {when(submitted.createdAt)} · {submitted.reviewerName}</p>}
      </div>
      {notice && <Notice tone={notice[0]} title={notice[1]}>{notice[2]}</Notice>}
      {['in_verifier_review', 'changes_requested'].includes(entry.status) &&
        <div><Link to={`/admin/review/notification?target=${entry.id}`}>See the emails about this</Link></div>}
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
        <AdminDecisions name={name} actionable={actionable} readOnly={readOnly} checkLabels={adminChecks}
          ready={missing.length === 0} footnote={`The Verifier decision is required before ${name} can reach Publish.`}
          comments={entry.comments} reload={reload} onDecided={onDecided}
          onSend={checks => reviews.sendToVerifier(entry.id, checks)}
          onReturn={reason => reviews.returnWithNotes(entry.id, reason)}
          onComment={body => reviews.comment(entry.id, body)} />
      </div>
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
