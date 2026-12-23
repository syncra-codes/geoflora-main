import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { Dialog, Menu, MenuItem, useMediaQuery } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined'
import { ActionDialog, Badge, Breadcrumb, Notice, Panel } from '../admin-workflow/workflowUi'
import { initialSightingsState, reviewedSightingRows, sightingChecks, sightingRows, sightingsStorageKey, verifiedCountRows } from './verifierModulesData'
import VerifierPreviewState from './VerifierPreviewState'
import UndoResultDialog from './UndoResultDialog'
import { isPreviewMode } from './verifierPreviewUtil'
import '../admin-workflow/workflow.css'
import './verifier.css'

const sightingsBase = '/verification/sightings'
const undoMs = 10000

const resultCopy = {
  tier2: {
    title: 'Sighting approved to Tier 2',
    message: 'Public visibility timing remains pending team policy. You can undo this decision for 10 seconds.',
    savedTitle: 'Tier 2 approval saved',
    savedMessage: 'The undo window has ended.',
  },
  kept: {
    title: 'Sighting kept as Tier 1',
    message: 'The sighting remains unverified. You can undo this decision for 10 seconds.',
    savedTitle: 'Tier 1 decision saved',
    savedMessage: 'The sighting remains unverified. The undo window has ended.',
  },
  rejected: {
    title: 'Sighting rejected',
    message: 'Removed from the map. The submitter can read your reason. You can undo this decision for 10 seconds.',
    savedTitle: 'Rejection saved',
    savedMessage: 'The sighting remains off the map. The undo window has ended.',
  },
}

function readState() {
  try {
    const value = JSON.parse(localStorage.getItem(sightingsStorageKey))
    if (value && value.checks && value.decisions) return value
  } catch { /* A sample preview may start fresh when storage is unavailable. */ }
  return initialSightingsState()
}

/** Reviewed records shown under Verified counts: the sample ones plus approvals made here. */
function tier2Records(state, countId) {
  const approved = sightingRows.filter(row => state.decisions[row.id]?.type === 'tier2')
  return [...approved, ...reviewedSightingRows].filter(row => row.countId === countId)
}

const shortName = row => row.name.split('-')[0]
const sightingCount = count => `${count} Tier 2 sighting${count === 1 ? '' : 's'}`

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

function VerifiedCounts({ state }) {
  return <Panel title="Verified sighting counts">
    {verifiedCountRows.map(row => <div className="verifier-row" key={row.id}>
      <div><strong>{row.plant}</strong><p className="staff-caption">{row.province}</p></div>
      <div className="staff-inline"><p>{sightingCount(tier2Records(state, row.id).length)}</p>
        <Link className="staff-button" to={`${sightingsBase}/counts/${row.id}`} aria-label={`View details for ${row.plant}`}>View details</Link></div>
    </div>)}
    <p className="staff-caption">Tier 2 status is verified; public map timing remains a separate decision.</p>
  </Panel>
}

function CountsDetail({ state, count }) {
  const records = tier2Records(state, count.id)
  const pending = sightingRows.filter(row => row.countId === count.id && !state.decisions[row.id]).length
  return <Panel title={`${count.plant} · ${count.province}`}>
    <p><strong>{records.length} verified Tier 2 sighting{records.length === 1 ? '' : 's'} · {pending} pending Tier 1 sighting{pending === 1 ? '' : 's'}</strong></p>
    {records.length ? records.map(row => <div className="verifier-row" key={row.id}>
      <div><p>{row.dateSeen} · {row.submitter} · Tier 2</p></div>
      <div className="staff-inline"><Link className="staff-button" to={`${sightingsBase}/review/${row.id}`} aria-label={`View record from ${row.dateSeen}`}>View record</Link></div>
    </div>) : <div className="verifier-empty"><strong>No verified sightings yet</strong><p>Tier 2 approvals for this plant will appear here.</p></div>}
    <p className="staff-caption">Counts are based on sample records and are not approved for public mapping.</p>
  </Panel>
}

