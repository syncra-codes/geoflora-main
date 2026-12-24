// Whether the account and review emails went out, and sending a failed one again.
import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { Badge, Breadcrumb, PageTitle } from './workflowUi'
import { when } from './reviewText.js'
import { useAuth } from '../../auth/useAuth.js'
import { notifications } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { useLoad } from '../../utils/useLoad.js'
import './workflow.css'

const pageSize = 10
const states = { queued: ['info', 'Queued'], sent: ['success', 'Sent'], failed: ['danger', 'Delivery failed'] }
const headings = ['Email', 'Recipient', 'Status', 'Written', 'Action']

export default function DeliveryLogLive() {
  const readOnly = useAuth().user?.accessLevel === 'read_only'
  const [params] = useSearchParams()
  const targetId = params.get('target') ?? ''
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(() => notifications.list({ status, targetId, page }), [status, targetId, page])
  const { data, error, reload } = useLoad(load)
  const rows = data?.rows ?? []
  const message = error ? ['The delivery log could not load', errorText(error)]
    : !data ? ['Loading emails…', 'Retrieving the current workspace data.']
      : rows.length ? null
        : ['No emails here', targetId ? 'Nothing has been written about this entry.' : 'Review and account emails appear here.']

  async function retry(row) {
    setBusy(row.id)
    setNotice('')
    try {
      const result = await notifications.retry(row.id)
      setNotice(result.status === 'sent' ? `Sent to ${row.recipient}.` : 'It could not be delivered. The review itself is saved.')
      reload()
    } catch (caught) {
      setNotice(errorText(caught))
    } finally {
      setBusy('')
    }
  }

  return (
    <StaffShell area="Review Queue">
      <Breadcrumb area="Review Queue" to="/admin/review" current="Email delivery" />
      <PageTitle title="Email delivery" description="Email delivery does not publish anything, and a failed email does not undo a review."
        action={targetId && <Link to="/admin/review/notification" className="staff-button">Show all emails</Link>} />
      {notice && <p role="status" className="staff-notice staff-neutral">{notice}</p>}
      <section className="staff-panel workflow-panel" aria-label="Emails">
        <div className="workflow-filter-area">
          <div className="workflow-filters">
            <label className="staff-field">Status<select name="email-status" value={status}
              onChange={event => { setStatus(event.target.value); setPage(1) }}>
              <option value="">All</option>
              {Object.entries(states).map(([value, [, label]]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
          </div>
        </div>
        <table className="workflow-table">
          <caption className="staff-visually-hidden">Emails, newest first</caption>
          <thead><tr>{headings.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>
            {!message && rows.map(row => <tr key={row.id}>
              <th scope="row"><strong>{row.subject}</strong>{row.problem && <div className="staff-caption">{row.problem}</div>}</th>
              <td data-label={headings[1]}>{row.recipient}</td>
              <td data-label="Status"><Badge tone={states[row.status][0]}>{states[row.status][1]}</Badge></td>
              <td data-label={headings[3]}>{when(row.createdAt)}</td>
              <td data-label="Action">{row.canRetry && !readOnly
                ? <button type="button" className="staff-button" disabled={Boolean(busy)} onClick={() => retry(row)}
                  aria-label={`Send again to ${row.recipient}`}>{busy === row.id ? 'Sending…' : 'Send again'}</button> : '—'}</td>
            </tr>)}
            {message && <tr className="queue-message"><td colSpan="5"><div className="queue-state">
              <h2 className="staff-panel-title" role={error ? 'alert' : 'status'}>{message[0]}</h2>
              <p>{message[1]}</p>
              {error && <button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button>}
            </div></td></tr>}
          </tbody>
        </table>
        <div className="staff-evidence-row workflow-page-count">
          <p className="staff-caption" role="status">{data ? `Showing ${rows.length} of ${data.total} ${data.total === 1 ? 'email' : 'emails'}` : ''}</p>
          <div className="staff-inline">
            <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <b aria-label={`Page ${page}`}>{page}</b>
            <button type="button" className="staff-button" disabled={!data || page * pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </section>
    </StaffShell>
  )
}
