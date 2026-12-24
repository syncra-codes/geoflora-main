// The signed-in Verifier's password, devices and request to change their professional details.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionDialog, Badge, Breadcrumb, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { Field, Loading } from './verifierParts'
import { useAuth } from '../../auth/useAuth.js'
import { auth, profile } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { when } from '../admin-workflow/reviewText.js'
import { useLoad } from '../../utils/useLoad.js'
import './verifierProfile.css'

const base = '/verification/profile'
const blank = { current: '', next: '', confirm: '' }

function Password() {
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
      <form className="vr-profile-stack" onSubmit={submit}>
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

function Devices() {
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

  if (!data) return <Loading what="Your devices" error={error} reload={reload} />
  return (
    <Panel title="Signed-in devices">
      {data.map(device => <div className="vr-profile-device" key={device.id}>
        <strong>{device.label}</strong><span>{device.current ? 'This session' : `Last active ${when(device.lastActiveAt)}`}</span></div>)}
      <div><button type="button" className="staff-button" disabled={data.every(device => device.current)}
        onClick={() => setConfirming(true)}>Sign out other sessions</button></div>
      {confirming && <ActionDialog title="Sign out all other devices?" confirm="Sign out other sessions" error={failure}
        onClose={() => setConfirming(false)} onConfirm={signOut}><p>This browser stays signed in.</p></ActionDialog>}
    </Panel>
  )
}

export function VerifierProfileLive({ devicesView = false }) {
  const { user } = useAuth()
  const title = devicesView ? 'Signed-in devices' : 'My profile'

  return (
    <>
      <Breadcrumb area="Verifier" to={base} current={title} />
      <PageTitle title={title} description="Your account. Your name and account type are set by an Admin." />
      <div className="staff-button-row">
        <Link className="staff-button" to={devicesView ? base : '/verification'}>{devicesView ? 'Back to profile' : 'Back to dashboard'}</Link>
        <Link className="staff-button" to={`${base}/credential-change`}>Request credential change</Link>
        {!devicesView && <Link className="staff-button" to={`${base}/devices`}>Signed-in devices</Link>}
      </div>
      {!devicesView && <Panel title="Your details">
        <Field label="Name">{user?.displayName}</Field>
        <Field label="Email">{user?.email}</Field>
        <Field label="Profession">{user?.profession}</Field>
        <Field label="Affiliation">{user?.affiliation}</Field>
      </Panel>}
      <div className="vr-profile-grid">
        {!devicesView && <Password />}
        <Devices />
      </div>
    </>
  )
}

const requestStatus = { pending: ['warning', 'Waiting for an Admin'], approved: ['success', 'Approved'], returned: ['danger', 'Returned'] }

export function VerifierCredentialLive() {
  const { user } = useAuth()
  const { data, error, reload } = useLoad(loadRequest)
  const [form, setForm] = useState({ profession: '', affiliation: '', reason: '' })
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const set = event => setForm(before => ({ ...before, [event.target.name]: event.target.value }))
  const request = data?.request
  const readOnly = user?.accessLevel === 'read_only'
  const ready = Boolean((form.profession.trim() || form.affiliation.trim()) && form.reason.trim() && file)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setFailure('')
    try {
      await profile.requestChange({ ...form, file })
      reload()
    } catch (caught) {
      setFailure(errorText(caught))
    }
    setBusy(false)
  }

  return (
    <>
      <Breadcrumb area="My profile" to={base} current="Request credential change" />
      <PageTitle title="Request credential change" description="An Admin reviews changes to your professional details." />
      <div><Link className="staff-button" to={base}>Back to profile</Link></div>
      {!data ? <Loading what="Your request" error={error} reload={reload} /> : <>
        {request && <Panel title="Your latest request" extra={<Badge tone={requestStatus[request.status][0]}>{requestStatus[request.status][1]}</Badge>}>
          {request.profession && <Field label="Profession">{request.profession}</Field>}
          {request.affiliation && <Field label="Affiliation">{request.affiliation}</Field>}
          <Field label="Reason">{request.reason}</Field>
          {request.returnNote && <Field label="Admin's note">{request.returnNote}</Field>}
          <p className="staff-caption">Sent {when(request.createdAt)}</p>
        </Panel>}
        {readOnly ? <Notice tone="danger" title="Read-only access">Your account cannot send a request.</Notice>
          : request?.status !== 'pending' && <Panel title="New request">
            <form className="vr-profile-stack" onSubmit={submit}>
              <label className="staff-field">New profession<input name="profession" autoComplete="off" maxLength={200}
                placeholder={user?.profession || 'Profession'} value={form.profession} onChange={set} /></label>
              <label className="staff-field">New affiliation<input name="affiliation" autoComplete="off" maxLength={200}
                placeholder={user?.affiliation || 'Affiliation'} value={form.affiliation} onChange={set} /></label>
              <label className="staff-field">Reason *<textarea name="reason" autoComplete="off" maxLength={500} value={form.reason} onChange={set} /></label>
              <label className="staff-field">Supporting document (PDF or picture) *<input type="file" name="evidence"
                accept="application/pdf,image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files[0] ?? null)} /></label>
              {failure && <p role="alert" className="staff-danger-text">{failure}</p>}
              <div><button type="submit" className="staff-button staff-primary" disabled={busy || !ready}>Submit request</button></div>
            </form>
          </Panel>}
      </>}
    </>
  )
}

const loadRequest = async () => ({ request: await profile.credentialRequest() })
