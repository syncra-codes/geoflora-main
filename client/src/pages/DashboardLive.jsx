// The Admin's dashboard against the API. Dashboard.jsx is the preview's version.
import { Link } from 'react-router-dom'
import StaffShell from '../components/StaffShell'
import { Breadcrumb } from './admin-workflow/workflowUi'
import { Loading } from './verifier/verifierParts'
import { useAuth } from '../auth/useAuth.js'
import { accounts } from '../services/index.js'
import { when } from './admin-workflow/reviewText.js'
import { useLoad } from '../utils/useLoad.js'
import './dashboard.css'

const count = (total, word) => `${total} ${word}${total === 1 ? '' : 's'}`

function Overview({ data }) {
  const { plants, awaitingReview, attention, live } = data
  const waiting = awaitingReview.catalog + awaitingReview.gis + awaitingReview.sightings
  const tasks = [
    ['Changes requested', attention.changesRequested, `${count(attention.changesRequested, 'item')} came back with notes`, '/admin/review', 'Open Review Queue'],
    ['Reported sources', attention.reportedSources, `${count(attention.reportedSources, 'source')} with a reported problem`, '/admin/sources', 'Open Sources'],
    ['No location', attention.plantsWithoutLocation, `${count(attention.plantsWithoutLocation, 'plant')} without a map record`, '/admin/gis', 'Open GIS'],
    ['Ready to publish', data.approvedUnpublished, `${count(data.approvedUnpublished, 'approved change')} not yet published`, '/admin/publish', 'Open Publish'],
  ].filter(([, total]) => total > 0)

  return (
    <>
      <div className="dashboard-summary">
        <section className="staff-panel">
          <h2>Plant records</h2>
          <strong>{plants.total}</strong>
          <p>{plants.byStatus.published} published · {plants.byStatus.approved} approved · {plants.byStatus.in_admin_review + plants.byStatus.in_verifier_review} in review
            {' '}· {plants.byStatus.changes_requested} changes requested · {plants.byStatus.draft} drafts</p>
          <Link className="staff-button" to="/catalog">View plant records</Link>
        </section>
        <section className="staff-panel">
          <h2>Awaiting review</h2>
          <strong>{waiting}</strong>
          <p>{awaitingReview.catalog} catalog · {awaitingReview.gis} GIS · {awaitingReview.sightings} sightings</p>
          <Link className="staff-button" to="/admin/review">View awaiting review</Link>
        </section>
        <section className="staff-panel">
          <h2>Live catalog version</h2>
          <strong>{live ? `v${live.version}` : 'None'}</strong>
          <p>{live ? `Published ${when(live.publishedAt)} by ${live.publishedByName}` : 'Nothing is published yet.'}</p>
          <Link className="staff-button" to="/admin/publish/history">View version history</Link>
        </section>
      </div>
      <div className="dashboard-details">
        <section className="staff-panel dashboard-priorities">
          <h2>Needs your attention</h2>
          {tasks.length === 0 && <p>Nothing needs your attention.</p>}
          {tasks.map(([title, , detail, to, action]) => <div className="dashboard-task" key={title}>
            <div><strong>{title}</strong><p>{detail}</p></div>
            <Link className="staff-button" to={to}>{action}</Link>
          </div>)}
        </section>
        <div className="dashboard-updates">
          <section className="staff-panel">
            <h2>Recent activity</h2>
            {data.recentActivity.length === 0 && <p>No activity yet.</p>}
            {data.recentActivity.map(item => <p key={`${item.createdAt}${item.summary}`}>{item.summary} <small>{item.actorName} · {when(item.createdAt)}</small></p>)}
          </section>
        </div>
      </div>
    </>
  )
}

export default function DashboardLive() {
  const { user } = useAuth()
  const { data, error, reload } = useLoad(accounts.dashboard)
  return (
    <StaffShell area="Dashboard">
      <Breadcrumb area="Admin" to="/admin" current="Dashboard" />
      <header className="dashboard-welcome">
        <strong>ADMIN WORKSPACE</strong>
        <h1>Welcome, {user?.displayName}</h1>
        <p>The catalog, the reviews and the next publication.</p>
      </header>
      {!data ? <Loading what="The dashboard" error={error} reload={reload} /> : <Overview data={data} />}
    </StaffShell>
  )
}
