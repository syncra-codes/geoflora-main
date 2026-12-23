import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, PageTitle, Panel } from './workflowUi'
import { confidenceLevels, distributionRecords, gisPlants, readGisWorkspace, saveGisWorkspace, sourceTypes } from './gisWorkspaceData'
import { useWorkflowPreview } from './useWorkflowPreview'
import luzonMap from '../../assets/staff/luzon-map.svg'
import './gisWorkspace.css'

export const gisPath = '/admin/gis'

function Field({ label, children }) { return <label className="staff-field">{label}{children}</label> }

const stateCopy = {
  loading: ['Loading…', 'Rows and details are loading.', 'Back'],
  empty: ['No recorded locations', 'This plant has no recorded locations yet. Add a record or import GBIF and iNaturalist data.', 'Add record'],
  error: ['Records could not load', 'Your saved records are unchanged. Retry the request or return to the dashboard.', 'Try again'],
  'no-results': ['No results', 'No results for your search or filters.', 'Clear all'],
}

/** Loading, empty, error and no-results views, reached with `?preview=`. */
function GisState({ preview, onAction }) {
  const [title, message, action] = stateCopy[preview]
  return <>
    <div><button type="button" className="staff-button" onClick={onAction}>{action}</button></div>
    <Panel title={title}><p role={preview === 'error' ? 'alert' : 'status'}>{message}</p></Panel>
  </>
}

const listDescription = 'Review plant distribution records and recorded locations.'

export function GisPlantsList() {
  const { preview, changePreview } = useWorkflowPreview()
  if (['loading', 'error', 'no-results'].includes(preview)) return <>
    <Breadcrumb area="Admin" to="/admin" current="GIS" />
    <PageTitle title="GIS · Plant locations" description={listDescription} />
    <GisState preview={preview} onAction={() => changePreview(preview === 'error' ? 'loading' : null)} />
  </>
  return <>
    <Breadcrumb area="Admin" to="/admin" current="GIS" />
    <PageTitle title="GIS · Plant locations" description={listDescription}
      action={<div className="staff-inline">
        <Link className="staff-button" to={`${gisPath}/import`}>Import occurrence data</Link>
        <Link className="staff-button staff-primary" to={`${gisPath}/import/excel`}>Excel bulk import</Link>
      </div>} />
    <Panel title="Coverage">
      <div className="gis-table" role="table">
        <div className="gis-table-head" role="row">
          <span>Plant</span><span>Records</span><span>Status</span><span>Provinces</span><span>Action</span>
        </div>
        {gisPlants.map(plant => <div className="gis-table-row" role="row" key={plant.id}>
          <div><strong>{plant.name}</strong><p className="staff-caption">{plant.scope}</p></div>
          <p>{plant.records} records</p>
          <Badge tone={plant.hasRecords ? 'success' : 'neutral'}>{plant.hasRecords ? 'Has records' : 'No records'}</Badge>
          <p>{plant.provinces} provinces</p>
          <Link className="staff-button" to={`${gisPath}/${plant.id}`} aria-label={`Open ${plant.name}`}>Open</Link>
        </div>)}
      </div>
      <p className="staff-caption">Showing {gisPlants.length} of {gisPlants.length} sample records</p>
    </Panel>
  </>
}

