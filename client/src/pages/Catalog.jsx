import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StaffShell from '../components/StaffShell'
import ListLoading from '../components/ListLoading'
import { Badge, Breadcrumb, PageTitle, Panel } from './admin-workflow/workflowUi'
import { initialDraft } from './plant-editor/oleander'
import './catalog.css'

const records = [
  { name: initialDraft.english, tagalog: initialDraft.tagalog, scientific: initialDraft.scientific, toxic: 'Toxic', completeness: 86, sources: 5, status: 'Changes requested', path: '/catalog/oleander/edit' },
  { name: 'Pandan', tagalog: 'Pandan', scientific: 'Pandanus amaryllifolius', toxic: 'Not toxic', completeness: 92, sources: 4, status: 'Awaiting admin' },
]
const defaults = { search: '', status: 'All statuses', toxic: 'All', completeness: 'All', evidence: 'All', sort: 'Recently edited' }

function PlantTable({ rows }) {
  return <>
    <table className="workflow-table catalog-table" aria-label="Plant Data">
      <thead><tr>{['Plant', 'Completeness', 'Sources', 'Status', 'Action'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map(plant => <tr key={plant.name}>
        <th scope="row">{plant.name}<em className="staff-scientific">{plant.scientific} · {plant.toxic}</em></th>
        <td data-label="Completeness">{plant.completeness}%</td>
        <td data-label="Sources"><Badge>{plant.sources} sources</Badge></td>
        <td data-label="Status">{plant.status}</td>
        <td data-label="Action">{plant.path
          ? <Link className="staff-button" to={plant.path} aria-label={'Open ' + plant.name}>Open</Link>
          : <button className="staff-button" disabled>Open</button>}</td>
      </tr>)}</tbody>
    </table>
    <footer className="catalog-footer"><small role="status">{rows.length === 1 ? 'Showing 1 matching sample plant' : `Showing ${rows.length} sample plants`}</small>
      <div className="staff-inline"><button className="staff-button" disabled>Previous</button>1<button className="staff-button" disabled>Next</button></div>
    </footer>
  </>
}

function PlantList({ filters, setFilters }) {
  const update = (key, value) => setFilters(current => ({ ...current, [key]: value }))
  const clear = () => setFilters(defaults)
  const select = (label, key, options) => <label className="staff-field">{label}
    <select value={filters[key]} onChange={event => update(key, event.target.value)}>
      {[defaults[key], ...options].map(option => <option key={option}>{option}</option>)}
    </select>
  </label>
  const rows = records.filter(plant =>
    [plant.name, plant.tagalog, plant.scientific].some(name => name.toLowerCase().includes(filters.search.trim().toLowerCase())) &&
    (filters.status === defaults.status || plant.status === filters.status) &&
    (filters.toxic === 'All' || plant.toxic === filters.toxic) &&
    (filters.completeness === 'All' || (plant.completeness === 100) === (filters.completeness === 'Complete')) &&
    (filters.evidence === 'All' || (plant.sources > 0) === (filters.evidence === 'Yes'))
  )
  if (filters.sort === 'Plant A–Z') rows.sort((a, b) => a.name.localeCompare(b.name))
  if (filters.sort === 'Plant Z–A') rows.sort((a, b) => b.name.localeCompare(a.name))
  return <Panel title="Search and filter">
    <div className="workflow-filters">
      <label className="staff-field">Search<input type="search" placeholder="English, Tagalog or scientific name" value={filters.search} onChange={e => update('search', e.target.value)} /></label>
      {select('Status', 'status', ['Changes requested', 'Awaiting admin'])}
      {select('Toxic', 'toxic', ['Toxic', 'Not toxic'])}
      <button className="staff-button staff-subtle" disabled={Object.keys(defaults).every(key => filters[key] === defaults[key])} onClick={clear}>Clear filters</button>
    </div>
    <div className="catalog-secondary">
      {select('Completeness', 'completeness', ['Incomplete', 'Complete'])}
      {select('Has sources', 'evidence', ['Yes', 'No'])}
      {select('Sort by', 'sort', ['Plant A–Z', 'Plant Z–A'])}
    </div>
    {rows.length ? <PlantTable rows={rows} /> : <div className="catalog-message">
      <strong role="status">No matching plants</strong><p>Try a different name or clear the active filters.</p>
      <button className="staff-button" onClick={clear}>Clear filters</button>
    </div>}
  </Panel>
}

export default function Catalog() {
  const [filters, setFilters] = useState(defaults)
  const [params, setParams] = useSearchParams()
  const preview = params.get('preview')
  const error = preview === 'error'
  const empty = preview === 'empty'
  if (preview === 'loading') return <StaffShell area="Plant Data">
    <Breadcrumb area="Admin" to="/admin" current="Plant Data" />
    <ListLoading title="Loading plant records…" />
  </StaffShell>

  return <StaffShell area="Plant Data">
    <Breadcrumb area="Admin" to="/admin" current="Plant Data" />
    <PageTitle title="Plant Data" description="Manage plant drafts, evidence and review status." />
    <div className="staff-inline"><Link className="staff-button staff-primary" to="/catalog/new">Add plant</Link></div>
    {empty || error ? <section className="staff-panel catalog-message">
      <strong role="status">{error ? 'Plant Data could not be loaded' : 'No plants yet'}</strong>
      <p>{error ? 'Try again. Existing drafts have not been changed.' : 'Add the first plant and save a draft before submitting for review.'}</p>
      {error ? <button className="staff-button" onClick={() => {
        const next = new URLSearchParams(params)
        next.set('preview', 'loading')
        setParams(next, { replace: true })
      }}>Try again</button> : <Link className="staff-button" to="/catalog/new">Add plant</Link>}
    </section> : <PlantList filters={filters} setFilters={setFilters} />}
  </StaffShell>
}
