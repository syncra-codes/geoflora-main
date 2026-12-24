import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import RequireAccess from './auth/RequireAccess.jsx'
import SourcesLibrary from './pages/sources/SourcesLibrary'
import StaffAccess from './components/StaffAccess'
import Catalog from './pages/Catalog'
import AdminOversight from './pages/super-admin/AdminOversight.jsx'
import Dashboard from './pages/Dashboard'
import PlantEditor from './pages/plant-editor/PlantEditor.jsx'
import AdminWorkflow from './pages/admin-workflow/AdminWorkflow.jsx'
import AccountManagement from './pages/accounts/AccountManagement.jsx'
import AccountsLive from './pages/accounts/AccountsLive.jsx'
import DashboardLive from './pages/DashboardLive.jsx'
import VerifierWorkflow from './pages/verifier/VerifierWorkflow.jsx'
import VerifierLive from './pages/verifier/VerifierLive.jsx'
import SharedTexts from './pages/sources/SharedTexts'
import SourcesLibraryLive from './pages/sources/SourcesLibraryLive'
import SharedTextsLive from './pages/sources/SharedTextsLive'
import CatalogLive from './pages/CatalogLive'
import PlantEditorLive from './pages/plant-editor/PlantEditorLive.jsx'
import { PublishLive, VersionDetailsLive, VersionHistoryLive } from './pages/admin-workflow/PublishingLive.jsx'
import ReviewQueueLive from './pages/admin-workflow/ReviewQueueLive.jsx'
import ReviewRecordLive from './pages/admin-workflow/ReviewRecordLive.jsx'
import ReviewMapRecordLive from './pages/admin-workflow/ReviewMapRecordLive.jsx'
import ReviewSightingLive from './pages/admin-workflow/ReviewSightingLive.jsx'
import DeliveryLogLive from './pages/admin-workflow/DeliveryLogLive.jsx'
import { GisPlantLive, GisPlantsLive } from './pages/admin-workflow/GisWorkspaceLive.jsx'
import NotConnected from './components/NotConnected.jsx'
import { apiMode } from './services/index.js'

function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <RequireAccess>
      <Routes>
        <Route path="/" element={<Navigate to="/admin" replace />} />
        <Route path="/catalog" element={apiMode ? <CatalogLive /> : <Catalog />} />
        <Route path="/catalog/new" element={apiMode ? <PlantEditorLive /> : <PlantEditor key="new" newPlant />} />
        <Route path="/map" element={<Navigate to="/catalog" replace />} />
        <Route path="/verification/*" element={apiMode ? <VerifierLive /> : <VerifierWorkflow />} />
        <Route path="/verification/access" element={<Navigate to="/verification/access/sign-in" replace />} />
        <Route path="/verification/access/:step" element={<StaffAccess role="Verifier" base="/verification/access"
          account="bruce@example.test" workspace="/verification" headline={['Plant knowledge.', 'Thoughtfully verified.']} />} />
        <Route path="/verifier/*" element={<Navigate to="/verification" replace />} />
        <Route path="/admin/accounts/*" element={apiMode ? <AccountsLive role="admin" /> : <AccountManagement />} />
        <Route path="/admin" element={apiMode ? <DashboardLive /> : <Dashboard />} />
        <Route path="/admin/access" element={<Navigate to="/admin/access/sign-in" replace />} />
        <Route path="/admin/access/:step" element={<StaffAccess role="Admin" base="/admin/access"
          account="harry@example.test" workspace="/admin" headline={['A living catalog.', 'Carefully maintained.']} />} />
        {apiMode ? <Route path="/catalog/:id/edit" element={<PlantEditorLive />} /> : <>
          <Route path="/catalog/oleander/edit" element={<PlantEditor key="edit" />} />
          <Route path="/catalog/oleander/revise" element={<PlantEditor key="revision" revision />} />
        </>}
        <Route path="/admin/sources" element={apiMode ? <SourcesLibraryLive /> : <SourcesLibrary />} />
        <Route path="/admin/texts" element={apiMode ? <SharedTextsLive /> : <SharedTexts />} />
        {apiMode && <>
          <Route path="/admin/publish" element={<PublishLive />} />
          <Route path="/admin/publish/history" element={<VersionHistoryLive />} />
          <Route path="/admin/publish/history/:version" element={<VersionDetailsLive />} />
          <Route path="/admin/review" element={<ReviewQueueLive />} />
          <Route path="/admin/review/plant/:id" element={<ReviewRecordLive />} />
          <Route path="/admin/review/record/:id" element={<ReviewMapRecordLive />} />
          <Route path="/admin/review/sighting/:id" element={<ReviewSightingLive />} />
          <Route path="/admin/review/notification" element={<DeliveryLogLive />} />
          <Route path="/admin/gis" element={<GisPlantsLive />} />
          <Route path="/admin/gis/:plantId" element={<GisPlantLive />} />
          <Route path="/admin/gis/import" element={<NotConnected area="GIS" title="Import occurrence data" back="/admin/gis" />} />
          <Route path="/admin/gis/import/excel" element={<NotConnected area="GIS" title="Excel bulk import" back="/admin/gis" />} />
        </>}
        <Route path="/admin/*" element={<AdminWorkflow />} />
        <Route path="/super-admin" element={<Navigate to="/super-admin/accounts" replace />} />
        <Route path="/super-admin/accounts/*" element={apiMode ? <AccountsLive role="super_admin" /> : <AdminOversight />} />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>
      </RequireAccess>
    </BrowserRouter>
  )
}

export default App