export function GisPlantLocations() {
  const { plantId } = useParams()
  const navigate = useNavigate()
  const { preview, changePreview } = useWorkflowPreview()
  const plant = gisPlants.find(item => item.id === plantId)
  const [workspace, setWorkspace] = useState(readGisWorkspace)
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [saved, setSaved] = useState('')
  if (!plant) return <Navigate to={gisPath} replace />
  const removed = workspace.removed ?? []
  const baseline = distributionRecords[plantId] ?? []
  const local = [...workspace.drafts, ...workspace.submitted].filter(record => record.plantId === plantId)
  // An edit keeps the record's id, so the saved copy takes the original's place.
  const records = [
    ...baseline.map(record => local.find(item => item.id === record.id) ?? record),
    ...local.filter(item => !baseline.some(record => record.id === item.id)),
  ].filter(record => !removed.includes(record.id))
  // A plant without baseline data is either empty or only holds unverified records made here.
  const unrecorded = !plant.hasRecords && records.length === 0
  const inPreview = Object.hasOwn(stateCopy, preview ?? '')

  function persist(next) {
    setWorkspace(next)
    saveGisWorkspace(next)
  }

  function submitRecord(record, asDraft) {
    const drafts = workspace.drafts.filter(item => item.id !== record.id)
    const submitted = workspace.submitted.filter(item => item.id !== record.id)
    const next = asDraft
      ? { ...workspace, drafts: [...drafts, record], submitted }
      : { ...workspace, drafts, submitted: [...submitted, record] }
    persist({ ...next, removed: removed.filter(id => id !== record.id) })
    setEditing(null)
    setSaved(asDraft ? 'draft' : 'submitted')
  }

  function removeRecord() {
    const id = removing.id
    persist({
      ...workspace,
      drafts: workspace.drafts.filter(record => record.id !== id),
      submitted: workspace.submitted.filter(record => record.id !== id),
      removed: [...removed, id],
    })
    setRemoving(null)
  }

  const title = unrecorded ? `${plant.name} · No recorded location` : `${plant.name} · Recorded locations`
  const description = unrecorded ? 'This plant has 0 recorded locations.'
    : plant.hasRecords ? 'View and manage distribution records for this plant.' : 'Sample record · Unverified records are not public.'
  const addRecord = () => setEditing({ plantId })

  return <>
    <Breadcrumb area="GIS" to={gisPath} current={plant.name} />
    <PageTitle title={title} description={description}
      action={!inPreview && <div className="staff-inline">
        <button type="button" className="staff-button" onClick={addRecord}>Add record</button>
        <Link className="staff-button staff-primary" to={`${gisPath}/import?plant=${plantId}`}>
          {unrecorded ? 'Import occurrence data' : plant.hasRecords ? 'Import for this plant' : 'Import workspace'}
        </Link>
      </div>} />
    {inPreview ? <GisState preview={preview} onAction={() => {
      if (preview === 'empty') { changePreview(null); addRecord() } else changePreview(preview === 'error' ? 'loading' : null)
    }} />
    : unrecorded ? <Panel title="No recorded location">
      <p>No recorded location for this plant yet. Add a record or import GBIF and iNaturalist data.</p>
    </Panel>
    : <Panel title={plant.hasRecords ? 'Luzon area map' : 'Geographic reference · Sample only'}>
      <div className="gis-map">
        <img src={luzonMap} alt="Luzon area map · geographic reference · illustrative" />
      </div>
      {records.length ? <div className="gis-table" role="table">
        <div className="gis-table-head gis-table-head-wide" role="row">
          <span>Locality</span><span>Verification</span><span>Status</span><span>Source · Year</span><span>Action</span>
        </div>
        {records.map((record, index) => <div className="gis-table-row gis-table-row-wide" role="row" key={`${record.id}-${index}`}>
          <div><strong>{record.locality}</strong><p className="staff-caption">{record.province}</p></div>
          <p>{record.verification ?? 'Unverified'}</p>
          <Badge tone={record.checked ? 'success' : record.status ? 'info' : 'warning'}>
            {record.checked ? 'Checked' : record.status === 'submitted' ? 'Awaiting verifier' : record.status === 'draft' ? 'Draft' : 'Needs review'}
          </Badge>
          <p>{record.source} · {record.year}</p>
          <button type="button" className="staff-button" onClick={() => setEditing(record)}>{plant.hasRecords ? 'Open' : 'Edit record'}</button>
        </div>)}
      </div> : <div><strong>No recorded locations</strong><p>This plant has no recorded locations yet. Add a record or import GBIF and iNaturalist data.</p></div>}
      <p className="staff-caption">Showing {records.length} of {records.length} sample record{records.length === 1 ? '' : 's'}</p>
    </Panel>}
    {editing && <RecordDialog plantId={plantId} plantName={plant.name} plantScope={plant.scope} record={editing.locality ? editing : null}
      onClose={() => setEditing(null)} onSave={submitRecord}
      onRemove={() => { setRemoving(editing); setEditing(null) }} />}
    {removing && <ActionDialog title="Remove this record?" confirm="Remove record" destructive
      onClose={() => setRemoving(null)} onConfirm={removeRecord}>
      <p>It will be removed from the map after the next publish.</p>
    </ActionDialog>}
    {saved && <ActionDialog title={saved === 'draft' ? 'Record draft saved' : 'Record submitted for review'} dismissLabel="Continue" onClose={() => setSaved('')}>
      <p>{saved === 'draft' ? 'Draft saved. Submit it through the GIS Review Queue.' : 'The record was sent to the GIS Review Queue.'}</p>
    </ActionDialog>}
    <button type="button" className="staff-button" onClick={() => navigate(gisPath)}>Back to GIS</button>
  </>
}

