import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, Panel } from '../admin-workflow/workflowUi'
import { initialNamesState, nameDecisionOptions, nameRows, namesStorageKey } from './verifierModulesData'
import UndoResultDialog from './UndoResultDialog'
import VerifierPreviewState from './VerifierPreviewState'
import { isPreviewMode } from './verifierPreviewUtil'
import '../admin-workflow/workflow.css'
import './verifier.css'

function readState() {
  try {
    const value = JSON.parse(localStorage.getItem(namesStorageKey))
    if (value && value.decisions) return value
  } catch { /* A sample preview may start fresh when storage is unavailable. */ }
  return initialNamesState()
}

const undoWindowMs = 10000
// "Cannot decide yet" saves a note, but the name itself stays open.
const isDecided = decision => Boolean(decision) && decision.option !== 'Cannot decide yet'
const resultCopy = {
  decided: {
    title: 'Name decision saved',
    message: 'The Admin will apply the name decision. Undo is available for ten seconds.',
    savedTitle: 'Name decision saved · Saved',
    savedMessage: 'The ten-second undo window has ended. The decision remains in Review History.',
  },
  open: {
    title: 'Name remains open',
    message: 'Your note is saved while the evidence is insufficient to decide.',
    savedTitle: 'Name remains open · Saved',
    savedMessage: 'Your note is saved. The name remains open for further evidence. The undo window has ended.',
  },
}

function NameDecisionDialog({ row, decision, onClose, onSave }) {
  const [option, setOption] = useState(decision?.option ?? nameDecisionOptions[0])
  const [correctedName, setCorrectedName] = useState(decision?.correctedName ?? '')
  const [reason, setReason] = useState(decision?.reason ?? '')
  const [link, setLink] = useState(decision?.link ?? '')
  const needsCorrectedName = option === 'Use a different species' || option === 'Use a corrected spelling'
  const valid = reason.trim().length > 0 && (!needsCorrectedName || correctedName.trim().length > 0)
  return <ActionDialog title="Name decision" onClose={onClose} confirm="Save decision" className="verifier-dialog"
    disabled={!valid} onConfirm={() => onSave({ option, correctedName: correctedName.trim(), reason: reason.trim(), link: link.trim() })}>
    <p className="staff-caption">Row {row.row} · dataset label under review</p>
    <label className="staff-field">Decision *
      <select value={option} onChange={event => setOption(event.target.value)}>
        {nameDecisionOptions.map(value => <option key={value} value={value}>{value}</option>)}
      </select>
    </label>
    {needsCorrectedName && <label className="staff-field">Corrected name *
      <input data-initial-focus type="text" value={correctedName} placeholder="Example taxon · sample" onChange={event => setCorrectedName(event.target.value)} />
    </label>}
    <label className="staff-field">Evidence / reason *
      <textarea value={reason} maxLength={500} placeholder="Sample reviewer evidence" onChange={event => setReason(event.target.value)} />
    </label>
    <label className="staff-field">Evidence link
      <input type="url" value={link} placeholder="Optional https:// link" onChange={event => setLink(event.target.value)} />
    </label>
    <p className="staff-caption">The Verifier records a decision. The Admin applies any name change.</p>
  </ActionDialog>
}

export default function VerifierNames() {
  const [state, setState] = useState(readState)
  const [open, setOpen] = useState(null)
  const [result, setResult] = useState(null)
  const [search, setSearch] = useState('')
  const [issue, setIssue] = useState('all')
  const { search: querySearch } = useLocation()
  useEffect(() => { try { localStorage.setItem(namesStorageKey, JSON.stringify(state)) } catch { /* Keep the preview usable without storage. */ } }, [state])

  const filtered = nameRows.filter(row => `${row.name} ${row.row}`.toLowerCase().includes(search.trim().toLowerCase())
    && (issue === 'all' || (issue === 'decided') === isDecided(state.decisions[row.id])))

  if (isPreviewMode(querySearch)) return <VerifierPreviewState area="Verifier" title="Names and Labels" />

  const saveDecision = (id, payload) => {
    setResult({ id, previous: state.decisions[id], kind: isDecided(payload) ? 'decided' : 'open', undoUntil: Date.now() + undoWindowMs })
    setState(old => ({
      ...old,
      decisions: { ...old.decisions, [id]: { ...payload, at: new Date().toISOString() } },
    }))
  }
  const undoDecision = () => {
    setState(old => {
      const decisions = { ...old.decisions }
      if (result.previous) decisions[result.id] = result.previous
      else delete decisions[result.id]
      return { ...old, decisions }
    })
    setResult(null)
  }

  return <>
    <Breadcrumb area="Verifier" to="/verification" current="Names and Labels" />
    <section className="staff-panel workflow-panel">
      <h1 tabIndex={-1}>Names and Labels</h1>
      <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>Review dataset names and record evidence-based decisions.</p>
      {filtered[0] && <div className="staff-button-row"><button type="button" className="staff-button staff-primary" onClick={() => setOpen(filtered[0].id)}>Open decision</button></div>}
    </section>
    <div className="workflow-filter-area staff-panel workflow-panel">
      <h2 className="staff-panel-title">Search and filter</h2>
      <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
        <label className="staff-field">Search<input type="search" value={search} placeholder="Dataset name or row" onChange={event => setSearch(event.target.value)} /></label>
        <button type="button" className="staff-button" aria-pressed={issue !== 'all'}
          onClick={() => setIssue(issue === 'all' ? 'open' : issue === 'open' ? 'decided' : 'all')}>
          Issue: {issue === 'all' ? 'All' : issue === 'open' ? 'Open' : 'Decided'}
        </button>
        <button type="button" className="staff-button staff-subtle" disabled={!search && issue === 'all'}
          onClick={() => { setSearch(''); setIssue('all') }}>Clear filters</button>
      </div>
    </div>
    <Panel title="Names requiring review">
      <p className="staff-caption">Dataset row · Name · Issue · Status</p>
      {filtered.length ? filtered.map(row => {
        const decided = isDecided(state.decisions[row.id])
        return <div className="verifier-row" key={row.id}>
          <div><strong>{row.row} · {row.name}</strong><p className="staff-caption">{row.issue}</p></div>
          <div className="staff-inline"><Badge tone={decided ? 'success' : 'neutral'}>{decided ? 'Decided' : 'Open'}</Badge>
            <button type="button" className="staff-button" onClick={() => setOpen(row.id)}>Open decision</button></div>
        </div>
      }) : <div className="verifier-empty"><strong>No matching rows</strong><p>Adjust the search or issue filter to see all names.</p></div>}
      <div className="staff-evidence-row workflow-page-count"><p className="staff-caption" role="status">Showing {filtered.length} sample {filtered.length === 1 ? 'record' : 'records'} · 20 per page</p>
        <div className="staff-inline"><button className="staff-button" disabled>Previous</button><b aria-label="Page 1">1</b><button className="staff-button" disabled>Next</button></div></div>
    </Panel>
    {open && <NameDecisionDialog row={nameRows.find(row => row.id === open)} decision={state.decisions[open]}
      onClose={() => setOpen(null)} onSave={payload => { saveDecision(open, payload); setOpen(null) }} />}
    {result && <UndoResultDialog {...resultCopy[result.kind]} undoUntil={result.undoUntil} doneLabel="Continue"
      onUndo={undoDecision} onDone={() => setResult(null)} />}
  </>
}
