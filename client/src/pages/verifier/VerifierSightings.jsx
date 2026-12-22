import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, Notice, Panel } from '../admin-workflow/workflowUi'
import { initialSightingsState, sightingChecks, sightingRows, sightingsStorageKey, verifiedCountRows } from './verifierModulesData'
import VerifierPreviewState from './VerifierPreviewState'
import { isPreviewMode } from './verifierPreviewUtil'
import '../admin-workflow/workflow.css'
import './verifier.css'

const sightingsBase = '/verification/sightings'

function readState() {
  try {
    const value = JSON.parse(localStorage.getItem(sightingsStorageKey))
    if (value && value.checks && value.decisions) return value
  } catch { /* A sample preview may start fresh when storage is unavailable. */ }
  return initialSightingsState()
}

function Queue({ state }) {
  const [search, setSearch] = useState('')
  const [province, setProvince] = useState('all')
  const rows = sightingRows.filter(row => !state.decisions[row.id]
    && `${row.name} ${row.submitter}`.toLowerCase().includes(search.trim().toLowerCase())
    && (province === 'all' || row.province === province))
  const provinces = ['all', ...new Set(sightingRows.map(row => row.province))]
  return <>
    <Notice tone="warning" title="Tier 2 publication timing is pending">Verification establishes Tier 2; public visibility or the next Admin release requires a team decision.</Notice>
    <div className="workflow-filter-area staff-panel workflow-panel">
      <h2 className="staff-panel-title">Search and filter</h2>
      <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
        <label className="staff-field">Search<input type="search" value={search} placeholder="Plant name or submitter" onChange={event => setSearch(event.target.value)} /></label>
        <label className="staff-field">Province<select value={province} onChange={event => setProvince(event.target.value)}>
          {provinces.map(value => <option key={value} value={value}>{value === 'all' ? 'All provinces' : value}</option>)}
        </select></label>
        <button type="button" className="staff-button staff-subtle" disabled={!search && province === 'all'} onClick={() => { setSearch(''); setProvince('all') }}>Clear filters</button>
      </div>
    </div>
    <Panel title="Sighting / claim">
      {rows.length ? rows.map(row => <div className="verifier-row" key={row.id}>
        <div><strong>{row.name}</strong><p className="staff-caption">{row.province}</p></div>
        <div className="staff-inline"><Badge tone="info">{row.tier}</Badge>
          <Link className="staff-button" to={`${sightingsBase}/review/${row.id}`}>Review</Link></div>
      </div>) : <div className="verifier-empty"><strong>No matching sightings</strong><p>Adjust the search or province filter.</p></div>}
      <p className="staff-caption" role="status">Showing {rows.length} of {sightingRows.length} illustrative sightings</p>
    </Panel>
  </>
}

function VerifiedCounts() {
  const [open, setOpen] = useState(null)
  return <Panel title="Verified counts">
    <p className="staff-caption">Plant · Tier 2 approvals · Province</p>
    {verifiedCountRows.map(row => <div className="verifier-row" key={row.id}>
      <div><strong>{row.plant}</strong><p className="staff-caption">{row.province}</p></div>
      <div className="staff-inline"><Badge tone={row.tier2 ? 'success' : 'neutral'}>{row.tier2} Tier 2 {row.tier2 === 1 ? 'approval' : 'approvals'}</Badge>
        <button type="button" className="staff-button" onClick={() => setOpen(row.id)}>Open counts</button></div>
    </div>)}
    {open && (() => {
      const row = verifiedCountRows.find(item => item.id === open)
      return <ActionDialog title="Counts detail" onClose={() => setOpen(null)} dismissLabel="Close" className="verifier-dialog">
        <p><strong>{row.plant} · {row.province}</strong></p>
        <p>{row.tier2} sighting{row.tier2 === 1 ? '' : 's'} reached Tier 2 after passing all three review checks.</p>
        <p className="staff-caption">Sample counts only · Public visibility and the next Admin release remain pending team policy.</p>
      </ActionDialog>
    })()}
  </Panel>
}

