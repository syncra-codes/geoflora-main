// The Sightings tab of the Review Queue: what the app has sent, by stage.
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from './workflowUi'
import { triage } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { SIGHTING_STATUS } from '../../services/triage.service.js'
import { sightingTone } from './reviewText.js'
import { useLoad } from '../../utils/useLoad.js'

const pageSize = 10
const headings = ['Reported name', 'Province', 'Stage', 'Sent by', 'Action']

export default function SightingList() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('submitted')
  const [page, setPage] = useState(1)

  const load = useCallback(() => triage.list({ q, status, page }), [q, status, page])
  const { data, error, reload } = useLoad(load)
  const rows = data?.rows ?? []
  const message = error ? ['Sightings could not load', errorText(error)]
    : !data ? ['Loading sightings…', 'Retrieving the current workspace data.']
      : rows.length ? null
        : q.trim() ? ['No matching results', 'Try a different search.']
          : ['No sightings at this stage', 'Sightings sent from the app appear here.']

  return (
    <section className="staff-panel workflow-panel" aria-label="Sightings">
      <div className="workflow-filter-area">
        <h2 className="staff-panel-title">Search and filter</h2>
        <div className="workflow-filters" role="search">
          <label className="staff-field">Search<input type="search" name="sighting" autoComplete="off" maxLength={200}
            placeholder="Plant name" value={q} onChange={event => { setQ(event.target.value); setPage(1) }} /></label>
          <label className="staff-field">Stage<select name="sighting-stage" value={status}
            onChange={event => { setStatus(event.target.value); setPage(1) }}>
            <option value="">All stages</option>
            {Object.entries(SIGHTING_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
      </div>
      <table className="workflow-table">
        <caption className="staff-visually-hidden">Crowd sightings</caption>
        <thead><tr>{headings.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>
          {!message && rows.map(row => <tr key={row.id}>
            <th scope="row"><strong>{row.name}</strong><span className="staff-scientific">{row.matched || 'Not matched yet'}</span></th>
            <td data-label={headings[1]}>{row.province}</td>
            <td data-label="Stage"><Badge tone={sightingTone[row.status]}>{SIGHTING_STATUS[row.status]}</Badge></td>
            <td data-label={headings[3]}>{row.submitter} · {row.sent}</td>
            <td data-label="Action"><Link to={`/admin/review/sighting/${row.id}`} className="staff-button"
              aria-label={`Open ${row.name} sent by ${row.submitter}`}>Open</Link></td>
          </tr>)}
          {message && <tr className="queue-message"><td colSpan="5"><div className="queue-state">
            <h2 className="staff-panel-title" role={error ? 'alert' : 'status'}>{message[0]}</h2>
            <p>{message[1]}</p>
            {error && <button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button>}
          </div></td></tr>}
        </tbody>
      </table>
      <div className="staff-evidence-row workflow-page-count">
        <p className="staff-caption" role="status">{data ? `Showing ${rows.length} of ${data.total} ${data.total === 1 ? 'sighting' : 'sightings'}` : ''}</p>
        <div className="staff-inline">
          <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <b aria-label={`Page ${page}`}>{page}</b>
          <button type="button" className="staff-button" disabled={!data || page * pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>
    </section>
  )
}
