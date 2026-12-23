import { useState } from 'react'
import { Dialog } from '@mui/material'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Breadcrumb } from '../admin-workflow/workflowUi'
import '../admin-workflow/workflow.css'
import './verifierProfile.css'
import { useStaffLine } from '../../auth/useAuth.js'

const profileBase = '/verification/profile'
const sampleFooter = 'Sample records and evidence for analyst review.'
const initialDevices = [
  { id: 'this-browser', label: 'This browser', meta: 'Active now · Current session', current: true },
  { id: 'other-device', label: 'Other example device', meta: 'Last active Nov 27 · Sample', current: false },
]

function validatePassword({ currentPassword, newPassword, confirmPassword }) {
  const errors = {}
  if (!currentPassword) errors.currentPassword = 'Enter your current password.'
  if (!newPassword || newPassword.length < 10) {
    errors.newPassword = 'Use at least 10 characters.'
  } else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    errors.newPassword = 'Include at least one letter and one number.'
  } else if (currentPassword && newPassword === currentPassword) {
    errors.newPassword = 'Choose a password different from your current password.'
  }
  if (!confirmPassword || confirmPassword !== newPassword) {
    errors.confirmPassword = 'Confirmation must match the new password.'
  }
  return errors
}

export function VerifierProfileView({ devicesView = false }) {
  const identity = useStaffLine('Bruce · Verifier · bruce@example.test')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [errors, setErrors] = useState({})
  const [devices, setDevices] = useState(initialDevices)
  const [passwordSavedOpen, setPasswordSavedOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)

  const otherDevices = devices.filter(d => !d.current)
  const inputType = showPasswords ? 'text' : 'password'
  const pageTitle = devicesView ? 'Signed-in devices' : 'My profile'

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validatePassword({ currentPassword, newPassword, confirmPassword })
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    setErrors({})
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setPasswordSavedOpen(true)
  }

  return (
    <>
      <Breadcrumb area="Verifier" to={profileBase} current={pageTitle} />
      <header className="vr-profile-stack" style={{ gap: 10 }}>
        <div>
          <h1 tabIndex={-1}>{pageTitle}</h1>
          <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>
            Manage staff access with clear role boundaries and recorded changes.
          </p>
        </div>
        <div className="staff-button-row">
          {devicesView
            ? <Link className="staff-button" to={profileBase}>Back to profile</Link>
            : <Link className="staff-button" to="/verification">Back to dashboard</Link>}
          <Link className="staff-button" to={`${profileBase}/credential-change`}>Request credential change</Link>
          {!devicesView && <Link className="staff-button" to={`${profileBase}/devices`}>Signed-in devices</Link>}
        </div>
      </header>

      <div className="vr-profile-grid">
        <section className="staff-panel vr-profile-card vr-profile-stack">
          <div>
            <h2>Change password</h2>
            <p className="staff-caption">{identity}</p>
          </div>
          <form className="vr-profile-stack" onSubmit={handleSubmit} noValidate>
            <label className="staff-field">
              <span>Current password *</span>
              <input
                type={inputType}
                autoComplete="current-password"
                value={currentPassword}
                placeholder="••••••••••••"
                onChange={e => setCurrentPassword(e.target.value)}
              />
              {errors.currentPassword && <span className="vr-profile-error">{errors.currentPassword}</span>}
            </label>
            <label className="staff-field">
              <span>New password *</span>
              <input
                type={inputType}
                autoComplete="new-password"
                value={newPassword}
                placeholder="••••••••••••"
                onChange={e => setNewPassword(e.target.value)}
              />
              {errors.newPassword && <span className="vr-profile-error">{errors.newPassword}</span>}
            </label>
            <label className="staff-field">
              <span>Confirm new password *</span>
              <input
                type={inputType}
                autoComplete="new-password"
                value={confirmPassword}
                placeholder="••••••••••••"
                onChange={e => setConfirmPassword(e.target.value)}
              />
              {errors.confirmPassword && <span className="vr-profile-error">{errors.confirmPassword}</span>}
            </label>
            <div>
              <button
                type="button"
                className="staff-button"
                aria-pressed={showPasswords}
                onClick={() => setShowPasswords(!showPasswords)}
              >
                {showPasswords ? 'Hide passwords' : 'Show passwords'}
              </button>
            </div>
            <div className="vr-profile-inset">
              <strong>Password requirements</strong>
              <p>At least 10 characters, one letter and one number; different from your current password. Confirmation must match.</p>
            </div>
            <div className="vr-profile-actions-end">
              <button type="submit" className="staff-button staff-primary">Save password</button>
            </div>
          </form>
        </section>

        <section className="staff-panel vr-profile-card vr-profile-stack">
          <h3>Signed-in devices</h3>
          {devices.map(device => (
            <div className="vr-profile-device" key={device.id}>
              <strong>{device.label}</strong>
              <span>{device.meta}</span>
            </div>
          ))}
          <button
            type="button"
            className="staff-button"
            disabled={otherDevices.length === 0}
            onClick={() => setSignOutOpen(true)}
          >
            Sign out other sessions
          </button>
          <div className="vr-profile-inset">
            <strong>Locked identity</strong>
            <p>Your name and account type cannot be edited. Two-factor sign-in is planned for a later version.</p>
          </div>
        </section>
      </div>

      <p className="vr-profile-note">{sampleFooter}</p>

      <Dialog
        open={passwordSavedOpen}
        onClose={() => setPasswordSavedOpen(false)}
        aria-labelledby="vr-password-changed-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="vr-profile-stack vr-profile-dialog-body">
          <h2 id="vr-password-changed-title">Password changed</h2>
          <p>Your password has been updated. Use it the next time you sign in.</p>
          <div className="vr-profile-actions-end">
            <button
              type="button"
              className="staff-button staff-primary"
              onClick={() => setPasswordSavedOpen(false)}
            >
              Back to my profile
            </button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        aria-labelledby="vr-sign-out-devices-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="vr-profile-stack vr-profile-dialog-body">
          <h2 id="vr-sign-out-devices-title">Sign out all other devices?</h2>
          <p>This browser stays signed in. All other sessions lose access immediately.</p>
          <div className="vr-profile-actions-end">
            <button type="button" className="staff-button" onClick={() => setSignOutOpen(false)}>Cancel</button>
            <button
              type="button"
              className="staff-button staff-primary"
              onClick={() => {
                setDevices(prev => prev.filter(d => d.current))
                setSignOutOpen(false)
              }}
            >
              Sign out other sessions
            </button>
          </div>
        </div>
      </Dialog>
    </>
  )
}

