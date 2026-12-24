// A signed-in staff member's password and devices, on both roles' account screens.
import { useState } from 'react'
import { ActionDialog, Notice, Panel } from '../pages/admin-workflow/workflowUi'
import { auth, profile } from '../services/index.js'
import { errorText } from '../services/api.js'
import { when } from '../pages/admin-workflow/reviewText.js'
import { useLoad } from '../utils/useLoad.js'

const blank = { current: '', next: '', confirm: '' }
const stack = { display: 'grid', gap: 14 }

export function ChangePassword() {
  const [form, setForm] = useState(blank)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const set = event => { setForm(before => ({ ...before, [event.target.name]: event.target.value })); setSaved(false) }
  const mismatch = Boolean(form.confirm) && form.confirm !== form.next

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await auth.changePassword(form.current, form.next)
      setForm(blank)
      setSaved(true)
    } catch (caught) {
      setError(errorText(caught))
    }
    setBusy(false)
  }

  const input = (name, label, autoComplete) => <label className="staff-field">{label}
    <input type={show ? 'text' : 'password'} name={name} autoComplete={autoComplete} maxLength={200} value={form[name]} onChange={set} /></label>

  return (
    <Panel title="Change password">
      <form style={stack} onSubmit={submit}>
        {input('current', 'Current password *', 'current-password')}
        {input('next', 'New password *', 'new-password')}
        {input('confirm', 'Confirm new password *', 'new-password')}
        {mismatch && <p className="staff-danger-text">Confirmation must match the new password.</p>}
        <p className="staff-caption">Use 10 to 72 characters, with a letter and a number. Your other devices are signed out.</p>
        {error && <p role="alert" className="staff-danger-text">{error}</p>}
        {saved && <Notice tone="success" title="Password changed" />}
        <div className="staff-button-row">
          <button type="button" className="staff-button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide passwords' : 'Show passwords'}</button>
          <button type="submit" className="staff-button staff-primary"
            disabled={busy || !form.current || !form.next || form.confirm !== form.next}>Save password</button>
        </div>
      </form>
    </Panel>
  )
}

export function SignedInDevices() {
  const { data, error, reload } = useLoad(profile.sessions)
  const [confirming, setConfirming] = useState(false)
  const [failure, setFailure] = useState('')

  async function signOut() {
    setFailure('')
    try {
      await profile.signOutOthers()
      setConfirming(false)
      reload()
    } catch (caught) {
      setFailure(errorText(caught))
    }
  }

  return (
    <Panel title="Signed-in devices">
      {!data && <p role={error ? 'alert' : 'status'}>{error ? errorText(error) : 'Loading your devices…'}</p>}
      {error && <div><button type="button" className="staff-button" onClick={reload}>Try again</button></div>}
      {data?.map(device => <div key={device.id}>
        <strong>{device.label}</strong><p className="staff-caption">{device.current ? 'This session' : `Last active ${when(device.lastActiveAt)}`}</p></div>)}
      <div><button type="button" className="staff-button" disabled={!data || data.every(device => device.current)}
        onClick={() => setConfirming(true)}>Sign out other sessions</button></div>
      {confirming && <ActionDialog title="Sign out all other devices?" confirm="Sign out other sessions" error={failure}
        onClose={() => setConfirming(false)} onConfirm={signOut}><p>This browser stays signed in.</p></ActionDialog>}
    </Panel>
  )
}
