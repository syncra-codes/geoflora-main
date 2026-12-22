import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, PageTitle, Panel } from './workflowUi'
import { confidenceLevels, distributionRecords, gisPlants, readGisWorkspace, saveGisWorkspace, sourceTypes } from './gisWorkspaceData'
import './gisWorkspace.css'

export const gisPath = '/admin/gis'

function Field({ label, children }) { return <label className="staff-field">{label}{children}</label> }

export function GisPlantsList() {
  return <>
    <Breadcrumb area="Admin" to="/admin" current="GIS" />
    <PageTitle title="GIS · Plant locations" description="Review plant distribution records and recorded locations."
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
          {plant.hasRecords
            ? <Link className="staff-button" to={`${gisPath}/${plant.id}`}>Open</Link>
            : <button type="button" className="staff-button" disabled>Open</button>}
        </div>)}
      </div>
      <p className="staff-caption">Showing {gisPlants.length} of {gisPlants.length} sample records</p>
    </Panel>
  </>
}

export function GisPlantLocations() {
  const { plantId } = useParams()
  const navigate = useNavigate()
  const plant = gisPlants.find(item => item.id === plantId)
  const [workspace, setWorkspace] = useState(readGisWorkspace)
  const [editing, setEditing] = useState(null)
  const [saved, setSaved] = useState('')
  if (!plant) return <Navigate to={gisPath} replace />
  const extraDrafts = workspace.drafts.filter(record => record.plantId === plantId)
  const extraSubmitted = workspace.submitted.filter(record => record.plantId === plantId)
  const baseline = distributionRecords[plantId] ?? []

  function persist(next) {
    setWorkspace(next)
    saveGisWorkspace(next)
  }

  function submitRecord(record, asDraft) {
    const next = asDraft
      ? { ...workspace, drafts: [...workspace.drafts, record] }
      : { ...workspace, submitted: [...workspace.submitted, record] }
    persist(next)
    setEditing(null)
    setSaved(asDraft ? 'draft' : 'submitted')
  }

  return <>
    <Breadcrumb area="GIS" to={gisPath} current={plant.name} />
    <PageTitle title={`${plant.name} · Recorded locations`} description="View and manage distribution records for this plant."
      action={<div className="staff-inline">
        <button type="button" className="staff-button" onClick={() => setEditing({ plantId })}>Add record</button>
        <Link className="staff-button staff-primary" to={`${gisPath}/import?plant=${plantId}`}>Import for this plant</Link>
      </div>} />
    <Panel title="Luzon area map">
      <div className="gis-map" role="img" aria-label="Luzon area map · geographic reference · illustrative" />
      <div className="gis-table" role="table">
        <div className="gis-table-head gis-table-head-wide" role="row">
          <span>Locality</span><span>Verification</span><span>Status</span><span>Source · Year</span><span>Action</span>
        </div>
        {[...baseline, ...extraDrafts, ...extraSubmitted].map(record => <div className="gis-table-row gis-table-row-wide" role="row" key={record.id}>
          <div><strong>{record.locality}</strong><p className="staff-caption">{record.province}</p></div>
          <p>{record.verification ?? (record.status === 'submitted' ? 'Pending review' : 'Draft saved')}</p>
          <Badge tone={record.checked ? 'success' : record.status ? 'info' : 'warning'}>
            {record.checked ? 'Checked' : record.status === 'submitted' ? 'Awaiting verifier' : record.status === 'draft' ? 'Draft' : 'Needs review'}
          </Badge>
          <p>{record.source} · {record.year}</p>
          <button type="button" className="staff-button" onClick={() => setEditing(record)}>Open</button>
        </div>)}
      </div>
      <p className="staff-caption">Showing {baseline.length + extraDrafts.length + extraSubmitted.length} sample records</p>
    </Panel>
    {editing && <RecordDialog plantId={plantId} plantName={plant.name} plantScope={plant.scope} record={editing.locality ? editing : null}
      onClose={() => setEditing(null)} onSave={submitRecord} />}
    {saved && <ActionDialog title={saved === 'draft' ? 'Record draft saved' : 'Record submitted for review'} dismissLabel="Done" onClose={() => setSaved('')}>
      <p>{saved === 'draft' ? 'Your draft is saved to this plant and stays editable.' : 'The verifier review queue will pick this up. Admin publishes approved records separately.'}</p>
    </ActionDialog>}
    <button type="button" className="staff-button" onClick={() => navigate(gisPath)}>Back to GIS</button>
  </>
}

function RecordDialog({ plantId, plantName, plantScope, record, onClose, onSave }) {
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
      locality: barangay.trim() ? `${barangay.trim()} · ${municipality.trim() || 'Sample place'}` : municipality.trim() || 'Province only',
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
    <button type="button" className="staff-button" disabled={!ready} onClick={() => onSave(build('draft'), true)} style={{ marginTop: 8 }}>Save draft</button>
  </ActionDialog>
}
