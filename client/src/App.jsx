import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Catalog from './pages/Catalog'

const PlantEditor = lazy(() => import('./pages/plant-editor/PlantEditor.jsx'))
const AdminWorkflow = lazy(() => import('./pages/admin-workflow/AdminWorkflow.jsx'))
const VerifierWorkflow = lazy(() => import('./pages/verifier/VerifierWorkflow.jsx'))
function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/" element={<Navigate to="/catalog" replace />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/map" element={<Navigate to="/catalog" replace />} />
        <Route path="/verification/*" element={
          <Suspense fallback={<p role="status">Loading Verifier workspace…</p>}><VerifierWorkflow /></Suspense>
        } />
        <Route path="/admin" element={<Navigate to="/catalog" replace />} />
        <Route path="/catalog/oleander/edit" element={
          <Suspense fallback={<p role="status">Loading plant editor…</p>}><PlantEditor /></Suspense>
        } />
        <Route path="/admin/*" element={
          <Suspense fallback={<p role="status">Loading Admin workspace…</p>}><AdminWorkflow /></Suspense>
        } />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