function RecordDialog({ plantId, plantName, plantScope, record, onClose, onSave, onRemove }) {
  const [province, setProvince] = useState(record?.province ?? 'Rizal')
  const [municipality, setMunicipality] = useState(record?.municipality ?? '')
  const [barangay, setBarangay] = useState(record?.barangay ?? '')
  const [sourceType, setSourceType] = useState(record?.sourceType ?? sourceTypes[0])
  const [source, setSource] = useState(record?.source ?? '')
  const [year, setYear] = useState(record?.year ?? new Date().getFullYear())
  const [confidence, setConfidence] = useState(record?.confidence ?? confidenceLevels[0])
  const [note, setNote] = useState(record?.note ?? '')
  const ready = province.trim() && sourceType && source.trim() && String(year).trim() && confidence
  const isEdit = Boolean(record)

  function build(status) {
    return {
      id: record?.id ?? crypto.randomUUID(), plantId, status,
      // Baseline sample records only carry a locality label, so keep it while both place fields stay blank.
      locality: barangay.trim() ? `${barangay.trim()} · ${municipality.trim() || 'Sample place'}`
        : municipality.trim() || (record && record.municipality === undefined ? record.locality : 'Province only'),
      province, municipality, barangay, sourceType, source: source.trim(), year, confidence, note: note.trim(), checked: false,
    }
  }

  return <ActionDialog title={isEdit ? 'Edit distribution record' : 'Add record'} className="gis-record-dialog" onClose={onClose}
    confirm="Submit for review" disabled={!ready} onConfirm={() => onSave(build('submitted'), false)}>
    <p className="staff-caption">{plantName} · {plantScope}</p>
    <Field label="Plant · read only"><input value={plantName} readOnly /></Field>
    <Field label="Province *"><select value={province} onChange={event => setProvince(event.target.value)}>
      {['Rizal', 'Laguna', 'Batangas', 'Quezon'].map(name => <option key={name} value={name}>{name}</option>)}
    </select></Field>
    <Field label="Municipality or city"><input value={municipality} onChange={event => setMunicipality(event.target.value)} placeholder="Sample City" /></Field>
    <Field label="Barangay or small area"><input value={barangay} onChange={event => setBarangay(event.target.value)} placeholder="Brgy. Sample A" /></Field>
    <Field label="Source type *"><select value={sourceType} onChange={event => setSourceType(event.target.value)}>
      {sourceTypes.map(type => <option key={type} value={type}>{type}</option>)}
    </select></Field>
    <Field label="Source *"><input value={source} onChange={event => setSource(event.target.value)} placeholder="GBIF sample dataset" /></Field>
    <Field label="Year *"><input type="number" value={year} onChange={event => setYear(event.target.value)} /></Field>
    <Field label="Confidence level *"><select value={confidence} onChange={event => setConfidence(event.target.value)}>
      {confidenceLevels.map(level => <option key={level} value={level}>{level}</option>)}
    </select></Field>
    <Field label="Confidence note"><input value={note} onChange={event => setNote(event.target.value)} placeholder="Optional note" /></Field>
    <div className="staff-button-row" style={{ marginTop: 8 }}>
      <button type="button" className="staff-button" disabled={!ready} onClick={() => onSave(build('draft'), true)}>Save draft</button>
      {isEdit && <button type="button" className="staff-button workflow-destructive" onClick={onRemove}>Remove record</button>}
    </div>
  </ActionDialog>
}
