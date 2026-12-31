import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, Evidence, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import LeaveGuard from './LeaveGuard'
import VerifierShell from './VerifierShell'
import { VerifierCredentialChange, VerifierProfileView } from './VerifierProfile'
import { catalogRows, entryChecks, entrySections, gisRows, recordChecks } from './verifierData'
import VerifierNames from './VerifierNames'
import VerifierReference, { PlantDetail } from './VerifierReference'
import VerifierReviewHistory from './VerifierReviewHistory'
import VerifierSightings from './VerifierSightings'
import '../admin-workflow/workflow.css'
import './verifier.css'

const storageKey = 'geoflora:b1-verifier-preview:v1'
const dateFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' })
const initialState = { checks: {}, comments: {}, decisions: {} }
const queuePath = '/verification/queue'

function readState() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey))
    if (value && value.checks && value.comments && value.decisions) return value
  } catch { /* A sample preview may start fresh when storage is unavailable. */ }
  return initialState
}

function AppBar({ title, back = queuePath }) {
  return <Breadcrumb area={back === queuePath ? 'Review Queue' : 'Dashboard'} to={back} current={title} />
}

function Intro({ title, description, children }) {
  return <PageTitle title={title} description={description} action={children} />
}

function ReviewRow({ row, to, status = 'Awaiting verifier' }) {
  return <div className="verifier-row"><div><strong>{row.name}{row.scientific && ` · ${row.scientific}`}</strong>
    <p className="staff-caption">{row.detail}</p></div><div className="staff-inline"><Badge tone="info">{status}</Badge>
      <Link className="staff-button" to={to}>Review</Link></div></div>
}

function Dashboard({ state }) {
  const waiting = catalogRows.filter(row => !state.decisions['entry:' + row.id])
  const locations = gisRows.filter(row => !state.decisions['record:' + row.id])
  const recent = Object.entries(state.decisions).sort((a, b) => b[1].at.localeCompare(a[1].at))[0]
  const subject = recent && [...catalogRows, ...gisRows].find(row => recent[0].endsWith(':' + row.id))
  return <>
    <Breadcrumb area="Verifier" to="/verification" current="Dashboard" />
    <section className="staff-panel workflow-panel">
      <Intro title="Dashboard" description="Your Verifier workspace · All counts and records are illustrative" />
      <div className="staff-button-row">
        {waiting.length > 0 && <Link className="staff-button staff-primary" to={'/verification/entry/' + waiting[0].id}>Review next entry</Link>}
        <Link className="staff-button" to={queuePath}>Open review queue</Link>
      </div>
    </section>
    <Panel title="Waiting for review">
      <ReviewRow row={{ name: 'Catalog entries · ' + waiting.length, detail: waiting.length ? 'Oldest waiting · 7 days' : 'Nothing to review' }}
        to={queuePath} status={waiting.length ? 'Needs review' : 'Up to date'} />
      <ReviewRow row={{ name: 'GIS records · ' + locations.length, detail: 'Named locations and linked evidence' }}
        to={queuePath + '/gis'} status={locations.length ? 'Needs review' : 'Up to date'} />
    </Panel>
    <Panel title="Needs attention">
      {waiting.slice(0, 2).map(row => <ReviewRow key={row.id} row={row.id === 'oleander'
        ? { name: 'Oleander', detail: 'Resubmitted · Safety citation added' }
        : row.id === 'pandan' ? { name: 'Pandan', detail: 'First review · Source checks pending' } : row}
        to={'/verification/entry/' + row.id} />)}
      {!waiting.length && <p>Nothing to review</p>}
    </Panel>
    <Panel title="Recent decisions">
      <p>{subject ? subject.name + ' · ' + recent[1].label : 'Oregano approved · Ready for Admin publication. Review history and detail belong to B3.'}</p>
      <div><Link className="staff-button" to={queuePath + '/admin'}>Open items with Admin</Link></div>
    </Panel>
  </>
}

function Queue({ state }) {
  const { view = 'catalog' } = useParams()
  return <FilteredQueue key={view} view={view} state={state} />
}

