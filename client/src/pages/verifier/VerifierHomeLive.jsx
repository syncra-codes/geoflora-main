// The Verifier's dashboard and queues against the API. VerifierWorkflow.jsx has the preview's version.
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Breadcrumb, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { Loading } from './verifierParts'
import { DECIDED } from './verifierText.js'
import { verification } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { when } from '../admin-workflow/reviewText.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'

const queuePath = '/verification/queue'
const review = row => `/verification/${row.type === 'record' ? 'record' : 'entry'}/${row.id}`

const loadDashboard = async () => {
  const [summary, next] = await Promise.all([
    verification.dashboard(),
    verification.queue({ view: 'catalog', sort: 'oldest', page: 1 }),
  ])
  return { ...summary, next: next.rows[0] }
}

function WaitingRow({ name, total, to }) {
  return <div className="verifier-row"><div><strong>{name} · {total}</strong>
    <p className="staff-caption">{total ? 'Waiting for your decision' : 'Nothing to review'}</p></div>
    <div className="staff-inline"><Badge tone={total ? 'info' : 'success'}>{total ? 'Needs review' : 'Up to date'}</Badge>
      <Link className="staff-button" to={to}>Open</Link></div></div>
}

export function VerifierDashboardLive() {
  const { data, error, reload } = useLoad(loadDashboard)
  if (!data) return <Loading what="The dashboard" error={error} reload={reload} />

  return (
    <>
      <Breadcrumb area="Verifier" to="/verification" current="Dashboard" />
      <section className="staff-panel workflow-panel">
        <PageTitle title="Dashboard" description="Your Verifier workspace" />
        <div className="staff-button-row">
          {data.next && <Link className="staff-button staff-primary" to={review(data.next)}>Review next entry</Link>}
          <Link className="staff-button" to={queuePath}>Open review queue</Link>
        </div>
      </section>
      <Panel title="Waiting for review">
        <WaitingRow name="Catalog entries" total={data.pending.catalog} to={queuePath} />
        <WaitingRow name="Map records" total={data.pending.gis} to={`${queuePath}/gis`} />
        <WaitingRow name="Sightings" total={data.pending.sightings} to="/verification/sightings" />
      </Panel>
      <Panel title="Your recent decisions">
        {data.recent.length === 0 && <p>No decisions yet.</p>}
        {data.recent.map(row => <div className="verifier-admin-comment" key={row.id}>
          <strong>{row.item}</strong><p className="staff-caption">{row.type} · {DECIDED[row.decision] ?? row.decision} · {when(row.at)}</p>
        </div>)}
        <div><Link className="staff-button" to={`${queuePath}/admin`}>Open items with Admin</Link></div>
      </Panel>
    </>
  )
}

const views = { catalog: ['Catalog', ''], gis: ['GIS', '/gis'], admin: ['With Admin', '/admin'] }
const sorts = [['oldest', 'Oldest submitted'], ['newest', 'Newest submitted'], ['plant', 'Plant A–Z']]
const sources = ['GBIF', 'iNaturalist', 'Excel', 'Manual', 'Sighting']
const defaults = { q: '', toxic: false, sourceType: '', sort: 'oldest' }

export function VerifierQueueLive() {
  const { view } = useParams()
  return <Queue key={view ?? 'catalog'} view={Object.hasOwn(views, view ?? '') ? view : 'catalog'} />
}

