import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StaffShell from '../components/StaffShell'
import { useStaffName } from '../auth/useAuth.js'
import { Badge, Breadcrumb } from './admin-workflow/workflowUi'
import { editorPath, historyPath, publishPath, reviewPath } from './admin-workflow/workflowState'
import './dashboard.css'

const priorities = [
  { title: 'Oleander', status: 'Changes requested', tone: 'danger', detail: 'Safety evidence needs review', action: 'Open plant', to: editorPath },
  { title: 'Catalog review', status: 'Waiting for you', tone: 'warning', detail: 'New and revised entries are waiting', action: 'Review entries', to: reviewPath },
  { title: 'Location gaps', status: 'No location', detail: '6 plants have no recorded location', action: 'Open GIS' },
]

const previews = {
  loading: ['Loading dashboard…', 'Retrieving the latest catalog, review and publication information.'],
  empty: ['No dashboard activity yet', 'Catalog, review and publication information will appear here as work begins.'],
  error: ['Dashboard could not load', 'Your saved records are unchanged. Try again to load the latest information.'],
  'no-results': ['No matching results', 'Try a different search or clear the current filters. Your records have not changed.'],
}

function DashboardContent() {
  const [params, setParams] = useSearchParams()
  const preview = params.get('preview')

  useEffect(() => {
    if (preview !== 'loading') return
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params)
      next.delete('preview')
      setParams(next, { replace: true })
    }, 800)
    return () => clearTimeout(timer)
  }, [preview, params, setParams])

  if (!Object.hasOwn(previews, preview)) return <DashboardOverview />

  const [title, detail] = previews[preview]
  function retry() {
    const next = new URLSearchParams(params)
    next.set('preview', 'loading')
    setParams(next, { replace: true })
  }

  return <section className="staff-panel dashboard-state" aria-labelledby="dashboard-state-title">
    <div role={preview === 'error' ? 'alert' : 'status'}>
      <h2 id="dashboard-state-title" className={preview === 'loading' ? 'staff-panel-title' : undefined}>{title}</h2>
      <p>{detail}</p>
    </div>
    {preview === 'loading' && <div className="dashboard-skeleton" aria-hidden="true"><span /><span /><span /></div>}
    {preview === 'error' && <button type="button" className="staff-button staff-primary" onClick={retry}>Try again</button>}
  </section>
}

export default function Dashboard() {
  const me = useStaffName({ name: 'Harry' })
  return <StaffShell area="Dashboard">
    <Breadcrumb area="Admin" to="/admin" current="Dashboard" />
    <header className="dashboard-welcome">
      <strong>ADMIN WORKSPACE</strong>
      <h1>Good morning, {me.name}</h1>
      <p>A clear view of the catalog, reviews and the next publication.</p>
    </header>
    <DashboardContent />
  </StaffShell>
}

function DashboardOverview() {
  return <>
    <div className="dashboard-summary">
      <section className="staff-panel">
        <h2>Plant records</h2>
        <strong>40</strong>
        <div className="dashboard-progress" aria-hidden="true"><span /><span /><span /><span /></div>
        <p>26 published · 8 in review · 3 changes requested · 3 drafts</p>
        <Link className="staff-button" to="/catalog">View plant records</Link>
      </section>
      <section className="staff-panel">
        <h2>Awaiting review</h2>
        <strong>7</strong>
        <p>4 catalog · 3 GIS</p>
        <p>Catalog queue opens first</p>
        <Link className="staff-button" to={reviewPath}>View awaiting review</Link>
      </section>
      <section className="staff-panel">
        <h2>Live catalog version</h2>
        <strong>v1.2.0</strong>
        <p>Published Nov 24 by Admin (sample)</p>
        <p>Review approved changes</p>
        <Link className="staff-button" to={historyPath}>View version history</Link>
      </section>
    </div>
    <div className="dashboard-details">
      <section className="staff-panel dashboard-priorities">
        <h2>Needs your attention</h2>
        {priorities.map(item => <div className="dashboard-task" key={item.title}>
          <div>
            <strong>{item.title}</strong>
            <div className="staff-inline"><Badge tone={item.tone}>{item.status}</Badge>{item.detail}</div>
          </div>
          {item.to ? <Link className="staff-button" to={item.to}>{item.action}</Link>
            : <button className="staff-button" disabled title="GIS is unavailable in this preview">{item.action}</button>}
        </div>)}
      </section>
      <div className="dashboard-updates">
        <section className="staff-panel">
          <h2>Recent activity</h2>
          <p>Verifier approved Oregano <small>Nov 27</small></p>
          <p>Catalog v1.2.0 published <small>Nov 24</small></p>
          <small>Illustrative activity for design review.</small>
        </section>
        <section className="staff-panel">
          <h2>Next release</h2>
          <p>Check verified changes before publication.</p>
          <Link className="staff-button" to={publishPath}>Open Publish</Link>
        </section>
      </div>
    </div>
  </>
}
