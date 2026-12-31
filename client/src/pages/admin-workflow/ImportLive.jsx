// The two imports against the API. OccurrenceImport.jsx has the preview's version.
// The batch is in the address, so a reload keeps the rows that are waiting.
import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { ActionDialog, Badge, Breadcrumb, Notice, PageTitle, Panel } from './workflowUi'
import { Loading } from '../verifier/verifierParts'
import { useAuth } from '../../auth/useAuth.js'
import { gis, imports } from '../../services/index.js'
import { errorLines } from '../../services/api.js'
import { placeName } from '../../services/gis.service.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'
import { IMPORT_MAX_BYTES, validateUpload } from '../../utils/upload.js'
import './workflow.css'
import './gisWorkspace.css'

const gisPath = '/admin/gis'
const pageSize = 20
const sourceNames = ['GBIF', 'iNaturalist']
const flags = {
  ready: ['Ready', 'success'],
  duplicate: ['Possible duplicate', 'warning'],
  closer: ['Needs a closer look', 'warning'],
  error: ['Cannot import', 'danger'],
}
const tabs = [
  ['all', 'All', () => true],
  ['ready', 'Ready', row => row.flag === 'ready'],
  ['closer', 'Needs a closer look', row => row.flag === 'duplicate' || row.flag === 'closer'],
  ['error', 'Cannot import', row => row.flag === 'error'],
]
const count = (total, word) => `${total} ${word}${total === 1 ? '' : 's'}`
const why = error => errorLines(error).join(' ')
const rowName = row => row.plant?.tagalogName || row.plant?.englishName || row.plantName || 'No plant named'
const rowPlace = row => [placeName(row) === 'No place name' ? '' : placeName(row), row.province?.name].filter(Boolean).join(' · ') || 'No place'
const point = row => row.location && `${row.location.coordinates[1]}, ${row.location.coordinates[0]}`

function Page({ title, description, children }) {
  return (
    <StaffShell area="GIS">
      <Breadcrumb area="GIS" to={gisPath} current={title} />
      <PageTitle title={title} description={description} />
      {children}
    </StaffShell>
  )
}

function ReadOnly() {
  return <Notice tone="danger" title="Read-only access">Your account cannot import records.</Notice>
}