function Queue({ view }) {
  const [filters, setFilters] = useState(defaults)
  const debouncedQ = useDebouncedValue(filters.q)
  const [page, setPage] = useState(1)
  const load = useCallback(async () => {
    const [list, summary] = await Promise.all([
      verification.queue({
        view, q: debouncedQ, sourceType: filters.sourceType, sort: filters.sort,
        toxic: filters.toxic || undefined, page,
      }),
      verification.dashboard(),
    ])
    return { ...list, pending: summary.pending }
  }, [view, debouncedQ, filters.sourceType, filters.sort, filters.toxic, page])
  const { data, error, reload } = useLoad(load)
  const rows = data?.rows ?? []
  const filtered = Boolean(filters.q.trim() || filters.toxic || filters.sourceType)
  const change = next => { setFilters(before => ({ ...before, ...next })); setPage(1) }
  const count = tab => data && tab !== 'admin' ? ` (${data.pending[tab]})` : ''

  return (
    <>
      <Breadcrumb area="Review Queue" to={queuePath} current={views[view][0]} />
      <PageTitle title={view === 'admin' ? 'With Admin' : `Review Queue · ${views[view][0]}`}
        description={view === 'admin' ? 'What you returned, until it comes back.' : 'Your decisions do not publish anything.'} />
      <nav className="staff-segment workflow-tabs" aria-label="Review categories">
        {Object.entries(views).map(([key, [label, path]]) => <Link key={key} aria-current={view === key ? 'page' : undefined}
          to={queuePath + path}>{label}{count(key)}</Link>)}
      </nav>
      <section className="staff-panel workflow-panel" aria-label="Verifier review entries">
        <div className="workflow-filter-area">
          <h2 className="staff-panel-title">Search and filter</h2>
          <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
            <label className="staff-field">Search<input type="search" name="queue-search" autoComplete="off" maxLength={200}
              placeholder={view === 'gis' ? 'Plant or named place' : 'Plant name'} value={filters.q}
              onChange={event => change({ q: event.target.value })} /></label>
            {view !== 'gis' && <button type="button" className="staff-button" aria-pressed={filters.toxic}
              onClick={() => change({ toxic: !filters.toxic })}>Toxic: {filters.toxic ? 'Yes' : 'All'}</button>}
            {view === 'gis' && <label className="staff-field">Source<select name="queue-source" value={filters.sourceType}
              onChange={event => change({ sourceType: event.target.value })}>
              <option value="">All sources</option>
              {sources.map(source => <option key={source} value={source}>{source}</option>)}
            </select></label>}
            <label className="staff-field">Sort by<select name="queue-sort" value={filters.sort} onChange={event => change({ sort: event.target.value })}>
              {sorts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <button type="button" className="staff-button staff-subtle workflow-clear-filters"
              disabled={!filtered && filters.sort === 'oldest'} onClick={() => change(defaults)}>Clear filters</button>
          </div>
        </div>
        {error ? <div className="verifier-empty"><strong role="alert">The queue could not load</strong><p>{errorText(error)}</p>
          <button type="button" className="staff-button staff-primary" onClick={reload}>Try again</button></div>
          : !data ? <p role="status">Loading the queue…</p>
            : rows.length === 0 ? <div className="verifier-empty"><strong>{filtered ? 'No matching records' : view === 'admin' ? 'Nothing is with the Admin' : 'No records to review'}</strong>
              <p>{filtered ? 'Change or clear the filters.' : 'New work appears here.'}</p></div>
              : rows.map(row => <div className="verifier-row" key={row.id}>
                <div><strong>{row.name}{row.scientific && ` · ${row.scientific}`}</strong>
                  <p className="staff-caption">{[row.place, row.sourceType, `Submitted ${row.submitted}`, `Waiting ${row.waiting.toLowerCase()}`].filter(Boolean).join(' · ')}</p></div>
                <div className="staff-inline">{row.toxic && <Badge tone="danger">Toxic</Badge>}
                  <Badge tone={view === 'admin' ? 'warning' : 'info'}>{view === 'admin' ? 'With Admin' : 'Awaiting verifier'}</Badge>
                  <Link className="staff-button" to={review(row)} aria-label={`Review ${row.name}`}>Review</Link></div>
              </div>)}
        <div className="staff-evidence-row workflow-page-count">
          <p className="staff-caption" role="status">{data ? `Showing ${rows.length} of ${data.total}` : ''}</p>
          <div className="staff-inline">
            <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <b aria-label={`Page ${page}`}>{page}</b>
            <button type="button" className="staff-button" disabled={!data || page * 20 >= data.total} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </section>
    </>
  )
}