function FilteredQueue({ view, state }) {
  const [toxic, setToxic] = useState(false)
  const catalog = catalogRows.filter(row => !state.decisions['entry:' + row.id])
  const locations = gisRows.filter(row => !state.decisions['record:' + row.id])
  const [search, setSearch] = useState('')
  const [source, setSource] = useState('all')
  const rows = view === 'gis' ? locations : catalog
  const shown = rows.filter(row => `${row.name} ${row.scientific} ${row.detail}`.toLowerCase().includes(search.trim().toLowerCase())
    && (!toxic || row.toxic)
    && (view !== 'gis' || source === 'all' || row.detail.toLowerCase().includes(source)))
  const adminRows = [...catalogRows, ...gisRows].filter(row => state.decisions[`${gisRows.includes(row) ? 'record' : 'entry'}:${row.id}`])
  const adminShown = adminRows.filter(row => `${row.name} ${row.scientific} ${row.detail}`.toLowerCase().includes(search.trim().toLowerCase()) && (!toxic || row.toxic))
  const displayed = view === 'admin' ? adminShown : shown
  return <><AppBar title={view === 'gis' ? 'GIS' : view === 'admin' ? 'With Admin' : 'Catalog'} />
    <Intro title={view === 'admin' ? 'With Admin' : 'Review Queue · ' + (view === 'gis' ? 'GIS' : 'Catalog')} description="Illustrative records · Verifier decisions do not publish" />
    <nav className="staff-segment workflow-tabs" aria-label="Review categories"><Link aria-current={view === 'catalog' ? 'page' : undefined} to={queuePath}>Catalog ({catalog.length})</Link>
      <Link aria-current={view === 'gis' ? 'page' : undefined} to={`${queuePath}/gis`}>GIS ({locations.length})</Link>
      <Link aria-current={view === 'admin' ? 'page' : undefined} to={`${queuePath}/admin`}>{view === 'admin' ? 'Your queue' : 'With Admin'}</Link></nav>
    <section className="staff-panel workflow-panel" aria-label="Verifier review entries">
      <div className="workflow-filter-area"><h2 className="staff-panel-title">Search and filter</h2>
        <div className="staff-button-row" style={{ alignItems: 'end' }} role="search"><label className="staff-field">Search
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={view === 'gis' ? 'Plant or named place' : 'English, Tagalog or scientific name'} /></label>
          {view !== 'gis' && <button type="button" className="staff-button" aria-pressed={toxic} onClick={() => setToxic(!toxic)}>Toxic: {toxic ? 'Yes' : 'All'}</button>}
          {view === 'gis' && <label className="staff-field">Source<select value={source} onChange={event => setSource(event.target.value)}>
            <option value="all">All sources</option><option value="gbif">GBIF results</option><option value="inaturalist">iNaturalist results</option></select></label>}
          <button type="button" className="staff-button staff-subtle workflow-clear-filters" disabled={!toxic && !search && (view !== 'gis' || source === 'all')}
            onClick={() => { setToxic(false); setSearch(''); setSource('all') }}>Clear filters</button></div></div>
      <h2 className="staff-panel-title">{view === 'admin' ? 'Entries returned to Admin' : 'Waiting for verification'}</h2>
      {displayed.length ? displayed.map(row => {
        const kind = gisRows.includes(row) ? 'record' : 'entry'
        const decision = state.decisions[`${kind}:${row.id}`]
        const rowView = view === 'admin' ? { ...row, detail: 'Sent to Admin · Awaiting action' } : row
        return <ReviewRow key={`${kind}:${row.id}`} row={rowView} to={`/verification/${kind}/${row.id}`}
          status={decision ? decision.label : 'Awaiting verifier'} />
      }) : <div className="verifier-empty"><strong>{search || toxic || (view === 'gis' && source !== 'all') ? 'No matching records' : view === 'admin' ? 'No items with Admin yet' : 'No records to review'}</strong>
        <p>Adjust the filters or return to the full review queue.</p></div>}
      <div className="staff-evidence-row workflow-page-count"><p className="staff-caption" role="status">Showing {displayed.length} sample {displayed.length === 1 ? 'record' : 'records'} · 20 per page</p>
        {displayed.length > 0 && <div className="staff-inline"><button className="staff-button" disabled>Previous</button><b aria-label="Page 1">1</b><button className="staff-button" disabled>Next</button></div>}</div>
    </section></>
}

function SourceButton({ onClick, page = '14' }) {
  return <button className="verifier-evidence" type="button" onClick={onClick}><Evidence>Sample et al. · 2025 · p. {page}</Evidence></button>
}

function Field({ label, children }) { return <div className="verifier-read-field"><strong>{label}</strong><p>{children}</p></div> }

