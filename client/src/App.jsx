import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import RequireAccess from './auth/RequireAccess.jsx'
import { apiMode } from './services/index.js'

const SourcesLibrary = lazy(() => import('./pages/sources/SourcesLibrary'))
const StaffAccess = lazy(() => import('./components/StaffAccess'))
const Catalog = lazy(() => import('./pages/Catalog'))
const AdminOversight = lazy(() => import('./pages/super-admin/AdminOversight.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const PlantEditor = lazy(() => import('./pages/plant-editor/PlantEditor.jsx'))
const AdminWorkflow = lazy(() => import('./pages/admin-workflow/AdminWorkflow.jsx'))
const AccountManagement = lazy(() => import('./pages/accounts/AccountManagement.jsx'))
const AccountsLive = lazy(() => import('./pages/accounts/AccountsLive.jsx'))
const DashboardLive = lazy(() => import('./pages/DashboardLive.jsx'))
const VerifierWorkflow = lazy(() => import('./pages/verifier/VerifierWorkflow.jsx'))
const VerifierLive = lazy(() => import('./pages/verifier/VerifierLive.jsx'))
const SharedTexts = lazy(() => import('./pages/sources/SharedTexts'))
const SourcesLibraryLive = lazy(() => import('./pages/sources/SourcesLibraryLive'))
const SharedTextsLive = lazy(() => import('./pages/sources/SharedTextsLive'))
const CatalogLive = lazy(() => import('./pages/CatalogLive'))
const PlantEditorLive = lazy(() => import('./pages/plant-editor/PlantEditorLive.jsx'))
const PublishLive = lazy(() => import('./pages/admin-workflow/PublishingLive.jsx').then(m => ({ default: m.PublishLive })))
const VersionDetailsLive = lazy(() => import('./pages/admin-workflow/PublishingLive.jsx').then(m => ({ default: m.VersionDetailsLive })))
const VersionHistoryLive = lazy(() => import('./pages/admin-workflow/PublishingLive.jsx').then(m => ({ default: m.VersionHistoryLive })))
const ReviewQueueLive = lazy(() => import('./pages/admin-workflow/ReviewQueueLive.jsx'))
const ReviewRecordLive = lazy(() => import('./pages/admin-workflow/ReviewRecordLive.jsx'))
const ReviewMapRecordLive = lazy(() => import('./pages/admin-workflow/ReviewMapRecordLive.jsx'))
const ReviewSightingLive = lazy(() => import('./pages/admin-workflow/ReviewSightingLive.jsx'))
const DeliveryLogLive = lazy(() => import('./pages/admin-workflow/DeliveryLogLive.jsx'))
const GisPlantLive = lazy(() => import('./pages/admin-workflow/GisWorkspaceLive.jsx').then(m => ({ default: m.GisPlantLive })))
const GisPlantsLive = lazy(() => import('./pages/admin-workflow/GisWorkspaceLive.jsx').then(m => ({ default: m.GisPlantsLive })))
const ExcelImportLive = lazy(() => import('./pages/admin-workflow/ImportLive.jsx').then(m => ({ default: m.ExcelImportLive })))
const OccurrenceImportLive = lazy(() => import('./pages/admin-workflow/ImportLive.jsx').then(m => ({ default: m.OccurrenceImportLive })))

function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <RequireAccess>
      <Suspense fallback={<p role="status">Loading…</p>}>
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
          <Route path="/admin/gis/import" element={<OccurrenceImportLive />} />
          <Route path="/admin/gis/import/excel" element={<ExcelImportLive />} />
        </>}
        <Route path="/admin/*" element={apiMode ? <Navigate to="/admin" replace /> : <AdminWorkflow />} />
        <Route path="/super-admin" element={<Navigate to="/super-admin/accounts" replace />} />
        <Route path="/super-admin/accounts/*" element={apiMode ? <AccountsLive role="super_admin" /> : <AdminOversight />} />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>
      </Suspense>
      </RequireAccess>
    </BrowserRouter>
  )
}

export default App
