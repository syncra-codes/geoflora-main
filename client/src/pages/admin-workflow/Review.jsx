import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { sections } from '../plant-editor/oleander'
import { useWorkflowPreview } from './useWorkflowPreview'
import './ReviewQueue.css'
import { readGisDecision } from './gisDecision'
import transitionIcon from '../../assets/staff/workflow-transition.svg'
import {
  actor, editorPath, formatDate, noteLimit, oleanderReview, originalSource,
  publishPath, reasonMinimum, reviewPath, safetySource, scientificName, stages, submittedRecord,
} from './workflowState'
import { ActionDialog, Badge, Breadcrumb, Evidence, Notice, PageTitle, Panel, Stage } from './workflowUi'

const adminChecks = ['Names are complete', 'Every use has a source', 'Safety wording is clear', 'Toxic warning is present']

export function ReviewQueue({ state }) {
  const { preview, changePreview, view } = useWorkflowPreview()
  const gis = view === 'gis'
  const [query, setQuery] = useState(preview === 'no-results' ? 'No matching sample' : '')
  const [stage, setStage] = useState('')
  const [sort, setSort] = useState('oldest')
  const rows = [
    { plant: 'Oleander', scientific: scientificName, stage: state.stage, date: 'Dec 9, 2026', submittedAt: '2026-12-09', waiting: state.stage === 'submitted' ? '1 day' : '—', path: oleanderReview },
    { plant: 'Pandan', scientific: 'Pandanus amaryllifolius', stage: 'awaiting', date: 'Dec 10, 2026', submittedAt: '2026-12-10', waiting: 'Today' },
  ]
  const decision = gis ? readGisDecision() : null
  const records = gis ? [{
    plant: 'Oregano', scientific: 'Coleus amboinicus', date: 'Antipolo · Rizal', submittedAt: '2026-11-28', stage: decision?.stage,
    waiting: 'Dataset · Nov 28', path: '/admin/review/gis',
  }] : rows
  const matching = records.filter(row => (
    (!stage || row.stage === stage) && [row.plant, row.scientific, gis ? row.date : ''].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  )).sort((a, b) => {
    if (sort === 'newest') return (b.submittedAt ?? '').localeCompare(a.submittedAt ?? '')
    if (sort === 'plant-asc') return a.plant.localeCompare(b.plant)
    if (sort === 'plant-desc') return b.plant.localeCompare(a.plant)
    return (a.submittedAt ?? '').localeCompare(b.submittedAt ?? '')
  })
  const loading = preview === 'loading'
  const failed = preview === 'error' || (gis && !decision)
  const empty = preview === 'empty'
  const count = loading || failed || empty ? 0 : matching.length
  const headings = gis ? ['Plant / record', 'Named location', 'Stage', 'Source / submitted', 'Action'] :
    ['Plant', 'Submitted on', 'Stage', 'Waiting', 'Action']
  const message = loading ? ['Loading review records…', 'Retrieving the current workspace data. Your filters are preserved.'] :
    failed ? ['Review records could not load', 'Your records and saved decisions are unchanged. Retry the request or return to the dashboard.'] :
      empty ? ['Nothing waiting for review', 'Submitted records will appear here when they are ready for Admin review.'] :
        ['No matching results', 'Try a different search or clear the current filters. Your records have not been removed.']

  function clearFilters(nextView) {
    setQuery('')
    setStage('')
    setSort('oldest')
    if (nextView) changePreview(null, nextView)
  }

  return (
    <>
      <Breadcrumb area="Review Queue" to={reviewPath} current={gis ? 'GIS' : 'Catalog'} />
      <PageTitle title="Review Queue" description={!count ? 'Complete the required review steps before handing off or publishing.' :
        gis ? 'Review named-location records before Verifier handoff.' : 'Review catalog entries and GIS records before publication.'} />
      <div className="staff-segment workflow-tabs" role="group" aria-label="Review categories">
        <button type="button" aria-pressed={!gis} onClick={() => clearFilters('catalog')}>Catalog ({empty && !gis ? 0 : rows.length})</button>
        <button type="button" aria-pressed={gis} onClick={() => clearFilters('gis')}>GIS ({empty && gis ? 0 : 1})</button>
      </div>
      <section className="staff-panel workflow-panel" aria-label="Review entries">
        <div className="workflow-filter-area">
          <h2 className="staff-panel-title">Search and filter</h2>
          <div className="workflow-filters" role="search">
            <label className="staff-field">Search<input type="search" name="plant" autoComplete="off" placeholder={gis ? 'Plant or named place' : 'All plants'}
              value={query} onChange={event => setQuery(event.target.value)} /></label>
            <label className="staff-field">Stage<select name="stage" value={stage} onChange={event => setStage(event.target.value)}>
              <option value="">All stages</option>
              {Object.entries(stages).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
            </select></label>
            <label className="staff-field">Sort by<select name="sort" value={sort} onChange={event => setSort(event.target.value)}>
              <option value="oldest">Oldest submitted</option>
              <option value="newest">Newest submitted</option>
              <option value="plant-asc">Plant A–Z</option>
              <option value="plant-desc">Plant Z–A</option>
            </select></label>
            <button type="button" className="staff-button staff-subtle workflow-clear-filters" onClick={() => clearFilters()}
              disabled={!query && !stage && sort === 'oldest'}>Clear filters</button>
          </div>
        </div>
        <table className="workflow-table">
          <caption className="staff-visually-hidden">{gis ? 'GIS review records' : 'Catalog review entries'}</caption>
          <thead><tr>{headings.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>
            {count > 0 && matching.map(row => <tr key={row.plant}>
              <th scope="row"><strong>{row.plant}</strong><span className="staff-scientific">{row.scientific}</span></th>
              <td data-label={headings[1]}>{row.date}</td>
              <td data-label="Stage"><Stage stage={row.stage} /></td>
              <td data-label={headings[3]}>{row.waiting}</td>
              <td data-label="Action">{row.path
                ? <Link to={row.path} className="staff-button" aria-label={`Open ${row.plant}`}>Open</Link>
                : <button type="button" className="staff-button" aria-label="Open Pandan (sample row only)" disabled>Open</button>}</td>
            </tr>)}
            {!count && <tr className="queue-message"><td colSpan="5"><div className="queue-state">
              <h2 className="staff-panel-title" role={failed ? 'alert' : 'status'}>{message[0]}</h2>
              <p>{message[1]}</p>
              {loading && <><span /><span /><span /></>}
              {failed && <button className="staff-button staff-primary" onClick={() => changePreview('loading')}>Try again</button>}
            </div></td></tr>}
          </tbody>
        </table>
        <div className="staff-evidence-row workflow-page-count">
          <p className="staff-caption" role="status">{loading ? 'Loading records…' : failed ? 'Records unavailable · Try again to reload' :
            `Showing ${count} ${count === 1 ? 'record' : 'records'} · Sample data`}</p>
          <div className="staff-inline">
            <button type="button" className="staff-button" disabled>Previous</button><b aria-label="Page 1">1</b>
            <button type="button" className="staff-button" disabled>Next</button>
          </div>
        </div>
      </section>
      {gis && count > 0 && <section className="staff-panel workflow-panel queue-guidance">
        <div className="workflow-inset"><strong>Review before verification</strong>
          <p>Check each source-backed record, then send it to a Verifier. Imports and manual records remain drafts until the approved release.</p></div>
        <small>1 illustrative record · Location and evidence are samples for design review.</small>
      </section>}
      <small className="staff-caption">Sample records and evidence for analyst review.</small>
    </>
  )
}

function FieldSummary({ label, children }) {
  return <div className="workflow-read-field"><strong>{label}</strong><p>{children}</p></div>
}

function RecordSections({ record, sourceIssue }) {
  const updated = <Badge tone="info">Updated</Badge>
  return (
    <div className="workflow-stack">
      <Panel id="basic" title="Basic Information">
        <FieldSummary label="English and Tagalog names">{record.english}</FieldSummary>
        <FieldSummary label="Scientific name">{record.scientific}</FieldSummary>
        <FieldSummary label="Plant parts shown in draft">{record.plantParts.join(', ')} · Illustrative value</FieldSummary>
        <Evidence>{originalSource}</Evidence>
      </Panel>
      <Panel id="overview" title="Overview">
        <FieldSummary label="Brief summary">{record.summary}</FieldSummary>
        <FieldSummary label="Habitat">{record.habitat}</FieldSummary>
        <Evidence>{originalSource}</Evidence>
      </Panel>
      <Panel id="care" title="Growing and Care"><FieldSummary label="Coverage">No care details submitted. This section is optional.</FieldSummary></Panel>
      <Panel id="uses" title="Reported Uses">
        <FieldSummary label="Reported uses">No reported uses submitted.</FieldSummary>
        <FieldSummary label="Preparation notes">Unavailable for toxic plants.</FieldSummary>
      </Panel>
      <Panel id="safety" title="Safety" extra={updated}>
        <FieldSummary label="Toxic flag">On · Whole plant</FieldSummary>
        <Notice tone="danger" title="Warning">{record.warning}</Notice>
        <div className="staff-inline"><Evidence>{safetySource}</Evidence>{sourceIssue && <Badge tone="warning">Problem found</Badge>}</div>
      </Panel>
      <Panel id="sources" title="Sources" extra={updated}>
        <FieldSummary label="Evidence linked to sections">Basic Information and Overview · p. 14. Safety · p. 21. All evidence is illustrative.</FieldSummary>
        <Evidence>{originalSource}</Evidence><Evidence>{safetySource}</Evidence>
      </Panel>
      <Panel id="notes" title="Review Notes">
        <FieldSummary label="Resubmission">The sample source for the safety warning is attached for review.</FieldSummary>
      </Panel>
    </div>
  )
}

function ReviewOutcome({ state, apply, error }) {
  const awaiting = state.stage === 'awaiting'
  return (
    <>
      <Notice tone={awaiting ? 'info' : 'warning'} title={awaiting ? 'Approved and sent to the Verifier' : 'Oleander returned with notes'}>
        {awaiting ? 'Oleander is awaiting an independent Verifier decision. The submitted record remains read-only.' : 'The entry needs changes before it can be submitted again.'}
      </Notice>
      <Panel title="Review status" extra={<Stage stage={state.stage} />}>
        <div className="workflow-inset"><strong>{actor} · Admin</strong>
          <p>{awaiting ? 'Approved the catalog checks and sent Oleander for Verifier review.' : state.notes}</p>
        </div>
        {awaiting && <><div className="staff-inline"><Evidence>{originalSource}</Evidence><Evidence>{safetySource}</Evidence></div>
          <p>Publish becomes available only after the Verifier approves.</p></>}
        <div className="staff-button-row">
          <Link to={reviewPath} className="staff-button">Back to Review Queue</Link>
          <Link to={awaiting ? publishPath : editorPath} className="staff-button">{awaiting ? 'View Publish eligibility' : 'Open original editor draft'}</Link>
        </div>
      </Panel>
      <Panel title="Continue the sample walkthrough">
        <p>{awaiting ? 'Load the illustrative Verifier outcome to continue through the release checks.' : 'Load the resubmitted example after reviewing the requested changes.'}</p>
        <div><button type="button" className="staff-button" onClick={() => apply({ type: awaiting ? 'verified-example' : 'resubmission-example' })}>
          {awaiting ? 'View Verifier-approved example' : 'View resubmitted example'}
        </button></div>
        {error && <p role="alert" className="staff-danger-text">{error}</p>}
      </Panel>
    </>
  )
}

export function ReviewRecord({ state, apply, error, clearError }) {
  const [params] = useSearchParams()
  const sourceIssue = state.stage === 'approved' && params.get('example') === 'blocked'
  const [checks, setChecks] = useState(() => adminChecks.map(() => true))
  const [modal, setModal] = useState(null)
  const [note, setNote] = useState('')
  const [comment, setComment] = useState('')
  const [activeSection, setActiveSection] = useState(sourceIssue ? 'safety' : 'basic')
  const checked = checks.filter(Boolean).length
  const actionable = state.stage === 'submitted'
  const outcome = state.stage === 'awaiting' || state.stage === 'changes'
  const blockedLink = sourceIssue ? `${publishPath}?example=blocked` : publishPath
  const back = actionable || outcome ? reviewPath : blockedLink

  function open(type) {
    clearError()
    setNote('')
    setModal(type)
  }

  function close() {
    clearError()
    setModal(null)
  }

  function jump(event, id) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const section = document.getElementById(id)
    if (!section) return
    event.preventDefault()
    window.history.replaceState(window.history.state, '', event.currentTarget.hash)
    setActiveSection(id)
    section.querySelector('h2')?.focus({ preventScroll: true })
    section.scrollIntoView({ block: 'start' })
  }

  return (
    <>
      <Breadcrumb area="Review Queue" to={reviewPath} current="Catalog review" />
      <div><Link to={back} className="staff-button staff-subtle">← {back === reviewPath ? 'Review Queue' : 'Ready to publish'}</Link></div>
      <PageTitle title="Oleander" description={`${scientificName} · Catalog entry · Sample record`}
        action={actionable && <Link to={editorPath} className="staff-button">View original editor draft</Link>} />
      {outcome ? <ReviewOutcome state={state} apply={apply} error={error} /> : <>
        <div className="staff-panel workflow-live"><Stage stage={state.stage} />
          <p className="staff-caption">Submitted Dec 9, 2026 · {actor}</p>
        </div>
        {actionable && <Notice tone="info" title="Resubmitted for Admin review">This scenario shows the same Oleander draft after a sample safety citation was added.</Notice>}
        {state.stage === 'approved' && <Notice tone={sourceIssue ? 'warning' : 'info'} title={sourceIssue ? 'Linked source needs review' : 'After Verifier approval'}>
          {sourceIssue ? 'The attached safety citation is marked Problem found.' : 'Illustrative Verifier outcome. Oleander is eligible for Publish once all release checks pass.'}
        </Notice>}
        {state.stage === 'draft' && <Notice tone="info" title="Oleander update retained as a draft">The previous catalog snapshot is live again.</Notice>}
        <nav className="staff-panel workflow-jumps" aria-label="On this page">
          <strong>On this page</strong>
          <div>{[...sections, ['review-checks', actionable ? 'Review checks' : 'Verifier decision']].map(([id, title]) => (
            <a key={id} href={`#${id}`} aria-current={activeSection === id ? 'location' : undefined} onClick={event => jump(event, id)}>{title}</a>
          ))}</div>
        </nav>
        <div className="workflow-columns workflow-review-columns">
          <RecordSections record={state.release?.record ?? submittedRecord} sourceIssue={sourceIssue} />
          <aside className="workflow-stack" aria-label="Review decisions and comments">
            {actionable ? <>
              <Panel title="Admin review checks" id="review-checks">
                <p>All required checks must pass before sending.</p>
                <div className="workflow-stack workflow-check-group">{adminChecks.map((label, index) => (
                  <label className="staff-part" key={label}><input type="checkbox" checked={checks[index]}
                    onChange={event => setChecks(current => current.map((value, currentIndex) => currentIndex === index ? event.target.checked : value))} />{label}</label>
                ))}</div>
                <Badge tone={checked === checks.length ? 'success' : 'warning'}>{checked} of {checks.length} checked</Badge>
              </Panel>
              <Panel title="Decision">
                <div><button type="button" className="staff-button staff-primary" disabled={checked !== checks.length} onClick={() => open('send')}>Approve and send to verifier</button></div>
                <div><button type="button" className="staff-button" onClick={() => open('return')}>Return with notes</button></div>
                <p className="staff-caption">The Verifier decision is required before Oleander can reach Publish.</p>
              </Panel>
            </> : <Panel title="Verifier decision" id="review-checks" extra={<Badge tone="success">Approved</Badge>}>
              <p>Illustrative handoff. The Verifier approved the catalog content and reviewed the linked safety citation.</p>
              <Evidence>{safetySource}</Evidence>
              <div><Link to={blockedLink} className="staff-button">{state.stage === 'draft' ? 'View Publish' : 'Ready to publish'}</Link></div>
            </Panel>}
            <Panel title="Comments">
              <div className="workflow-inset"><strong>Maria Santos · Admin</strong><p className="staff-caption">Dec 9 · 10:24 AM</p>
                <p>Please check the linked safety citation on the resubmitted entry.</p></div>
              {state.comments.map(item => <div className="workflow-inset" key={item.id}>
                <strong>{actor} · Admin</strong><p className="staff-caption">{formatDate(item.at, true)}</p><p className="workflow-note">{item.text}</p>
              </div>)}
              {actionable && <form className="workflow-stack" onSubmit={event => {
                event.preventDefault()
                if (comment.trim() && apply({ type: 'comment', note: comment.trim() })) setComment('')
              }}>
                <label className="staff-field">Add comment<textarea name="comment" autoComplete="off" placeholder="Write a comment"
                  value={comment} maxLength={noteLimit} onChange={event => setComment(event.target.value)} /></label>
                <div className="staff-evidence-row"><span className="staff-caption">{comment.length} / {noteLimit}</span>
                  <button className="staff-button staff-primary" type="submit" disabled={!comment.trim()}>Add comment</button></div>
                {!modal && error && <p role="alert" className="staff-danger-text">{error}</p>}
              </form>}
            </Panel>
          </aside>
        </div>
      </>}
      {modal === 'send' && actionable && <ActionDialog title="Send Oleander to the Verifier?" confirm="Send to Verifier" onClose={close}
        error={error} onConfirm={() => { if (apply({ type: 'send', checked: checked === checks.length })) close() }}>
        <p>The sample entry will move to Awaiting verifier.</p>
        <div className="staff-inline"><Stage stage="submitted" /><img src={transitionIcon} alt="" /><Stage stage="awaiting" /></div>
      </ActionDialog>}
      {modal === 'return' && actionable && <ActionDialog title="Return Oleander with notes" confirm="Return with notes" onClose={close}
        error={error} disabled={note.trim().length < reasonMinimum} onConfirm={() => { if (apply({ type: 'return', note: note.trim() })) close() }}>
        <p>The editor can review these sample notes before resubmission.</p>
        <label className="staff-field">Notes *<textarea name="return-note" autoComplete="off" data-initial-focus placeholder="Clarify which page supports the safety warning."
          value={note} onChange={event => setNote(event.target.value)} maxLength={noteLimit} required aria-describedby="return-minimum" /></label>
        <p id="return-minimum" className="staff-caption">At least {reasonMinimum} characters required.</p>
      </ActionDialog>}
    </>
  )
}