function RecentImports({ onOpen }) {
  const [page, setPage] = useState(1)
  const load = useCallback(() => imports.list(page), [page])
  const { data, error, reload } = useLoad(load)

  if (!data) return <Loading what="Recent imports" error={error} reload={reload} />
  if (data.rows.length === 0) return null

  return (
    <Panel title="Recent imports">
      {data.rows.map(batch => (
        <div className="workflow-inset workflow-release-item" key={batch.id}>
          <div>
            <strong>{batch.fileName ?? batch.sourceLabel}</strong>
            <p className="staff-caption">
              {[batch.sourceLabel, count(batch.counts.total, 'row'), `${batch.counts.accepted} accepted`,
                `${batch.counts.rejected} rejected`, new Date(batch.createdAt).toLocaleString()].join(' · ')}
            </p>
          </div>
          <div className="staff-inline">
            <Badge tone={batch.status === 'closed' ? 'neutral' : 'warning'}>{batch.status === 'closed' ? 'Closed' : 'Open'}</Badge>
            <button type="button" className="staff-button" onClick={() => onOpen(batch.id)}>Open</button>
          </div>
        </div>
      ))}
      <div className="staff-evidence-row workflow-page-count">
        <p className="staff-caption" role="status">Showing {data.rows.length} of {data.total}</p>
        <div className="staff-inline">
          <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <b aria-label={`Page ${page}`}>{page}</b>
          <button type="button" className="staff-button" disabled={page * 10 >= data.total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>
    </Panel>
  )
}

// What the services could not do for the plants asked about.
function Report({ report }) {
  if (!report) return null
  const lines = [
    report.noScientificName?.length && `No scientific name, so not searched: ${report.noScientificName.join(', ')}.`,
    ...report.sources.flatMap(entry => [
      `${entry.source}: ${count(entry.found, 'record')} in Luzon.`,
      entry.unknown.length && `${entry.source} does not know: ${entry.unknown.join(', ')}.`,
      entry.failed.length && `${entry.source} did not answer for: ${entry.failed.join(', ')}.`,
      entry.notChecked.length && `${entry.source} ran out of time for: ${entry.notChecked.join(', ')}.`,
      entry.more && `${entry.source} has more records than one import takes.`,
    ]),
  ].filter(Boolean)
  return <Panel title="What was searched">{lines.map(line => <p key={line}>{line}</p>)}</Panel>
}

function Review({ id, onLeave }) {
  const load = useCallback(() => imports.get(id), [id])
  const { data, error, reload } = useLoad(load)
  if (data?.id !== id) return <Loading what="The import" error={error} reload={reload} />
  return <Rows key={id} batch={data} reload={reload} onLeave={onLeave} />
}

function Rows({ batch, reload, onLeave }) {
  const { user } = useAuth()
  const readOnly = user?.accessLevel === 'read_only'
  const waiting = batch.rows.filter(row => row.decision === 'pending')
  const [picked, setPicked] = useState(() => new Set(waiting.filter(row => row.flag === 'ready').map(row => row.id)))
  const [tab, setTab] = useState('all')
  const [page, setPage] = useState(1)
  const [confirming, setConfirming] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const [done, setDone] = useState('')
  const fetched = batch.origin === 'occurrence_fetch'
  const accepted = fetched ? 'Sent to review' : 'Added as draft'
  const shown = batch.rows.filter(tabs.find(([key]) => key === tab)[2])
  const pages = Math.max(1, Math.ceil(shown.length / pageSize))
  const visible = shown.slice((page - 1) * pageSize, page * pageSize)
  const chosen = waiting.filter(row => picked.has(row.id))
  const importable = chosen.filter(row => row.flag !== 'error')
  const acting = confirming === 'accept' ? importable : chosen
  const selectable = shown.filter(row => row.decision === 'pending')

  function toggle(ids, on) {
    setPicked(before => {
      const next = new Set(before)
      for (const rowId of ids) {
        if (on) next.add(rowId)
        else next.delete(rowId)
      }
      return next
    })
  }

  async function apply() {
    setBusy(true)
    setFailure('')
    const rowIds = acting.map(row => row.id)
    try {
      await imports[confirming](batch.id, rowIds)
      setDone(confirming === 'accept'
        ? `${count(rowIds.length, 'record')} ${fetched ? 'sent to the Review Queue' : 'added as drafts'}.`
        : `${count(rowIds.length, 'row')} rejected.`)
      toggle(rowIds, false)
      setConfirming('')
      reload()
    } catch (caught) {
      setFailure(why(caught))
    }
    setBusy(false)
  }

  const { counts } = batch
  const summary = [
    batch.fileName ?? batch.sourceLabel, `${count(counts.total, 'row')} read`, `${counts.ready} ready`,
    counts.duplicate && `${count(counts.duplicate, 'possible duplicate')}`,
    counts.closer && `${counts.closer} to check`, counts.error && `${counts.error} cannot be imported`,
  ].filter(Boolean).join(' · ')

  return (
    <>
      <p>{summary}</p>
      {done && <Notice tone="success" title={done} />}
      <Report report={batch.report} />
      {counts.total === 0 ? <Notice tone="info" title="Nothing to review">No records in Luzon were found.</Notice> : <>
        {!readOnly && <div className="staff-inline">
          <button type="button" className="staff-button staff-primary" disabled={!importable.length}
            onClick={() => { setFailure(''); setConfirming('accept') }}>Accept {importable.length} selected</button>
          <button type="button" className="staff-button" disabled={!chosen.length}
            onClick={() => { setFailure(''); setConfirming('reject') }}>Reject {chosen.length} selected</button>
        </div>}
        <section className="staff-panel workflow-panel" aria-label="Rows">
          <div className="staff-segment gis-review-tabs" role="group" aria-label="Filter rows">
            {tabs.map(([key, label]) => <button type="button" key={key} aria-pressed={tab === key}
              onClick={() => { setTab(key); setPage(1) }}>{label}</button>)}
          </div>
          {!readOnly && selectable.length > 0 && <div className="staff-inline">
            <button type="button" className="staff-button" onClick={() => toggle(selectable.map(row => row.id), true)}>Select all {selectable.length}</button>
            <button type="button" className="staff-button" onClick={() => toggle(selectable.map(row => row.id), false)}>Clear</button>
          </div>}
          {visible.map(row => <div className="workflow-inset workflow-release-item" key={row.id}>
            <div>
              <label className="staff-part">
                {!readOnly && <input type="checkbox" checked={row.decision === 'pending' && picked.has(row.id)}
                  disabled={row.decision !== 'pending'} onChange={event => toggle([row.id], event.target.checked)} />}
                <span><strong>{rowName(row)}</strong> <span className="staff-caption">row {row.rowNumber}</span></span>
              </label>
              <p className="staff-caption">{[rowPlace(row), point(row), row.year, row.datasetTitle || row.sourceLabel].filter(Boolean).join(' · ')}</p>
              {row.reason && <p className="staff-caption">{row.reason}</p>}
            </div>
            {row.decision === 'pending' ? <Badge tone={flags[row.flag][1]}>{flags[row.flag][0]}</Badge>
              : <Badge tone={row.decision === 'accepted' ? 'success' : 'neutral'}>{row.decision === 'accepted' ? accepted : 'Rejected'}</Badge>}
          </div>)}
          {shown.length === 0 && <p role="status">No rows in this view.</p>}
          <div className="staff-evidence-row workflow-page-count">
            <p className="staff-caption" role="status">Showing {visible.length} of {shown.length}</p>
            <div className="staff-inline">
              <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
              <b aria-label={`Page ${page}`}>{page}</b>
              <button type="button" className="staff-button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        </section>
      </>}
      <div className="staff-inline">
        <button type="button" className="staff-button" onClick={onLeave}>New import</button>
        <Link className="staff-button" to={gisPath}>Back to GIS</Link>
        {done && <Link className="staff-button" to="/admin/review">Open Review Queue</Link>}
      </div>
      {confirming && <ActionDialog title={confirming === 'accept' ? `Accept ${count(acting.length, 'row')}?` : `Reject ${count(acting.length, 'row')}?`}
        confirm={confirming === 'accept' ? 'Accept selected' : 'Reject selected'} destructive={confirming === 'reject'}
        disabled={busy} error={failure} onClose={() => setConfirming('')} onConfirm={apply}>
        <p>{confirming === 'reject' ? 'Rejected rows are not added. This cannot be undone.'
          : fetched ? 'They become records waiting for your review.' : 'They become draft records that you can edit and submit.'}</p>
      </ActionDialog>}
    </>
  )
}

export function ExcelImportLive() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const batch = params.get('batch')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function upload(event) {
    event.preventDefault()
    const invalid = validateUpload(file, {
      maxBytes: IMPORT_MAX_BYTES,
      extensions: ['.xlsx', '.csv'],
      label: 'spreadsheet',
    })
    if (invalid) { setError(invalid); return }
    setBusy(true)
    setError('')
    try {
      const staged = await imports.upload(file)
      setFile(null)
      setParams({ batch: staged.id })
    } catch (caught) {
      setError(why(caught))
    }
    setBusy(false)
  }

  return (
    <Page title="Excel bulk import" description="Upload a spreadsheet of occurrence records for Luzon plants.">
      {batch ? <Review id={batch} onLeave={() => setParams({})} /> : <>
        {user?.accessLevel === 'read_only' ? <ReadOnly /> : <Panel title="Upload">
          <form className="staff-fields" onSubmit={upload}>
            <label className="staff-field">Spreadsheet file (.xlsx or .csv)
              <input type="file" name="file" accept=".xlsx,.csv" onChange={event => { setFile(event.target.files?.[0] ?? null); setError('') }} /></label>
            <p className="staff-caption">Needs the columns Plant, Latitude and Longitude. Also read: Province, Municipality, Barangay, Source type, Source, Year, Confidence. GBIF and iNaturalist downloads work as they are.</p>
            {error && <p role="alert" className="staff-danger-text">{error}</p>}
            <div className="staff-inline">
              <button type="submit" className="staff-button staff-primary" disabled={!file || busy}>{busy ? 'Checking rows…' : 'Validate rows'}</button>
              <Link className="staff-button" to={gisPath}>Cancel</Link>
            </div>
          </form>
        </Panel>}
        <RecentImports onOpen={id => setParams({ batch: id })} />
      </>}
    </Page>
  )
}

