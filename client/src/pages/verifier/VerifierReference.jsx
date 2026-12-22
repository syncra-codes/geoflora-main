import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, Evidence, Panel } from '../admin-workflow/workflowUi'
import { locationRows, plantDetailFields, plantDetailSections, plantRows, sourceRows } from './verifierModulesData'
import VerifierPreviewState from './VerifierPreviewState'
import { isPreviewMode } from './verifierPreviewUtil'
import '../admin-workflow/workflow.css'
import './verifier.css'

const referenceBase = '/verification/reference'

function Field({ label, children }) {
  return <div className="verifier-read-field"><strong>{label}</strong><p>{children}</p></div>
}

function PlantsTab() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const rows = plantRows.filter(row => `${row.name} ${row.scientific}`.toLowerCase().includes(search.trim().toLowerCase())
    && (status === 'all' || row.status === status))
  return <>
    <div className="workflow-filter-area staff-panel workflow-panel">
      <h2 className="staff-panel-title">Search and filter</h2>
      <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
        <label className="staff-field">Search<input type="search" value={search} placeholder="Search plant names" onChange={event => setSearch(event.target.value)} /></label>
        <label className="staff-field">Status<select value={status} onChange={event => setStatus(event.target.value)}>
          <option value="all">All</option><option value="Changes requested">Changes requested</option><option value="In review">In review</option>
        </select></label>
        <button type="button" className="staff-button staff-subtle" disabled={!search && status === 'all'} onClick={() => { setSearch(''); setStatus('all') }}>Clear filters</button>
      </div>
    </div>
    <Panel title="Plants">
      <p className="staff-caption">Plant · Sources · Status</p>
      {rows.length ? rows.map(row => <div className="verifier-row" key={row.id}>
        <div><strong>{row.name} · {row.scientific}</strong><p className="staff-caption">{row.toxic ? 'Toxic · ' : ''}{row.sources} sources</p></div>
        <div className="staff-inline"><Badge tone={row.status === 'Changes requested' ? 'warning' : 'info'}>{row.status}</Badge>
          <Link className="staff-button" to={`${referenceBase}/plant/${row.id}`}>Open plant</Link></div>
      </div>) : <div className="verifier-empty"><strong>No matching plants</strong><p>Adjust the search or status filter.</p></div>}
      <p className="staff-caption" role="status">Showing {rows.length} sample {rows.length === 1 ? 'record' : 'records'} · 20 per page</p>
    </Panel>
  </>
}

function LocationsTab() {
  const [search, setSearch] = useState('')
  const rows = locationRows.filter(row => row.name.toLowerCase().includes(search.trim().toLowerCase()))
  return <>
    <div className="workflow-filter-area staff-panel workflow-panel">
      <h2 className="staff-panel-title">Search and filter</h2>
      <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
        <label className="staff-field">Search<input type="search" value={search} placeholder="Plant or named place" onChange={event => setSearch(event.target.value)} /></label>
        <button type="button" className="staff-button staff-subtle" disabled={!search} onClick={() => setSearch('')}>Clear filters</button>
      </div>
    </div>
    <Panel title="Locations">
      <p className="staff-caption">Named place · Plant · Source</p>
      {rows.length ? rows.map(row => <div className="verifier-row" key={row.id}>
        <div><strong>{row.name}</strong><p className="staff-caption">{row.detail}</p></div>
        <div className="staff-inline"><Badge tone="info">Read only</Badge></div>
      </div>) : <div className="verifier-empty"><strong>No matching locations</strong><p>Adjust the search to see all named places.</p></div>}
      <p className="staff-caption" role="status">Showing {rows.length} sample {rows.length === 1 ? 'record' : 'records'} · 20 per page</p>
    </Panel>
  </>
}

function SourceDetailsDialog({ source, onClose }) {
  return <ActionDialog title="Source details" onClose={onClose} dismissLabel="Close" className="verifier-dialog">
    <p><strong>{source.citation}</strong></p>
    <p className="staff-caption">Linked to {source.linked}</p>
    <p className="staff-caption">{source.pages}</p>
    <p>Citation and page references are illustrative. The Admin maintains the underlying source record.</p>
  </ActionDialog>
}

