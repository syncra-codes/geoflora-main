import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, Notice, PageTitle, Panel } from './workflowUi'
import { gisPath } from './GisWorkspace'
import { gisPlants, importBatches } from './gisWorkspaceData'
import './gisWorkspace.css'

const sources = ['GBIF', 'iNaturalist']

export function ImportOccurrenceData() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const presetPlant = params.get('plant')
  const [selected, setSelected] = useState(presetPlant ? [presetPlant] : gisPlants.map(plant => plant.id))
  const [activeSources, setActiveSources] = useState(sources)
  const [stage, setStage] = useState('choose')

  function toggleSource(source) {
    setActiveSources(current => current.includes(source) ? current.filter(item => item !== source) : [...current, source])
  }

  if (stage === 'running') return <>
    <Breadcrumb area="GIS" to={gisPath} current="Import occurrence data" />
    <PageTitle title="Import occurrence data" description="Source data stays limited to Luzon." />
    <Panel title="Running import">
      <p>Checking {selected.length} plant{selected.length === 1 ? '' : 's'} against {activeSources.join(' and ') || 'no sources'}…</p>
      <button type="button" className="staff-button staff-primary" onClick={() => setStage('review')}>Continue to review</button>
    </Panel>
  </>

  if (stage === 'review') return <ImportReview plantIds={selected} onDone={() => navigate(gisPath)} />

  return <>
    <Breadcrumb area="GIS" to={gisPath} current="Import occurrence data" />
    <PageTitle title="Import occurrence data" description="Source data stays limited to Luzon." />
    <Panel title="Plants">
      <p className="staff-caption">{selected.length} selected</p>
      <div className="staff-inline">
        <button type="button" className="staff-button" onClick={() => setSelected(gisPlants.map(plant => plant.id))}>Select all</button>
        <button type="button" className="staff-button" onClick={() => setSelected([])}>Clear selection</button>
      </div>
      <div className="staff-fields">
        {gisPlants.map(plant => <label className="gis-check" key={plant.id}>
          <input type="checkbox" checked={selected.includes(plant.id)}
            onChange={() => setSelected(current => current.includes(plant.id) ? current.filter(id => id !== plant.id) : [...current, plant.id])} />
          {plant.name}
        </label>)}
      </div>
      <h2 className="staff-panel-title">Sources</h2>
      <div className="staff-inline">
        {sources.map(source => <label className="gis-check" key={source}>
          <input type="checkbox" checked={activeSources.includes(source)} onChange={() => toggleSource(source)} />{source}
        </label>)}
      </div>
      <p className="staff-caption">Luzon only · no coordinates are shown in the app.</p>
      <div className="staff-inline">
        <button type="button" className="staff-button" onClick={() => navigate(gisPath)}>Cancel</button>
        <button type="button" className="staff-button staff-primary" disabled={!selected.length || !activeSources.length}
          onClick={() => setStage('running')}>Run import</button>
      </div>
    </Panel>
  </>
}

