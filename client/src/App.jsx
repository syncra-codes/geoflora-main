import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import SourcesLibrary from './pages/sources/SourcesLibrary'
import Catalog from './pages/Catalog'
import Dashboard from './pages/Dashboard'
import PlantEditor from './pages/plant-editor/PlantEditor.jsx'
import AdminWorkflow from './pages/admin-workflow/AdminWorkflow.jsx'
import AdminOversight from './pages/super-admin/AdminOversight.jsx'
import VerifierWorkflow from './pages/verifier/VerifierWorkflow.jsx'

function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/" element={<Navigate to="/admin" replace />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/catalog/new" element={<PlantEditor key="new" newPlant />} />
        <Route path="/map" element={<Navigate to="/catalog" replace />} />
        <Route path="/verification/*" element={<VerifierWorkflow />} />
        <Route path="/verifier/*" element={<Navigate to="/verification" replace />} />
        <Route path="/admin" element={<Dashboard />} />
        <Route path="/catalog/oleander/edit" element={<PlantEditor key="edit" />} />
        <Route path="/catalog/oleander/revise" element={<PlantEditor key="revision" revision />} />
        <Route path="/admin/sources" element={<SourcesLibrary />} />
        <Route path="/admin/*" element={<AdminWorkflow />} />
        <Route path="/super-admin" element={<Navigate to="/super-admin/accounts" replace />} />
        <Route path="/super-admin/accounts/*" element={<AdminOversight />} />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
