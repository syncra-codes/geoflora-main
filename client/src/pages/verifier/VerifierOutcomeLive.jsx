// What was just decided, with the few seconds in which it can be taken back.
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Badge, Breadcrumb, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { verification } from '../../services/index.js'
import { errorText } from '../../services/api.js'

const queuePath = '/verification/queue'
const secondsLeft = until => Math.max(0, Math.ceil((new Date(until) - Date.now()) / 1000))

export default function VerifierOutcomeLive() {
  const { kind, id } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const [seconds, setSeconds] = useState(() => (state ? secondsLeft(state.undoUntil) : 0))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!state) return undefined
    const timer = window.setInterval(() => setSeconds(secondsLeft(state.undoUntil)), 500)
    return () => window.clearInterval(timer)
  }, [state])

  if (!state) return <><Breadcrumb area="Review Queue" to={queuePath} current="Decision" />
    <Panel title="No decision to show"><p>Your past decisions are in Review History.</p>
      <div><Link className="staff-button" to={queuePath}>Return to the Review Queue</Link></div></Panel></>

  async function undo() {
    setBusy(true)
    setError('')
    try {
      await verification.undo(state.reviewId)
      navigate(kind === 'sighting' ? `/verification/sightings/review/${id}` : `/verification/${kind}/${id}`)
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }

  return (
    <>
      <Breadcrumb area="Review Queue" to={queuePath} current="Decision recorded" />
      <PageTitle title={state.title} description={state.name} />
      <Panel title="Decision recorded">
        <Badge tone={state.approved ? 'success' : 'warning'}>{state.approved ? 'Ready for Admin publication' : 'Recorded'}</Badge>
        <p role="status">{seconds ? `You can undo this for ${seconds} more ${seconds === 1 ? 'second' : 'seconds'}.` : 'The undo window has closed.'}</p>
        {error && <p role="alert" className="staff-danger-text">{error}</p>}
        <div className="staff-button-row">
          <Link className="staff-button" to={kind === 'sighting' ? '/verification/sightings' : queuePath}>Done</Link>
          {seconds > 0 && <button type="button" className="staff-button" disabled={busy} onClick={undo}>Undo</button>}
        </div>
      </Panel>
    </>
  )
}
