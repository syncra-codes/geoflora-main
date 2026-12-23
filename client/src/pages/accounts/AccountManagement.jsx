import { useEffect, useMemo, useState } from 'react'
import { Dialog } from '@mui/material'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { Badge, Breadcrumb, Panel } from '../admin-workflow/workflowUi'
import {
  accountsBase,
  formatEventTime,
  loadAccountsState,
  saveAccountsState,
  statusTone,
  validateNewVerifier,
  validatePasswordChange,
} from './accountsData'
import '../admin-workflow/workflow.css'
import './accounts.css'
import { useStaffLine } from '../../auth/useAuth.js'

const subtitle = 'Manage staff access with clear role boundaries and recorded changes.'
const sampleFooter = 'Sample records and evidence for analyst review.'

function Header({ title, actions }) {
  return (
    <header className="workflow-stack">
      <div>
        <h1 tabIndex={-1}>{title}</h1>
        <p style={{ color: 'var(--staff-muted)', marginTop: 4 }}>{subtitle}</p>
      </div>
      {actions && <div className="staff-button-row">{actions}</div>}
    </header>
  )
}

function CreateVerifierDialog({ open, onClose, accounts, onCreate }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [access, setAccess] = useState('Read and write')
  const [errors, setErrors] = useState({})

  function handleClose() {
    setName('')
    setEmail('')
    setAccess('Read and write')
    setErrors({})
    onClose()
  }

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validateNewVerifier({ name, email }, accounts)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    onCreate({ name: name.trim(), email: email.trim(), access })
    setName('')
    setEmail('')
    setAccess('Read and write')
    setErrors({})
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      aria-labelledby="create-verifier-title"
      slotProps={{ paper: { className: 'staff staff-dialog accounts-dialog-wide' } }}
    >
      <form className="accounts-dialog-body" onSubmit={handleSubmit} noValidate>
        <div>
          <h2 id="create-verifier-title">Create verifier account</h2>
          <p className="staff-caption">Invite a staff member to the workspace.</p>
        </div>
        <label className="staff-field">
          <span>Full name *</span>
          <input
            type="text"
            value={name}
            placeholder="New verifier (sample)"
            onChange={e => setName(e.target.value)}
          />
          {errors.name
            ? <span className="accounts-error-text">{errors.name}</span>
            : <span className="accounts-page-note">Set once. The name cannot be changed later.</span>}
        </label>
        <label className="staff-field">
          <span>Staff email *</span>
          <input
            type="email"
            value={email}
            placeholder="new.verifier@example.test"
            onChange={e => setEmail(e.target.value)}
          />
          {errors.email && <span className="accounts-error-text">{errors.email}</span>}
        </label>
        <label className="staff-field">
          <span>Role</span>
          <input type="text" value="Verifier" readOnly aria-readonly="true" style={{ background: '#f2f0eb' }} />
        </label>
        <label className="staff-field">
          <span>Access *</span>
          <select value={access} onChange={e => setAccess(e.target.value)}>
            <option value="Read and write">Read and write</option>
            <option value="Read only">Read only</option>
          </select>
        </label>
        <div className="accounts-inset">
          <strong>First sign-in</strong>
          <p>A temporary password and sign-in link are emailed. The staff member must set a new password at first sign-in.</p>
        </div>
        <div className="accounts-actions-end">
          <button type="button" className="staff-button" onClick={handleClose}>Cancel</button>
          <button type="submit" className="staff-button staff-primary">Create account</button>
        </div>
      </form>
    </Dialog>
  )
}

