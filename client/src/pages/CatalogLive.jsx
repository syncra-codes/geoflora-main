// Plant Data against the API. Catalog.jsx is the preview's version of this screen.
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import StaffShell from '../components/StaffShell'
import ListLoading from '../components/ListLoading'
import { Badge, Breadcrumb, PageTitle, Panel } from './admin-workflow/workflowUi'
import { useAuth } from '../auth/useAuth.js'
import { plants } from '../services/index.js'
import { errorText } from '../services/api.js'
import { STATUS } from '../services/plants.service.js'
import { useLoad } from '../utils/useLoad.js'
import { useDebouncedValue } from '../utils/useDebouncedValue.js'
import './catalog.css'

const pageSize = 10
const defaults = { search: '', status: '', toxic: '', completeness: '', evidence: '', sort: 'recent' }
// Filter name, label, "everything" label, then [value, label] pairs.
const statuses = Object.entries(STATUS)
const choices = {
  status: ['Status', 'All statuses', statuses],
  toxic: ['Toxic', 'All', [['true', 'Toxic'], ['false', 'Not toxic']]],
  completeness: ['Completeness', 'All', [['incomplete', 'Incomplete'], ['complete', 'Complete']]],
  evidence: ['Has sources', 'All', [['true', 'Yes'], ['false', 'No']]],
  sort: ['Sort by', '', [['recent', 'Recently edited'], ['name', 'Plant A–Z'], ['-name', 'Plant Z–A']]],
}

export default function CatalogLive() {
  const { user } = useAuth()
  const canAdd = user?.accessLevel !== 'read_only'
  const [filters, setFilters] = useState(defaults)
  const debouncedSearch = useDebouncedValue(filters.search)
  const [page, setPage] = useState(1)
  const load = useCallback(() => plants.list({
    q: debouncedSearch, status: filters.status, toxic: filters.toxic, completeness: filters.completeness,
    hasSources: filters.evidence, sort: filters.sort, page,
  }), [debouncedSearch, filters.status, filters.toxic, filters.completeness, filters.evidence, filters.sort, page])
  const { data, error, reload } = useLoad(load)
  const filtered = Object.keys(defaults).some(key => key !== 'sort' && filters[key].trim())
  const empty = data?.total === 0 && !filtered

  function change(next) {
    setFilters(current => ({ ...current, ...next }))
    setPage(1)
  }
  const select = key => {
    const [label, everything, options] = choices[key]
    return <label className="staff-field">{label}
      <select value={filters[key]} onChange={event => change({ [key]: event.target.value })}>
        {everything && <option value="">{everything}</option>}
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  }

  if (!data && !error) return <StaffShell area="Plant Data">
    <Breadcrumb area="Admin" to="/admin" current="Plant Data" />
    <ListLoading title="Loading plant records…" />
  </StaffShell>

  const rows = data?.rows ?? []
  return <StaffShell area="Plant Data">
    <Breadcrumb area="Admin" to="/admin" current="Plant Data" />
    <PageTitle title="Plant Data" description="Manage plant drafts, evidence and review status." />
    {canAdd && <div className="staff-inline"><Link className="staff-button staff-primary" to="/catalog/new">Add plant</Link></div>}
    {error || empty ? <section className="staff-panel catalog-message">
      <strong role={error ? 'alert' : 'status'}>{error ? 'Plant Data could not be loaded' : 'No plants yet'}</strong>
      <p>{error ? errorText(error) : 'Add the first plant and save a draft before submitting for review.'}</p>
      {error ? <button className="staff-button" onClick={reload}>Try again</button>
        : canAdd && <Link className="staff-button" to="/catalog/new">Add plant</Link>}
    </section> : <Panel title="Search and filter">
      <div className="workflow-filters">
        <label className="staff-field">Search<input type="search" placeholder="English, Tagalog or scientific name" value={filters.search} onChange={e => change({ search: e.target.value })} /></label>
        {select('status')}
        {select('toxic')}
        <button className="staff-button staff-subtle" disabled={Object.keys(defaults).every(key => filters[key] === defaults[key])} onClick={() => change(defaults)}>Clear filters</button>
      </div>
      <div className="catalog-secondary">{select('completeness')}{select('evidence')}{select('sort')}</div>
      {rows.length === 0 ? <div className="catalog-message">
        <strong role="status">No matching plants</strong><p>Try a different name or clear the active filters.</p>
        <button className="staff-button" onClick={() => change(defaults)}>Clear filters</button>
      </div> : <>
        <table className="workflow-table catalog-table" aria-label="Plant Data">
          <thead><tr>{['Plant', 'Completeness', 'Sources', 'Status', 'Action'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{rows.map(plant => <tr key={plant.id}>
            <th scope="row">{plant.name}<em className="staff-scientific">{[plant.scientific, plant.toxic].filter(Boolean).join(' · ')}</em></th>
            <td data-label="Completeness">{plant.completeness}%</td>
            <td data-label="Sources"><Badge>{plant.sources} {plant.sources === 1 ? 'source' : 'sources'}</Badge></td>
            <td data-label="Status">{plant.status}</td>
            <td data-label="Action"><Link className="staff-button" to={`/catalog/${plant.id}/edit`} aria-label={'Open ' + plant.name}>Open</Link></td>
          </tr>)}</tbody>
        </table>
        <footer className="catalog-footer"><small role="status">Showing {rows.length} of {data.total} {data.total === 1 ? 'plant' : 'plants'}</small>
          <div className="staff-inline"><button className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>{page}
            <button className="staff-button" disabled={page * pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button></div>
        </footer>
      </>}
    </Panel>}
  </StaffShell>
}
