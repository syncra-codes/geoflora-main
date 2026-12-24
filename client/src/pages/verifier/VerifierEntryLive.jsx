// The Verifier's read-only review of one catalog entry, and the decision.
import { useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { Badge, Breadcrumb, Notice, PageTitle } from '../admin-workflow/workflowUi'
import EntrySections from './EntrySections'
import { History, Loading, VerifierDecisions } from './verifierParts'
import { DECIDED, verifierStage } from './verifierText.js'
import { entryChecks } from './verifierData'
import { useAuth } from '../../auth/useAuth.js'
import { verification } from '../../services/index.js'
import { useLoad } from '../../utils/useLoad.js'

// Section ids the server reports as changed, and the headings here.
const sections = [
  ['safety', 'Safety'], ['basic', 'Basic Information'], ['overview', 'Overview'], ['care', 'Growing and Care'],
  ['uses', 'Reported Uses'], ['sources', 'Sources'],
]
const historyLabel = review => review.decision === 'submitted' ? 'Submitted'
  : review.decision === 'approved' && review.reviewerRole === 'super_admin' ? 'Sent to the Verifier'
    : DECIDED[review.decision] ?? review.decision

function Entry({ entry, reload }) {
  const { user } = useAuth()
  const { draft, status } = entry
  const readOnly = user?.accessLevel === 'read_only'
  const actionable = status === 'in_verifier_review' && !readOnly
  const [tone, label] = verifierStage(status)

  return (
    <>
      <section className="staff-panel workflow-panel">
        <PageTitle title={entry.name} description={[draft.scientific, 'Catalog entry', 'Read-only'].filter(Boolean).join(' · ')} />
        <div className="verifier-stage"><div className="staff-inline"><Badge tone={tone}>{label}</Badge>
          {draft.toxic && <Badge tone="danger">Toxic plant</Badge>}</div></div>
      </section>
      {status === 'changes_requested' && <Notice tone="info" title="With the Admin">Decisions come back when it is resubmitted.</Notice>}
      {readOnly && <Notice tone="danger" title="Read-only access">Your account can view this entry but not decide or comment.</Notice>}
      <div className="verifier-entry-layout">
        <nav className="staff-panel verifier-sections" aria-label="Sections"><strong>Sections</strong>
          {sections.map(([id, title]) => <a href={`#${id}`} key={id}>{title}</a>)}</nav>
        <div className="verifier-entry-content">
          <EntrySections entry={entry} />
          <History reviews={entry.reviews.map(review => ({ ...review, label: historyLabel(review) }))} />
        </div>
        <VerifierDecisions kind="entry" id={entry.id} name={entry.name} actionable={actionable} readOnly={readOnly}
          checkLabels={entryChecks} comments={entry.comments} reload={reload}
          approve={{ button: 'Approve entry', title: 'Approve this entry?', confirm: 'Approve and send to Admin', done: 'Entry approved' }}
          choices={[
            { decision: 'request_changes', button: 'Request changes', title: 'Request changes', confirm: 'Send back to Admin', done: 'Changes requested' },
            { decision: 'reject', button: 'Reject', title: 'Reject entry?', confirm: 'Reject entry', done: 'Entry rejected', destructive: true },
          ]}
          note="Complete all four checks to enable approval. The Admin publishes approved entries." />
      </div>
    </>
  )
}

export default function VerifierEntryLive() {
  const { id } = useParams()
  const load = useCallback(() => verification.entry(id), [id])
  const { data, error, reload } = useLoad(load)
  const entry = data?.id === id ? data : undefined

  return (
    <>
      <Breadcrumb area="Review Queue" to="/verification/queue" current="Entry review" />
      {entry ? <Entry key={id} entry={entry} reload={reload} /> : <Loading what="The entry" error={error} reload={reload} />}
    </>
  )
}
