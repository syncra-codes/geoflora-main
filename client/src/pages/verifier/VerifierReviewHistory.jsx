import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, Panel } from '../admin-workflow/workflowUi'
import { historyRows } from './verifierModulesData'
import VerifierPreviewState from './VerifierPreviewState'
import { isPreviewMode } from './verifierPreviewUtil'
import '../admin-workflow/workflow.css'
import './verifier.css'

const toneByDecision = { Approved: 'success', 'Tier 2 approved': 'info', 'Record flagged': 'warning' }

export default function VerifierReviewHistory() {
  const [search, setSearch] = useState('')
  const [decision, setDecision] = useState('all')
  const [open, setOpen] = useState(null)
  const [exportReady, setExportReady] = useState(false)
  const { search: querySearch } = useLocation()
  if (isPreviewMode(querySearch)) return <VerifierPreviewState area="Verifier" title="Review History" />
  const rows = historyRows.filter(row => `${row.item}`.toLowerCase().includes(search.trim().toLowerCase())
    && (decision === 'all' || row.decision === decision))
  const decisionOptions = ['all', ...new Set(historyRows.map(row => row.decision))]

  return <>
    <Breadcrumb area="Verifier" to="/verification" current="Review History" />
    <section className="staff-panel workflow-panel">
      <h1 tabIndex={-1}>Review History</h1>
      <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>Review recorded verifier decisions and their evidence.</p>
      <div className="staff-button-row"><button type="button" className="staff-button staff-primary" disabled={!rows.length} onClick={() => setExportReady(true)}>Export filtered rows</button></div>
    </section>
    <div className="workflow-filter-area staff-panel workflow-panel">
      <h2 className="staff-panel-title">Search and filter</h2>
      <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
        <label className="staff-field">Search<input type="search" value={search} placeholder="Search item names" onChange={event => setSearch(event.target.value)} /></label>
        <label className="staff-field">Decision<select value={decision} onChange={event => setDecision(event.target.value)}>
          {decisionOptions.map(value => <option key={value} value={value}>{value === 'all' ? 'All' : value}</option>)}
        </select></label>
        <button type="button" className="staff-button staff-subtle" disabled={!search && decision === 'all'} onClick={() => { setSearch(''); setDecision('all') }}>Clear filters</button>
      </div>
    </div>
    <Panel title="Recorded decisions">
      <p className="staff-caption">Date · Reviewer · Type · Item · Decision</p>
      {rows.length ? rows.map(row => <div className="verifier-row" key={row.id}>
        <div><strong>{row.date} · {row.type} · {row.item}</strong><p className="staff-caption">{row.reviewer}</p></div>
        <div className="staff-inline"><Badge tone={toneByDecision[row.decision] ?? 'neutral'}>{row.decision}</Badge>
          <button type="button" className="staff-button" onClick={() => setOpen(row.id)}>View details</button></div>
      </div>) : <div className="verifier-empty"><strong>No matching decisions</strong><p>Adjust the search or decision filter to see all recorded rows.</p></div>}
      <p className="staff-caption" role="status">Showing {rows.length} sample {rows.length === 1 ? 'record' : 'records'} · 20 per page</p>
    </Panel>
    {open && (() => {
      const row = historyRows.find(item => item.id === open)
      return <ActionDialog title="Decision details" onClose={() => setOpen(null)} dismissLabel="Back to history" className="verifier-dialog">
        <p><strong>{row.item} · {row.decision}</strong></p>
        <p className="staff-caption">{row.reviewer}</p>
        <p className="staff-caption">{row.at}</p>
        <p>{row.note}</p>
      </ActionDialog>
    })()}
    {exportReady && <ActionDialog title="Export ready" onClose={() => setExportReady(false)} dismissLabel="Close" className="verifier-dialog">
      <p>A CSV of the {rows.length} filtered {rows.length === 1 ? 'row is' : 'rows is'} ready for download.</p>
      <p className="staff-caption">Sample export · recorded decisions and their evidence notes only.</p>
    </ActionDialog>}
  </>
}
