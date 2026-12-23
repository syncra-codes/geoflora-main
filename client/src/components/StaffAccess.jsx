import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Notice } from '../pages/admin-workflow/workflowUi'
import { useSignOutDialog } from './useSignOutDialog'
import { useAuth } from '../auth/useAuth.js'
import { homeFor, stepFor } from '../services/access.js'
import { apiMode, auth } from '../services/index.js'
import mark from '../assets/staff/editor-official-white-mark.png'
import './access.css'

const pages = {
  'sign-in': ['Sign in', 'Use the email and password provided for your staff account.'],
  required: ['Check required fields', 'Enter a valid email address and your password to continue.', 'Required information', 'Email and password are required.'],
  incorrect: ['Check your sign-in details', 'The email or password is incorrect. Try again.', 'Sign-in unsuccessful', 'Check your email and password, then try again.'],
  visible: ['Password visible', 'Use Show or Hide to check the password before signing in.'],
  paused: ['Account access is paused', 'Too many sign-in attempts. Contact your authorized administrator.', 'Access needs attention'],
  disabled: ['Account access is disabled', 'Your account cannot open this workspace. Contact the person managing your access.', 'Access needs attention'],
  reset: ['Reset access', 'An authorized administrator can issue a new temporary password.', 'Request a staff reset'],
  setup: ['Set your password', 'First sign-in or administrator reset: replace your temporary password.'],
  mismatch: ['Check your new password', 'Review the password rules and make sure both new passwords match.', 'Password needs attention', 'Use at least 10 characters, a letter and a number. Confirm the same password.'],
  ready: ['Password is ready', 'Your new password has been saved. Continue to your workspace.', 'Password updated', 'You can now use your own password to access GeoFlora.'],
  unavailable: ['Sign-in unavailable', 'We could not connect. Your credentials have not been changed.', 'Connection problem', 'Try again when a connection is available.'],
  warning: ['Your session will end soon', 'Stay signed in to continue your work, or sign out of this browser.', 'Session timeout', 'Your saved work stays available. Save current changes before leaving.'],
  expired: ['Session expired', 'Sign in again to access the staff workspace.', 'Sign in required', 'Saved records are unaffected. Unsaved changes may need to be entered again.'],
  'signed-out': ['You are signed out', 'Your staff session in this browser has ended.'],
  refused: ['Sign in', 'Use the email and password provided for your staff account.', 'Sign-in unsuccessful'],
}