function Checks({ locked, values, labels, onToggle }) {
  const count = values.filter(Boolean).length
  return <Panel title="Verifier review checks"><p>Complete every required check to enable approval.</p>
    {labels.map((label, index) => <label className="verifier-check" key={label}><input type="checkbox" disabled={locked} checked={values[index]}
      onChange={() => onToggle(index)} />{label}</label>)}
    <Badge tone="info">{count} of 4 checked</Badge></Panel>
}

function Comments({ locked, comments, onAdd, adminText, label = 'Comments' }) {
  const [text, setText] = useState('')
  const [added, setAdded] = useState('')
  return <Panel title={label}><LeaveGuard dirty={!locked && Boolean(text.trim())} onDiscard={() => setText('')} />
    <div className="verifier-admin-comment"><strong>Maria Santos · Admin</strong><p className="staff-caption">Dec 9 · 10:24 AM</p><p>{adminText}</p></div>
    {comments.map(comment => <div className="verifier-admin-comment" key={comment.id}><strong>Bruce · Verifier</strong>
      <p className="staff-caption">{dateFormat.format(new Date(comment.at))}</p><p>{comment.text}</p></div>)}
    {added && <ActionDialog title="Comment added" dismissLabel="Back to review" onClose={() => setAdded('')}>
      <strong>Bruce · Verifier</strong><p style={{ overflowWrap: 'anywhere' }}>{added}</p>
    </ActionDialog>}
    {!locked && <form onSubmit={event => { event.preventDefault(); if (text.trim()) { onAdd(text.trim()); setAdded(text.trim()); setText('') } }}>
      <label className="staff-field">Add comment<textarea value={text} maxLength={500} onChange={event => setText(event.target.value)} placeholder="Write a comment" /></label>
      <div className="verifier-comment-action"><span className="staff-caption">{text.length} / 500</span>
        <button className="staff-button" disabled={!text.trim()}>Add comment</button></div></form>}</Panel>
}

