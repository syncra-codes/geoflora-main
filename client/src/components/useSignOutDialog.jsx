import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActionDialog } from '../pages/admin-workflow/workflowUi'

export function useSignOutDialog(role, base) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const dialog = open && <ActionDialog title="Sign out of this browser?" confirm="Sign out" className="access-dialog"
    onClose={() => setOpen(false)} onConfirm={() => navigate(base + '/signed-out', { replace: true })}>
    <b>{role} access</b>
    <p>Save your work before signing out. Unsaved changes may be lost.</p>
  </ActionDialog>
  return { open, setOpen, dialog }
}
