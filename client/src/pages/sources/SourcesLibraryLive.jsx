// The Sources Library against the API. SourcesLibrary.jsx is the preview's version of this screen.
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import ListLoading from '../../components/ListLoading'
import { ActionDialog, Badge, Breadcrumb, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { useAuth } from '../../auth/useAuth.js'
import { sources } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'
import SourceDialog from './SourceDialog'
import { sourceTypes } from './library'
import './library.css'

const pageSize = 10
const sorts = { 'Recently added': 'added', 'Title A–Z': 'title', 'Newest year': 'year' }
const tones = { 'Problem found': 'warning', Checked: 'success', Unchecked: 'neutral' }
const outcomes = {
  saved: { title: 'Source saved', text: 'The source is in the shared library.' },
  reported: { title: 'Source problem found', text: 'Entries that cite it are blocked from publication.', tone: 'warning' },
  checked: { title: 'Source marked checked', text: 'The source status is now Checked.', tone: 'info' },
  deleted: { title: 'Source deleted', text: 'It is no longer in the library.' },
}

function SourceDetails({ record, readOnly, onClose, onEdit, onReport, onChecked, onDeleted }) {
  const load = useCallback(() => sources.usage(record.id), [record.id])
  const { data: usage, error: loadError } = useLoad(load)
  const [confirming, setConfirming] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const unused = usage && !usage.plants.length && !usage.records.length && !usage.published

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await sources.remove(record.id)
      onDeleted()
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }

  async function markChecked() {
    setBusy(true)
    setError('')
    try {
      await sources.markChecked(record.id)
      onChecked()
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }

  if (confirming === 'delete') return <ActionDialog title="Delete this source?" className="library-dialog" error={error}
    onClose={() => setConfirming('')} confirm="Delete source" destructive disabled={busy} onConfirm={remove}>
    <p>{record.title}</p>
    <p>Nothing uses it. This cannot be undone.</p>
  </ActionDialog>

  if (confirming === 'check') return <ActionDialog title="Mark this source as checked?" className="library-dialog" error={error}
    onClose={() => setConfirming('')} confirm="Mark as checked" disabled={busy} onConfirm={markChecked}>
    <p>{record.title}</p>
    <p>This also clears the reported problem, and entries citing it can be published again.</p>
  </ActionDialog>

  return <ActionDialog title="Source details" className="library-dialog library-usage" onClose={onClose}
    dismissLabel="Close" confirm="Edit source" onConfirm={onEdit}>
    <p>{record.type}</p>
    <section><h3>{record.author || record.title}</h3>
      <p>{[record.author && record.title, record.year].filter(Boolean).join(' · ')}</p></section>
    <section><strong>Check status</strong><p>{record.status}</p>{record.problem && <p>{record.problem}</p>}</section>
    <section>
      {loadError ? <strong role="alert">Source references could not load</strong>
        : !usage ? <strong role="status">Loading source references…</strong>
          : unused ? <strong role="status">Not used in any plant yet</strong> : <>
            <strong>Used in</strong>
            {usage.plants.map(plant => <p key={plant.id}>{plant.name} · {plant.sections.join(', ')}</p>)}
            {usage.records.length > 0 && <p>{usage.records.length} map {usage.records.length === 1 ? 'record' : 'records'}</p>}
            {usage.published && <p>A published version cites it.</p>}
          </>}
    </section>
    <div className="library-inset">
      {usage && <p>{unused ? 'An unused source can be deleted.' : 'A source in use cannot be deleted.'}</p>}
      {!readOnly && record.status !== 'Checked' && <button type="button" className="staff-button" disabled={busy}
        onClick={() => record.status === 'Problem found' ? setConfirming('check') : markChecked()}>Mark as checked</button>}
      {error && <p role="alert" className="staff-danger-text">{error}</p>}
      <button type="button" className="staff-button workflow-destructive" onClick={onReport}>Report problem</button>
      {unused && <button type="button" className="staff-button workflow-destructive" onClick={() => setConfirming('delete')}>Delete source</button>}
    </div>
  </ActionDialog>
}

export default function SourcesLibraryLive() {
  const { user } = useAuth()
  const readOnly = user?.accessLevel === 'read_only'
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query)
  const [type, setType] = useState('')
  const [sort, setSort] = useState('Recently added')
  const [page, setPage] = useState(1)
  const [mode, setMode] = useState('')
  const [selected, setSelected] = useState(null)
  const [outcome, setOutcome] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(
    () => sources.list({ q: debouncedQuery, type, sort: sorts[sort], page }), [debouncedQuery, type, sort, page])
  const { data, error: loadError, reload } = useLoad(load)
  const filtered = Boolean(query.trim() || type)
  const empty = data?.total === 0 && !filtered

  function clearFilters() {
    setQuery('')
    setType('')
    setSort('Recently added')
    setPage(1)
  }
  function open(next, row = selected) {
    setSelected(row)
    setMode(next)
    setError('')
  }
  function done(result) {
    setOutcome(result)
    setMode('')
    clearFilters()
    reload()
  }
  async function save(record) {
    setBusy(true)
    setError('')
    try {
      if (mode === 'report') await sources.report(record.id, record.problem)
      else if (mode === 'add') await sources.create(record)
      else await sources.update(record.id, record)
      done(mode === 'report' ? outcomes.reported : outcomes.saved)
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  if (!data && !loadError) return <StaffShell area="Sources Library">
    <Breadcrumb area="Admin" to="/admin" current="Sources Library" />
    <ListLoading title="Loading sources…" />
  </StaffShell>

  const rows = data?.rows ?? []
  return <StaffShell area="Sources Library">
    <Breadcrumb area="Admin" to="/admin" current="Sources Library" />
    <PageTitle title={outcome?.title ?? 'Sources Library'} description="Manage source records and evidence linked to plant entries." />
    <div className="staff-inline"><Link to="/catalog" className="staff-button">Back to catalog</Link>
      <button className="staff-button staff-primary" onClick={() => open('add', null)}>Add source</button></div>
    {outcome && <div role="status"><Notice tone={outcome.tone ?? 'info'} title={outcome.title}>{outcome.text}</Notice></div>}
    {loadError || empty ? <section className="staff-panel library-message">
      <strong role={loadError ? 'alert' : 'status'}>{loadError ? 'Sources could not be loaded' : 'No sources yet'}</strong>
      <p>{loadError ? errorText(loadError) : 'Add a source to begin building the shared evidence library.'}</p>
      {loadError ? <button className="staff-button" onClick={reload}>Try again</button>
        : <button className="staff-button staff-primary" onClick={() => open('add', null)}>Add source</button>}
    </section> : <Panel title="Search and filter">
      <div className="workflow-filters">
        <label className="staff-field">Search<input type="search" placeholder="Title or author" value={query} onChange={e => { setQuery(e.target.value); setPage(1) }} /></label>
        <label className="staff-field">Source type<select value={type} onChange={e => { setType(e.target.value); setPage(1) }}><option value="">All types</option>{sourceTypes.map(name => <option key={name}>{name}</option>)}</select></label>
        <label className="staff-field">Sort by<select value={sort} onChange={e => { setSort(e.target.value); setPage(1) }}>{Object.keys(sorts).map(name => <option key={name}>{name}</option>)}</select></label>
        <button className="staff-button staff-subtle" disabled={!query && !type && sort === 'Recently added'} onClick={clearFilters}>Clear filters</button>
      </div>
      {rows.length === 0 ? <div className="library-message">
        <strong role="status">No matching sources</strong>
        <p>{query.trim() && <>Search: “{query.trim()}”. </>}Try another title or author, or clear the filters.</p>
        <button className="staff-button" onClick={clearFilters}>Clear filters</button>
      </div> : <>
        <div className="library-table"><table className="workflow-table" aria-label="Sources Library"><thead><tr>
          {['Citation', 'Year', 'Status', 'Used in', 'Action'].map(label => <th key={label} scope="col">{label}</th>)}
        </tr></thead><tbody>{rows.map(row => <tr key={row.id}>
          <th scope="row">{row.author || row.title}{row.author && <em className="staff-scientific">{row.title}</em>}</th>
          <td data-label="Year">{row.year || '—'}</td>
          <td data-label="Status"><Badge tone={tones[row.status]}>{row.status}</Badge></td>
          <td data-label="Used in">{row.usage}</td>
          <td data-label="Action"><button className="staff-button" aria-label={'Open ' + (row.author || row.title)} onClick={() => open('details', row)}>Open</button></td>
        </tr>)}</tbody></table></div>
        <footer className="library-footer"><small>Showing {rows.length} of {data.total} {data.total === 1 ? 'source' : 'sources'}</small>
          <div className="staff-inline"><button className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>{page}
            <button className="staff-button" disabled={page * pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button></div></footer>
      </>}
    </Panel>}
    {mode === 'details' && <SourceDetails record={selected} readOnly={readOnly} onClose={() => setMode('')} onEdit={() => open('edit')}
      onReport={() => open('report')} onChecked={() => done(outcomes.checked)} onDeleted={() => done(outcomes.deleted)} />}
    {mode && mode !== 'details' && <SourceDialog key={mode} live busy={busy} mode={mode} record={selected} onMode={setMode}
      onSave={save} error={error} onClose={() => setMode('')} />}
  </StaffShell>
}
