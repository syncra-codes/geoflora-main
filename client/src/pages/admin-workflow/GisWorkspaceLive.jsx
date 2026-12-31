// The GIS workspace against the API. GisWorkspace.jsx has the preview's version.
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import LuzonMap from '../../components/LuzonMap'
import { ActionDialog, Badge, Breadcrumb, Notice, PageTitle, Panel } from './workflowUi'
import { ReviewStage } from './ReviewQueueLive'
import { useAuth } from '../../auth/useAuth.js'
import { gis, plants, sources } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { blankRecord, placeName, savable, toRecordDraft } from '../../services/gis.service.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'
import './workflow.css'
import './gisWorkspace.css'

const gisPath = '/admin/gis'
const pageSize = 10

function LoadState({ error, reload, what }) {
  return <Panel title={error ? `${what} could not load` : `Loading ${what.toLowerCase()}…`}>
    {error && <><p role="alert">{errorText(error)}</p>
      <div><button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button></div></>}
  </Panel>
}

export function GisPlantsLive() {
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const debouncedQ = useDebouncedValue(q)
  const [page, setPage] = useState(1)
  const load = useCallback(() => gis.plants({ q: debouncedQ, page }), [debouncedQ, page])
  const { data, error, reload } = useLoad(load)

  return (
    <StaffShell area="GIS">
      <Breadcrumb area="Admin" to="/admin" current="GIS" />
      <PageTitle title="GIS · Plant locations" description="Review plant distribution records and recorded locations." />
      {user?.accessLevel !== 'read_only' && <div className="staff-inline">
        <Link className="staff-button" to={`${gisPath}/import`}>Import occurrence data</Link>
        <Link className="staff-button staff-primary" to={`${gisPath}/import/excel`}>Excel bulk import</Link>
      </div>}
      <Panel title="Coverage">
        <label className="staff-field">Search plants<input type="search" value={q} maxLength={200} autoComplete="off"
          onChange={event => { setQ(event.target.value); setPage(1) }} /></label>
        {error || !data ? <LoadState error={error} reload={reload} what="Plants" /> : <>
          <div className="gis-table" role="table">
            <div className="gis-table-head" role="row"><span>Plant</span><span>Records</span><span>Status</span><span>Provinces</span><span>Action</span></div>
            {data.rows.map(plant => <div className="gis-table-row" role="row" key={plant.id}>
              <div><strong>{plant.name}</strong><p className="staff-scientific">{plant.scientific}</p></div>
              <p>{plant.records} {plant.records === 1 ? 'record' : 'records'}</p>
              <Badge tone={plant.records ? 'success' : 'neutral'}>{plant.records ? 'Has records' : 'No records'}</Badge>
              <p>{plant.provinces} {plant.provinces === 1 ? 'province' : 'provinces'}</p>
              <Link className="staff-button" to={`${gisPath}/${plant.id}`} aria-label={`Open ${plant.name}`}>Open</Link>
            </div>)}
          </div>
          {data.rows.length === 0 && <p role="status">{q.trim() ? 'No plant matches that search.' : 'No plants yet. Add one under Plant Data first.'}</p>}
          <div className="staff-evidence-row workflow-page-count">
            <p className="staff-caption">Showing {data.rows.length} of {data.total} {data.total === 1 ? 'plant' : 'plants'}</p>
            <div className="staff-inline">
              <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
              <b aria-label={`Page ${page}`}>{page}</b>
              <button type="button" className="staff-button" disabled={page * pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        </>}
      </Panel>
    </StaffShell>
  )
}

export function GisPlantLive() {
  const { plantId } = useParams()
  const { user } = useAuth()
  const readOnly = user?.accessLevel === 'read_only'
  const [open, setOpen] = useState(null)
  const [message, setMessage] = useState('')
  const load = useCallback(async () => {
    const [plant, list] = await Promise.all([plants.get(plantId), gis.records({ plantId })])
    return { plant, ...list }
  }, [plantId])
  const { data, error, reload } = useLoad(load)
  const current = data?.plant.id === plantId ? data : undefined
  const name = current ? current.plant.draft.tagalog || current.plant.draft.english : 'Plant'

  function done(text) {
    setOpen(null)
    setMessage(text)
    reload()
  }

  return (
    <StaffShell area="GIS">
      <Breadcrumb area="GIS" to={gisPath} current={name} />
      {!current ? <LoadState error={error} reload={reload} what="Records" /> : <>
        <PageTitle title={`${name} · Recorded locations`} description="View and manage distribution records for this plant."
          action={!readOnly && <button type="button" className="staff-button staff-primary" onClick={() => setOpen('new')}>Add record</button>} />
        {message && <p role="status" className="staff-notice staff-neutral">{message}</p>}
        {readOnly && <Notice tone="danger" title="Read-only access">Your account can view records but not change them.</Notice>}
        <Panel title="Luzon area map">
          <LuzonMap label={`Where ${name} was recorded`} points={current.rows.map(record => ({
            id: record.id, lng: record.location.coordinates[0], lat: record.location.coordinates[1], label: placeName(record),
          }))} />
          {current.rows.length ? <div className="gis-table" role="table">
            <div className="gis-table-head gis-table-head-wide" role="row"><span>Locality</span><span>Verification</span><span>Status</span><span>Source · Year</span><span>Action</span></div>
            {current.rows.map(record => <div className="gis-table-row gis-table-row-wide" role="row" key={record.id}>
              <div><strong>{placeName(record)}</strong><p className="staff-caption">{record.province?.name}</p></div>
              <p>{record.verificationFlag === 'verified' ? 'Verified' : 'Unverified'}</p>
              <ReviewStage stage={record.status} />
              <p>{[record.sourceLabel, record.observationYear].filter(Boolean).join(' · ')}</p>
              <button type="button" className="staff-button" aria-label={`Open record at ${placeName(record)}`} onClick={() => setOpen(record.id)}>Open</button>
            </div>)}
          </div> : <p>No recorded locations for this plant yet. Add a record to start.</p>}
          <p className="staff-caption">Showing {current.rows.length} of {current.total} {current.total === 1 ? 'record' : 'records'}</p>
        </Panel>
        <div className="staff-inline"><Link className="staff-button" to={gisPath}>Back to GIS</Link>
          {!readOnly && <Link className="staff-button" to={`${gisPath}/import?plant=${plantId}`}>Import for this plant</Link>}</div>
        {open && <RecordDialog id={open === 'new' ? null : open} plantId={plantId} plantName={name} readOnly={readOnly}
          onClose={changed => { setOpen(null); if (changed) reload() }} onDone={done} />}
      </>}
    </StaffShell>
  )
}

const fields = [
  ['coordinateUncertaintyM', 'Uncertainty in metres', 'number'], ['municipality', 'Municipality or city'], ['barangay', 'Barangay or small area'],
  ['namedPlace', 'Named place'], ['datasetTitle', 'Dataset title'], ['datasetUrl', 'Dataset address'], ['license', 'License'],
  ['observationYear', 'Year observed', 'number'],
]

function RecordDialog({ id, plantId, plantName, readOnly, onClose, onDone }) {
  const [draft, setDraft] = useState(() => (id ? null : blankRecord(plantId)))
  const [saved, setSaved] = useState(null)
  const [library, setLibrary] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)
  const [changed, setChanged] = useState(false)

  useEffect(() => {
    let current = true
    const failed = caught => { if (current) setError(errorText(caught)) }
    sources.options({}).then(found => { if (current) setLibrary(found.rows) }, failed)
    if (id) gis.record(id).then(record => {
      if (!current) return
      setSaved(record)
      setDraft(toRecordDraft(record))
    }, failed)
    return () => { current = false }
  }, [id])

  const status = saved?.status ?? 'draft'
  const locked = readOnly || status === 'in_verifier_review'
  const submittable = status === 'draft' || status === 'changes_requested'
  const change = next => setDraft(before => ({ ...before, ...next }))
  const reason = saved?.status === 'changes_requested' &&
    saved.reviews.filter(review => review.reason && !review.undoneAt).at(-1)?.reason

  // Saves first, so that a record that cannot be submitted yet is still kept.
  async function save(submit) {
    setBusy(true)
    setError('')
    try {
      let record = saved ? await gis.update(saved.id, draft) : await gis.create(draft)
      setSaved(record)
      setChanged(true)
      if (submit) {
        await gis.submit(record.id, record.status === 'changes_requested' ? 'resubmit' : 'submit')
        onDone('Record submitted to the GIS Review Queue.')
      } else onDone('Record saved.')
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }
  async function remove() {
    setBusy(true)
    setError('')
    try {
      await gis.remove(saved.id)
      onDone('Record removed. It leaves the public map at the next release.')
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
      setRemoving(false)
    }
  }

  if (removing) return <ActionDialog title="Remove this record?" confirm="Remove record" destructive error={error} disabled={busy}
    onClose={() => setRemoving(false)} onConfirm={remove}>
    <p>It will be removed from the map after the next publish.</p>
  </ActionDialog>

  const point = draft && savable({ ...draft, sourceLabel: 'x' })
    ? [{ id: 'draft', lng: Number(draft.longitude), lat: Number(draft.latitude), label: 'This record' }] : []

  return <ActionDialog title={id ? 'Distribution record' : 'Add record'} className="gis-record-dialog" onClose={() => onClose(changed)}
    confirm={!locked && submittable ? (status === 'changes_requested' ? 'Save and resubmit' : 'Save and submit') : undefined}
    dismissLabel="Close" disabled={busy || !draft || !savable(draft)} onConfirm={() => save(true)} error={error}>
    <p className="staff-caption">{plantName}</p>
    {!draft ? <p role="status">Loading the record…</p> : <>
      {reason && <Notice tone="warning" title="Returned with notes">{reason}</Notice>}
      {status === 'in_admin_review' && <p>Waiting for review. <Link to={`/admin/review/record/${saved.id}`}>Open it in the Review Queue</Link></p>}
      {status === 'in_verifier_review' && <p>With the Verifier. It cannot be changed until they decide.</p>}
      {['approved', 'published'].includes(status) && !locked && <p>Saving a change sends this record back to draft to be reviewed again.</p>}
      <LuzonMap label="Click to set the exact location" points={point} onPick={locked ? undefined : change} />
      <p className="staff-caption">Click the map or type the point. The province comes from it{saved?.province ? `: ${saved.province.name}` : ''}.</p>
      <fieldset className="gis-fields" disabled={locked}>
        <div className="staff-fields staff-fields-two">
          <label className="staff-field">Latitude *<input inputMode="decimal" value={draft.latitude} onChange={event => change({ latitude: event.target.value })} /></label>
          <label className="staff-field">Longitude *<input inputMode="decimal" value={draft.longitude} onChange={event => change({ longitude: event.target.value })} /></label>
        </div>
        <label className="staff-field">Where it comes from *<input value={draft.sourceLabel} maxLength={200}
          placeholder="Herbarium sheet, field visit, dataset…" onChange={event => change({ sourceLabel: event.target.value })} /></label>
        <label className="staff-field">Library source<select value={draft.sourceId} onChange={event => change({ sourceId: event.target.value })}>
          <option value="">None</option>
          {library.map(source => <option key={source.id} value={source.id} disabled={source.blocked === 'Problem found'}>
            {source.title}{source.blocked === 'Problem found' ? ' (problem found)' : ''}
          </option>)}
        </select></label>
        {fields.map(([key, label, type]) => <label className="staff-field" key={key}>{label}
          <input type={type ?? 'text'} value={draft[key]} maxLength={key === 'datasetUrl' ? 1000 : 200}
            onChange={event => change({ [key]: event.target.value })} /></label>)}
        <label className="staff-field">Confidence<select value={draft.confidence} onChange={event => change({ confidence: event.target.value })}>
          <option value="">Not chosen</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
        </select></label>
        <label className="staff-field">Confidence note<input value={draft.confidenceNote} maxLength={500} onChange={event => change({ confidenceNote: event.target.value })} /></label>
      </fieldset>
      {!locked && <p className="staff-caption">To submit, a record also needs the year observed and a confidence.</p>}
      {!locked && <div className="staff-button-row">
        <button type="button" className="staff-button" disabled={busy || !savable(draft)} onClick={() => save(false)}>{submittable ? 'Save draft' : 'Save changes'}</button>
        {saved && <button type="button" className="staff-button workflow-destructive" disabled={busy} onClick={() => setRemoving(true)}>Remove record</button>}
      </div>}
    </>}
  </ActionDialog>
}
