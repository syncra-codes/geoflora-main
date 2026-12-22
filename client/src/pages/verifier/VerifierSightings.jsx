import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { readSightings, saveSightings, sightingChecks, sightingRows } from './sightingsData'

const sightingsPath = '/verification/sightings'

export function SightingsQueue() {
  const [view, setView] = useState('queue')
  const [search, setSearch] = useState('')
  const [province, setProvince] = useState('all')
  const [tier, setTier] = useState('all')
  const [state] = useState(readSightings)
  const pending = sightingRows.filter(row => !state.decisions[row.id])
  const shown = pending.filter(row => `${row.name} ${row.province}`.toLowerCase().includes(search.trim().toLowerCase())
    && (province === 'all' || row.province === province) && (tier === 'all' || String(row.tier) === tier))

  return <>
    <Breadcrumb area="Verifier" to="/verification" current="Sightings" />
    <PageTitle title="Sightings" description="Review submitted sightings and evidence before assigning a verification tier. Sample records only." />
    <nav className="staff-segment workflow-tabs" aria-label="Sightings views">
      <button type="button" aria-current={view === 'queue' ? 'page' : undefined} onClick={() => setView('queue')}>Queue ({pending.length})</button>
      <button type="button" aria-current={view === 'counts' ? 'page' : undefined} onClick={() => setView('counts')}>Verified counts</button>
    </nav>
    <Notice tone="warning" title="Tier 2 publication timing is pending">
      Verification establishes Tier 2; public visibility or the next Admin release requires a team decision.
    </Notice>
    {view === 'counts' ? <VerifiedCounts /> : <Panel title="Search and filter">
      <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
        <label className="staff-field">Search<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Plant name or submitter" /></label>
        <label className="staff-field">Province<select value={province} onChange={event => setProvince(event.target.value)}>
          <option value="all">All provinces</option>
          {[...new Set(sightingRows.map(row => row.province))].map(name => <option key={name} value={name}>{name}</option>)}
        </select></label>
        <label className="staff-field">Tier<select value={tier} onChange={event => setTier(event.target.value)}>
          <option value="all">All tiers</option><option value="1">Tier 1</option>
        </select></label>
        <button type="button" className="staff-button staff-subtle" disabled={!search && province === 'all' && tier === 'all'}
          onClick={() => { setSearch(''); setProvince('all'); setTier('all') }}>Clear filters</button>
      </div>
      <h2 className="staff-panel-title">Sighting / claim</h2>
      {shown.length ? shown.map(row => <div className="verifier-row" key={row.id}>
        <div><strong>{row.name}</strong><p className="staff-caption">{row.province}</p></div>
        <div className="staff-inline"><Badge tone="info">Tier {row.tier} · {row.status}</Badge>
          <Link className="staff-button" to={`${sightingsPath}/${row.id}`}>Review</Link></div>
      </div>) : <div className="verifier-empty"><strong>No matching sightings</strong><p>Adjust the filters or return to the full queue.</p></div>}
      <p className="staff-caption">Showing {shown.length} of {pending.length} illustrative sightings</p>
    </Panel>}
  </>
}

function VerifiedCounts() {
  const [expanded, setExpanded] = useState(false)
  return <Panel title="Verified counts">
    <div className="verifier-row">
      <div><strong>Oleander</strong><p className="staff-caption">Quezon · Tier 2 · 3 verified sightings</p></div>
      <button type="button" className="staff-button" onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide detail' : 'Open'}</button>
    </div>
    {expanded && <div className="workflow-inset"><strong>Counts detail</strong>
      <p>Sightings contributing to this count were each independently verified before this plant reached Tier 2 for Quezon.</p></div>}
  </Panel>
}

