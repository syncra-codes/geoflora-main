import { AppBar, Toolbar, Typography } from '@mui/material'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, NavLink, Outlet } from 'react-router-dom'
import AppShell from './components/AppShell'
import { AdminPanel, Catalog, Dashboard, MapView, VerificationQueue } from './pages'

const PlantEditor = lazy(() => import('./pages/plant-editor/PlantEditor.jsx'))
const AdminWorkflow = lazy(() => import('./pages/admin-workflow/AdminWorkflow.jsx'))
const links = [
  ['/', 'Dashboard'],
  ['/verification', 'Verification Queue'],
  ['/catalog', 'Catalog'],
  ['/map', 'Map'],
  ['/admin', 'Admin'],
]

function PortalLayout() {
  return (
    <AppShell>
        <AppBar position="static" sx={{ mb: 3 }}>
          <Toolbar component="nav" aria-label="Portal" sx={{ flexWrap: 'wrap', gap: 2 }}>
            {links.map(([path, label]) => (
              <Typography component={NavLink} to={path} end={path === '/'} color="inherit" key={path}>
                {label}
              </Typography>
            ))}
          </Toolbar>
        </AppBar>
        <Outlet />
    </AppShell>
  )
}

function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route element={<PortalLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/verification" element={<VerificationQueue />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/map" element={<MapView />} />
          <Route path="/admin" element={<AdminPanel />} />
        </Route>
        <Route path="/catalog/oleander/edit" element={
          <Suspense fallback={<p role="status">Loading plant editor…</p>}><PlantEditor /></Suspense>
        } />
        <Route path="/admin/*" element={
          <Suspense fallback={<p role="status">Loading Admin workspace…</p>}><AdminWorkflow /></Suspense>
        } />
      </Routes>
    </BrowserRouter>
  )
}

export default App
