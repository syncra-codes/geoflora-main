import { useEffect, useState } from 'react'
import { Dialog, useMediaQuery } from '@mui/material'

// Result popup for a decision that can be undone for a short time. Once the window
// ends, the popup swaps to its saved wording and Undo is no longer offered.
export default function UndoResultDialog({ title, message, savedTitle, savedMessage, undoUntil, doneLabel = 'Done', onDone, onUndo }) {
  const [expired, setExpired] = useState(() => Date.now() >= undoUntil)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  useEffect(() => {
    const timer = setTimeout(() => setExpired(true), Math.max(0, undoUntil - Date.now()))
    return () => clearTimeout(timer)
  }, [undoUntil])

  return (
    <Dialog open onClose={onDone} maxWidth={false} aria-labelledby="verifier-result-title" aria-describedby="verifier-result-message"
      transitionDuration={reduceMotion ? 0 : undefined}
      slotProps={{ paper: { className: 'staff staff-dialog verifier-result' } }}>
      <div className="verifier-result-body">
        <h2 id="verifier-result-title">{expired ? savedTitle : title}</h2>
        <p id="verifier-result-message" role="status">{expired ? savedMessage : message}</p>
        <div className="verifier-result-actions">
          {!expired && <button type="button" className="staff-button" onClick={onUndo}>Undo</button>}
          <button type="button" className="staff-button staff-primary" onClick={onDone} autoFocus>{doneLabel}</button>
        </div>
      </div>
    </Dialog>
  )
}
