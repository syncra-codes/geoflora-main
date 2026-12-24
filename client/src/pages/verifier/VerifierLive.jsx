// The Verifier workspace against the API. VerifierWorkflow.jsx is the preview's version.
import { Navigate, Route, Routes } from 'react-router-dom'
import VerifierShell from './VerifierShell'
import { VerifierDashboardLive, VerifierQueueLive } from './VerifierHomeLive'
import VerifierEntryLive from './VerifierEntryLive'
import VerifierOutcomeLive from './VerifierOutcomeLive'
import VerifierRecordLive from './VerifierRecordLive'
import VerifierNamesLive from './VerifierNamesLive'
import { VerifierReferenceLive, VerifierReferencePlantLive } from './VerifierReferenceLive'
import VerifierHistoryLive from './VerifierHistoryLive'
import { VerifierCredentialLive, VerifierProfileLive } from './VerifierProfileLive'
import { VerifierCountsLive, VerifierSightingLive, VerifierSightingsLive } from './VerifierSightingsLive'
import '../admin-workflow/workflow.css'
import './verifier.css'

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
        <Route path="names" element={<VerifierNamesLive />} />
        <Route path="reference" element={<VerifierReferenceLive />} />
        <Route path="reference/:tab" element={<VerifierReferenceLive />} />
        <Route path="reference/plant/:id/*" element={<VerifierReferencePlantLive />} />
        <Route path="history" element={<VerifierHistoryLive />} />
        <Route path="profile" element={<VerifierProfileLive />} />
        <Route path="profile/devices" element={<VerifierProfileLive devicesView />} />
        <Route path="profile/credential-change" element={<VerifierCredentialLive />} />
        <Route path="*" element={<Navigate to="/verification" replace />} />
      </Routes>
    </VerifierShell>
  )
}
