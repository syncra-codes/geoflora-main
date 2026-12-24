// The Verifier's read-only review of one map record, with what it might repeat.
import { useCallback } from 'react'
import { useParams } from 'react-router-dom'
import LuzonMap from '../../components/LuzonMap'
import { Badge, Breadcrumb, Evidence, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { Field, History, Loading, VerifierDecisions } from './verifierParts'
import { DECIDED, verifierStage } from './verifierText.js'
import { recordChecks } from './verifierData'
import { useAuth } from '../../auth/useAuth.js'
import { verification } from '../../services/index.js'
import { placeName } from '../../services/gis.service.js'
import { useLoad } from '../../utils/useLoad.js'

const historyLabel = review => review.decision === 'submitted' ? 'Submitted'
  : review.decision === 'approved' && review.reviewerRole === 'super_admin' ? 'Sent to the Verifier'
    : DECIDED[review.decision] ?? review.decision

function Record({ record, duplicates, reload }) {
  const { user } = useAuth()
  const plant = record.plant?.tagalogName || record.plant?.englishName || 'Unknown plant'
  const name = `${plant} in ${record.province?.name ?? 'an unknown province'}`
  const readOnly = user?.accessLevel === 'read_only'
  const actionable = record.status === 'in_verifier_review' && !readOnly
  const [tone, label] = verifierStage(record.status)
  const [longitude, latitude] = record.location.coordinates
  const points = [
    { id: record.id, lng: longitude, lat: latitude, label: placeName(record) },
    ...duplicates.map(other => ({ id: other.id, lng: other.location.coordinates[0], lat: other.location.coordinates[1], label: placeName(other) })),
  ]

  return (
    <>
      <section className="staff-panel workflow-panel">
        <PageTitle title={name} description={[record.plant?.scientificName, 'Map record', 'Read-only'].filter(Boolean).join(' · ')} />
        <div className="verifier-stage"><Badge tone={tone}>{label}</Badge></div>
      </section>
      {record.status === 'changes_requested' && <Notice tone="info" title="With the Admin">Decisions come back when it is resubmitted.</Notice>}
      {readOnly && <Notice tone="danger" title="Read-only access">Your account can view this record but not decide or comment.</Notice>}
      <div className="verifier-record-layout">
        <div className="verifier-entry-content">
          <Panel title="Exact location">
            <LuzonMap label={`${name} on the map`} points={points} />
            <Field label="Latitude, longitude">{latitude}, {longitude}</Field>
            <Field label="Province">{record.province?.name}</Field>
            <Field label="Place">{placeName(record)}</Field>
          </Panel>
          <Panel title="Where it comes from">
            <Field label="Source">{record.sourceLabel}</Field>
            {record.source && <div><Evidence>{[record.source.title, record.source.year].filter(Boolean).join(' · ')}</Evidence></div>}
            <Field label="Dataset">{[record.datasetTitle, record.license].filter(Boolean).join(' · ')}</Field>
            {record.datasetUrl && <Field label="Dataset address">{record.datasetUrl}</Field>}
            <Field label="Observed in">{record.observationYear}</Field>
            <Field label="Confidence">{[record.confidence, record.confidenceNote].filter(Boolean).join(' · ')}</Field>
          </Panel>
          <Panel title="Possible duplicates">
            {duplicates.length === 0 && <p>No other record of this plant is nearby or in the same town.</p>}
            {duplicates.map(other => <div className="verifier-admin-comment" key={other.id}>
              <strong>{placeName(other)} · {other.metres} m away</strong>
              <p>{[other.sourceLabel, other.observationYear, verifierStage(other.status)[1]].filter(Boolean).join(' · ')}</p>
            </div>)}
          </Panel>
          <History reviews={record.reviews.map(review => ({ ...review, label: historyLabel(review) }))} />
        </div>
        <VerifierDecisions kind="record" id={record.id} name={name} actionable={actionable} readOnly={readOnly}
          checkLabels={recordChecks} comments={record.comments} reload={reload}
          approve={{ button: 'Approve record', title: 'Approve this record?', confirm: 'Approve and send to Admin', done: 'Record approved' }}
          choices={[{ decision: 'flag', button: 'Flag record', title: 'Flag this record', confirm: 'Send back to Admin', done: 'Record flagged' }]}
          note="The Admin publishes approved records." />
      </div>
    </>
  )
}

export default function VerifierRecordLive() {
  const { id } = useParams()
  const load = useCallback(async () => {
    const [record, duplicates] = await Promise.all([verification.record(id), verification.duplicates(id)])
    return { record, duplicates }
  }, [id])
  const { data, error, reload } = useLoad(load)
  const current = data?.record.id === id ? data : undefined

  return (
    <>
      <Breadcrumb area="Review Queue" to="/verification/queue/gis" current="Map record review" />
      {current ? <Record key={id} {...current} reload={reload} /> : <Loading what="The record" error={error} reload={reload} />}
    </>
  )
}