function ImportReview({ plantIds, onDone }) {
  const [decisions, setDecisions] = useState({})
  const [outcome, setOutcome] = useState(null)
  const rows = plantIds.flatMap(id => importBatches[id] ?? [])
  const ready = rows.filter(row => !row.flagged)
  const flagged = rows.filter(row => row.flagged)
  const pending = rows.filter(row => !decisions[row.id])

  function decide(rowId, action) {
    setDecisions(current => ({ ...current, [rowId]: action }))
    setOutcome(action)
  }

  return <>
    <Breadcrumb area="GIS" to={gisPath} current="Import · Review" />
    <PageTitle title="Import · Review" description="Confirm which candidate records become distribution-record drafts." />
    {!rows.length && <Notice tone="info" title="Nothing to review">The selected plants and sources returned no illustrative candidates.</Notice>}
    {ready.length > 0 && <Panel title="Ready records">
      {ready.map(row => <div className="verifier-row" key={row.id}>
        <div><strong>{row.plant}</strong><p className="staff-caption">{row.locality} · {row.source}</p></div>
        <Badge tone={decisions[row.id] ? 'success' : 'info'}>{decisions[row.id] === 'accept' ? 'Added as draft' : decisions[row.id] === 'reject' ? 'Rejected' : 'Selected'}</Badge>
      </div>)}
    </Panel>}
    {flagged.length > 0 && <Panel title="Flags need review">
      {flagged.map(row => <div className="verifier-row" key={row.id}>
        <div><strong>{row.plant}</strong><p className="staff-caption">{row.locality} · {row.source} · possible duplicate</p></div>
        <Badge tone={decisions[row.id] ? 'success' : 'warning'}>{decisions[row.id] === 'accept' ? 'Added as draft' : decisions[row.id] === 'reject' ? 'Rejected' : 'Needs a decision'}</Badge>
      </div>)}
    </Panel>}
    {rows.length > 0 && <div className="staff-inline">
      <button type="button" className="staff-button workflow-destructive" disabled={!pending.length}
        onClick={() => setOutcome('reject-all')}>Reject selected imports</button>
      <button type="button" className="staff-button staff-primary" disabled={!pending.length}
        onClick={() => setOutcome('accept-all')}>Accept selected imports</button>
    </div>}
    <button type="button" className="staff-button" onClick={onDone}>Done · back to GIS</button>
    {outcome === 'accept-all' && <ActionDialog title="Imported records added as drafts" dismissLabel="Done" onClose={() => { pending.forEach(row => decide(row.id, 'accept')); setOutcome(null) }}>
      <p>{pending.length} record{pending.length === 1 ? '' : 's'} were added to their plant's recorded locations as drafts.</p>
    </ActionDialog>}
    {outcome === 'reject-all' && <ActionDialog title="Selected imports rejected" dismissLabel="Done" onClose={() => { pending.forEach(row => decide(row.id, 'reject')); setOutcome(null) }}>
      <p>{pending.length} record{pending.length === 1 ? '' : 's'} were rejected and will not be added.</p>
    </ActionDialog>}
  </>
}

export function ExcelBulkImport() {
  const navigate = useNavigate()
  const [file, setFile] = useState(null)
  const [stage, setStage] = useState('upload')
  const rows = [
    { id: 1, plant: 'Oregano', province: 'Rizal', valid: true },
    { id: 2, plant: 'Physic nut', province: 'Batangas', valid: true },
    { id: 3, plant: 'Unknown plant', province: 'Cavite', valid: false, reason: 'Plant not found in catalog' },
  ]
  const validCount = rows.filter(row => row.valid).length

  if (stage === 'validate') return <>
    <Breadcrumb area="GIS" to={gisPath} current="Excel bulk import" />
    <PageTitle title="Excel bulk import · Validate rows" description={`${file?.name ?? 'sample-import.xlsx'} · ${rows.length} rows read`} />
    <Panel title="Validation">
      {rows.map(row => <div className="verifier-row" key={row.id}>
        <div><strong>{row.plant}</strong><p className="staff-caption">{row.province}{row.reason ? ` · ${row.reason}` : ''}</p></div>
        <Badge tone={row.valid ? 'success' : 'danger'}>{row.valid ? 'Valid' : 'Needs attention'}</Badge>
      </div>)}
      <p className="staff-caption">{validCount} of {rows.length} rows ready to import as drafts.</p>
      <div className="staff-inline">
        <button type="button" className="staff-button" onClick={() => setStage('upload')}>Back</button>
        <button type="button" className="staff-button staff-primary" disabled={!validCount} onClick={() => navigate(gisPath)}>Import valid rows</button>
      </div>
    </Panel>
  </>

  return <>
    <Breadcrumb area="GIS" to={gisPath} current="Excel bulk import" />
    <PageTitle title="Excel bulk import" description="Upload a spreadsheet of named-place occurrence records for Luzon plants." />
    <Panel title="Upload">
      <label className="staff-field">Spreadsheet file (.xlsx)
        <input type="file" accept=".xlsx" onChange={event => setFile(event.target.files?.[0] ?? null)} />
      </label>
      <p className="staff-caption">Columns: Plant, Province, Municipality, Source type, Source, Year, Confidence.</p>
      <div className="staff-inline">
        <button type="button" className="staff-button" onClick={() => navigate(gisPath)}>Cancel</button>
        <button type="button" className="staff-button staff-primary" disabled={!file} onClick={() => setStage('validate')}>Validate rows</button>
      </div>
    </Panel>
  </>
}
