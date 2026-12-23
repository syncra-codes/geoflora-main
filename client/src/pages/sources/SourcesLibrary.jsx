import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import ListLoading from '../../components/ListLoading'
import { Badge, Breadcrumb, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { editorPath } from '../admin-workflow/workflowState'
import SourceDialog from './SourceDialog'
import { loadLibrary, saveSource, sourceTypes } from './library'
import './library.css'

const pageSize = 10

export default function SourcesLibrary() {
  const [params, setParams] = useSearchParams()
  const [records, setRecords] = useState(loadLibrary)
  const preview = params.get('preview')
  const failed = records === null || preview === 'error'
  const empty = !failed && (records.length === 0 || preview === 'empty')
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [sort, setSort] = useState('Recently added')
  const [page, setPage] = useState(1)
  const [mode, setMode] = useState('')
  const [selected, setSelected] = useState(null)
  const [outcome, setOutcome] = useState('')
  const [error, setError] = useState('')
  const rows = (records ?? []).filter(row => (!type || type === row.type) &&
    [row.title, row.author, row.year].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  if (sort === 'Title A–Z') rows.sort((a, b) => a.title.localeCompare(b.title))
  if (sort === 'Newest year') rows.sort((a, b) => Number(b.year) - Number(a.year))

  function clearFilters() {
    setQuery('')
    setType('')
    setSort('Recently added')
    setPage(1)
  }
  function clearPreview() {
    if (!preview) return
    const next = new URLSearchParams(params)
    next.delete('preview')
    setParams(next, { replace: true })
  }
  function retry() {
    setRecords(loadLibrary())
    const next = new URLSearchParams(params)
    next.set('preview', 'loading')
    setParams(next, { replace: true })
  }
  function open(next, row = null) {
    setSelected(row)
    setMode(next)
    setError('')
  }
  function save(record) {
    try {
      setRecords(saveSource(record))
      clearPreview()
      setOutcome(mode === 'report' ? 'Source problem found' : 'Source saved')
      setMode('')
      clearFilters()
    } catch {
      setError('Unable to save this source in browser storage. Please try again.')
    }
  }
  const problem = outcome === 'Source problem found'
  if (preview === 'loading') return <StaffShell area="Sources Library">
    <Breadcrumb area="Admin" to="/admin" current="Sources Library" />
    <ListLoading title="Loading sources…" />
  </StaffShell>

  return <StaffShell area="Sources Library">
    <Breadcrumb area="Admin" to="/admin" current="Sources Library" />
    <PageTitle title={outcome || 'Sources Library'} description="Manage source records and evidence linked to plant entries." />
    <div className="staff-inline"><Link to={editorPath} className="staff-button">Back to Oleander</Link>
      <button className="staff-button staff-primary" onClick={() => open('add')}>Add source</button></div>
    {outcome && <div role="status"><Notice tone={problem ? 'warning' : 'info'} title={outcome}>
      {problem ? 'Linked plant entries show a warning; affected items block publication.' : 'The illustrative source is available in the shared source picker.'}
    </Notice></div>}
    {failed || empty ? <section className="staff-panel library-message">
      <strong role={failed ? 'alert' : 'status'}>{failed ? 'Sources could not be loaded' : 'No sources yet'}</strong>
      <p>{failed ? 'Try again. Your existing source records have not been changed.' : 'Add a source to begin building the shared evidence library.'}</p>
      {failed ? <button className="staff-button" onClick={retry}>Try again</button>
        : <button className="staff-button staff-primary" onClick={() => open('add')}>Add source</button>}
    </section> : <Panel title="Search and filter">
      <div className="workflow-filters">
        <label className="staff-field">Search<input type="search" placeholder="Title, author, or year" value={query} onChange={e => { setQuery(e.target.value); setPage(1) }} /></label>
        <label className="staff-field">Source type<select value={type} onChange={e => { setType(e.target.value); setPage(1) }}><option value="">All types</option>{sourceTypes.map(t => <option key={t}>{t}</option>)}</select></label>
        <label className="staff-field">Sort by<select value={sort} onChange={e => { setSort(e.target.value); setPage(1) }}>{['Recently added','Title A–Z','Newest year'].map(s => <option key={s}>{s}</option>)}</select></label>
        <button className="staff-button staff-subtle" disabled={!query && !type && sort === 'Recently added'} onClick={clearFilters}>Clear filters</button>
      </div>
      {rows.length === 0 ? <div className="library-message">
        <strong role="status">No matching sources</strong>
        <p>{query.trim() && <>Search: “{query.trim()}”. </>}Try another title, author, or year, or clear the filters.</p>
        <button className="staff-button" onClick={clearFilters}>Clear filters</button>
      </div> : <>
      <div className="library-table"><table className="workflow-table" aria-label="Sources Library"><thead><tr>
        {['Citation','Year','Status','Used in','Action'].map(label => <th key={label} scope="col">{label}</th>)}
      </tr></thead><tbody>{rows.slice((page-1)*pageSize,page*pageSize).map(row => <tr key={row.id}>
        <th scope="row">{row.author}<em className="staff-scientific">{row.title}</em></th>
        <td data-label="Year">{row.year}</td><td data-label="Status"><Badge tone={row.problem ? 'warning' : row.status === 'Checked' ? 'success' : 'neutral'}>{row.status}</Badge></td>
        <td data-label="Used in">{row.usage}</td><td data-label="Action"><button className="staff-button" disabled={row.id === 'gbif'} aria-label={'Open ' + row.author} onClick={() => open('details',row)}>Open</button></td>
      </tr>)}</tbody></table></div>
      <footer className="library-footer"><small>Showing {rows.length} illustrative {rows.length === 1 ? 'source' : 'sources'}</small>
        <div className="staff-inline"><button className="staff-button" disabled={page === 1} onClick={() => setPage(page-1)}>Previous</button>{page}
          <button className="staff-button" disabled={page*pageSize >= rows.length} onClick={() => setPage(page+1)}>Next</button></div></footer>
      </>}
    </Panel>}
    {mode && <SourceDialog key={mode} mode={mode} record={selected} onMode={setMode} onSave={save} error={error} onClose={() => setMode('')} />}
  </StaffShell>
}