function SightingReview({ state, setState }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const row = sightingRows.find(item => item.id === id)
  if (!row) return <Navigate to={sightingsBase} replace />
  const checks = state.checks[id] ?? [false, false, false]
  const decision = state.decisions[id]
  const toggle = index => setState(old => ({ ...old, checks: { ...old.checks, [id]: checks.map((value, at) => at === index ? !value : value) } }))
  const confirmTier2 = () => setState(old => ({ ...old, decisions: { ...old.decisions, [id]: { type: 'tier2', at: new Date().toISOString() } } }))
  const reject = () => { setState(old => ({ ...old, decisions: { ...old.decisions, [id]: { type: 'rejected', at: new Date().toISOString() } } })); navigate(sightingsBase) }
  return <>
    <Breadcrumb area="Sightings" to={sightingsBase} current={`Sighting review · ${row.name.split('-')[0]}`} />
    <section className="staff-panel workflow-panel">
      <h1 tabIndex={-1}>Sighting review · {row.name.split('-')[0]}</h1>
      <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>{row.name} · {row.province} · Illustrative sighting</p>
    </section>
    <Notice tone="warning" title="Verification and public visibility are separate">Tier 2 status can be recorded after approval. Whether it appears immediately in public or waits for an Admin release remains pending team policy.</Notice>
    <div className="verifier-record-layout">
      <Panel title="Submitted photo">
        <div className="verifier-empty"><strong>Illustrative plant photo</strong><p>No location metadata shown</p></div>
        <p className="staff-caption">Date seen · {row.dateSeen}</p>
        <p className="staff-caption">Province · {row.province}</p>
        <p className="staff-caption">Submitter · {row.submitter}</p>
        <p className="staff-caption">Note · Sample evidence only</p>
      </Panel>
      <div className="verifier-record-actions">
        <Panel title="Compare the claim">
          <p className="staff-caption">Claimed species</p><p>{row.name}</p>
          <p className="staff-caption">Province</p><p>{row.province}</p>
          <p className="staff-caption">Date seen</p><p>{row.dateSeen}</p>
          <p>{row.compareNote}</p>
          <Link className="staff-button" to="/verification/reference">Open in Reference</Link>
        </Panel>
        <Panel title="Review checks" extra={<Badge tone="info">{row.tier}</Badge>}>
          <p>All three checks must pass before Tier 2 approval is available.</p>
          {sightingChecks.map((label, index) => <label className="verifier-check" key={label}>
            <input type="checkbox" disabled={!!decision} checked={checks[index]} onChange={() => toggle(index)} />{label}</label>)}
          <Badge tone="info">{checks.filter(Boolean).length} of 3 checked</Badge>
          <p className="staff-caption">Approval is locked until all checks pass. Keeping Tier 1 leaves the sighting unverified. Rejecting needs a reason and removes it from the map.</p>
          <div className="staff-button-row">
            <button type="button" className="staff-button staff-primary" disabled={!checks.every(Boolean) || !!decision} onClick={confirmTier2}>Confirm Tier 2</button>
            <button type="button" className="staff-button workflow-destructive" disabled={!!decision} onClick={reject}>Reject</button>
          </div>
        </Panel>
      </div>
    </div>
  </>
}

function SightingsTabs({ view, waitingCount }) {
  return <nav className="staff-segment workflow-tabs" aria-label="Sightings views">
    <Link aria-current={view === 'queue' ? 'page' : undefined} to={sightingsBase}>Queue ({waitingCount})</Link>
    <Link aria-current={view === 'counts' ? 'page' : undefined} to={`${sightingsBase}/counts`}>Verified counts</Link>
  </nav>
}

export default function VerifierSightings({ view = 'queue' }) {
  const [state, setState] = useState(readState)
  const { id } = useParams()
  const { search } = useLocation()
  useEffect(() => { try { localStorage.setItem(sightingsStorageKey, JSON.stringify(state)) } catch { /* Keep the preview usable without storage. */ } }, [state])

  if (isPreviewMode(search)) return <VerifierPreviewState area="Sightings" title={id ? 'Sighting review' : view === 'counts' ? 'Verified counts' : 'Queue'} />
  if (id) return <SightingReview state={state} setState={setState} />

  const waiting = sightingRows.filter(row => !state.decisions[row.id])
  return <>
    <Breadcrumb area="Sightings" to={sightingsBase} current={view === 'counts' ? 'Verified counts' : 'Queue'} />
    <section className="staff-panel workflow-panel">
      <h1 tabIndex={-1}>Sightings</h1>
      <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>Review submitted sightings and evidence before assigning a verification tier. Sample records only.</p>
    </section>
    <SightingsTabs view={view} waitingCount={waiting.length} />
    {view === 'counts' ? <VerifiedCounts /> : <Queue state={state} />}
  </>
}
