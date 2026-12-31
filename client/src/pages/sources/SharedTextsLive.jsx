// Shared app texts against the API. SharedTexts.jsx is the preview's version of this screen.
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import ListLoading from '../../components/ListLoading'
import { ActionDialog, Breadcrumb, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { warnings } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'
import TemplateForm from './TemplateForm'
import './library.css'
import './texts.css'

const pageSize = 10

export default function SharedTextsLive() {
  const load = useCallback(() => warnings.list(), [])
  const { data, error, reload } = useLoad(load)
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState(null)
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query)
  const [type, setType] = useState('')
  const [sort, setSort] = useState('')
  const [page, setPage] = useState(1)
  const [saved, setSaved] = useState(false)
  const rows = (data ?? []).filter(row => (!type || row.type === type) &&
    row.name.toLowerCase().includes(debouncedQuery.trim().toLowerCase()))
  // An id begins with the time it was made, so the newest has the greatest.
  rows.sort((a, b) => sort ? a.name.localeCompare(b.name) : b.id.localeCompare(a.id))

  function clear() {
    setQuery('')
    setType('')
    setSort('')
    setPage(1)
  }
  async function add(fields) {
    try {
      await warnings.add(fields)
    } catch (caught) {
      throw new Error(errorText(caught), { cause: caught })
    }
    clear()
    setAdding(false)
    setSaved(true)
    reload()
  }

  if (!data && !error) return <StaffShell area="Shared app texts">
    <Breadcrumb area="Admin" to="/admin" current="Shared app texts" />
    <ListLoading title="Loading shared texts…" />
  </StaffShell>

  return <StaffShell area="Shared app texts">
    <Breadcrumb area="Admin" to="/admin" current="Shared app texts" />
    <PageTitle title="Shared app texts" description="Manage reusable text templates used across plant profiles." />
    <div className="staff-inline">
      <Link className="staff-button" to="/catalog">Back to catalog</Link>
      <button className="staff-button staff-primary" onClick={() => setAdding(true)}>Add warning template</button>
    </div>
    {saved && <p role="status">Template saved</p>}
    {error || data.length === 0 ? <section className="staff-panel library-message">
      <strong role={error ? 'alert' : 'status'}>{error ? 'Shared texts could not be loaded' : 'No templates yet'}</strong>
      <p>{error ? errorText(error) : 'Add a warning template to reuse it on plant entries.'}</p>
      {error && <button className="staff-button" onClick={reload}>Try again</button>}
    </section> : <Panel title="Search and filter">
      <div className="workflow-filters">
        <label className="staff-field">Search<input type="search" placeholder="Template name" value={query} onChange={e => { setQuery(e.target.value); setPage(1) }} /></label>
        <label className="staff-field">Template type<select value={type} onChange={e => { setType(e.target.value); setPage(1) }}>
          <option value="">All types</option><option>Toxicity</option><option>Preparation</option><option>General</option>
        </select></label>
        <label className="staff-field">Sort by<select value={sort} onChange={e => { setSort(e.target.value); setPage(1) }}>
          <option value="">Recently added</option><option>Template name A–Z</option>
        </select></label>
        <button className="staff-button staff-subtle" disabled={!query && !type && !sort} onClick={clear}>Clear filters</button>
      </div>
      {rows.length ? <div className="library-table"><table className="workflow-table template-list" aria-label="Shared app texts">
        <thead><tr>{['Template name', 'Type', 'Action'].map(title => <th key={title} scope="col">{title}</th>)}</tr></thead>
        <tbody>{rows.slice((page - 1) * pageSize, page * pageSize).map(row => <tr key={row.id}>
          <th scope="row">{row.name}<em className="staff-scientific">{row.detail}</em></th>
          <td data-label="Type">{row.type}</td>
          <td data-label="Action"><button className="staff-button" aria-label={'Open ' + row.name} onClick={() => setSelected(row)}>Open</button></td>
        </tr>)}</tbody>
      </table></div> : <p role="status">No matching templates</p>}
      <footer className="library-footer"><small>Showing {rows.length} {rows.length === 1 ? 'template' : 'templates'}</small>
        <div className="staff-inline"><button className="staff-button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          {page}<button className="staff-button" disabled={page * pageSize >= rows.length} onClick={() => setPage(page + 1)}>Next</button></div>
      </footer>
    </Panel>}
    {adding && <TemplateForm close={() => setAdding(false)} submit={add} />}
    {selected && <ActionDialog title={selected.name} dismissLabel="Close" onClose={() => setSelected(null)}>
      <p>{selected.text}</p><p>{selected.detail}</p>
    </ActionDialog>}
  </StaffShell>
}
