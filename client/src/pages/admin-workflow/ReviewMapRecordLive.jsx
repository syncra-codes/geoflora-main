// The Admin's review of one map record against the API. GisReview.jsx has the preview's version.
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import LuzonMap from '../../components/LuzonMap'
import { Badge, Breadcrumb, Evidence, Notice, PageTitle, Panel } from './workflowUi'
import { AdminDecisions } from './reviewParts'
import { statusNotice, when } from './reviewText.js'
import { ReviewStage } from './ReviewQueueLive'
import { useAuth } from '../../auth/useAuth.js'
import { gis } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { placeName } from '../../services/gis.service.js'
import { decisionLabel } from '../../services/plants.service.js'
import { useLoad } from '../../utils/useLoad.js'
import './workflow.css'

const adminChecks = [
  'Record is complete and understandable', 'Every factual claim has a source',
  'Safety wording is visible where required', 'No blocking source problem remains',
]
const queue = '/admin/review?view=gis'

function Field({ label, children }) {
  return <div className="workflow-read-field"><strong>{label}</strong><p className="workflow-note">{children || 'Not given'}</p></div>
}

function Review({ record, onDecided, reload }) {
  const { user } = useAuth()
  const plant = record.plant?.tagalogName || record.plant?.englishName || 'Unknown plant'
  const name = `${plant} in ${record.province?.name ?? 'an unknown province'}`
  const readOnly = user?.accessLevel === 'read_only'
  const actionable = record.status === 'in_admin_review' && !readOnly
  const missing = record.checks.filter(check => !check.passed).map(check => check.message)
  if (record.source?.checkStatus === 'problem_found') missing.push('The linked source has a reported problem.')
  const [longitude, latitude] = record.location.coordinates
  const notice = statusNotice(record.status)

  return (
    <>
      <PageTitle title={name} description={[record.plant?.scientificName, 'Map record'].filter(Boolean).join(' · ')}
        action={record.plant && <Link to={`/admin/gis/${record.plant.id}`} className="staff-button">Open in the GIS workspace</Link>} />
      <div className="staff-panel workflow-live"><ReviewStage stage={record.status} /></div>
      {notice && <Notice tone={notice[0]} title={notice[1]}>{notice[2]}</Notice>}
      {['in_verifier_review', 'changes_requested'].includes(record.status) &&
        <div><Link to={`/admin/review/notification?target=${record.id}`}>See the emails about this</Link></div>}
      {readOnly && <Notice tone="danger" title="Read-only access">Your account can view this review but not decide or comment.</Notice>}
      {actionable && missing.length > 0 && <Notice tone="warning" title="Not ready for the Verifier">{missing.join(' ')} Return it with notes.</Notice>}
      <div className="workflow-columns workflow-review-columns">
        <div className="workflow-stack">
          <Panel title="Exact location">
            <LuzonMap label={`${name} on the map`} points={[{ id: record.id, lng: longitude, lat: latitude, label: placeName(record) }]} />
            <Field label="Latitude, longitude">{latitude}, {longitude}</Field>
            <Field label="Uncertainty">{record.coordinateUncertaintyM === undefined ? '' : `${record.coordinateUncertaintyM} m`}</Field>
            <Field label="Province">{record.province?.name}</Field>
            <Field label="Place">{placeName(record)}</Field>
          </Panel>
          <Panel title="Where it comes from">
            <Field label="Source">{record.sourceLabel}</Field>
            {record.source && <div className="staff-inline">
              <Evidence>{[record.source.title, record.source.year].filter(Boolean).join(' · ')}</Evidence>
              {record.source.checkStatus === 'problem_found' && <Badge tone="warning">Problem found</Badge>}
            </div>}
            <Field label="Dataset">{[record.datasetTitle, record.license].filter(Boolean).join(' · ')}</Field>
            {record.datasetUrl && <Field label="Dataset address">{record.datasetUrl}</Field>}
            <Field label="Observed in">{record.observationYear}</Field>
            <Field label="Confidence">{[record.confidence, record.confidenceNote].filter(Boolean).join(' · ')}</Field>
            <Field label="Verification">{record.verificationFlag === 'verified' ? 'Verified' : 'Unverified'}</Field>
          </Panel>
          <Panel title="Review history">
            {record.reviews.length === 0 && <p>No review history yet.</p>}
            {record.reviews.map(review => <div className="workflow-inset" key={review.id}>
              <strong>{decisionLabel(review)} · {review.reviewerName}</strong>
              <p className="staff-caption">{when(review.createdAt)}{review.undoneAt && ' · Taken back'}</p>
              {review.reason && <p className="workflow-note">{review.reason}</p>}
            </div>)}
          </Panel>
        </div>
        <AdminDecisions name={name} actionable={actionable} readOnly={readOnly} checkLabels={adminChecks}
          ready={missing.length === 0} footnote="Verifier approval does not publish this record. That takes a release."
          comments={record.comments} reload={reload} onDecided={onDecided}
          onSend={checks => gis.sendToVerifier(record.id, checks)}
          onReturn={reason => gis.returnWithNotes(record.id, reason)}
          onComment={body => gis.comment(record.id, body)} />
      </div>
    </>
  )
}

export default function ReviewMapRecordLive() {
  const { id } = useParams()
  const [message, setMessage] = useState('')
  const load = useCallback(() => gis.record(id), [id])
  const { data, error, reload } = useLoad(load)
  const record = data?.id === id ? data : undefined

  return (
    <StaffShell area="Review Queue">
      <Breadcrumb area="Review Queue" to={queue} current="Map record review" />
      <div><Link to={queue} className="staff-button staff-subtle">← Review Queue</Link></div>
      {message && <p role="status" className="staff-notice staff-neutral">{message}</p>}
      {record ? <Review key={id} record={record} reload={reload} onDecided={done => { setMessage(done); reload() }} />
        : <section className="staff-panel workflow-panel">
          <h1 className="staff-panel-title" role={error ? 'alert' : 'status'}>{error ? 'The record could not load' : 'Loading the record…'}</h1>
          {error && <><p>{errorText(error)}</p><div><button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button></div></>}
        </section>}
    </StaffShell>
  )
}
