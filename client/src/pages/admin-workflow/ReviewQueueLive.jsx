// The Review Queue against the API. Review.jsx has the preview's version.
import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { Badge, Breadcrumb, PageTitle } from './workflowUi'
import SightingList from './SightingList'
import NameListLive from './NameListLive'
import { names, reviews, triage } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { STATUS } from '../../services/plants.service.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'
import './workflow.css'
import './ReviewQueue.css'

const pageSize = 10
const tones = {
  draft: 'neutral', in_admin_review: 'warning', changes_requested: 'warning', in_verifier_review: 'info',
  approved: 'success', published: 'success',
}
// What the server's queue holds.
const stages = ['in_admin_review', 'changes_requested', 'in_verifier_review', 'approved']
const sorts = [['oldest', 'Oldest submitted'], ['newest', 'Newest submitted'], ['plant', 'Plant A–Z']]
const defaults = { q: '', stage: '', sort: 'oldest' }

export function ReviewStage({ stage }) {
  return <Badge tone={tones[stage]}>{STATUS[stage]}</Badge>
}

const views = {
  catalog: ['Catalog', 'Check catalog entries before they go to a Verifier.'],
  gis: ['GIS', 'Named-location records waiting on a review step.'],
  sightings: ['Sightings', 'Photos sent from the app, to be sorted before a Verifier sees them.'],
  names: ['Names', 'Verifier decisions on unknown plant names, waiting to be applied to a catalog entry.'],
}

// What waits on the Admin in each tab.
const loadCounts = async () => {
  const lists = await Promise.all([
    reviews.queue({ view: 'catalog', sort: 'oldest', page: 1 }),
    reviews.queue({ view: 'gis', sort: 'oldest', page: 1 }),
    triage.list({ status: 'submitted', page: 1 }),
    names.list({ applied: false, page: 1 }),
  ])
  return { catalog: lists[0].total, gis: lists[1].total, sightings: lists[2].total, names: lists[3].total }
}

export default function ReviewQueueLive() {
  const [params, setParams] = useSearchParams()
  const view = Object.hasOwn(views, params.get('view')) ? params.get('view') : 'catalog'
  const { data: counts, reload: reloadCounts } = useLoad(loadCounts)

  return (
    <StaffShell area="Review Queue">
      <Breadcrumb area="Review Queue" to="/admin/review" current={views[view][0]} />
      <PageTitle title="Review Queue" description={views[view][1]}
        action={<Link to="/admin/review/notification" className="staff-button">Email delivery</Link>} />
      <div className="staff-segment workflow-tabs" role="group" aria-label="Review categories">
        {Object.entries(views).map(([key, [label]]) => <button key={key} type="button" aria-pressed={view === key}
          onClick={() => setParams(key === 'catalog' ? {} : { view: key })}>{label}{counts ? ` (${counts[key]})` : ''}</button>)}
      </div>
      {view === 'sightings' ? <SightingList />
        : view === 'names' ? <NameListLive onChanged={reloadCounts} />
          : <EntryList key={view} view={view} />}
    </StaffShell>
  )
}

function EntryList({ view }) {
  const gis = view === 'gis'
  const [filters, setFilters] = useState(defaults)
  const debouncedQ = useDebouncedValue(filters.q)
  const [page, setPage] = useState(1)

  const load = useCallback(
    () => reviews.queue({ view, q: debouncedQ, stage: filters.stage, sort: filters.sort, page }),
    [view, debouncedQ, filters.stage, filters.sort, page],
  )
  const { data: current, error, reload } = useLoad(load)
  const rows = current?.rows ?? []
  const filtered = Boolean(filters.q.trim() || filters.stage)

  function change(next) {
    setFilters(before => ({ ...before, ...next }))
    setPage(1)
  }
  const headings = gis ? ['Plant / record', 'Named location', 'Stage', 'Source / submitted', 'Action']
    : ['Plant', 'Submitted on', 'Stage', 'Waiting', 'Action']
  const message = error ? ['Review records could not load', errorText(error)]
    : !current ? ['Loading review records…', 'Retrieving the current workspace data.']
      : rows.length ? null
        : filtered ? ['No matching results', 'Try a different search or clear the current filters.']
          : ['Nothing waiting for review', 'Submitted entries appear here when they are ready for Admin review.']

  return (
      <section className="staff-panel workflow-panel" aria-label="Review entries">
        <div className="workflow-filter-area">
          <h2 className="staff-panel-title">Search and filter</h2>
          <div className="workflow-filters" role="search">
            <label className="staff-field">Search<input type="search" name="plant" autoComplete="off" maxLength={200}
              placeholder={gis ? 'Plant or named place' : 'All plants'} value={filters.q} onChange={event => change({ q: event.target.value })} /></label>
            <label className="staff-field">Stage<select name="stage" value={filters.stage} onChange={event => change({ stage: event.target.value })}>
              <option value="">All stages</option>
              {stages.map(stage => <option key={stage} value={stage}>{STATUS[stage]}</option>)}
            </select></label>
            <label className="staff-field">Sort by<select name="sort" value={filters.sort} onChange={event => change({ sort: event.target.value })}>
              {sorts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <button type="button" className="staff-button staff-subtle workflow-clear-filters" onClick={() => change(defaults)}
              disabled={!filtered && filters.sort === 'oldest'}>Clear filters</button>
          </div>
        </div>
        <table className="workflow-table">
          <caption className="staff-visually-hidden">{gis ? 'GIS review records' : 'Catalog review entries'}</caption>
          <thead><tr>{headings.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>
            {!message && rows.map(row => <tr key={row.id}>
              <th scope="row"><strong>{row.name}</strong><span className="staff-scientific">{row.scientific}</span></th>
              <td data-label={headings[1]}>{gis ? row.place || '—' : row.submitted}</td>
              <td data-label="Stage"><ReviewStage stage={row.stage} /></td>
              <td data-label={headings[3]}>{gis ? [row.sourceType, row.submitted].filter(Boolean).join(' · ') : row.waiting}</td>
              <td data-label="Action"><Link to={`/admin/review/${gis ? 'record' : 'plant'}/${row.id}`} className="staff-button"
                aria-label={`Open ${row.name}`}>Open</Link></td>
            </tr>)}
            {message && <tr className="queue-message"><td colSpan="5"><div className="queue-state">
              <h2 className="staff-panel-title" role={error ? 'alert' : 'status'}>{message[0]}</h2>
              <p>{message[1]}</p>
              {error && <button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button>}
            </div></td></tr>}
          </tbody>
        </table>
        <div className="staff-evidence-row workflow-page-count">
          <p className="staff-caption" role="status">{current ? `Showing ${rows.length} of ${current.total} ${current.total === 1 ? 'record' : 'records'}` : ''}</p>
          <div className="staff-inline">
            <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <b aria-label={`Page ${page}`}>{page}</b>
            <button type="button" className="staff-button" disabled={!current || page * pageSize >= current.total} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </section>
  )
}
