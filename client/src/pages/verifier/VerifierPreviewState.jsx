import { useLocation, useNavigate } from 'react-router-dom'
import { Breadcrumb, Panel } from '../admin-workflow/workflowUi'

const copy = {
  loading: ['Loading…', 'Fetching records and linked evidence. Review controls are unavailable while this view loads.'],
  empty: ['Nothing to review', 'Nothing is waiting for you right now.'],
  error: ['We could not load this view', 'Check your connection and try again. No decision has been changed.'],
  'no-results': ['No results', 'No results match this search or filter. Clear the filters to see all records.'],
}

// Shared loading/empty/error/no-results state for the VR-5, VR-6, VR-7.1 and B2 modules,
// following the same `?preview=` query-param convention as VerifierWorkflow's ReviewPreview.
export default function VerifierPreviewState({ area, title }) {
  const { search, pathname } = useLocation()
  const navigate = useNavigate()
  const mode = new URLSearchParams(search).get('preview')
  if (!copy[mode]) return null
  const [heading, message] = copy[mode]
  return <>
    <Breadcrumb area={area} to="/verification" current={title} />
    <Panel title={heading}>
      <p>{message}</p>
      <div className="staff-button-row">
        <button className="staff-button" disabled={mode === 'loading'} onClick={() => navigate(pathname, { replace: true })}>
          {mode === 'loading' ? 'Loading…' : `Back to ${title}`}
        </button>
      </div>
    </Panel>
  </>
}
