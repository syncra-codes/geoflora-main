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

const flagCopy = {
  ready: ['Ready', 'success'],
  duplicate: ['Possible duplicate', 'warning'],
  closer: ['Needs a closer look', 'warning'],
}
const reviewTabs = [['all', 'All'], ['ready', 'Ready'], ['closer', 'Needs a closer look']]
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

function ImportReview({ plantIds, onDone }) {
  const rows = plantIds.flatMap(id => importBatches[id] ?? [])
  const [picked, setPicked] = useState(() => rows.filter(row => row.flag === 'ready').map(row => row.id))
  const [decisions, setDecisions] = useState({})
  const [tab, setTab] = useState('all')
  const [details, setDetails] = useState(null)
  const [confirming, setConfirming] = useState(null)
  const [result, setResult] = useState(null)

  const selected = rows.filter(row => picked.includes(row.id) && !decisions[row.id])
  const count = flag => rows.filter(row => row.flag === flag).length
  const shown = rows.filter(row => tab === 'all' || (tab === 'ready' ? row.flag === 'ready' : row.flag !== 'ready'))
  const inTab = shown.length
  const summary = [
    `${plural(rows.length, 'record', 'records')} found`,
    count('ready') && `${count('ready')} ready`,
    count('duplicate') && plural(count('duplicate'), 'possible duplicate', 'possible duplicates'),
    count('closer') && `${count('closer')} ${count('closer') === 1 ? 'needs' : 'need'} a closer look`,
  ].filter(Boolean).join(' · ')
  const selection = row => picked.includes(row.id) ? 'Selected' : 'Not selected'

  function apply() {
    setDecisions(current => ({ ...current, ...Object.fromEntries(selected.map(row => [row.id, confirming])) }))
    setResult(confirming)
    setConfirming(null)
  }

  return <>
    <Breadcrumb area="GIS" to={gisPath} current="Import review" />
    <PageTitle title="Import occurrence data · Review" description={`Step 3 of 4 · ${summary}.`} />
    {!rows.length ? <Notice tone="info" title="Nothing to review">The selected plants and sources returned no illustrative candidates.</Notice> : <>
      <div className="staff-inline">
        <button type="button" className="staff-button staff-primary" disabled={!selected.length}
          onClick={() => setConfirming('accept')}>Accept {selected.length} selected</button>
        <button type="button" className="staff-button" disabled={!selected.length}
          onClick={() => setConfirming('reject')}>Reject selected</button>
      </div>
      <section className="staff-panel workflow-panel">
        <div className="staff-segment gis-review-tabs" role="group" aria-label="Filter records">
          {reviewTabs.map(([value, label]) => <button type="button" key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>{label}</button>)}
        </div>
        <div className="gis-table" role="table">
          <div className="gis-table-head gis-table-head-wide" role="row">
            <span>Plant · Place</span><span>Year</span><span>Flag</span><span>Dataset</span><span>Select</span>
          </div>
          {shown.map(row => <div className="gis-table-row gis-table-row-wide" role="row" key={row.id}>
            <div><strong>{row.plant}</strong><p className="staff-caption">{row.province} · {selection(row)}</p></div>
            <p>{row.year}</p>
            {decisions[row.id]
              ? <Badge tone={decisions[row.id] === 'accept' ? 'success' : 'neutral'}>{decisions[row.id] === 'accept' ? 'Added as draft' : 'Rejected'}</Badge>
              : <Badge tone={flagCopy[row.flag][1]}>{flagCopy[row.flag][0]}</Badge>}
            <p>{row.dataset}</p>
            <div className="staff-inline">
              <input type="checkbox" aria-label={`Select ${row.plant}, ${row.province}`} disabled={!!decisions[row.id]} checked={picked.includes(row.id)}
                onChange={() => setPicked(current => current.includes(row.id) ? current.filter(id => id !== row.id) : [...current, row.id])} />
              <button type="button" className="staff-button" aria-label={`Open ${row.plant}, ${row.province}`} onClick={() => setDetails(row)}>Open</button>
            </div>
          </div>)}
        </div>
        {!inTab && <p role="status">No records in this view.</p>}
        <div className="gis-pager">
          <p className="staff-caption">Showing {inTab} of {inTab} illustrative {tab === 'ready' ? 'ready ' : tab === 'closer' ? 'flagged ' : ''}record{inTab === 1 ? '' : 's'}</p>
          <div className="staff-inline">
            <button type="button" className="staff-button" disabled>Previous</button><span>1</span>
            <button type="button" className="staff-button" disabled>Next</button>
          </div>
        </div>
      </section>
    </>}
    <button type="button" className="staff-button" onClick={onDone}>Back to GIS</button>
    {details && <ActionDialog title="Record details" dismissLabel="Back to results" onClose={() => setDetails(null)}>
      <p>{[details.plant, details.province, selection(details), details.year, flagCopy[details.flag][0], details.dataset].join(' · ')}</p>
    </ActionDialog>}
    {confirming === 'accept' && <ActionDialog title="Accept selected imports" confirm="Accept selected" onClose={() => setConfirming(null)} onConfirm={apply}>
      <p>Step 4 of 4</p>
      <p>{plural(selected.length, 'record', 'records')} will be added as drafts and appear in the GIS Review Queue.</p>
    </ActionDialog>}
    {confirming === 'reject' && <ActionDialog title="Reject selected imports" confirm="Reject selected" destructive onClose={() => setConfirming(null)} onConfirm={apply}>
      <p>Step 4 of 4</p>
      <p>Rejected records will not be added. This cannot be undone from this screen.</p>
    </ActionDialog>}
    {result && <ActionDialog title={result === 'accept' ? 'Imported records added as drafts' : 'Selected imports rejected'} dismissLabel="Continue" onClose={() => setResult(null)}>
      <p>{result === 'accept' ? 'The selected records were added as drafts and are ready for GIS review.' : 'The rejected records were not added.'}</p>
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
