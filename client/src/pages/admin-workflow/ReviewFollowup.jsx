import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, Notice, PageTitle, Panel } from './workflowUi'
import './followup.css'

const queue = '/admin/review?view=gis'
const delivery = {
  queued: ['info', 'Queued', 'Your review is saved. Notification queued.'],
  sent: ['success', 'Sent', 'The assigned Verifier has been notified.'],
  failed: ['danger', 'Delivery failed', 'Review saved. Email could not be delivered.'],
}

export function Notification() {
  const [params, setParams] = useSearchParams()
  const preview = params.get('preview')
  const [tone, label, message] = Object.hasOwn(delivery, preview) ? delivery[preview] : delivery.queued
  const failed = preview === 'failed'
  useEffect(() => {
    if (tone !== 'info') return
    const timer = setTimeout(() => setParams({ preview: 'sent' }, { replace: true }), 1200)
    return () => clearTimeout(timer)
  }, [tone, setParams])

  return <>
    <Breadcrumb area="Review Queue" to={queue} current="Notification" />
    <PageTitle title="Review notification" description="Follow delivery of the notification for the assigned Verifier." />
    <section className="staff-panel workflow-panel">
      <div className="workflow-stack" role="status">
        <Badge tone={tone}>{label}</Badge>
        <h2>{message}</h2>
        <p>{failed ? 'Retry the notification without repeating the review decision. The record remains in the Verifier handoff.' :
          'The GIS record is awaiting verification. Email delivery does not publish the record.'}</p>
      </div>
      <div className="staff-fields staff-fields-two">
        <div><strong>Record</strong><p>Oregano · Rizal · Sample</p></div>
        <div className="delivery-recipient"><strong>Recipient</strong><p>Assigned Verifier · verifier@example.test</p></div>
      </div>
      <div className="staff-inline delivery-actions">
        <Link className="staff-button" to={queue}>Back to GIS queue</Link>
        {failed ? <button className="staff-button staff-primary" onClick={() => setParams({ preview: 'queued' }, { replace: true })}>Retry notification</button> :
          <Link className="staff-button staff-primary" to="/admin/publish">Open Publish</Link>}
      </div>
    </section>
    <small className="staff-caption">Sample records and evidence for analyst review.</small>
  </>
}

const sections = [
  ['details', 'Sighting details', [['Plant name (reported)', 'Oregano'], ['Likely species (sample match)', 'Coleus amboinicus'], ['Photo count', '1 photo · Illustrative value']]],
  ['submitter', 'Submitter note', [['Submitter note', 'Found growing wild near the barangay hall. Sample submitter note.'], ['Submitted by', 'Guest contributor (sample)']]],
  ['location', 'Location', [['Named place', 'Antipolo · Rizal (sample)']]],
  ['duplicate', 'Duplicate check', [['Similar named-location records', 'No matching GIS record found within 1 km.'], ['Distance to nearest record', '1.2 km (sample)']]],
  ['photo', 'Photo review', [['Image quality', 'Clear · Usable for GIS review']]],
  ['match', 'GIS match', [['Matched named locations', 'Antipolo · Rizal — nearest existing record 1.2 km away.']]],
  ['notes', 'Triage notes', [['Triage notes', 'First submission from this contributor. No prior history.']]],
]
const jumps = [['details', 'Sighting details'], ['submitter', 'Submitter note'], ['location', 'Location'],
  ['photo', 'Photo evidence'], ['duplicate', 'Duplicate check'], ['match', 'GIS match'], ['notes', 'Review Notes'], ['checks', 'Review checks']]
const criteria = ['Photo is usable', 'Location is plausible', 'Not a duplicate', 'Species match is reasonable']
const mapButton = <button className="staff-button" disabled title="Map unavailable in this preview">View on map</button>

function Comments() {
  const [comments, setComments] = useState([])
  const [draft, setDraft] = useState('')
  return <Panel title="Comments">
    <div className="workflow-inset">
      <strong>Maria Santos · Admin</strong><p>Dec 9 · 10:24 AM</p>
      <p>Please confirm this isn’t a duplicate of the Antipolo record from last week.</p>
    </div>
    <div aria-live="polite">{comments.map((text, index) =>
      <div key={index} className="workflow-inset"><strong>Harry · Admin</strong><p>{text}</p></div>)}</div>
    <label className="staff-field">Add comment
      <textarea rows={3} maxLength={500} placeholder="Write a comment" value={draft} onChange={event => setDraft(event.target.value)} />
    </label>
    <div className="staff-inline triage-between"><small>{draft.length} / 500</small>
      <button className="staff-button" disabled={!draft.trim()} onClick={() => {
        setComments([...comments, draft.trim()])
        setDraft('')
      }}>Add comment</button>
    </div>
  </Panel>
}