function PhotoViewer({ onClose }) {
  const [zoomed, setZoomed] = useState(false)
  const viewport = useRef(null)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  // Zooming keeps the middle of the photo in view; the viewport then scrolls to pan.
  useLayoutEffect(() => {
    const box = viewport.current
    box?.scrollTo((box.scrollWidth - box.clientWidth) / 2, (box.scrollHeight - box.clientHeight) / 2)
  }, [zoomed])
  return <Dialog open onClose={onClose} maxWidth={false} aria-label="Submitted sighting photo"
    transitionDuration={reduceMotion ? 0 : undefined}
    slotProps={{ paper: { className: 'staff staff-dialog sighting-photo' } }}>
    <div className="sighting-photo-controls">
      <button type="button" className="staff-button" aria-label="Zoom out" disabled={!zoomed} onClick={() => setZoomed(false)}>−</button>
      <button type="button" className="staff-button" aria-label="Zoom in" disabled={zoomed} onClick={() => setZoomed(true)}>+</button>
      <button type="button" className="staff-button staff-subtle" onClick={onClose}>Close</button>
    </div>
    <div ref={viewport} className="sighting-photo-viewport" tabIndex={0} aria-label={`Photo, ${zoomed ? '200' : '100'} percent`}>
      <div className="sighting-photo-asset" data-zoomed={zoomed}>
        <p>Illustrative photo placeholder<br />Submitted evidence is not included in this design</p>
      </div>
    </div>
  </Dialog>
}

function ClaimFacts({ row }) {
  return <dl className="sighting-claim">
    <div><dt>Claimed species</dt><dd>{row.name}</dd></div>
    <div><dt>Province</dt><dd>{row.province}</dd></div>
    <div><dt>Date seen</dt><dd>{row.dateSeen}</dd></div>
  </dl>
}

function ComparisonPreview({ row, onClose }) {
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  return <Dialog open onClose={onClose} maxWidth={false} aria-labelledby="sighting-compare-title"
    transitionDuration={reduceMotion ? 0 : undefined}
    slotProps={{ paper: { className: 'staff staff-dialog sighting-compare' } }}>
    <button type="button" className="staff-button staff-subtle" aria-label="Back to sighting" onClick={onClose}><ArrowBackIcon fontSize="small" /></button>
    <div className="sighting-compare-body">
      <div><h2 id="sighting-compare-title">Compare the claim</h2><ClaimFacts row={row} /></div>
      <div>
        <div className="sighting-image sighting-image-large">Reviewed catalog image · illustrative</div>
        <p><strong>{row.species}</strong></p>
        <p className="staff-caption">{row.compareNote}</p>
      </div>
    </div>
  </Dialog>
}

function TierMenu({ ready, onKeep, onApprove }) {
  const [anchor, setAnchor] = useState(null)
  const choose = action => () => { setAnchor(null); action() }
  return <>
    <button type="button" className="staff-button sighting-tier-button" aria-haspopup="menu" aria-expanded={Boolean(anchor)}
      onClick={event => setAnchor(event.currentTarget)}>
      <GroupOutlinedIcon fontSize="small" /><span>Keep Tier 1</span><KeyboardArrowDownIcon fontSize="small" />
    </button>
    <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
      slotProps={{ paper: { className: 'staff sighting-tier-menu', sx: { minWidth: anchor?.offsetWidth } } }}>
      <MenuItem onClick={choose(onKeep)}><GroupOutlinedIcon fontSize="small" />Keep Tier 1</MenuItem>
      <MenuItem disabled={!ready} onClick={choose(onApprove)}>
        <WorkspacePremiumOutlinedIcon fontSize="small" />{ready ? 'Approve to Tier 2' : 'Approve to Tier 2 · locked'}
      </MenuItem>
    </Menu>
  </>
}

