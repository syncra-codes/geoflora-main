import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActionDialog } from '../admin-workflow/workflowUi'

// Asks before unsent comment text is thrown away. BrowserRouter cannot block
// navigation itself, so this catches in-app links and closing or reloading the tab.
export default function LeaveGuard({ dirty, onDiscard }) {
  const navigate = useNavigate()
  const [destination, setDestination] = useState(null)

  useEffect(() => {
    if (!dirty) return undefined
    function warn(event) {
      event.preventDefault()
      event.returnValue = ''
    }
    function intercept(event) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target.closest?.('a[href]')
      if (!link || link.target === '_blank' || link.origin !== window.location.origin || link.pathname === window.location.pathname) return
      event.preventDefault()
      event.stopPropagation()
      setDestination(link.pathname + link.search + link.hash)
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', intercept, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', intercept, true)
    }
  }, [dirty])

  if (!destination) return null
  return <ActionDialog title="Leave without saving?" dismissLabel="Stay" confirm="Leave" destructive
    onClose={() => setDestination(null)}
    onConfirm={() => { setDestination(null); onDiscard(); navigate(destination) }}>
    <p>You have unsaved comment text. Leaving discards this text, not the existing record.</p>
  </ActionDialog>
}