function Entry({ state, setState, openDialog }) {
  const { id } = useParams()
  const row = catalogRows.find(item => item.id === id)
  const key = `entry:${id}`
  if (!row) return <Navigate to={queuePath} replace />
  const checks = state.checks[key] ?? [true, true, false, false]
  const decision = state.decisions[key]
  const comments = state.comments[key] ?? []
  const source = () => openDialog({ type: 'source', kind: 'entry', id })
  const toggle = index => setState(old => ({ ...old, checks: { ...old.checks, [key]: checks.map((value, at) => at === index ? !value : value) } }))
  const addComment = text => setState(old => ({ ...old, comments: { ...old.comments, [key]: [...comments, { id: crypto.randomUUID(), text, at: new Date().toISOString() }] } }))
  return <><AppBar title="Entry review" /><section className="staff-panel workflow-panel"><Intro title={row.name} description={`${row.scientific || 'Sample botanical entry'} · Catalog entry · Sample record · Read-only`}>
      <div className="verifier-stage"><div className="staff-inline"><Badge tone={decision?.label === 'With Admin' ? 'warning' : decision ? 'success' : 'info'}>{decision?.label || 'Awaiting verifier'}</Badge>
        {row.toxic && <Badge tone="danger">Toxic plant</Badge>}</div><p className="staff-caption">Sent Dec 9, 2026 · Maria Santos · Admin (sample)</p></div></Intro></section>
    {decision?.label === 'With Admin' ? <Notice tone="info" title="Admin is editing this entry">Read-only while with Admin. Review decisions become available only after resubmission.</Notice> : id === 'oleander' && <Notice tone="info" title="Resubmitted for Verifier review">Read-only entry · Safety citation added since the previous review. All plant and source content is illustrative.</Notice>}
    <div className="verifier-entry-layout"><nav className="staff-panel verifier-sections" aria-label="Sections"><strong>Sections</strong>
      {entrySections.map(name => <a href={`#${name.toLowerCase().replaceAll(' ', '-')}`} key={name}>{name}</a>)}</nav>
      <div className="verifier-entry-content">
        <Panel id="safety" title="Safety" extra={row.toxic && <Badge tone="info">Changed</Badge>}>
          <Field label="Toxic flag">{row.toxic ? 'On · Whole plant' : 'Off'}</Field>
          {row.toxic && <Notice tone="danger" title="Toxic plant · Safety first">Do not eat or prepare. For education only.</Notice>}
          <p>{row.toxic ? 'Changed since last review: safety citation added (sample).' : 'No toxic warning required for this sample.'}</p><SourceButton onClick={source} page="21" /></Panel>
        <Panel id="basic-information" title="Basic Information"><Field label="English name">{row.name}</Field>
          <Field label="Tagalog name">Pending verified content · sample</Field><Field label="Scientific name">{row.scientific || 'Pending verified content'}</Field>
          <Field label="Plant parts shown in draft">Leaf · Illustrative value</Field><SourceButton onClick={source} /></Panel>
        <Panel id="overview" title="Overview"><Field label="Brief summary">Illustrative profile for review. {row.toxic && 'This entry includes a toxic-plant warning.'}</Field>
          <Field label="Habitat">Illustrative habitat text for the design walkthrough.</Field><SourceButton onClick={source} /></Panel>
        <Panel id="growing-and-care" title="Growing and Care"><Field label="Coverage">No care details submitted. This section is optional.</Field></Panel>
        <Panel id="reported-uses" title="Reported Uses"><Field label="Reported uses">No reported uses submitted.</Field>
          <Field label="Preparation notes">{row.toxic ? 'Unavailable for toxic plants.' : 'No preparation notes submitted.'}</Field></Panel>
        <Panel id="sources" title="Sources" extra={<Badge tone="info">Changed</Badge>}><Field label="Evidence linked to sections">
          Basic Information and Overview · p. 14. Safety · p. 21. All evidence is illustrative.</Field>
          <div className="staff-inline"><SourceButton onClick={source} /><SourceButton onClick={source} page="21" /></div></Panel>
        <Panel id="review-notes" title="Review Notes"><Field label="Resubmission">The sample source for the safety warning is attached for review.</Field></Panel>
      </div>
      <fieldset disabled={!!decision} style={{ border: 0, padding: 0, margin: 0 }} className="verifier-entry-actions"><div id="review-checks"><Checks values={checks} labels={entryChecks} onToggle={toggle} /></div>
        <Panel title="Decision"><div className="verifier-button-stack"><button type="button" className="staff-button staff-primary" disabled={!checks.every(Boolean) || !!decision}
          onClick={() => openDialog({ type: 'approve', kind: 'entry', id })}>Approve entry</button>
          <button type="button" className="staff-button" disabled={!!decision} onClick={() => openDialog({ type: 'changes', kind: 'entry', id })}>Request changes</button>
          <button type="button" className="staff-button workflow-destructive" disabled={!!decision} onClick={() => openDialog({ type: 'reject', kind: 'entry', id })}>Reject</button></div>
          <p className="staff-caption">{decision?.label === 'With Admin' ? 'Admin is editing this entry. Decisions are unavailable.' : decision ? 'Decision saved. This entry is read-only.' : checks.every(Boolean) ? 'All checks complete. Admin publishes approved entries.' : 'Complete all four checks to enable approval. Admin publishes approved entries.'}</p></Panel>
        <Comments key={key} comments={comments} onAdd={addComment} adminText="Please check the linked safety citation on the resubmitted entry." />
        <p className="staff-caption">Reviewed on: {decision?.at ? dateFormat.format(new Date(decision.at)) : '— · No decision saved'}</p></fieldset></div></>
}

