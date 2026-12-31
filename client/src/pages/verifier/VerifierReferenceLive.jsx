// What the Verifier can look up and never change.
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, PageTitle } from '../admin-workflow/workflowUi'
import EntrySections from './EntrySections'
import { Loading } from './verifierParts'
import { SECTIONS, verifierStage } from './verifierText.js'
import { verification } from '../../services/index.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'

const base = '/verification/reference'
const views = { plants: ['Plants', ''], locations: ['Locations', '/locations'], sources: ['Sources', '/sources'] }
const loaders = { plants: 'referencePlants', locations: 'locations', sources: 'referenceSources' }
const hints = { plants: 'Search plant names', locations: 'Plant or named place', sources: 'Title or author' }

function Usage({ source, onClose }) {
  const load = useCallback(() => verification.sourceUsage(source.id), [source.id])
  const { data, error, reload } = useLoad(load)
  return (
    <ActionDialog title="Source details" onClose={onClose} dismissLabel="Close" className="verifier-dialog">
      <p><strong>{source.title}</strong></p>
      <p className="staff-caption">{[source.author, source.year, source.type].filter(Boolean).join(' · ')}</p>
      {source.problem && <p className="staff-danger-text">{source.problem}</p>}
      {!data ? <Loading what="Where it is used" error={error} reload={reload} /> : <>
        {data.plants.length + data.records.length === 0 && <p>Nothing cites this source yet.</p>}
        {data.plants.map(plant => <p key={plant.id}>{plant.name}: {plant.sections.map(section => SECTIONS[section] ?? section).join(', ')}</p>)}
        {data.records.map(record => <p key={record.id}>Map record: {[record.plantName, record.provinceName].filter(Boolean).join(', ')}</p>)}
      </>}
    </ActionDialog>
  )
}

const rowsFor = {
  plants: row => <>
    <div><strong>{[row.name, row.scientific].filter(Boolean).join(' · ')}</strong>
      <p className="staff-caption">{row.toxic ? 'Toxic · ' : ''}{row.sources} {row.sources === 1 ? 'source' : 'sources'}</p></div>
    <div className="staff-inline"><Badge tone="info">{row.status}</Badge>
      <Link className="staff-button" to={`${base}/plant/${row.id}`} aria-label={`Open ${row.name}`}>Open plant</Link></div>
  </>,
  locations: row => <>
    <div><strong>{row.plant} · {row.place}</strong><p className="staff-caption">{[row.province, row.source].filter(Boolean).join(' · ')}</p></div>
    <Badge tone={verifierStage(row.status)[0]}>{verifierStage(row.status)[1]}</Badge>
  </>,
  sources: (row, open) => <>
    <div><strong>{row.title}</strong><p className="staff-caption">{[row.author, row.year, row.type, row.usage].filter(Boolean).join(' · ')}</p></div>
    <div className="staff-inline"><Badge tone={row.status === 'Problem found' ? 'warning' : 'info'}>{row.status}</Badge>
      <button type="button" className="staff-button" aria-label={`Open ${row.title}`} onClick={() => open(row)}>Open source</button></div>
  </>,
}

function List({ view }) {
  const [q, setQ] = useState('')
  const debouncedQ = useDebouncedValue(q)
  const [page, setPage] = useState(1)
  const [source, setSource] = useState(null)
  const load = useCallback(() => verification[loaders[view]]({ q: debouncedQ, page }), [view, debouncedQ, page])
  const { data, error, reload } = useLoad(load)
  const [title] = views[view]

  return (
    <>
      <Breadcrumb area="Verifier" to="/verification" current={`Reference · ${title}`} />
      <PageTitle title={`Reference · ${title}`} description="Read-only information for verification." />
      <nav className="staff-segment workflow-tabs" aria-label="Reference views">
        {Object.entries(views).map(([key, [label, path]]) => <Link key={key} aria-current={view === key ? 'page' : undefined}
          to={base + path}>{label}</Link>)}
      </nav>
      <section className="staff-panel workflow-panel" aria-label={title}>
        <div className="workflow-filter-area">
          <label className="staff-field">Search<input type="search" name="reference-search" autoComplete="off" maxLength={200}
            placeholder={hints[view]} value={q} onChange={event => { setQ(event.target.value); setPage(1) }} /></label>
        </div>
        {!data ? <Loading what={title} error={error} reload={reload} /> : <>
          {data.rows.length === 0 && <div className="verifier-empty"><strong>{q.trim() ? 'No matching records' : 'Nothing here yet'}</strong></div>}
          {data.rows.map(row => <div className="verifier-row" key={row.id}>{rowsFor[view](row, setSource)}</div>)}
        </>}
        <div className="staff-evidence-row workflow-page-count">
          <p className="staff-caption" role="status">{data ? `Showing ${data.rows.length} of ${data.total}` : ''}</p>
          <div className="staff-inline">
            <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <b aria-label={`Page ${page}`}>{page}</b>
            <button type="button" className="staff-button" disabled={!data || page * 20 >= data.total}
              onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </section>
      {source && <Usage source={source} onClose={() => setSource(null)} />}
    </>
  )
}

export function VerifierReferenceLive() {
  const { tab = 'plants' } = useParams()
  const view = Object.hasOwn(views, tab) ? tab : 'plants'
  return <List key={view} view={view} />
}

export function VerifierReferencePlantLive() {
  const { id } = useParams()
  const load = useCallback(() => verification.referencePlant(id), [id])
  const { data, error, reload } = useLoad(load)
  const entry = data?.id === id ? data : undefined

  return (
    <>
      <Breadcrumb area="Reference" to={base} current="Plant detail" />
      {!entry ? <Loading what="The plant" error={error} reload={reload} /> : <>
        <section className="staff-panel workflow-panel">
          <PageTitle title={entry.name} description={[entry.draft.scientific, 'Read only · Changes are made by the Admin'].filter(Boolean).join(' · ')} />
          <div className="staff-button-row"><Link className="staff-button" to={base}>Back to plants</Link>
            <Link className="staff-button" to={`${base}/locations`}>Locations</Link></div>
        </section>
        <div className="verifier-entry-content"><EntrySections entry={entry} /></div>
      </>}
    </>
  )
}