function RejectDialog({ onClose, onReject }) {
  const [reason, setReason] = useState('')
  const trimmed = reason.trim()
  return <ActionDialog title="Reject this sighting?" onClose={onClose} onConfirm={() => onReject(trimmed)}
    confirm="Reject sighting" destructive disabled={!trimmed} dismissLabel="Cancel" className="verifier-dialog">
    <p>The submitter will see your reason. The sighting leaves the map after the decision is saved.</p>
    <label className="staff-field">Reason *
      <textarea data-initial-focus value={reason} maxLength={500} onChange={event => setReason(event.target.value)} placeholder="Explain why the evidence is insufficient" />
    </label>
    <p className="staff-caption">{trimmed ? 'Reason entered · ready to submit' : 'Reason required'}</p>
  </ActionDialog>
}

const reviewHelp = {
  tier2: 'All three checks passed. This sighting is verified.',
  kept: 'Kept as Tier 1. This sighting remains unverified.',
  rejected: 'Rejected. This sighting is off the map.',
}

function SightingReview({ state, setState }) {
  const { id } = useParams()
  const [overlay, setOverlay] = useState(null)
  const pending = sightingRows.find(item => item.id === id)
  const reviewed = reviewedSightingRows.find(item => item.id === id)
  const row = pending ?? reviewed
  if (!row) return <Navigate to={sightingsBase} replace />

  const decision = reviewed ? { type: 'tier2' } : state.decisions[id]
  const checks = decision?.type === 'tier2' ? [true, true, true] : state.checks[id] ?? [false, false, false]
  const ready = checks.every(Boolean)
  const toggle = index => setState(old => ({ ...old, checks: { ...old.checks, [id]: checks.map((value, at) => at === index ? !value : value) } }))
  const decide = (type, extra) => {
    const now = Date.now()
    setState(old => ({ ...old, decisions: { ...old.decisions, [id]: { type, ...extra, at: new Date(now).toISOString(), undoUntil: now + undoMs } } }))
    setOverlay('result')
  }
  const undo = () => {
    setState(old => {
      const decisions = { ...old.decisions }
      delete decisions[id]
      return { ...old, decisions }
    })
    setOverlay(null)
  }
  const close = () => setOverlay(null)

  return <>
    <Breadcrumb area="Sightings" to={sightingsBase} current={`Sighting review · ${shortName(row)}`} />
    <section className="staff-panel workflow-panel">
      <h1 tabIndex={-1}>Sighting review · {shortName(row)}</h1>
      <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>{row.name} · {row.province} · Illustrative sighting</p>
    </section>
    <Notice tone="warning" title="Verification and public visibility are separate">Tier 2 status can be recorded after approval. Whether it appears immediately in public or waits for an Admin release remains pending team policy.</Notice>
    <div className="sighting-layout">
      <Panel title="Submitted photo">
        <div className="sighting-image sighting-image-photo"><span>Illustrative plant photo<br />No location metadata shown</span></div>
        <button type="button" className="staff-button" onClick={() => setOverlay('photo')}>Open full-size photo</button>
        <div>
          <p className="staff-caption">Date seen · {row.dateSeen}</p>
          <p className="staff-caption">Province · {row.province}</p>
          <p className="staff-caption">Submitter · {row.submitter}</p>
          <p className="staff-caption">Note · Sample evidence only</p>
        </div>
      </Panel>
      <Panel title="Compare the claim">
        <ClaimFacts row={row} />
        <button type="button" className="sighting-image sighting-image-catalog" aria-label="Enlarge the reviewed catalog image" onClick={() => setOverlay('compare')}>Reviewed catalog image · illustrative</button>
        <div><p><strong>{row.species}</strong></p><p className="staff-caption">{row.compareNote}</p></div>
        <Link className="staff-button" to="/verification/reference">Open in Reference</Link>
      </Panel>
      <Panel title="Review checks" extra={<Badge tone="info">{decision?.type === 'tier2' ? 'Tier 2 · Verified' : 'Tier 1 · Unverified'}</Badge>}>
        <p className="staff-caption">{decision ? reviewHelp[decision.type]
          : ready ? 'All checks passed. Tier 1 remains until you approve this sighting.'
            : 'All three checks must pass before Tier 2 approval is available.'}</p>
        {sightingChecks.map((label, index) => <label className="verifier-check" key={label}>
          <input type="checkbox" disabled={!!decision} checked={checks[index]} onChange={() => toggle(index)} />{label}</label>)}
        <Badge tone="info">{checks.filter(Boolean).length} of 3 checked</Badge>
        {decision?.reason && <p className="sighting-reason"><strong>Your reason</strong><br />{decision.reason}</p>}
        {decision ? <>
          {decision.type === 'tier2' ? <>
            <p className="staff-caption">Recorded verification · read only. Return to counts to inspect another reviewed sighting.</p>
            <Link className="staff-button" to={`${sightingsBase}/counts/${row.countId}`}>Return to counts</Link>
          </> : <Link className="staff-button" to={sightingsBase}>Return to Sightings</Link>}
        </> : <>
          <p className="staff-caption">{ready ? 'All three checks passed. Approve to Tier 2, keep Tier 1, or reject with a reason.'
            : 'Approval is locked until all checks pass. Keeping Tier 1 leaves the sighting unverified. Rejecting needs a reason and removes it from the map.'}</p>
          <div className="sighting-decision">
            <TierMenu ready={ready} onKeep={() => decide('kept')} onApprove={() => decide('tier2')} />
            <button type="button" className="staff-button workflow-destructive" onClick={() => setOverlay('reject')}>Reject</button>
          </div>
        </>}
      </Panel>
    </div>
    {overlay === 'photo' && <PhotoViewer onClose={close} />}
    {overlay === 'compare' && <ComparisonPreview row={row} onClose={close} />}
    {overlay === 'reject' && <RejectDialog onClose={close} onReject={reason => decide('rejected', { reason })} />}
    {overlay === 'result' && decision && <UndoResultDialog {...resultCopy[decision.type]} undoUntil={decision.undoUntil} onUndo={undo} onDone={close} />}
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
  const { id, countId } = useParams()
  const { search } = useLocation()
  useEffect(() => { try { localStorage.setItem(sightingsStorageKey, JSON.stringify(state)) } catch { /* Keep the preview usable without storage. */ } }, [state])

  if (isPreviewMode(search)) return <VerifierPreviewState area="Sightings" title={id ? 'Sighting review' : view === 'counts' ? 'Verified counts' : 'Queue'} />
  if (id) return <SightingReview key={id} state={state} setState={setState} />

  const count = verifiedCountRows.find(item => item.id === countId)
  if (countId && !count) return <Navigate to={`${sightingsBase}/counts`} replace />
  const title = view !== 'counts' ? 'Sightings' : count ? `Verified counts · ${count.plant.split('-')[0]}` : 'Verified counts'
  const description = view !== 'counts' ? 'Review submitted sightings and evidence before assigning a verification tier. Sample records only.'
    : count ? 'Illustrative province counts and reviewed sighting trail.' : 'Review the distribution of verified sightings; all values are illustrative.'
  const waiting = sightingRows.filter(row => !state.decisions[row.id])
  return <>
    <Breadcrumb area="Sightings" to={sightingsBase} current={view === 'counts' ? title : 'Queue'} />
    <section className="staff-panel workflow-panel">
      <h1 tabIndex={-1}>{title}</h1>
      <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>{description}</p>
    </section>
    <SightingsTabs view={view} waitingCount={waiting.length} />
    {view !== 'counts' ? <Queue state={state} /> : count ? <CountsDetail state={state} count={count} /> : <VerifiedCounts state={state} />}
  </>
}