function AccountsList({ state, onCreate }) {
  const { search } = useLocation()
  const preview = new URLSearchParams(search).get('preview')
  const [query, setQuery] = useState(preview === 'no-results' ? 'No matching sample' : '')
  const [roleFilter, setRoleFilter] = useState('All roles')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [createOpen, setCreateOpen] = useState(false)

  const filtered = useMemo(() => {
    if (preview === 'empty') return []
    const q = query.trim().toLowerCase()
    return state.accounts.filter(acc => {
      const matchQuery = !q || acc.displayName.toLowerCase().includes(q) || acc.email.toLowerCase().includes(q)
      const matchRole = roleFilter === 'All roles' || acc.role === roleFilter
      const matchStatus = statusFilter === 'All statuses' || acc.status === statusFilter
      return matchQuery && matchRole && matchStatus
    })
  }, [state.accounts, query, roleFilter, statusFilter, preview])

  function clearFilters() {
    setQuery('')
    setRoleFilter('All roles')
    setStatusFilter('All statuses')
  }

  return (
    <>
      <Breadcrumb area="Account Management" to={accountsBase} current={preview ? 'Account Management' : 'Staff accounts'} />
      <Header
        title="Account Management"
        actions={
          <>
            <Link className="staff-button" to={`${accountsBase}/me`}>My account</Link>
            <Link className="staff-button" to={`${accountsBase}/activity`}>Activity log</Link>
            <button type="button" className="staff-button staff-primary" onClick={() => setCreateOpen(true)}>
              Create verifier account
            </button>
          </>
        }
      />

      <Panel title="Search and filter">
        <div className="accounts-filters">
          <label className="staff-field">
            <span>Search</span>
            <input
              type="search"
              value={query}
              placeholder="Staff name or email"
              onChange={e => setQuery(e.target.value)}
            />
          </label>
          <label className="staff-field">
            <span>Role</span>
            <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
              <option>All roles</option>
              <option>Admin</option>
              <option>Verifier</option>
              <option>Super Admin</option>
            </select>
          </label>
          <label className="staff-field">
            <span>Status</span>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option>All statuses</option>
              <option>Active</option>
              <option>Invited</option>
              <option>Disabled</option>
              <option>Protected</option>
            </select>
          </label>
          <button type="button" className="staff-button workflow-clear-filters" onClick={clearFilters}>
            Clear filters
          </button>
        </div>

        <div className="accounts-table-wrap">
          <table className="accounts-table">
            <thead>
              <tr>
                <th>Staff member</th>
                <th>Access</th>
                <th>Status</th>
                <th>Last sign-in</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {preview === 'loading' ? (
                <tr>
                  <td colSpan={5}>
                    <div className="accounts-state-message" role="status">
                      <h3>Loading staff accounts…</h3>
                      <p>Retrieving the current workspace data. Your filters are preserved.</p>
                    </div>
                  </td>
                </tr>
              ) : preview === 'error' ? (
                <tr>
                  <td colSpan={5}>
                    <div className="accounts-state-message" role="alert">
                      <h3>Staff accounts could not load</h3>
                      <p>Your records and saved decisions are unchanged. Retry the request or return to the dashboard.</p>
                      <div className="staff-button-row">
                        <Link className="staff-button staff-primary" to={accountsBase}>Try again</Link>
                        <Link className="staff-button" to="/admin">Dashboard</Link>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : preview === 'empty' ? (
                <tr>
                  <td colSpan={5}>
                    <div className="accounts-state-message">
                      <h3>No verifier accounts yet</h3>
                      <p>Create a Verifier account when a staff member is ready to join. Protected workspace accounts are retained.</p>
                      <button type="button" className="staff-button staff-primary" onClick={() => setCreateOpen(true)}>
                        Create verifier account
                      </button>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="accounts-state-message">
                      <h3>No matching results</h3>
                      <p>Try a different search or clear the current filters. Your records have not been removed.</p>
                      <button type="button" className="staff-button" onClick={clearFilters}>Clear filters</button>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(acc => (
                  <tr key={acc.id}>
                    <td>
                      <strong>{acc.displayName}</strong>
                      {acc.email && <span className="accounts-email">{acc.email}</span>}
                    </td>
                    <td>{acc.access}</td>
                    <td><Badge tone={statusTone(acc.status)}>{acc.status}</Badge></td>
                    <td>{acc.lastSignIn}</td>
                    <td>
                      {acc.protectedType === 'self' ? (
                        'Locked identity'
                      ) : acc.protectedType === 'super-admin' ? (
                        'Protected'
                      ) : (
                        <Link className="staff-button" to={`${accountsBase}/${acc.id}`}>Open</Link>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="accounts-footer">
          <span className="staff-caption">
            {preview === 'loading'
              ? 'Loading records…'
              : preview === 'error'
                ? 'Records unavailable · Try again to reload'
                : `Showing ${filtered.length} records · Sample data`}
          </span>
          <div className="accounts-pagination" aria-label="Pagination">
            <button type="button" className="staff-button" disabled>Previous</button>
            <strong>1</strong>
            <button type="button" className="staff-button" disabled>Next</button>
          </div>
        </div>
      </Panel>

      {!preview && (
        <section className="staff-panel workflow-stack">
          <div className="accounts-inset">
            <strong>Protected identities</strong>
            <p>Admins create and manage Verifiers. Super Admin manages Admin accounts. Your own name and role cannot be edited.</p>
          </div>
          <p className="accounts-page-note">{state.accounts.length} sample staff accounts in total · 20 per page</p>
        </section>
      )}

      <p className="accounts-page-note">{sampleFooter}</p>

      <CreateVerifierDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        accounts={state.accounts}
        onCreate={payload => {
          setCreateOpen(false)
          onCreate(payload)
        }}
      />
    </>
  )
}

function ManageVerifier({ state, onSaveAccess, onToggleDisable, onResetPassword }) {
  const { id } = useParams()
  const account = state.accounts.find(a => a.id === id && !a.protectedType)
  const [draftAccess, setDraftAccess] = useState(null)
  const [dialog, setDialog] = useState(null)

  if (!account) return <Navigate to={accountsBase} replace />

  const selectedAccess = draftAccess?.id === account.id ? draftAccess.value : account.access
  const isDisabled = account.status === 'Disabled'

  return (
    <>
      <Breadcrumb area="Account Management" to={accountsBase} current="Manage verifier access" />
      <Header
        title="Manage verifier access"
        actions={
          <>
            <Link className="staff-button" to={accountsBase}>Back to accounts</Link>
            {account.credentialRequest && (
              <Link className="staff-button" to={`${accountsBase}/${account.id}/credential-request`}>
                Review credential request
              </Link>
            )}
          </>
        }
      />

      <section className="staff-panel workflow-stack" style={{ padding: 20, gap: 18 }}>
        <div className="staff-inline">
          <Badge tone="info">{account.role} · Sample</Badge>
          {isDisabled && <Badge tone="danger">Disabled</Badge>}
        </div>

        <div className="accounts-meta-grid">
          <div className="accounts-meta-item">
            <span>Name — locked</span>
            <p>{account.name}</p>
          </div>
          <div className="accounts-meta-item">
            <span>Staff email</span>
            <p>{account.email}</p>
          </div>
          <div className="accounts-meta-item">
            <span>Role — locked</span>
            <p>{account.role}</p>
          </div>
          <div className="accounts-meta-item">
            <span>Verification</span>
            <p>{account.verification}</p>
          </div>
        </div>

        <div className="workflow-stack" style={{ gap: 10 }}>
          <h3>Access</h3>
          <div className="accounts-access-toggle" role="group" aria-label="Verifier access level">
            {['Read only', 'Read and write'].map(option => (
              <button
                key={option}
                type="button"
                className="accounts-access-option"
                aria-pressed={selectedAccess === option}
                onClick={() => setDraftAccess({ id: account.id, value: option })}
              >
                {option}
              </button>
            ))}
          </div>
          <p>{selectedAccess}</p>
          <p className="staff-caption">Access changes are recorded in the activity log.</p>
        </div>

        <div className="accounts-actions-end">
          <button
            type="button"
            className={isDisabled ? 'staff-button' : 'staff-button accounts-danger-solid'}
            onClick={() => setDialog('disable')}
          >
            {isDisabled ? 'Enable account' : 'Disable account'}
          </button>
          <button type="button" className="staff-button" onClick={() => setDialog('reset')}>
            Reset password
          </button>
          <button
            type="button"
            className="staff-button staff-primary"
            onClick={() => onSaveAccess(account.id, selectedAccess)}
          >
            Save access
          </button>
        </div>
      </section>

      <section className="staff-panel">
        <div className="accounts-inset">
          <strong>Role boundaries</strong>
          <p>Only Verifier access can be managed here. Your own account and the protected Super Admin are excluded.</p>
        </div>
      </section>

      <p className="accounts-page-note">{sampleFooter}</p>

      <Dialog
        open={dialog === 'disable'}
        onClose={() => setDialog(null)}
        aria-labelledby="disable-account-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="accounts-dialog-body">
          <h2 id="disable-account-title">
            {isDisabled ? 'Enable this staff account?' : 'Disable this staff account?'}
          </h2>
          <p>
            {isDisabled
              ? 'The Verifier will be able to sign in again with their current role and access level.'
              : 'The Verifier will be signed out and cannot sign in until access is enabled again. This action does not delete their recorded reviews.'}
          </p>
          <div className="accounts-meta-item">
            <span>Staff account</span>
            <p>{account.name} · {account.email}</p>
          </div>
          {!isDisabled && (
            <div className="accounts-inset accounts-warning">
              <strong>Protected accounts excluded</strong>
              <p>Your own account and the Super Admin cannot be disabled here.</p>
            </div>
          )}
          <div className="accounts-actions-end">
            <button type="button" className="staff-button" onClick={() => setDialog(null)}>Cancel</button>
            <button
              type="button"
              className={isDisabled ? 'staff-button staff-primary' : 'staff-button accounts-danger-solid'}
              onClick={() => {
                setDialog(null)
                onToggleDisable(account.id)
              }}
            >
              {isDisabled ? 'Enable account' : 'Disable account'}
            </button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={dialog === 'reset'}
        onClose={() => setDialog(null)}
        aria-labelledby="reset-password-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="accounts-dialog-body">
          <h2 id="reset-password-title">Reset this staff password?</h2>
          <p>A new temporary password is sent to the staff email. They must change it at their next sign-in.</p>
          <div className="accounts-meta-item">
            <span>Staff account</span>
            <p>{account.name} · {account.email}</p>
          </div>
          <div className="accounts-actions-end">
            <button type="button" className="staff-button" onClick={() => setDialog(null)}>Cancel</button>
            <button
              type="button"
              className="staff-button staff-primary"
              onClick={() => {
                setDialog(null)
                onResetPassword(account.id)
              }}
            >
              Reset password
            </button>
          </div>
        </div>
      </Dialog>
    </>
  )
}

function CredentialRequestReview({ state, onDecision }) {
  const { id } = useParams()
  const account = state.accounts.find(a => a.id === id && a.credentialRequest)
  const [returnNote, setReturnNote] = useState('Please clarify the affiliation shown in the supporting document.')
  const [error, setError] = useState('')

  if (!account) return <Navigate to={accountsBase} replace />
  const req = account.credentialRequest

  function handleReturn() {
    if (!returnNote.trim()) {
      setError('Add a return note explaining what needs clarification.')
      return
    }
    setError('')
    onDecision(account.id, 'returned', returnNote.trim())
  }

  return (
    <>
      <Breadcrumb area="Account Management" to={accountsBase} current="Review credential change request" />
      <Header title="Review credential change request" />

      <section className="staff-panel workflow-stack" style={{ padding: 20, gap: 16 }}>
        <Badge tone={statusTone(req.status)}>{req.status}</Badge>

        <div className="accounts-compare">
          <div className="accounts-compare-box is-current">
            <div className="accounts-meta-item">
              <span>Current profession</span>
              <p>{req.currentProfession}</p>
            </div>
            <div className="accounts-meta-item">
              <span>Current affiliation</span>
              <p>{req.currentAffiliation}</p>
            </div>
          </div>
          <div className="accounts-compare-box">
            <div className="accounts-meta-item">
              <span>Requested profession</span>
              <p>{req.requestedProfession}</p>
            </div>
            <div className="accounts-meta-item">
              <span>Requested affiliation</span>
              <p>{req.requestedAffiliation}</p>
            </div>
          </div>
        </div>

        <div className="accounts-meta-item">
          <span>Reason for request</span>
          <p>{req.reason}</p>
        </div>

        <div className="accounts-inset">
          <strong>Supporting evidence</strong>
          <p>{req.evidence}</p>
        </div>

        <label className="staff-field">
          <span>Return note — required when returning</span>
          <input
            type="text"
            value={returnNote}
            onChange={e => setReturnNote(e.target.value)}
          />
          {error && <span className="accounts-error-text">{error}</span>}
        </label>

        <div className="accounts-actions-end">
          <Link className="staff-button" to={`${accountsBase}/${account.id}`}>Cancel</Link>
          <button type="button" className="staff-button" onClick={handleReturn}>Return with notes</button>
          <button
            type="button"
            className="staff-button staff-primary"
            onClick={() => onDecision(account.id, 'approved', '')}
          >
            Approve update
          </button>
        </div>
      </section>

      <p className="accounts-page-note">{sampleFooter}</p>
    </>
  )
}

function MyAccount({ state, onChangePassword, onSignOutOthers }) {
  const identity = useStaffLine('Harry · Admin · harry@example.test')
  const currentAccount = useStaffLine('Harry · Admin')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [errors, setErrors] = useState({})
  const [dialogOpen, setDialogOpen] = useState(false)

  const otherDevices = state.devices.filter(d => !d.current)
  const inputType = showPasswords ? 'text' : 'password'

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validatePasswordChange({ currentPassword, newPassword, confirmPassword })
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    setErrors({})
    onChangePassword()
  }

  return (
    <>
      <Breadcrumb area="Account Management" to={accountsBase} current="My account" />
      <Header
        title="My account"
        actions={<Link className="staff-button" to={accountsBase}>Back to accounts</Link>}
      />

      <div className="accounts-my-grid">
        <section className="staff-panel workflow-stack" style={{ padding: 20, gap: 14 }}>
          <div>
            <h2>Change password</h2>
            <p className="staff-caption">{identity}</p>
          </div>
          <form className="workflow-stack" style={{ gap: 14 }} onSubmit={handleSubmit} noValidate>
            <label className="staff-field">
              <span>Current password *</span>
              <input
                type={inputType}
                autoComplete="current-password"
                value={currentPassword}
                placeholder="••••••••••••"
                onChange={e => setCurrentPassword(e.target.value)}
              />
              {errors.currentPassword && <span className="accounts-error-text">{errors.currentPassword}</span>}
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
              {errors.newPassword && <span className="accounts-error-text">{errors.newPassword}</span>}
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
              {errors.confirmPassword && <span className="accounts-error-text">{errors.confirmPassword}</span>}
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
            <div className="accounts-inset">
              <strong>Password requirements</strong>
              <p>At least 10 characters, one letter and one number; different from your current password. Confirmation must match.</p>
            </div>
            <div className="accounts-actions-end">
              <button type="submit" className="staff-button staff-primary">Save password</button>
            </div>
          </form>
        </section>

        <section className="staff-panel workflow-stack" style={{ padding: 20, gap: 14 }}>
          <h3>Signed-in devices</h3>
          <div className="accounts-device-list">
            {state.devices.map(device => (
              <div className="accounts-device" key={device.id}>
                <strong>{device.label}</strong>
                <span>{device.meta}</span>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="staff-button"
            disabled={otherDevices.length === 0}
            onClick={() => setDialogOpen(true)}
          >
            Sign out other sessions
          </button>
          <div className="accounts-inset">
            <strong>Locked identity</strong>
            <p>Your name and account type cannot be edited. Two-factor sign-in is planned for a later version.</p>
          </div>
        </section>
      </div>

      <p className="accounts-page-note">{sampleFooter}</p>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        aria-labelledby="sign-out-devices-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="accounts-dialog-body">
          <h2 id="sign-out-devices-title">Sign out all other devices?</h2>
          <p>This browser stays signed in. All other sessions lose access immediately.</p>
          <div className="accounts-meta-item">
            <span>Current account</span>
            <p>{currentAccount}</p>
          </div>
          <div className="accounts-actions-end">
            <button type="button" className="staff-button" onClick={() => setDialogOpen(false)}>Cancel</button>
            <button
              type="button"
              className="staff-button staff-primary"
              onClick={() => {
                setDialogOpen(false)
                onSignOutOthers()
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

function ActivityLog({ state }) {
  const [staffFilter, setStaffFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('All actions')
  const [dateFilter, setDateFilter] = useState('Any date')
  const [selectedEvent, setSelectedEvent] = useState(null)

  const actionOptions = useMemo(
    () => ['All actions', ...Array.from(new Set(state.activity.map(e => e.action)))],
    [state.activity],
  )
  const dateOptions = useMemo(
    () => ['Any date', ...Array.from(new Set(state.activity.map(e => e.dateGroup)))],
    [state.activity],
  )

  const filtered = useMemo(() => {
    const q = staffFilter.trim().toLowerCase()
    return state.activity.filter(evt => {
      const matchStaff = !q || evt.actor.toLowerCase().includes(q) || evt.item.toLowerCase().includes(q)
      const matchAction = actionFilter === 'All actions' || evt.action === actionFilter
      const matchDate = dateFilter === 'Any date' || evt.dateGroup === dateFilter
      return matchStaff && matchAction && matchDate
    })
  }, [state.activity, staffFilter, actionFilter, dateFilter])

  function clearFilters() {
    setStaffFilter('')
    setActionFilter('All actions')
    setDateFilter('Any date')
  }

  return (
    <>
      <Breadcrumb area="Account Management" to={accountsBase} current="Staff activity log" />
      <Header
        title="Staff activity log"
        actions={<Link className="staff-button" to={accountsBase}>Back to accounts</Link>}
      />

      <Panel title="Search and filter">
        <div className="accounts-filters">
          <label className="staff-field">
            <span>Staff member</span>
            <input
              type="search"
              value={staffFilter}
              placeholder="All staff"
              onChange={e => setStaffFilter(e.target.value)}
            />
          </label>
          <label className="staff-field">
            <span>Action</span>
            <select value={actionFilter} onChange={e => setActionFilter(e.target.value)}>
              {actionOptions.map(opt => <option key={opt}>{opt}</option>)}
            </select>
          </label>
          <label className="staff-field">
            <span>Date range</span>
            <select value={dateFilter} onChange={e => setDateFilter(e.target.value)}>
              {dateOptions.map(opt => <option key={opt}>{opt}</option>)}
            </select>
          </label>
          <button type="button" className="staff-button workflow-clear-filters" onClick={clearFilters}>
            Clear filters
          </button>
        </div>

        <div className="accounts-table-wrap">
          <table className="accounts-table">
            <thead>
              <tr>
                <th>Date / time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Item</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="accounts-state-message">
                      <h3>No matching activity</h3>
                      <p>Clear the filters to see recorded sample events.</p>
                      <button type="button" className="staff-button" onClick={clearFilters}>Clear filters</button>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(evt => (
                  <tr key={evt.id}>
                    <td>{evt.dateLabel}</td>
                    <td>{evt.actor}</td>
                    <td>{evt.action}</td>
                    <td>{evt.item}</td>
                    <td>
                      <button type="button" className="staff-button" onClick={() => setSelectedEvent(evt)}>
                        Open
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="accounts-footer">
          <span className="staff-caption">Showing {filtered.length} records · Sample data</span>
          <div className="accounts-pagination" aria-label="Pagination">
            <button type="button" className="staff-button" disabled>Previous</button>
            <strong>1</strong>
            <button type="button" className="staff-button" disabled>Next</button>
          </div>
        </div>
      </Panel>

      <section className="staff-panel">
        <div className="accounts-inset">
          <strong>Immutable activity history</strong>
          <p>Account changes and review decisions retain the actor, timestamp and recorded explanation. All events shown are samples.</p>
        </div>
      </section>

      <p className="accounts-page-note">{sampleFooter}</p>

      <Dialog
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        aria-labelledby="decision-details-title"
        slotProps={{ paper: { className: 'staff staff-dialog accounts-dialog-audit' } }}
      >
        {selectedEvent && (
          <div className="accounts-dialog-body">
            <div>
              <h2 id="decision-details-title">Decision details</h2>
              <p className="staff-caption">Immutable review history · Sample event</p>
            </div>
            <div className="accounts-meta-item">
              <span>Item and decision</span>
              <p>{selectedEvent.item} · {selectedEvent.action}</p>
            </div>
            <div className="accounts-meta-item">
              <span>Reviewer</span>
              <p>{selectedEvent.reviewer}</p>
            </div>
            <div className="accounts-meta-item">
              <span>Date and time</span>
              <p>{selectedEvent.fullDate}</p>
            </div>
            <div className="accounts-meta-item">
              <span>Full note</span>
              <p>{selectedEvent.note}</p>
            </div>
            <div className="accounts-inset accounts-success">
              <strong>{selectedEvent.checksTitle}</strong>
              <p>{selectedEvent.checksBody}</p>
            </div>
            <div className="accounts-actions-end">
              <button type="button" className="staff-button staff-primary" onClick={() => setSelectedEvent(null)}>
                Back to activity
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  )
}

const outcomeCopy = {
  created: {
    title: 'Staff account created',
    badge: 'Invited',
    heading: 'Verifier account created',
    body: 'The invitation is ready for the sample staff email. First sign-in requires a new password.',
    primary: ['Back to accounts', accountsBase],
    secondary: ['Activity log', `${accountsBase}/activity`],
  },
  saved: {
    title: 'Account changes saved',
    badge: 'Saved',
    heading: 'Account changes saved',
    body: 'Verifier access was updated. The event is recorded in the activity log.',
    primary: ['Back to accounts', accountsBase],
    secondary: ['Activity log', `${accountsBase}/activity`],
  },
  password: {
    title: 'Password changed',
    badge: 'Saved',
    heading: 'Password changed',
    body: 'Your password has been updated. Use it the next time you sign in.',
    primary: ['Back to my account', `${accountsBase}/me`],
    secondary: null,
  },
}

function OutcomeView({ state }) {
  const { kind } = useParams()
  const config = outcomeCopy[kind]
  if (!config) return <Navigate to={accountsBase} replace />

  const message = kind === 'saved' && state.lastOutcome?.body ? state.lastOutcome.body : config.body

  return (
    <>
      <Breadcrumb area="Account Management" to={accountsBase} current={config.title} />
      <Header title={config.title} />

      <section className="staff-panel accounts-outcome" style={{ padding: 24 }}>
        <Badge tone="success">{config.badge}</Badge>
        <h2>{config.heading}</h2>
        <p style={{ color: 'var(--staff-muted)' }}>{message}</p>
        <div className="staff-button-row">
          {config.secondary && (
            <Link className="staff-button" to={config.secondary[1]}>{config.secondary[0]}</Link>
          )}
          <Link className="staff-button staff-primary" to={config.primary[1]}>{config.primary[0]}</Link>
        </div>
      </section>

      <p className="accounts-page-note">{sampleFooter}</p>
    </>
  )
}

export default function AccountManagement() {
  const [state, setState] = useState(loadAccountsState)
  const navigate = useNavigate()

  useEffect(() => {
    saveAccountsState(state)
  }, [state])

  function addEvent(prev, { action, item, note, checksTitle, checksBody }) {
    const t = formatEventTime()
    return [
      {
        id: `evt-${Date.now()}`,
        dateLabel: t.dateLabel,
        fullDate: t.fullDate,
        dateGroup: t.dateGroup,
        actor: 'Harry · Admin',
        reviewer: 'Harry (sample) · Admin',
        action,
        item,
        note,
        checksTitle,
        checksBody,
      },
      ...prev.activity,
    ]
  }

  function handleCreate({ name, email, access }) {
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'verifier'}-${Date.now()}`
    setState(prev => ({
      ...prev,
      accounts: [
        ...prev.accounts,
        {
          id: slug,
          name,
          displayName: name,
          email,
          role: 'Verifier',
          access,
          status: 'Invited',
          lastSignIn: 'Not yet',
          verification: 'Pending first sign-in',
          protectedType: null,
        },
      ],
      activity: addEvent(prev, {
        action: 'Created account',
        item: name,
        note: `Invited ${email} as Verifier with ${access} access. Temporary password required at first sign-in.`,
        checksTitle: 'Account invitation recorded',
        checksBody: 'Actor, timestamp, and assigned role boundaries are stored in the activity history.',
      }),
      lastOutcome: { kind: 'created' },
    }))
    navigate(`${accountsBase}/outcome/created`)
  }

  function handleSaveAccess(id, nextAccess) {
    setState(prev => {
      const target = prev.accounts.find(a => a.id === id)
      if (!target) return prev
      return {
        ...prev,
        accounts: prev.accounts.map(a => (a.id === id ? { ...a, access: nextAccess } : a)),
        activity: addEvent(prev, {
          action: 'Updated access',
          item: target.name,
          note: `Changed Verifier access for ${target.email} to ${nextAccess}.`,
          checksTitle: 'Access update recorded',
          checksBody: 'Actor, timestamp, and updated access level are stored in the activity history.',
        }),
        lastOutcome: { kind: 'saved', body: `Verifier access was updated to ${nextAccess}. The event is recorded in the activity log.` },
      }
    })
    navigate(`${accountsBase}/outcome/saved`)
  }

  function handleToggleDisable(id) {
    setState(prev => {
      const target = prev.accounts.find(a => a.id === id)
      if (!target) return prev
      const nextStatus = target.status === 'Disabled' ? 'Active' : 'Disabled'
      return {
        ...prev,
        accounts: prev.accounts.map(a => (a.id === id ? { ...a, status: nextStatus } : a)),
        activity: addEvent(prev, {
          action: nextStatus === 'Disabled' ? 'Disabled account' : 'Enabled account',
          item: target.name,
          note: `${nextStatus === 'Disabled' ? 'Disabled' : 'Re-enabled'} access for ${target.email}. Recorded reviews were retained.`,
          checksTitle: 'Account status recorded',
          checksBody: 'Actor, timestamp, and status transition are stored in the activity history.',
        }),
        lastOutcome: {
          kind: 'saved',
          body: `${target.name} is now ${nextStatus}. The event is recorded in the activity log.`,
        },
      }
    })
    navigate(`${accountsBase}/outcome/saved`)
  }

  function handleResetPassword(id) {
    setState(prev => {
      const target = prev.accounts.find(a => a.id === id)
      if (!target) return prev
      return {
        ...prev,
        activity: addEvent(prev, {
          action: 'Reset access',
          item: target.name,
          note: `Temporary password reset issued for ${target.email}. Password change is required on next sign-in.`,
          checksTitle: 'Password reset recorded',
          checksBody: 'Actor, timestamp, and account target are stored in the activity history.',
        }),
        lastOutcome: {
          kind: 'saved',
          body: `A temporary password reset was recorded for ${target.email}. They must change it at their next sign-in.`,
        },
      }
    })
    navigate(`${accountsBase}/outcome/saved`)
  }

  function handleCredentialDecision(id, decision, note) {
    setState(prev => {
      const target = prev.accounts.find(a => a.id === id)
      if (!target || !target.credentialRequest) return prev
      const req = target.credentialRequest
      const approved = decision === 'approved'
      return {
        ...prev,
        accounts: prev.accounts.map(a =>
          a.id === id
            ? {
                ...a,
                profession: approved ? req.requestedProfession : a.profession,
                affiliation: approved ? req.requestedAffiliation : a.affiliation,
                credentialRequest: {
                  ...req,
                  status: approved ? 'Approved' : 'Returned with notes',
                },
              }
            : a,
        ),
        activity: addEvent(prev, {
          action: approved ? 'Approved credential update' : 'Returned credential request',
          item: target.name,
          note: approved
            ? `Approved update to ${req.requestedProfession} · ${req.requestedAffiliation}.`
            : `Returned credential change request with note: ${note}`,
          checksTitle: approved ? 'Credential update recorded' : 'Return note recorded',
          checksBody: 'Actor, timestamp, and explanation are stored in the activity history.',
        }),
        lastOutcome: {
          kind: 'saved',
          body: approved
            ? 'Credential change request was approved. The event is recorded in the activity log.'
            : 'Credential change request was returned with notes. The event is recorded in the activity log.',
        },
      }
    })
    navigate(`${accountsBase}/outcome/saved`)
  }

  function handleChangePassword() {
    setState(prev => ({
      ...prev,
      activity: addEvent(prev, {
        action: 'Changed password',
        item: 'Harry · Admin',
        note: 'Updated own account password locally in the preview.',
        checksTitle: 'Security event recorded',
        checksBody: 'Password values are never stored or displayed in the activity log.',
      }),
      lastOutcome: { kind: 'password' },
    }))
    navigate(`${accountsBase}/outcome/password`)
  }

  function handleSignOutOthers() {
    setState(prev => ({
      ...prev,
      devices: prev.devices.filter(d => d.current),
      activity: addEvent(prev, {
        action: 'Signed out sessions',
        item: 'Harry · Admin',
        note: 'Signed out all other active devices while keeping this browser session open.',
        checksTitle: 'Session event recorded',
        checksBody: 'Only this current browser session remains active in the preview.',
      }),
    }))
  }

  return (
    <StaffShell area="Account Management">
      <Routes>
        <Route index element={<AccountsList state={state} onCreate={handleCreate} />} />
        <Route path="me" element={<MyAccount state={state} onChangePassword={handleChangePassword} onSignOutOthers={handleSignOutOthers} />} />
        <Route path="activity" element={<ActivityLog state={state} />} />
        <Route path="outcome/:kind" element={<OutcomeView state={state} />} />
        <Route path=":id/credential-request" element={<CredentialRequestReview state={state} onDecision={handleCredentialDecision} />} />
        <Route
          path=":id"
          element={
            <ManageVerifier
              state={state}
              onSaveAccess={handleSaveAccess}
              onToggleDisable={handleToggleDisable}
              onResetPassword={handleResetPassword}
            />
          }
        />
        <Route path="*" element={<Navigate to={accountsBase} replace />} />
      </Routes>
    </StaffShell>
  )
}
