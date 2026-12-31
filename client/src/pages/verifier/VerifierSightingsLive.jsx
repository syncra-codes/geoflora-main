// Sightings the Admin passed on: the list, the decision and the verified counts.
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import LuzonMap from '../../components/LuzonMap'
import { Badge, Breadcrumb, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { Field, History, Loading, VerifierDecisions } from './verifierParts'
import { DECIDED } from './verifierText.js'
import { sightingChecks } from './verifierModulesData'
import { useAuth } from '../../auth/useAuth.js'
import { verification } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { day, SIGHTING_STATUS } from '../../services/triage.service.js'
import { sightingTone } from '../admin-workflow/reviewText.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'

const base = '/verification/sightings'

function Tabs({ view }) {
  return <nav className="staff-segment workflow-tabs" aria-label="Sightings views">
    <Link aria-current={view === 'queue' ? 'page' : undefined} to={base}>Queue</Link>
    <Link aria-current={view === 'counts' ? 'page' : undefined} to={`${base}/counts`}>Verified counts</Link>
  </nav>
}

export function VerifierSightingsLive() {
  const [q, setQ] = useState('')
  const debouncedQ = useDebouncedValue(q)
  const [page, setPage] = useState(1)
  const load = useCallback(() => verification.sightings({ q: debouncedQ, page }), [debouncedQ, page])
  const { data, error, reload } = useLoad(load)
  const rows = data?.rows ?? []

  return (
    <>
      <Breadcrumb area="Sightings" to={base} current="Queue" />
      <PageTitle title="Sightings" description="Passed on by the Admin and waiting for your decision." />
      <Tabs view="queue" />
      <section className="staff-panel workflow-panel" aria-label="Sightings waiting">
        <div className="workflow-filter-area">
          <label className="staff-field">Search<input type="search" name="sighting-search" autoComplete="off" maxLength={200}
            placeholder="Plant name" value={q} onChange={event => { setQ(event.target.value); setPage(1) }} /></label>
        </div>
        {error ? <div className="verifier-empty"><strong role="alert">Sightings could not load</strong><p>{errorText(error)}</p>
          <button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button></div>
          : !data ? <p role="status">Loading sightings…</p>
            : rows.length === 0 ? <div className="verifier-empty"><strong>{q.trim() ? 'No matching sightings' : 'No sightings to review'}</strong>
              <p>{q.trim() ? 'Try a different search.' : 'They appear here after the Admin passes them on.'}</p></div>
              : rows.map(row => <div className="verifier-row" key={row.id}>
                <div><strong>{row.matched || row.name}</strong>
                  <p className="staff-caption">{[row.province, `Seen ${row.seen}`, row.submitter].filter(Boolean).join(' · ')}</p></div>
                <div className="staff-inline"><Badge tone="warning">Unverified</Badge>
                  <Link className="staff-button" to={`${base}/review/${row.id}`} aria-label={`Review ${row.name} from ${row.submitter}`}>Review</Link></div>
              </div>)}
        <div className="staff-evidence-row workflow-page-count">
          <p className="staff-caption" role="status">{data ? `Showing ${rows.length} of ${data.total}` : ''}</p>
          <div className="staff-inline">
            <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <b aria-label={`Page ${page}`}>{page}</b>
            <button type="button" className="staff-button" disabled={!data || page * 10 >= data.total} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </section>
    </>
  )
}

const count = total => `${total} verified ${total === 1 ? 'sighting' : 'sightings'}`

export function VerifierCountsLive() {
  const { plantId } = useParams()
  const load = useCallback(async () => (plantId
    ? { plantId, plant: await verification.plantCounts(plantId) }
    : { plantId, plants: await verification.counts() }), [plantId])
  const { data, error, reload } = useLoad(load)
  const current = data && data.plantId === plantId ? data : undefined

  return (
    <>
      <Breadcrumb area="Sightings" to={base} current="Verified counts" />
      <PageTitle title={current?.plant ? `Verified counts · ${current.plant.plantName}` : 'Verified counts'}
        description="Sightings you approved, by plant and province." />
      <Tabs view="counts" />
      {!current ? <Loading what="The counts" error={error} reload={reload} />
        : current.plant ? <Panel title={`${current.plant.plantName} · ${count(current.plant.total)}`}>
          {current.plant.provinces.length === 0 && <p>No verified sightings yet.</p>}
          {current.plant.provinces.map(province => <div className="verifier-row" key={province.id}>
            <div><strong>{province.name}</strong></div><p>{count(province.total)}</p></div>)}
          <div><Link className="staff-button" to={`${base}/counts`}>All plants</Link></div>
        </Panel> : <Panel title="Verified sighting counts">
          {current.plants.length === 0 && <p>No verified sightings yet.</p>}
          {current.plants.map(plant => <div className="verifier-row" key={plant.plantId}>
            <div><strong>{plant.plantName}</strong><p className="staff-caption">{plant.provinces.map(item => `${item.name} ${item.total}`).join(' · ')}</p></div>
            <div className="staff-inline"><p>{count(plant.total)}</p>
              <Link className="staff-button" to={`${base}/counts/${plant.plantId}`} aria-label={`View details for ${plant.plantName}`}>View details</Link></div>
          </div>)}
        </Panel>}
    </>
  )
}

function Sighting({ sighting, plant, reload }) {
  const { user } = useAuth()
  const readOnly = user?.accessLevel === 'read_only'
  const actionable = sighting.status === 'in_verifier_review' && !readOnly
  const claimed = sighting.matchedPlant?.name ?? sighting.reportedPlantName
  const name = `${claimed} in ${sighting.province?.name ?? 'an unknown province'}`
  const [longitude, latitude] = sighting.location.coordinates

  return (
    <>
      <section className="staff-panel workflow-panel">
        <PageTitle title={name} description={`Crowd sighting · ${sighting.submitter}`} />
        <div className="verifier-stage"><div className="staff-inline">
          <Badge tone={sightingTone[sighting.status]}>{SIGHTING_STATUS[sighting.status]}</Badge>
          {sighting.matchedPlant?.isToxic && <Badge tone="danger">Toxic plant</Badge>}
        </div></div>
      </section>
      {readOnly && <Notice tone="danger" title="Read-only access">Your account can view this sighting but not decide or comment.</Notice>}
      {sighting.status === 'rejected' && sighting.rejectionReason && <Notice tone="warning" title="Rejected">{sighting.rejectionReason}</Notice>}
      <div className="verifier-record-layout">
        <div className="verifier-entry-content">
          <Panel title="Submitted photo">
            <img className="staff-profile-image" src={sighting.imageUrl} alt={`Sent as ${sighting.reportedPlantName}`} />
            <Field label="Reported name">{sighting.reportedPlantName}</Field>
            <Field label="Seen on">{day(sighting.dateSeen)}</Field>
            <Field label="Note">{sighting.submitterNote}</Field>
          </Panel>
          <Panel title="Compare with the catalog">
            {!plant && <p>No catalog entry to compare with.</p>}
            {plant && <>
              {plant.imageUrl && <img className="staff-profile-image" src={plant.imageUrl} alt={claimed} />}
              <Field label="Catalog entry">{[plant.name, plant.draft.scientific].filter(Boolean).join(' · ')}</Field>
              <Field label="Summary">{plant.draft.summary}</Field>
              <Field label="Habitat">{plant.draft.habitat}</Field>
            </>}
          </Panel>
          <Panel title="Location">
            <LuzonMap label={`${name} on the map`} points={[{ id: sighting.id, lng: longitude, lat: latitude, label: sighting.namedPlace || name }]} />
            <Field label="Latitude, longitude">{latitude}, {longitude}</Field>
            <Field label="Place">{[sighting.namedPlace, sighting.province?.name].filter(Boolean).join(', ')}</Field>
          </Panel>
          <History reviews={sighting.reviews.map(review => ({
            ...review,
            label: review.decision === 'approved' && review.reviewerRole === 'super_admin' ? 'Sent to the Verifier' : DECIDED[review.decision] ?? review.decision,
          }))} />
        </div>
        <VerifierDecisions kind="sighting" id={sighting.id} name={name} actionable={actionable} readOnly={readOnly}
          checkLabels={sightingChecks} comments={sighting.comments} reload={reload}
          approveHelp="It counts as a verified sighting and reaches the public map with a later release."
          approve={{ button: 'Approve as verified', title: 'Approve this sighting?', confirm: 'Approve sighting', done: 'Sighting verified' }}
          choices={[
            {
              decision: 'keep_unverified', button: 'Keep unverified', title: 'Keep this sighting unverified?', confirm: 'Keep unverified',
              done: 'Kept unverified', body: 'It stays unverified and off the public map.',
            },
            {
              decision: 'reject', button: 'Reject', title: 'Reject this sighting?', confirm: 'Reject sighting', done: 'Sighting rejected',
              destructive: true, minimum: 1, explain: 'The sender is shown your reason.', placeholder: 'Explain why the evidence is not enough',
            },
          ]}
          note="Approval needs all three checks." />
      </div>
    </>
  )
}

export function VerifierSightingLive() {
  const { id } = useParams()
  const load = useCallback(async () => {
    const sighting = await verification.sighting(id)
    const plant = sighting.matchedPlant ? await verification.referencePlant(sighting.matchedPlant.id) : null
    return { sighting, plant }
  }, [id])
  const { data, error, reload } = useLoad(load)
  const current = data?.sighting.id === id ? data : undefined

  return (
    <>
      <Breadcrumb area="Sightings" to={base} current="Sighting review" />
      {current ? <Sighting key={id} {...current} reload={reload} /> : <Loading what="The sighting" error={error} reload={reload} />}
    </>
  )
}