export function SightingReview() {
  const { id } = useParams()
  const navigate = useNavigate()
  const row = sightingRows.find(item => item.id === id)
  const [state, setState] = useState(readSightings)
  const [checks, setChecks] = useState([false, false, false])
  const [outcome, setOutcome] = useState(null)
  const [reason, setReason] = useState('')
  const [zoom, setZoom] = useState(false)
  if (!row) return <Navigate to={sightingsPath} replace />
  const decision = state.decisions[id]
  const complete = checks.every(Boolean)

  function toggle(index) { setChecks(current => current.map((value, at) => at === index ? !value : value)) }

  function decide(kind, label) {
    const next = { decisions: { ...state.decisions, [id]: { kind, label, at: new Date().toISOString() } } }
    setState(next)
    saveSightings(next)
    setOutcome(null)
  }

  return <>
    <Breadcrumb area="Sightings" to={sightingsPath} current={row.name} />
    <PageTitle title={`${row.name} · Sighting review`} description={`${row.province} · Tier ${row.tier} · ${row.status} · Sample record`}
      status={decision && <Badge tone="success">{decision.label}</Badge>} />
    <div className="verifier-record-layout">
      <Panel title="Sighting evidence">
        <button type="button" className="gis-map" style={{ cursor: 'zoom-in', border: 0 }} onClick={() => setZoom(true)}
          aria-label="Open submitted sighting photo" />
        <p className="staff-caption">Submitted photo · illustrative placeholder</p>
        <p>Compare the submitted photo against the Catalog reference entry before deciding a tier.</p>
      </Panel>
      <div className="verifier-record-actions">
        <Panel title="Independent checks"><p>Complete every check to enable a tier decision.</p>
          {sightingChecks.map((label, index) => <label className="verifier-check" key={label}>
            <input type="checkbox" disabled={!!decision} checked={checks[index]} onChange={() => toggle(index)} />{label}
          </label>)}
          <Badge tone="info">{checks.filter(Boolean).length} of {sightingChecks.length} checked</Badge></Panel>
        <div className="staff-panel verifier-record-decision">
          <button type="button" className="staff-button staff-primary" disabled={!complete || !!decision}
            onClick={() => setOutcome('tier2')}>Approve to Tier 2</button>
          <button type="button" className="staff-button" disabled={!complete || !!decision}
            onClick={() => setOutcome('kept')}>Keep as Tier 1</button>
          <button type="button" className="staff-button workflow-destructive" disabled={!!decision}
            onClick={() => setOutcome('reject')}>Reject sighting</button>
          <p>{decision ? 'Decision saved. This sighting is read-only.' : 'Admin oversight is not required for sighting-tier decisions.'}</p>
        </div>
      </div>
    </div>
    <button type="button" className="staff-button" onClick={() => navigate(sightingsPath)}>Back to Sightings</button>
    {zoom && <ActionDialog title="Photo zoom" dismissLabel="Close" onClose={() => setZoom(false)}>
      <div className="gis-map" style={{ height: 320 }} />
    </ActionDialog>}
    {outcome === 'tier2' && <ActionDialog title="Approve this sighting to Tier 2?" onClose={() => setOutcome(null)}
      onConfirm={() => decide('tier2', 'Approved to Tier 2')} confirm="Approve to Tier 2">
      <p>This establishes Tier 2 for the plant in {row.province}. Public visibility is a separate team decision.</p>
    </ActionDialog>}
    {outcome === 'kept' && <ActionDialog title="Keep as Tier 1?" onClose={() => setOutcome(null)}
      onConfirm={() => decide('kept', 'Kept as Tier 1')} confirm="Keep as Tier 1">
      <p>The sighting remains Tier 1 · Unverified. You can revisit this decision is not available once saved.</p>
    </ActionDialog>}
    {outcome === 'reject' && <ActionDialog title="Reject sighting?" destructive onClose={() => setOutcome(null)}
      onConfirm={() => decide('reject', 'Sighting rejected')} confirm="Reject sighting" disabled={reason.trim().length < 10}>
      <label className="staff-field">Reason *<textarea value={reason} maxLength={500} onChange={event => setReason(event.target.value)}
        placeholder="Explain why this sighting is rejected" /></label>
      <p className="staff-caption">At least 10 characters · {reason.length} / 500</p>
    </ActionDialog>}
  </>
}