function Choose({ preset, onStaged }) {
  const [q, setQ] = useState('')
  const debouncedQ = useDebouncedValue(q)
  const [page, setPage] = useState(1)
  const [picked, setPicked] = useState(() => new Set(preset ? [preset] : []))
  const [sources, setSources] = useState(sourceNames)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(() => gis.plants({ q: debouncedQ, page }), [debouncedQ, page])
  const { data, error: loadError, reload } = useLoad(load)

  const flip = id => setPicked(before => {
    const next = new Set(before)
    if (!next.delete(id)) next.add(id)
    return next
  })

  async function run(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      onStaged(await imports.fetch([...picked], sources))
    } catch (caught) {
      setError(why(caught))
      setBusy(false)
    }
  }

  return (
    <Panel title="Plants">
      <form className="staff-fields" onSubmit={run}>
        <label className="staff-field">Search plants<input type="search" name="plant-search" autoComplete="off" maxLength={200}
          value={q} onChange={event => { setQ(event.target.value); setPage(1) }} /></label>
        {!data ? <Loading what="Plants" error={loadError} reload={reload} /> : <>
          {data.rows.map(plant => <label className="gis-check" key={plant.id}>
            <input type="checkbox" checked={picked.has(plant.id)} onChange={() => flip(plant.id)} />
            {plant.name}{plant.scientific ? <span className="staff-scientific">{plant.scientific}</span> : ' (no scientific name)'}
          </label>)}
          <div className="staff-evidence-row workflow-page-count">
            <p className="staff-caption" role="status">{picked.size} of up to 100 selected · showing {data.rows.length} of {data.total}</p>
            <div className="staff-inline">
              <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
              <b aria-label={`Page ${page}`}>{page}</b>
              <button type="button" className="staff-button" disabled={page * 10 >= data.total} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        </>}
        <h2 className="staff-panel-title">Sources</h2>
        <div className="staff-inline">
          {sourceNames.map(source => <label className="gis-check" key={source}>
            <input type="checkbox" checked={sources.includes(source)}
              onChange={event => setSources(before => event.target.checked ? [...before, source] : before.filter(item => item !== source))} />{source}
          </label>)}
        </div>
        <p className="staff-caption">The plants’ scientific names are sent to the chosen services. Only Luzon records are kept. This can take up to two minutes.</p>
        {error && <p role="alert" className="staff-danger-text">{error}</p>}
        <div className="staff-inline">
          <button type="submit" className="staff-button staff-primary" disabled={busy || !picked.size || picked.size > 100 || !sources.length}>
            {busy ? 'Searching…' : 'Run import'}</button>
          <Link className="staff-button" to={gisPath}>Cancel</Link>
        </div>
      </form>
    </Panel>
  )
}

export function OccurrenceImportLive() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const batch = params.get('batch')

  return (
    <Page title="Import occurrence data" description="Source data stays limited to Luzon.">
      {batch ? <Review id={batch} onLeave={() => setParams({})} /> : <>
        {user?.accessLevel === 'read_only' ? <ReadOnly />
          : <Choose preset={params.get('plant')} onStaged={staged => setParams({ batch: staged.id })} />}
        <RecentImports onOpen={id => setParams({ batch: id })} />
      </>}
    </Page>
  )
}