function Record({ state, setState, openDialog }) {
  const { id } = useParams()
  const row = gisRows.find(item => item.id === id)
  if (!row) return <Navigate to={queuePath} replace />
  const key = `record:${id}`
  const checks = state.checks[key] ?? [true, true, false, false]
  const comments = state.comments[key] ?? []
  const decision = state.decisions[key]
  const toggle = index => setState(old => ({ ...old, checks: { ...old.checks, [key]: checks.map((value, at) => at === index ? !value : value) } }))
  const addComment = text => setState(old => ({ ...old, comments: { ...old.comments, [key]: [...comments, { id: crypto.randomUUID(), text, at: new Date().toISOString() }] } }))
  return <><AppBar title="Distribution record review" /><section className="staff-panel workflow-panel"><Intro title="Distribution record review" description={`${row.name.split(' · ')[0]} · Named location record · Read only · Sample evidence`} /></section>
    <div className="verifier-record-layout"><Panel title="Location evidence">
      <Field label="Plant">{row.name.split(' · ')[0]} · Illustrative record</Field><Field label="Province / named place">{id === 'rizal' ? 'Rizal · Brgy. Sample A · Luzon' : `${row.name.split(' · ')[1]} · Sample place · Luzon`}</Field>
      <Field label="Source type / year">{id === 'rizal' ? 'GBIF · 2023' : id === 'laguna' ? 'iNaturalist · 2022' : 'Sample locality record'}</Field><Field label="Confidence">{id === 'rizal' ? 'Medium' : 'Illustrative'} · Publication remains pending Admin</Field>
      <p>Exact coordinates are stored and published with approved records. Uploader identity stays hidden.</p>
      <SourceButton onClick={() => openDialog({ type: 'source', kind: 'record', id })} />
      <button className="staff-button" type="button" onClick={() => openDialog({ type: 'source', kind: 'record', id })}>Compare linked source</button></Panel>
      <div className="verifier-record-actions"><Checks locked={!!decision} values={checks} labels={recordChecks} onToggle={toggle} />
        <div className="staff-panel verifier-record-decision"><button type="button" className="staff-button staff-primary" disabled={!checks.every(Boolean) || !!decision}
          onClick={() => openDialog({ type: 'approve', kind: 'record', id })}>Approve record</button>
          <button type="button" className="staff-button" disabled={!!decision} onClick={() => openDialog({ type: 'flag', kind: 'record', id })}>Flag record</button>
          <Link className="staff-button staff-subtle" to={`/verification/record/${id}/duplicate`}>Possible duplicate</Link>
          <p>{decision ? 'Decision saved. This record is read-only.' : 'Admin publishes approved records.'}</p></div></div></div>
    <Comments key={key} locked={!!decision} comments={comments} onAdd={addComment} adminText="Please compare the GBIF evidence and the possible duplicate observation."
      label="Comments and review date" />
    <p className="staff-caption">Reviewed on: {decision ? dateFormat.format(new Date(decision.at)) : '— · No decision saved'}</p></>
}

function DuplicateRecord({ state, setState, openDialog }) {
  const { id } = useParams()
  const row = gisRows.find(item => item.id === id)
  if (!row) return <Navigate to={queuePath} replace />
  const key = `record:${id}`
  const checks = state.checks[key] ?? [true, true, false, false]
  const comments = state.comments[key] ?? []
  const decision = state.decisions[key]
  const toggle = index => setState(old => ({ ...old, checks: { ...old.checks, [key]: checks.map((value, at) => at === index ? !value : value) } }))
  const addComment = text => setState(old => ({ ...old, comments: { ...old.comments, [key]: [...comments, { id: crypto.randomUUID(), text, at: new Date().toISOString() }] } }))
  return <><AppBar title="Possible duplicate" /><section className="staff-panel workflow-panel">
      <Intro title="Possible duplicate" description={`${row.name.split(' · ')[0]} · Distribution record review · Sample evidence`} />
      <Notice tone="warning" title="Possible duplicate">Compare this named location record with the existing Oregano observation and its linked source before deciding. This example contains no real duplicate lookup.</Notice>
    </section>
    <div className="verifier-record-layout"><Panel title="Location evidence">
      <Field label="Plant">{row.name.split(' · ')[0]} · Illustrative record</Field><Field label="Province / named place">{id === 'rizal' ? 'Rizal · Brgy. Sample A · Luzon' : `${row.name.split(' · ')[1]} · Sample place · Luzon`}</Field>
      <Field label="Source type / year">{id === 'rizal' ? 'GBIF · 2023' : id === 'laguna' ? 'iNaturalist · 2022' : 'Sample locality record'}</Field><Field label="Confidence">{id === 'rizal' ? 'Medium' : 'Illustrative'} · Publication remains pending Admin</Field>
      <SourceButton onClick={() => openDialog({ type: 'source', kind: 'record', id })} />
      <button className="staff-button" type="button" onClick={() => openDialog({ type: 'source', kind: 'record', id })}>Compare linked source</button></Panel>
      <div className="verifier-record-actions"><Checks locked={!!decision} values={checks} labels={recordChecks} onToggle={toggle} />
        <div className="staff-panel verifier-record-decision"><button type="button" className="staff-button staff-primary" disabled={!checks.every(Boolean) || !!decision}
          onClick={() => openDialog({ type: 'approve', kind: 'record', id })}>Approve record</button>
          <button type="button" className="staff-button" disabled={!!decision} onClick={() => openDialog({ type: 'flag', kind: 'record', id })}>Flag record</button>
          <button type="button" className="staff-button staff-subtle" onClick={() => openDialog({ type: 'source', kind: 'record', id })}>Compare evidence</button>
          <p>{decision ? 'Decision saved. This record is read-only.' : 'Admin publishes approved records.'}</p></div></div></div>
    <Comments key={key} locked={!!decision} comments={comments} onAdd={addComment} adminText="Please compare the GBIF evidence and the possible duplicate observation."
      label="Comments and review date" />
    <p className="staff-caption">Reviewed on: {decision ? dateFormat.format(new Date(decision.at)) : '— · No decision saved'}</p></>
}

