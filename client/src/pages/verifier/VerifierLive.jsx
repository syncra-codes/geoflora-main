// The Verifier workspace against the API. VerifierWorkflow.jsx is the preview's version.
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { Panel } from '../admin-workflow/workflowUi'
import VerifierShell from './VerifierShell'
import { VerifierDashboardLive, VerifierQueueLive } from './VerifierHomeLive'
import VerifierEntryLive from './VerifierEntryLive'
import VerifierOutcomeLive from './VerifierOutcomeLive'
import VerifierRecordLive from './VerifierRecordLive'
import { VerifierCountsLive, VerifierSightingLive, VerifierSightingsLive } from './VerifierSightingsLive'
import '../admin-workflow/workflow.css'
import './verifier.css'

// API mode never falls back to sample data.
function NotYet({ title }) {
  return <Panel title={title}><p>This screen is not connected to the server yet.</p>
    <div><Link className="staff-button" to="/verification">Back to Dashboard</Link></div></Panel>
}

export default function VerifierLive() {
  return (
    <VerifierShell>
      <Routes>
        <Route index element={<VerifierDashboardLive />} />
        <Route path="queue" element={<VerifierQueueLive />} />
        <Route path="queue/:view" element={<VerifierQueueLive />} />
        <Route path="entry/:id" element={<VerifierEntryLive />} />
        <Route path="outcome/:kind/:id" element={<VerifierOutcomeLive />} />
        <Route path="record/:id/*" element={<VerifierRecordLive />} />
        <Route path="sightings" element={<VerifierSightingsLive />} />
        <Route path="sightings/review/:id" element={<VerifierSightingLive />} />
        <Route path="sightings/counts" element={<VerifierCountsLive />} />
        <Route path="sightings/counts/:plantId" element={<VerifierCountsLive />} />
        <Route path="names" element={<NotYet title="Names & Labels" />} />
        <Route path="reference/*" element={<NotYet title="Reference" />} />
        <Route path="history" element={<NotYet title="Review History" />} />
        <Route path="profile/*" element={<NotYet title="My profile" />} />
        <Route path="*" element={<Navigate to="/verification" replace />} />
      </Routes>
    </VerifierShell>
  )
}
