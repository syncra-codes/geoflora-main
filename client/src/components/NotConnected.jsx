// A screen the API version has not been built for yet. API mode never falls back to sample data.
import { Link } from 'react-router-dom'
import StaffShell from './StaffShell'
import '../pages/admin-workflow/workflow.css'

export default function NotConnected({ area, title, back }) {
  return (
    <StaffShell area={area}>
      <section className="staff-panel workflow-panel">
        <h1 className="staff-panel-title">{title}</h1>
        <p>This screen is not connected to the server yet.</p>
        <div><Link className="staff-button" to={back}>Back</Link></div>
      </section>
    </StaffShell>
  )
}
