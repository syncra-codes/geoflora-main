import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActionDialog } from '../pages/admin-workflow/workflowUi'
import { apiMode, auth } from '../services/index.js'

export function useSignOutDialog(role, base) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function confirm() {
    setError('')
    try {
      if (apiMode) await auth.signOut()
      navigate(base + '/signed-out', { replace: true })
    } catch {
      setError('Could not reach the server, so you are still signed in. Try again.')
    }
  }

  const dialog = open && <ActionDialog title="Sign out of this browser?" confirm="Sign out" className="access-dialog"
    onClose={() => { setError(''); setOpen(false) }} onConfirm={confirm} error={error}>
    <b>{role} access</b>
    <p>Save your work before signing out. Unsaved changes may be lost.</p>
  </ActionDialog>
  return { open, setOpen, dialog }
}
