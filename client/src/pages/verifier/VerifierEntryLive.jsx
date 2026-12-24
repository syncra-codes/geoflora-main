// The Verifier's read-only review of one catalog entry, and the decision.
import { useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { Badge, Breadcrumb, Evidence, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { Field, History, Loading, VerifierDecisions } from './verifierParts'
import { DECIDED, verifierStage } from './verifierText.js'
import { entryChecks } from './verifierData'
import { useAuth } from '../../auth/useAuth.js'
import { verification } from '../../services/index.js'
import { useLoad } from '../../utils/useLoad.js'

const careLabels = {
  planting: 'Planting', light: 'Light', water: 'Water', soil: 'Soil', maintenance: 'Care', pests: 'Pests',
  harvest: 'Harvest', leaves: 'Leaves', fruit: 'Fruit',
}
// Section ids the server reports as changed, and the headings here.
const sections = [
  ['safety', 'Safety'], ['basic', 'Basic Information'], ['overview', 'Overview'], ['care', 'Growing and Care'],
  ['uses', 'Reported Uses'], ['sources', 'Sources'],
]
const historyLabel = review => review.decision === 'submitted' ? 'Submitted'
  : review.decision === 'approved' && review.reviewerRole === 'super_admin' ? 'Sent to the Verifier'
    : DECIDED[review.decision] ?? review.decision

const cite = source => [source.title, source.author, source.year].filter(Boolean).join(' · ')

function Section({ id, title, entry, children }) {
  const links = Object.entries(entry.draft.evidence[id] ?? {})
  return (
    <Panel id={id} title={title} extra={entry.changed.includes(id) && <Badge tone="info">Changed</Badge>}>
      {children}
      {links.map(([sourceId, locator]) => {
        const source = entry.sources.find(item => item.id === sourceId)
        return source && <div key={sourceId}><Evidence>{[cite(source), locator].filter(Boolean).join(' · ')}</Evidence></div>
      })}
    </Panel>
  )
}

function Entry({ entry, reload }) {
  const { user } = useAuth()
  const { draft, status } = entry
  const readOnly = user?.accessLevel === 'read_only'
  const actionable = status === 'in_verifier_review' && !readOnly
  const [tone, label] = verifierStage(status)
  const care = Object.entries(careLabels).filter(([key]) => draft[key])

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
          <Section id="safety" title="Safety" entry={entry}>
            <Field label="Toxic flag">{draft.toxic === null ? 'Not set' : draft.toxic ? 'On' : 'Off'}</Field>
            {draft.toxic && <><Notice tone="danger" title="Toxic plant · Safety first">{draft.warning}</Notice>
              <Field label="Toxic parts">{draft.toxicParts.join(', ')}</Field></>}
            <Field label="Cautions">{draft.cautions}</Field>
          </Section>
          <Section id="basic" title="Basic Information" entry={entry}>
            {entry.imageUrl && <img className="staff-profile-image" src={entry.imageUrl} alt={entry.name} />}
            {entry.imageUrl && <p className="staff-caption">{[draft.imageCredit, draft.imageLicense].filter(Boolean).join(' · ')}</p>}
            <Field label="English name">{draft.english}</Field>
            <Field label="Tagalog name">{draft.tagalog}</Field>
            <Field label="Scientific name">{draft.scientific}</Field>
            <Field label="Family">{draft.family}</Field>
            <Field label="Other local names">{draft.localNames}</Field>
            <Field label="Plant parts">{draft.plantParts.join(', ')}</Field>
          </Section>
          <Section id="overview" title="Overview" entry={entry}>
            <Field label="Brief summary">{draft.summary}</Field>
            <Field label="Description">{draft.description}</Field>
            <Field label="Habitat">{draft.habitat}</Field>
            <Field label="Season">{draft.season}</Field>
          </Section>
          <Section id="care" title="Growing and Care" entry={entry}>
            {care.length === 0 && <p>No care details submitted. This section is optional.</p>}
            {care.map(([key, name]) => <Field key={key} label={name}>{draft[key]}</Field>)}
          </Section>
          <Section id="uses" title="Reported Uses" entry={entry}>
            <Field label="Reported uses">{draft.reportedUses}</Field>
            <Field label="Preparation notes">{draft.toxic ? 'Not allowed for toxic plants.' : draft.preparationNotes}</Field>
          </Section>
          <Panel id="sources" title="Sources" extra={entry.changed.includes('sources') && <Badge tone="info">Changed</Badge>}>
            {entry.sources.length === 0 && <p>No sources linked.</p>}
            {entry.sources.map(source => <div className="verifier-admin-comment" key={source.id}>
              <strong>{source.title}</strong><p>{[source.author, source.year, source.type].filter(Boolean).join(' · ')}</p>
              {source.blocked && <div><Badge tone="warning">{source.blocked}</Badge></div>}
            </div>)}
          </Panel>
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
