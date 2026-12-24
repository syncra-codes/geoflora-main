// The Admin's triage of one crowd sighting against the API. ReviewFollowup.jsx has the preview's version.
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import LuzonMap from '../../components/LuzonMap'
import { Badge, Breadcrumb, Notice, PageTitle, Panel } from './workflowUi'
import { AdminDecisions } from './reviewParts'
import { sightingTone, when } from './reviewText.js'
import { useAuth } from '../../auth/useAuth.js'
import { triage } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { day, SIGHTING_STATUS } from '../../services/triage.service.js'
import { decisionLabel } from '../../services/plants.service.js'
import { useLoad } from '../../utils/useLoad.js'
import './workflow.css'

const triageChecks = ['Photo is usable', 'Location is plausible', 'Not a duplicate', 'Species match is reasonable']
const queue = '/admin/review?view=sightings'

function Field({ label, children }) {
  return <div className="workflow-read-field"><strong>{label}</strong><p className="workflow-note">{children || 'Not given'}</p></div>
}

const nearbyText = ({ count, nearestMetres }) => count === 0 ? 'No map record of this plant within 1 km.'
  : `${count} map ${count === 1 ? 'record' : 'records'} of this plant within 1 km. The nearest is ${nearestMetres} m away.`

// The plant the sighting shows, which only the Admin can say.
function Match({ sighting, editable, reload }) {
  const load = useCallback(() => triage.plants(), [])
  const plants = useLoad(load)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const current = sighting.matchedPlant

  if (!editable) return <Field label="Matched plant">{current?.name}</Field>

  async function choose(plantId) {
    if (!plantId) return
    setBusy(true)
    setError('')
    try {
      await triage.match(sighting.id, plantId)
      reload()
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <label className="staff-field">Matched plant
        <select name="matched-plant" value={plants.data ? current?.id ?? '' : ''} disabled={busy || !plants.data}
          onChange={event => choose(event.target.value)}>
          <option value="">{plants.data ? 'Choose a plant from the catalog' : 'Loading plants…'}</option>
          {plants.data?.map(plant => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
        </select>
      </label>
      {(error || plants.error) && <p role="alert" className="staff-danger-text">{error || errorText(plants.error)}</p>}
    </>
  )
}

function Triage({ sighting, onDecided, reload }) {
  const { user } = useAuth()
  const readOnly = user?.accessLevel === 'read_only'
  const open = sighting.status === 'submitted' || sighting.status === 'returned'
  const actionable = open && !readOnly
  const name = `${sighting.reportedPlantName} in ${sighting.province?.name ?? 'an unknown province'}`
  const [longitude, latitude] = sighting.location.coordinates
  const comments = sighting.comments

  return (
    <>
      <PageTitle title={name} description={`Crowd sighting · sent by ${sighting.submitter} on ${day(sighting.createdAt)}`} />
      <div className="staff-panel workflow-live"><Badge tone={sightingTone[sighting.status]}>{SIGHTING_STATUS[sighting.status]}</Badge></div>
      {readOnly && <Notice tone="danger" title="Read-only access">Your account can view this sighting but not decide or comment.</Notice>}
      {sighting.matchedPlant?.isToxic && <Notice tone="danger" title="Toxic plant">The matched plant is marked toxic.</Notice>}
      {sighting.status === 'returned' && <Notice tone="warning" title="Returned at triage">{sighting.triageNote}</Notice>}
      {sighting.status === 'rejected' && <Notice tone="warning" title="Rejected">{sighting.rejectionReason || sighting.triageNote}</Notice>}
      <div className="workflow-columns workflow-review-columns">
        <div className="workflow-stack">
          <Panel title="Photo">
            <img className="staff-profile-image" src={sighting.imageUrl} alt={`Sent as ${sighting.reportedPlantName}`} />
          </Panel>
          <Panel title="What was sent">
            <Field label="Plant name (reported)">{sighting.reportedPlantName}</Field>
            <Field label="Seen on">{day(sighting.dateSeen)}</Field>
            <Field label="Note">{sighting.submitterNote}</Field>
            <Field label="Earlier sightings from this sender">{String(sighting.earlierSightings)}</Field>
          </Panel>
          <Panel title="Location">
            <LuzonMap label={`${name} on the map`} points={[{ id: sighting.id, lng: longitude, lat: latitude, label: sighting.namedPlace || name }]} />
            <Field label="Latitude, longitude">{latitude}, {longitude}</Field>
            <Field label="Place">{[sighting.namedPlace, sighting.province?.name].filter(Boolean).join(', ')}</Field>
          </Panel>
          <Panel title="Plant match">
            <Match sighting={sighting} editable={actionable} reload={reload} />
            {sighting.matchedPlant && <Field label="Duplicate check">{nearbyText(sighting.nearby)}</Field>}
          </Panel>
          <Panel title="Review history">
            {sighting.reviews.length === 0 && <p>No review history yet.</p>}
            {sighting.reviews.map(review => <div className="workflow-inset" key={review.id}>
              <strong>{decisionLabel(review)} · {review.reviewerName}</strong>
              <p className="staff-caption">{when(review.createdAt)}{review.undoneAt && ' · Taken back'}</p>
              {review.reason && <p className="workflow-note">{review.reason}</p>}
            </div>)}
          </Panel>
        </div>
        <AdminDecisions name={name} actionable={actionable} readOnly={readOnly} checkLabels={triageChecks}
          ready={sighting.status === 'submitted' && Boolean(sighting.matchedPlant)}
          footnote={sighting.status === 'returned' ? 'A returned sighting can be returned again or rejected.'
            : sighting.matchedPlant ? 'The Verifier decides whether it counts as verified.'
              : 'Choose the matched plant before sending it on.'}
          returnHelp="The sender is not told. The note stays with the sighting for staff."
          comments={comments} reload={reload} onDecided={onDecided}
          onSend={checks => triage.send(sighting.id, checks)}
          onReturn={note => triage.returnWithNotes(sighting.id, note)}
          onReject={note => triage.reject(sighting.id, note)}
          onComment={body => triage.comment(sighting.id, body)} />
      </div>
      <div><Link className="staff-button" to={queue}>Back to sightings</Link></div>
    </>
  )
}

export default function ReviewSightingLive() {
  const { id } = useParams()
  const [message, setMessage] = useState('')
  const load = useCallback(() => triage.get(id), [id])
  const { data, error, reload } = useLoad(load)
  const sighting = data?.id === id ? data : undefined

  return (
    <StaffShell area="Review Queue">
      <Breadcrumb area="Review Queue" to={queue} current="Crowd sighting triage" />
      <div><Link to={queue} className="staff-button staff-subtle">← Review Queue</Link></div>
      {message && <p role="status" className="staff-notice staff-neutral">{message}</p>}
      {sighting ? <Triage key={id} sighting={sighting} reload={reload} onDecided={done => { setMessage(done); reload() }} />
        : <section className="staff-panel workflow-panel">
          <h1 className="staff-panel-title" role={error ? 'alert' : 'status'}>{error ? 'The sighting could not load' : 'Loading the sighting…'}</h1>
          {error && <><p>{errorText(error)}</p><div><button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button></div></>}
        </section>}
    </StaffShell>
  )
}
