// The signed-in Verifier's password, devices and request to change their professional details.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChangePassword, SignedInDevices } from '../../components/AccountSecurity'
import { Badge, Breadcrumb, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { Field, Loading } from './verifierParts'
import { useAuth } from '../../auth/useAuth.js'
import { profile } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { when } from '../admin-workflow/reviewText.js'
import { useLoad } from '../../utils/useLoad.js'
import { MEDIA_MAX_BYTES, validateUpload } from '../../utils/upload.js'
import './verifierProfile.css'

const base = '/verification/profile'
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
        {!devicesView && <ChangePassword />}
        <SignedInDevices />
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
    const invalid = validateUpload(file, {
      maxBytes: MEDIA_MAX_BYTES,
      types: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
      extensions: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
      label: 'supporting document',
    })
    if (invalid) { setFailure(invalid); return }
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