export function Triage() {
  const navigate = useNavigate()
  const [checks, setChecks] = useState(criteria)
  const [target, setTarget] = useState('details')
  const [reason, setReason] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [rejected, setRejected] = useState(false)
  const complete = checks.length === criteria.length

  return <>
    <Breadcrumb area="Review Queue" to={queue} current="Crowd sighting triage" />
    {!rejected && <div><Link to={queue}>← Review Queue</Link></div>}
    <PageTitle title="Oregano in Rizal" description="Coleus amboinicus · Crowd sighting · Sample record" action={!rejected && mapButton} />
    {rejected ? <>
      <div role="status"><Notice tone="warning" title="Sighting rejected">This crowd sighting was rejected during Admin triage and will not reach GIS review.</Notice></div>
      <Panel title="Review status" extra={<Badge tone="danger">Rejected</Badge>}>
        <div className="workflow-inset triage-text"><strong>Maria Santos · Admin</strong><p>Dec 10 · 10:30 AM</p><p>{reason.trim()}</p></div>
        <div>{mapButton}</div>
      </Panel>
      <div><Link className="staff-button" to={queue}>Back to Review Queue</Link></div>
    </> : <>
      <div className="staff-panel staff-inline triage-between triage-summary">
        <Badge tone="warning">Awaiting triage</Badge><small>Submitted Dec 9, 2026 · Guest contributor (sample)</small>
      </div>
      <Notice tone="info" title="Crowd sighting ready for triage">This scenario shows a guest-submitted sighting awaiting Admin triage before GIS review.</Notice>
      <nav className="staff-panel workflow-jumps" aria-label="On this page">
        <strong>On this page</strong>
        <div>{jumps.map(([id, label]) => <a key={id} href={'#' + id} aria-current={target === id ? 'location' : undefined}
          onClick={event => {
            event.preventDefault()
            setTarget(id)
            document.getElementById(id).querySelector('h2').focus()
            document.getElementById(id).scrollIntoView()
          }}>{label}</a>)}</div>
      </nav>
      <div className="workflow-columns workflow-review-columns triage-text">
        <div className="workflow-stack">
          {sections.map(([id, title, fields]) => <Panel id={id} key={id} title={title}
            extra={['photo', 'match'].includes(id) && <Badge tone="info">Updated</Badge>}>
            {fields.map(([label, value]) => <div className="workflow-read-field" key={label}><strong>{label}</strong><p>{value}</p></div>)}
            {id === 'photo' && <Notice tone="danger" title="Flag">Photo may show a different plant than reported — needs reviewer judgment.</Notice>}
          </Panel>)}
        </div>
        <div className="workflow-stack">
          <Panel id="checks" title="Admin review checks">
            <p>All required checks must pass before sending.</p>
            {criteria.map(label => <label className="triage-check" key={label}>
              <input type="checkbox" checked={checks.includes(label)} onChange={event =>
                setChecks(event.target.checked ? [...checks, label] : checks.filter(value => value !== label))} />{label}
            </label>)}
            <Badge tone={complete ? 'success' : 'warning'}>{checks.length} of 4 checked</Badge>
          </Panel>
          <Panel title="Decision">
            <div><button className="staff-button staff-primary" disabled={!complete} onClick={() => navigate('/admin/review/gis')}>Approve and send to GIS review</button></div>
            <div><button className="staff-button" onClick={() => setRejecting(true)}>Return with notes</button></div>
            <p>The GIS review decision is required before this sighting can reach Catalog.</p>
          </Panel>
          <Comments />
        </div>
      </div>
      {rejecting && <ActionDialog title="Reject this sighting?" onClose={() => setRejecting(false)}
        confirm="Reject sighting" disabled={reason.trim().length < 10} onConfirm={() => {
          setRejecting(false)
          setRejected(true)
          window.scrollTo(0, 0)
        }}>
        <p>The contributor will not be notified. This reason is kept with the sighting for other reviewers.</p>
        <label className="staff-field">Notes *
          <textarea rows={3} data-initial-focus required minLength={10} maxLength={500} aria-describedby="reason-help"
            value={reason} onChange={event => setReason(event.target.value)} />
        </label>
        <small id="reason-help">At least 10 characters required.</small>
      </ActionDialog>}
    </>}
  </>
}