function Outcome({ state, undo, now }) {
  const { kind, id } = useParams()
  const decision = state.decisions[`${kind}:${id}`]
  if (!decision) return <><AppBar title="Decision recorded" /><Panel title="No saved decision"><p>The decision was undone or is no longer available.</p>
    <Link className="staff-button" to={queuePath}>Return to Review Queue</Link></Panel></>
  const seconds = Math.min(10, Math.max(0, Math.ceil((decision.undoUntil - now) / 1000)))
  const subject = (kind === 'entry' ? catalogRows : gisRows).find(row => row.id === id)
  return <><AppBar title="Decision recorded" /><Intro title={decision.label} description="Illustrative decision outcome · Bruce’s Verifier workflow" />
    <Panel title="Decision recorded">
      {decision.reason && <p style={{ overflowWrap: 'anywhere' }}>{decision.reason}</p>}
      <Badge tone={decision.type === 'approve' ? 'success' : 'warning'}>{decision.type === 'approve' ? 'Ready for Admin publication' : 'Returned to Admin'}</Badge>
      <p>{subject?.name} · {decision.type === 'approve' ? 'Admin must publish separately.' : 'Your reason has been returned to Admin.'}</p>
      <p>{seconds ? `Undo is available for ${seconds} seconds.` : 'The undo window has expired.'}</p>
      <div className="staff-button-row"><Link className="staff-button" to={`${queuePath}/admin`}>Done</Link>
        {seconds > 0 && <button type="button" className="staff-button" onClick={() => undo(kind, id)}>Undo · {seconds} seconds</button>}</div></Panel></>
}

function DialogContent({ dialog, reason, setReason, submit, close, attempted }) {
  if (!dialog) return null
  const isEntry = dialog.kind === 'entry'
  if (dialog.type === 'source') return <ActionDialog title="Linked source evidence" onClose={close} className="verifier-dialog" dismissLabel="Close">
    <p>Sample et al. · 2025 · Source preview for the illustrative design record</p>
    <Badge tone="warning">Illustrative citation · Not verified</Badge><p>p. 14 · Basic Information / Overview</p><p>p. 21 · Safety warning</p>
    <p>Citation, page and linked claim must be checked against the original source before approving a real entry. This design contains no real PDF evidence.</p></ActionDialog>
  const subject = (isEntry ? catalogRows : gisRows).find(row => row.id === dialog.id)
  const approval = dialog.type === 'approve'
  const tooShort = attempted && !approval && reason.trim().length < 10
  const title = approval ? `Approve this ${isEntry ? 'entry' : 'distribution record'}?` : dialog.type === 'reject' ? 'Reject entry?' : dialog.type === 'flag' ? 'Flag distribution record' : 'Request changes'
  const confirm = approval ? 'Approve and send to Admin' : dialog.type === 'reject' ? 'Reject entry' : 'Submit for Admin Review'
  return <ActionDialog title={title} onClose={close} onConfirm={submit} confirm={confirm} className="verifier-dialog"
    error={tooShort ? 'Enter at least 10 characters before submitting.' : ''} destructive={dialog.type === 'reject'}>
    {approval ? <><p>Four required checks are complete. Verification does not publish the content.</p>
      <Notice tone="info" title="Ready for Admin publication">The decision and review date will be recorded. Admin must complete publication separately.</Notice></>
      : <><p>{subject.name} · {isEntry ? 'Sample catalog entry' : 'Sample location'} · Returns to Admin</p>
        {dialog.type === 'reject' && <Notice tone="danger" title="Rejected by verifier">The Admin receives your reason with the returned entry. This does not delete the catalog entry.</Notice>}
        <label className="staff-field">{dialog.type === 'reject' ? 'Reason' : 'Comment'} *
          <textarea data-initial-focus aria-invalid={tooShort} value={reason} maxLength={500} onChange={event => setReason(event.target.value)} placeholder="Explain what the Admin should fix" /></label>
        <p className={tooShort ? 'staff-danger-text' : 'staff-caption'}>At least 10 characters · {reason.length} / 500</p></>}
  </ActionDialog>
}