export function VerifierCredentialChange() {
  const [submittedOpen, setSubmittedOpen] = useState(false)
  const navigate = useNavigate()

  return (
    <>
      <Breadcrumb area="My profile" to={profileBase} current="Request credential change" />
      <header className="vr-profile-stack" style={{ gap: 6 }}>
        <h1 tabIndex={-1}>Request credential change</h1>
        <p style={{ color: 'var(--staff-muted)' }}>
          Request a change to your locked professional details for Admin review.
        </p>
      </header>

      <section className="staff-panel vr-profile-card vr-profile-stack">
        <Badge tone="warning">Draft request</Badge>

        <div className="vr-profile-compare">
          <div className="vr-profile-compare-box is-current">
            <div className="vr-profile-meta">
              <span>Current profession</span>
              <p>Botanist (sample)</p>
            </div>
            <div className="vr-profile-meta">
              <span>Current affiliation</span>
              <p>Sample research group</p>
            </div>
          </div>
          <div className="vr-profile-compare-box">
            <div className="vr-profile-meta">
              <span>Requested profession</span>
              <p>Senior botanist (sample)</p>
            </div>
            <div className="vr-profile-meta">
              <span>Requested affiliation</span>
              <p>Sample research institute</p>
            </div>
          </div>
        </div>

        <div className="vr-profile-meta">
          <span>Reason for request</span>
          <p>Please update my professional details to match the attached supporting document. Sample request for design review.</p>
        </div>

        <div className="vr-profile-inset">
          <strong>Supporting evidence</strong>
          <p>credential-evidence.pdf · Sample attachment for Admin review.</p>
        </div>

        <div className="vr-profile-actions-end">
          <Link className="staff-button" to={profileBase}>Cancel</Link>
          <button
            type="button"
            className="staff-button staff-primary"
            onClick={() => setSubmittedOpen(true)}
          >
            Submit request
          </button>
        </div>
      </section>

      <p className="vr-profile-note">{sampleFooter}</p>

      <Dialog
        open={submittedOpen}
        onClose={() => navigate(profileBase)}
        aria-labelledby="vr-credential-submitted-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="vr-profile-stack vr-profile-dialog-body">
          <h2 id="vr-credential-submitted-title">Credential request submitted</h2>
          <p>Your request was sent to Admin for review. Your current profession and affiliation stay unchanged until approved.</p>
          <div className="vr-profile-actions-end">
            <button
              type="button"
              className="staff-button staff-primary"
              onClick={() => navigate(profileBase)}
            >
              Back to my profile
            </button>
          </div>
        </div>
      </Dialog>
    </>
  )
}
