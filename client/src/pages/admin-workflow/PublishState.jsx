import { ContentsSummary, Panel } from './workflowUi'
import './publishState.css'

const states = {
  loading: ['Loading approved changes…', 'Retrieving the current workspace data. Your filters are preserved.'],
  empty: ['No approved changes to publish', 'Only changes that have passed Admin and Verifier checks appear here. The live version stays unchanged.', 'Refresh'],
  error: ['Approved changes could not load', 'Your records and saved decisions are unchanged. Retry the request or return to the dashboard.', 'Try again'],
  'no-results': ['No matching results', 'Try a different search or clear the current filters. Your records have not been removed.', 'Clear filters'],
}

export default function PublishState({ preview, onRecover }) {
  const [title, detail, action] = states[preview]
  return <>
    <div className="workflow-columns workflow-publish-columns">
      <section className="staff-panel workflow-panel publish-placeholder">
        <div role={preview === 'error' ? 'alert' : 'status'}>
          <h2 className="staff-panel-title">{title}</h2>
          <p>{detail}</p>
        </div>
        {action && <button className="staff-button staff-primary" onClick={onRecover}>{action}</button>}
      </section>
      <Panel title="New version">
        <label className="staff-field">Version number *
          <input disabled value="—" />
        </label>
        <small>Available after approved changes are selected.</small>
        <label className="staff-field">Changelog *
          <textarea disabled rows={3} value="Select approved changes before preparing a release." />
        </label>
        <small>0 / 500 characters</small>
        <strong className="publish-summary-label">What the app will receive</strong>
        <ContentsSummary plant={false} />
        <div><button className="staff-button staff-primary" disabled>Publish version</button></div>
      </Panel>
    </div>
    <small className="staff-caption">Sample records and evidence for analyst review.</small>
  </>
}