function ReadOnlyEntry() {
  const [prompt, setPrompt] = useState(true)
  const [source, setSource] = useState(null)
  const navigate = useNavigate()
  const { id } = useParams()
  const data = readState()
  const state = { ...data, decisions: { ['entry:' + id]: { label: 'With Admin', at: null } } }
  return <>
    <Entry state={state} openDialog={setSource} setState={() => {}} />
    {prompt && <ActionDialog title="Read-only access" confirm="Read plant content" dismissLabel="Back to Dashboard"
      onClose={() => navigate('/verification')} onConfirm={() => setPrompt(false)}>
      <p>Save, submit, import, publication and decision controls are unavailable. Your navigation and reference access remain available.</p>
    </ActionDialog>}
    <DialogContent dialog={source} close={() => setSource(null)} />
  </>
}

const previewStates = {
  loading: ['Loading…', 'Fetching records and linked evidence. Review controls are unavailable while this view loads.', 'Loading…'],
  empty: ['Nothing to review', 'Nothing is waiting for you. Your next review will appear here.', 'Back to queue'],
  error: ['We could not load this view', 'Check your connection and try again. No review decision has been changed.', 'Try again'],
  'no-results': ['No results', 'No results match this search or filter. Clear the filters to see all records.', 'Clear all'],
  readonly: ['You can browse this content', 'Save, submit, import, publication and decision controls are unavailable. Your navigation and reference access remain available.', 'Read plant content'],
  saving: ['Saving in progress', 'Do not submit again. The action button is disabled while the save request completes.', 'Saving…'],
  'save-error': ['Please try again', 'Connection issue. Your decision was not saved. Retry with the same review context.', 'Return to review'],
}

function ReviewPreview({ title }) {
  const { search, pathname } = useLocation()
  const navigate = useNavigate()
  const mode = new URLSearchParams(search).get('preview')
  if (!['loading', 'empty', 'error', 'no-results'].includes(mode)) return null
  const [heading, message, action] = previewStates[mode]
  const close = () => navigate(pathname, { replace: true })
  return <ActionDialog className="verifier-dialog" title={mode === 'loading' ? 'Loading ' + title.toLowerCase() + '…' : heading}
    confirm={action} disabled={mode === 'loading'} dismissLabel="Close" onClose={close}
    onConfirm={() => mode === 'empty' ? navigate(queuePath, { replace: true }) : close()}>
    <p>{message}</p>
  </ActionDialog>
}

function PreviewState({ mode, pathname }) {
  if (mode === 'readonly') return <Routes>
    <Route path="entry/:id" element={<ReadOnlyEntry />} />
    <Route path="*" element={<Navigate replace to="/verification/entry/oleander?preview=readonly" />} />
  </Routes>
  const [heading, message, action] = previewStates[mode]
  const context = pathname.includes('/record/') ? 'Distribution record review' : pathname.includes('/entry/') ? 'Entry Review'
    : pathname.includes('/queue') ? 'Review Queue · Catalog' : 'Dashboard'
  const title = mode === 'readonly' ? 'Read-only access' : mode === 'saving' ? 'Saving decision…'
    : mode === 'save-error' ? 'Decision could not be saved' : context
  const description = mode === 'loading' ? 'Verifier workspace · Loading' : mode === 'error' ? 'Verifier workspace · Connection error'
    : mode === 'empty' ? 'Verifier workspace · No waiting items' : mode === 'no-results' ? 'Verifier workspace · No matching results'
      : mode === 'readonly' ? 'Your current permission does not allow Verifier decisions.'
        : `${context === 'Distribution record review' ? 'Record' : 'Entry'} decision retained · Your reason and review context are retained.`
  return <><AppBar title={title} /><Intro title={title} description={description} />
    <Panel title={heading}>{mode === 'saving' && <Notice tone="info" title="Do not submit again">The action button is disabled while the save request completes.</Notice>}
      {mode === 'save-error' && <Notice tone="danger" title="Connection issue">Your decision was not saved. Retry with the same review context.</Notice>}
      <p>{message}</p><div className="staff-button-row">{mode === 'loading' || mode === 'saving'
        ? <button className="staff-button" disabled>{action}</button>
        : <Link className="staff-button" to={mode === 'empty' ? queuePath : mode === 'readonly' ? '/verification/entry/oleander' : pathname}>{action}</Link>}</div>
    </Panel></>
}

