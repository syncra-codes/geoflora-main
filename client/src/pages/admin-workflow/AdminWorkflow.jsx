import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { ReviewQueue, ReviewRecord } from './Review'
import GisReview from './GisReview'
import { GisPlantLocations, GisPlantsList } from './GisWorkspace'
import { ExcelBulkImport, ImportOccurrenceData } from './OccurrenceImport'
import { gisPath } from './GisWorkspace'
import { Publish, ReleaseResult, VersionDetails, VersionHistory } from './Publishing'
import { changeWorkflow, publishPath, readWorkflow, reviewPath, storageKey } from './workflowState'
import { PageTitle } from './workflowUi'
import './workflow.css'
import { Notification, Triage } from './ReviewFollowup'

export default function AdminWorkflow() {
  const { pathname, hash } = useLocation()
  const [state, setState] = useState(readWorkflow)
  const [error, setError] = useState('')

  useEffect(() => {
    function sync(event) {
      if (event.key === storageKey || event.key === null) setState(readWorkflow())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const section = hash.startsWith('#') ? document.getElementById(hash.slice(1)) : null
      const heading = section?.querySelector('h2') ?? document.querySelector('#staff-main h1')
      heading?.focus({ preventScroll: true })
      if (section) section.scrollIntoView({ block: 'start' })
      else window.scrollTo(0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [pathname, hash, state.stage])

  function apply(action) {
    const current = readWorkflow()
    const next = changeWorkflow(current, action)
    if (current === next) {
      setState(current)
      setError('The sample state has changed. Check the current status and try again.')
      return false
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setState(next)
      setError('')
      return true
    } catch {
      setError('This browser could not save the sample changes.')
      return false
    }
  }

  const workflow = { state, apply, error, clearError: () => setError('') }

  return (
    <StaffShell area={pathname.startsWith(publishPath) ? 'Publish' : pathname.startsWith(gisPath) ? 'GIS' : 'Review Queue'}>
      <Routes>
        <Route path="review" element={<ReviewQueue state={state} />} />
        <Route path="review/oleander" element={<ReviewRecord {...workflow} />} />
        <Route path="review/gis" element={<GisReview />} />
        <Route path="gis" element={<GisPlantsList />} />
        <Route path="gis/import" element={<ImportOccurrenceData />} />
        <Route path="gis/import/excel" element={<ExcelBulkImport />} />
        <Route path="gis/:plantId" element={<GisPlantLocations />} />
        <Route path="publish" element={<Publish {...workflow} />} />
        <Route path="publish/result" element={<ReleaseResult state={state} />} />
        <Route path="publish/history" element={<VersionHistory {...workflow} />} />
        <Route path="publish/history/:version" element={<VersionDetails state={state} />} />
        <Route path="review/notification" element={<Notification />} />
        <Route path="review/triage" element={<Triage />} />
        <Route path="*" element={<><PageTitle title="Admin page unavailable" /><div><Link to={reviewPath} className="staff-button">Open Review Queue</Link></div></>} />
      </Routes>
    </StaffShell>
  )
}