function AccessForm({ role, account, workspace, base, initial }) {
  const navigate = useNavigate()
  const { state: routeState } = useLocation()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [{ error, invalid, reason }, setValidation] = useState({ error: '', invalid: {} })
  const [visible, setVisible] = useState(false)
  const state = error || (visible ? 'visible' : initial)
  const [title, intro, notice, message] = pages[state]
  const setup = initial === 'setup'
  const login = initial === 'sign-in'
  const locked = state === 'paused' || state === 'disabled'
  const warning = locked || Boolean(error) || state === 'unavailable'
  const home = apiMode && user ? homeFor(user) : workspace
  const signIn = base + '/sign-in'
  const reset = base + '/reset'
  const manager = role === 'Admin' ? 'Super Admin' : 'Admin'
  let detail = message
  if (locked) detail = 'Your ' + manager + ' can review your access.'
  if (apiMode && state === 'paused') detail = 'Wait a few minutes and try again, or ask your ' + manager + '.'
  if (reason) detail = reason
  if (state === 'reset') detail = role === 'Admin' ? 'Contact your authorized Super Admin.' : 'Contact an Admin managing your Verifier account.'

  // Sends the form to the API and shows the screen that matches the answer.
  async function send(request, email) {
    setBusy(true)
    try {
      await request()
    } catch (failure) {
      const step = stepFor(failure)
      if (step === 'setup') return navigate(base + '/setup', { state: { email } })
      if (['paused', 'disabled', 'unavailable'].includes(step)) return navigate(base + '/' + step)
      if (failure.code === 'VALIDATION_ERROR' && setup) {
        setValidation({ error: 'mismatch', invalid: { newPassword: true }, reason: failure.details?.[0]?.message })
      } else {
        const reason = step === 'refused' ? failure.message : undefined
        setValidation({ error: step, invalid: { email: true, [setup ? 'temporary' : 'password']: true }, reason })
      }
    } finally {
      setBusy(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = event.currentTarget.elements
    if (setup) {
      const next = fields.newPassword.value
      const email = apiMode ? fields.email.value.trim() : ''
      const errors = {
        email: apiMode && !fields.email.validity.valid,
        temporary: !fields.temporary.value,
        newPassword: next.length < 10 || !/[a-z]/i.test(next) || !/\d/.test(next) || next === fields.temporary.value,
        confirmation: !fields.confirmation.value || next !== fields.confirmation.value,
      }
      if (Object.values(errors).some(Boolean)) {
        setValidation({ error: 'mismatch', invalid: errors })
        return
      }
      if (apiMode) {
        const temporary = fields.temporary.value
        send(async () => {
          const changed = await auth.setPassword(email, temporary, next)
          navigate(changed ? base + '/ready' : homeFor(auth.getState().user), { replace: true })
        }, email)
        return
      }
      navigate(base + '/ready', { replace: true })
      return
    }
    const errors = { email: !fields.email.validity.valid, password: !fields.password.value }
    if (errors.email || errors.password) {
      setValidation({ error: 'required', invalid: errors })
      return
    }
    if (apiMode) {
      const address = fields.email.value.trim()
      const password = fields.password.value
      send(async () => navigate(homeFor(await auth.signIn(address, password)), { replace: true }), address)
      return
    }
    // Only the illustrative Figma identity opens the preview. No credentials are persisted.
    const email = fields.email.value.trim().toLowerCase()
    if (email !== account || fields.password.value !== 'ExampleOnly27') {
      setValidation({ error: 'incorrect', invalid: { email: true, password: true } })
      return
    }
    navigate(workspace, { replace: true })
  }

  return <form className="access-card" onSubmit={submit} onInput={() => error && setValidation({ error: '', invalid: {} })} noValidate autoComplete={apiMode ? 'on' : 'off'}>
    <b>{role} access</b>
    <h1>{title}</h1>
    <p>{intro}</p>
    {notice && <div role={warning ? 'alert' : 'status'}>
      <Notice tone={warning ? 'warning' : 'info'} title={notice}>{detail}</Notice>
    </div>}
    {login && <div className="access-fields">
      <label className="staff-field">Email address *
        <input type="email" name="email" required autoComplete={apiMode ? 'username' : 'off'}
          placeholder={apiMode ? 'name@example.com' : account} aria-invalid={invalid.email || undefined} />
      </label>
      <div className="staff-field access-password">
        <label htmlFor="access-password">Password *</label>
        <button className="access-toggle" type="button" onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'} password</button>
        <input id="access-password" name="password" autoComplete={apiMode ? 'current-password' : 'off'} aria-invalid={invalid.password || undefined} type={visible ? 'text' : 'password'} required placeholder="••••••••••••" />
      </div>
      <Link className="access-help" to={reset}>Forgot your password?</Link>
    </div>}
    {setup && <div className="access-fields">
      {apiMode && <label className="staff-field">Email address *
        <input type="email" name="email" required autoComplete="username" placeholder="name@example.com"
          defaultValue={routeState?.email} aria-invalid={invalid.email || undefined} />
      </label>}
      {Object.entries({ temporary: 'Temporary password', newPassword: 'New password', confirmation: 'Confirm new password' }).map(([name, label]) =>
        <label className="staff-field" key={name}>{label} *
          <input name={name} aria-invalid={invalid[name] || undefined} type="password" autoComplete="new-password" placeholder="••••••••••••" required aria-describedby="password-rules" />
        </label>)}
      <small id="password-rules">At least 10 characters · one letter · one number · different from the temporary password.</small>
    </div>}
    {state === 'reset' && <p>Use the new temporary password sent through your staff invitation/reset process, then set a new password here. No public account registration.</p>}
    <div className="access-actions">
      {(login || setup) && <button type="submit" className="staff-button staff-primary access-wide" disabled={busy}>{login ? 'Sign in' : 'Save and continue'}</button>}
      {login && <div className="access-invite">First time here? <Link to={base + '/setup'}>Set up your password</Link></div>}
      {locked && <Link className="staff-button staff-primary" to={reset}>How to restore access</Link>}
      {state === 'reset' && <Link className="staff-button staff-primary" to={base + '/setup'}>I have a temporary password</Link>}
      {(locked || setup || state === 'reset') && <Link className="staff-button" to={signIn}>Back to sign in</Link>}
      {state === 'ready' && <Link className="staff-button staff-primary" to={home}>Continue to workspace</Link>}
      {state === 'unavailable' && <>
        <Link className="staff-button staff-primary" to={signIn} onClick={apiMode ? () => auth.restore() : undefined}>Try again</Link>
        <Link className="staff-button" to={reset}>Get sign-in help</Link>
      </>}
      {state === 'warning' && <>
        <Link className="staff-button staff-primary" to={workspace}>Stay signed in</Link>
        <Link className="staff-button" replace to={base + '/signed-out'}>Sign out</Link>
      </>}
      {state === 'expired' && <Link className="staff-button staff-primary" to={signIn}>Sign in again</Link>}
      {state === 'signed-out' && <Link className="staff-button staff-primary" to={signIn}>Back to sign in</Link>}
    </div>
  </form>
}

export function StaffSignOut({ role, base }) {
  const { setOpen, dialog } = useSignOutDialog(role, base)
  return <>
    <button type="button" className="staff-button access-signout" onClick={() => setOpen(true)}>Sign out</button>
    {dialog}
  </>
}

export default function StaffAccess({ role, account, base, workspace, headline }) {
  const { step } = useParams()
  const { status, user } = useAuth()
  const initial = Object.hasOwn(pages, step) && !['required', 'incorrect', 'visible', 'mismatch', 'refused'].includes(step) ? step : 'sign-in'
  if (apiMode && status === 'signed-in' && initial === 'sign-in') return <Navigate to={homeFor(user)} replace />
  return <main className="staff staff-access">
    <div className="access-brand">
      <strong><img src={mark} width="22" height="30" alt="" />GeoFlora</strong>
      <b>{role} workspace</b>
      <p className="access-hero">{headline[0]}<br />{headline[1]}</p>
      <p>Philippine medicinal plants,<br />with evidence at every step.</p>
    </div>
    <div className="access-content">
      <AccessForm key={initial} role={role} account={account} base={base} workspace={workspace} initial={initial} />
      <small>GeoFlora · Authorized staff only</small>
    </div>
  </main>
}