export default function VerifierWorkflow() {
  const [state, setState] = useState(readState)
  const [dialog, setDialog] = useState(null)
  const [saveError, setSaveError] = useState(false)
  const [reason, setReason] = useState('')
  const [attempted, setAttempted] = useState(false)
  const [now, setNow] = useState(0)
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(state)) } catch { /* Keep the preview usable without storage. */ } }, [state])
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  const openDialog = value => { setReason(''); setAttempted(false); setDialog(value) }
  const close = () => { setSaveError(false); setDialog(null) }
  const submit = () => {
    if (!dialog) return
    if (dialog.type !== 'approve' && reason.trim().length < 10) {
      setAttempted(true)
      return
    }
    const label = { approve: dialog.kind === 'entry' ? 'Entry approved' : 'Record approved', changes: 'Changes requested', reject: 'Entry rejected', flag: 'Record flagged' }[dialog.type]
    const key = `${dialog.kind}:${dialog.id}`
    if (state.decisions[key] || (dialog.type === 'approve' && state.checks[key]?.filter(Boolean).length !== 4)) return
    const at = Date.now()
    const decision = { type: dialog.type, label, reason: reason.trim(), at: new Date(at).toISOString(), undoUntil: at + 10000 }
    const next = { ...state, decisions: { ...state.decisions, [key]: decision } }
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      setSaveError(true)
      return
    }
    setNow(at)
    setState(next)
    navigate(`/verification/outcome/${dialog.kind}/${dialog.id}`)
    close()
  }
  const undo = (kind, id) => {
    const key = `${kind}:${id}`
    if (!state.decisions[key] || state.decisions[key].undoUntil <= Date.now()) return
    setState(old => { const decisions = { ...old.decisions }; delete decisions[key]; return { ...old, decisions } })
    navigate(`/verification/${kind}/${id}`)
  }
  const preview = new URLSearchParams(search).get('preview')
  const context = pathname.includes('/record/') ? 'Distribution record review' : pathname.includes('/entry/') ? 'Entry Review'
    : pathname.includes('/queue') ? 'Review Queue · ' + (pathname.endsWith('/gis') ? 'GIS' : 'Catalog') : 'Dashboard'
  return <VerifierShell><ReviewPreview title={context} />{['saving', 'save-error', 'readonly'].includes(preview) ? <PreviewState mode={preview} pathname={pathname} /> : <Routes>
    <Route index element={<Dashboard state={state} />} />
    <Route path="queue" element={<Queue state={state} />} />
    <Route path="queue/:view" element={<Queue state={state} />} />
    <Route path="entry/:id" element={<Entry state={state} setState={setState} openDialog={openDialog} />} />
    <Route path="record/:id" element={<Record state={state} setState={setState} openDialog={openDialog} />} />
    <Route path="record/:id/duplicate" element={<DuplicateRecord state={state} setState={setState} openDialog={openDialog} />} />
    <Route path="outcome/:kind/:id" element={<Outcome state={state} undo={undo} now={now} />} />
    <Route path="profile" element={<VerifierProfileView />} />
    <Route path="profile/devices" element={<VerifierProfileView devicesView />} />
    <Route path="profile/credential-change" element={<VerifierCredentialChange />} />
    <Route path="names" element={<VerifierNames />} />
    <Route path="reference" element={<VerifierReference />} />
    <Route path="reference/:tab" element={<VerifierReference />} />
    <Route path="reference/plant/:id" element={<PlantDetail />} />
    <Route path="reference/plant/:id/:section" element={<PlantDetail />} />
    <Route path="history" element={<VerifierReviewHistory />} />
    <Route path="sightings" element={<VerifierSightings />} />
    <Route path="sightings/counts" element={<VerifierSightings view="counts" />} />
    <Route path="sightings/counts/:countId" element={<VerifierSightings view="counts" />} />
    <Route path="sightings/review/:id" element={<VerifierSightings />} />
    <Route path="*" element={<Navigate to="/verification" replace />} />
  </Routes>}{saveError ? <ActionDialog title="Decision could not be saved" confirm="Try again" onConfirm={submit}
    dismissLabel="Return to review" onClose={() => setSaveError(false)}>
    <Notice tone="danger" title="Connection issue">Your decision was not saved.</Notice>
    <p>Retry with the same review context.</p>
  </ActionDialog> : <DialogContent dialog={dialog} reason={reason} setReason={setReason} submit={submit} close={close} attempted={attempted} />}</VerifierShell>
}