function SourcesTab() {
  const [search, setSearch] = useState('')
  const [openSource, setOpenSource] = useState(null)
  const rows = sourceRows.filter(row => row.citation.toLowerCase().includes(search.trim().toLowerCase()))
  return <>
    <div className="workflow-filter-area staff-panel workflow-panel">
      <h2 className="staff-panel-title">Search and filter</h2>
      <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
        <label className="staff-field">Search<input type="search" value={search} placeholder="Citation" onChange={event => setSearch(event.target.value)} /></label>
        <button type="button" className="staff-button staff-subtle" disabled={!search} onClick={() => setSearch('')}>Clear filters</button>
      </div>
    </div>
    <Panel title="Sources">
      <p className="staff-caption">Citation · Linked to · Pages</p>
      {rows.length ? rows.map(row => <div className="verifier-row" key={row.id}>
        <div><strong><Evidence>{row.citation}</Evidence></strong><p className="staff-caption">Linked to {row.linked} · {row.pages}</p></div>
        <div className="staff-inline"><Badge tone="info">Read only</Badge>
          <button type="button" className="staff-button" onClick={() => setOpenSource(row.id)}>Open source</button></div>
      </div>) : <div className="verifier-empty"><strong>No matching sources</strong><p>Adjust the search to see all citations.</p></div>}
      <p className="staff-caption" role="status">Showing {rows.length} sample {rows.length === 1 ? 'record' : 'records'} · 20 per page</p>
    </Panel>
    {openSource && <SourceDetailsDialog source={sourceRows.find(row => row.id === openSource)} onClose={() => setOpenSource(null)} />}
  </>
}

function PlantDetail() {
  const { id, section = 'Basic Information' } = useParams()
  const navigate = useNavigate()
  const { search } = useLocation()
  const [openRecords, setOpenRecords] = useState(false)
  const row = plantRows.find(item => item.id === id)
  if (isPreviewMode(search)) return <VerifierPreviewState area="Reference" title="Plant detail" />
  if (!row) return <Navigate to={referenceBase} replace />
  const current = plantDetailSections.includes(decodeURIComponent(section)) ? decodeURIComponent(section) : 'Basic Information'
  const fields = plantDetailFields[current] ?? []
  const records = locationRows.filter(location => location.plant.startsWith(row.name) || row.name.startsWith(location.plant))
  return <>
    <Breadcrumb area="Verifier" to={referenceBase} current="Reference · Plant detail" />
    <section className="staff-panel workflow-panel">
      <h1 tabIndex={-1}>Reference · Plant detail</h1>
      <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>Read only · Changes are made by the Admin.</p>
      <div className="staff-button-row">
        <Link className="staff-button" to={referenceBase}>Back to plants</Link>
        <button type="button" className="staff-button staff-primary" onClick={() => navigate(`${referenceBase}/locations`)}>View locations</button>
      </div>
    </section>
    <nav className="staff-segment workflow-tabs" aria-label="Plant detail sections" style={{ width: '100%', flexWrap: 'wrap' }}>
      {plantDetailSections.map(name => <Link key={name} aria-current={current === name ? 'page' : undefined}
        to={`${referenceBase}/plant/${id}/${encodeURIComponent(name)}`}>{name}</Link>)}
    </nav>
    <Panel title={current} extra={current === 'Sources' && <button type="button" className="staff-button" onClick={() => setOpenRecords(true)}>Distribution records</button>}>
      {current === 'Basic Information' && <p className="staff-caption">Illustrative values and citations for review.</p>}
      {fields.map(([label, value]) => <Field key={label} label={label}>{value}</Field>)}
    </Panel>
    {openRecords && <ActionDialog title="Distribution records" onClose={() => setOpenRecords(false)} dismissLabel="Close" className="verifier-dialog">
      <p className="staff-caption">Named place records linked to {row.name}</p>
      {records.length ? records.map(location => <Field key={location.id} label={location.province}>{location.detail}</Field>)
        : <p>No named place records are linked to this plant yet.</p>}
    </ActionDialog>}
  </>
}

export default function VerifierReference() {
  const { tab = 'plants' } = useParams()
  const { search } = useLocation()
  const view = ['plants', 'locations', 'sources'].includes(tab) ? tab : 'plants'
  if (isPreviewMode(search)) return <VerifierPreviewState area="Verifier" title={`Reference · ${view === 'plants' ? 'Plants' : view === 'locations' ? 'Locations' : 'Sources'}`} />
  return <>
    <Breadcrumb area="Verifier" to="/verification" current={`Reference · ${view === 'plants' ? 'Plants' : view === 'locations' ? 'Locations' : 'Sources'}`} />
    <section className="staff-panel workflow-panel">
      <h1 tabIndex={-1}>Reference · {view === 'plants' ? 'Plants' : view === 'locations' ? 'Locations' : 'Sources'}</h1>
      <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>Read-only plant information for verification.</p>
      {view === 'plants' && <div className="staff-button-row"><Link className="staff-button staff-primary" to={`${referenceBase}/plant/${plantRows[0].id}`}>Open plant</Link></div>}
    </section>
    <nav className="staff-segment workflow-tabs" aria-label="Reference views">
      <Link aria-current={view === 'plants' ? 'page' : undefined} to={referenceBase}>Plants</Link>
      <Link aria-current={view === 'locations' ? 'page' : undefined} to={`${referenceBase}/locations`}>Locations</Link>
      <Link aria-current={view === 'sources' ? 'page' : undefined} to={`${referenceBase}/sources`}>Sources</Link>
    </nav>
    {view === 'plants' && <PlantsTab />}
    {view === 'locations' && <LocationsTab />}
    {view === 'sources' && <SourcesTab />}
  </>
}

export { PlantDetail }
