import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Breadcrumb, PageTitle, Panel } from './workflowUi'
import { readGisDecision, saveGisDecision } from './gisDecision'
import './gisReview.css'

const criteria = [
  'Record is complete and understandable', 'Every factual claim has a source',
  'Safety wording is visible where required', 'No blocking source problem remains',
]
const queue = '/admin/review?view=gis'

export default function GisReview() {
  const navigate = useNavigate()
  const [decision] = useState(readGisDecision)
  const [note, setNote] = useState(decision?.note ?? '')
  const [checks, setChecks] = useState([])
  const [error, setError] = useState('')
  const pending = decision?.stage === 'submitted'
  const complete = checks.length === criteria.length

  function decide(stage) {
    if (!pending || (stage === 'awaiting' ? !complete : !note.trim())) return
    if (!saveGisDecision(stage, note.trim())) {
      setError('Unable to save the review. Reload to check the current decision.')
      return
    }
    navigate(stage === 'awaiting' ? '/admin/review/notification' : queue)
  }

  return <>
    <Breadcrumb area="Review Queue" to={queue} current="GIS" />
    <PageTitle title="GIS review · Oregano in Rizal" description="Check the record, source and locality before sending to a Verifier." />
    <div className="staff-inline">
      <Link className="staff-button" to={queue}>Back to GIS queue</Link>
      <Badge tone={decision?.stage === 'awaiting' ? 'info' : 'warning'}>
        {!decision ? 'Review unavailable' : pending ? 'Awaiting Admin review' : decision.stage === 'awaiting' ? 'Awaiting verifier' : 'Changes requested'}
      </Badge>
    </div>
    <div className="workflow-columns workflow-publish-columns gis-review">
      <section className="staff-panel workflow-panel">
        <h2>Oregano in Rizal</h2>
        <div><strong>Plant</strong><p>Oregano · Coleus amboinicus</p></div>
        <div className="staff-fields staff-fields-two">
          <div><strong>Province</strong><p>Rizal · Luzon</p></div>
          <div><strong>Named place</strong><p>Antipolo · sample</p></div>
        </div>
        <div><strong>Observation year / confidence</strong><p>2024 · Source-backed named locality · illustrative</p></div>
        <div className="workflow-inset"><strong>Source citation</strong><p>GBIF dataset example · Source record and locality wording must be checked before handoff. Evidence shown here is illustrative.</p></div>
        <div><strong>Possible duplicate</strong><p>Compare with existing approved named-location records before sending for verification.</p></div>
        <div className="workflow-inset"><strong>Distribution privacy</strong><p>No precise GPS coordinates are stored or displayed. Approved records contribute to province-level shading.</p></div>
        <p>Published only through an approved release. Verifier approval does not publish this record.</p>
      </section>
      <Panel title={pending ? 'Before you send' : 'Review status'}>
        {pending && <>
          <p>Complete all four checks to enable the handoff.</p>
          {criteria.map(label => <label key={label} className="gis-check">
            <input type="checkbox" checked={checks.includes(label)} onChange={event =>
              setChecks(event.target.checked ? [...checks, label] : checks.filter(value => value !== label))} />
            {label}
          </label>)}
        </>}
        {decision ? <label className="staff-field">Review note
          <input value={note} maxLength={500} readOnly={!pending} onChange={event => setNote(event.target.value)} />
        </label> : <p role="alert">The stored review could not be read. Your data is unchanged.</p>}
        {error && <p role="alert">{error}</p>}
        {pending && <>
          <button className="staff-button staff-primary" disabled={!complete} onClick={() => decide('awaiting')}>
            {complete ? 'Approve and send to Verifier' : 'Complete all four checks'}
          </button>
          <button className="staff-button" disabled={!note.trim()} onClick={() => decide('changes')}>Return with notes</button>
        </>}
      </Panel>
    </div>
    <small className="staff-caption">Sample records and evidence for analyst review.</small>
  </>
}
