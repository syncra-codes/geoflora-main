import { useEffect, useMemo, useState } from 'react'
import { Dialog } from '@mui/material'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import MenuIcon from '@mui/icons-material/Menu'
import brand from '../../assets/staff/editor-official-white-mark.png'
import dashboard from '../../assets/staff/editor-icon-layout-dashboard.svg'
import leaf from '../../assets/staff/editor-icon-leaf.svg'
import map from '../../assets/staff/editor-icon-map-pinned.svg'
import library from '../../assets/staff/editor-icon-library-big.svg'
import review from '../../assets/staff/editor-icon-list-checks.svg'
import publish from '../../assets/staff/editor-icon-upload-cloud.svg'
import users from '../../assets/staff/editor-icon-users-round.svg'
import { Badge, Breadcrumb, Panel } from '../admin-workflow/workflowUi'
import { useStaffLine, useStaffName } from '../../auth/useAuth.js'
import { apiMode, auth } from '../../services/index.js'
import {
  formatOversightTime,
  loadOversightState,
  oversightBase,
  saveOversightState,
  statusTone,
  validateNewAdmin,
  validatePassword,
} from './oversightData'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-700.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import '../../components/staff.css'
import '../admin-workflow/workflow.css'
import './oversight.css'

const subtitle = 'Manage staff access with clear role boundaries and recorded changes.'
const sampleFooter = 'Sample records and evidence for analyst review.'

const railItems = [
  ['Dashboard', dashboard, '/admin'],
  ['Plant Data', leaf, '/catalog'],
  ['GIS', map],
  ['Sources Library', library, '/admin/sources'],
  ['Review Queue', review, '/admin/review'],
  ['Publish', publish, '/admin/publish'],
  ['Admin account oversight', users, oversightBase],
]

function SuperAdminShell({ children }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const navigate = useNavigate()
  const me = useStaffName({ name: 'Harry', initial: 'H', subtitle: 'Super Admin' })

  return (
    <div className="staff staff-shell">
      <a className="staff-skip" href="#staff-main">Skip to content</a>
      <aside className="staff-rail">
        <div className="staff-rail-header">
          <Link className="staff-brand" to={oversightBase}><img src={brand} width="22" height="30" alt="" />GeoFlora</Link>
          <button
            type="button"
            className="staff-menu"
            aria-label="Super Admin navigation"
            aria-expanded={menuOpen}
            aria-controls="sa-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <MenuIcon fontSize="small" />
          </button>
        </div>
        <div className="staff-rail-body" data-open={menuOpen} id="sa-navigation">
          <p className="staff-eyebrow">Super Admin workspace</p>
          <nav aria-label="Super Admin workspace">
            {railItems.map(([label, icon, path]) => {
              const content = <><img src={icon} width="17" height="17" alt="" />{label}</>
              return path ? (
                <Link
                  key={label}
                  to={path}
                  aria-current={path === oversightBase ? 'location' : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  {content}
                </Link>
              ) : (
                <span key={label} aria-disabled="true">
                  {content}<span className="staff-visually-hidden"> (unavailable)</span>
                </span>
              )
            })}
          </nav>
          <div className="staff-account-area">
            <div className="staff-account">
              <span className="staff-avatar" aria-hidden="true">{me.initial}</span>
              <div><strong>{me.name}</strong><small>{me.subtitle}</small></div>
            </div>
            <button type="button" className="staff-button sa-signout-btn" onClick={() => { setSignOutError(''); setSignOutOpen(true) }}>
              Sign out
            </button>
          </div>
        </div>
      </aside>
      <main className="staff-main" id="staff-main" tabIndex={-1}>{children}</main>

      <Dialog
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        aria-labelledby="sa-signout-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="sa-dialog-body">
          <span className="staff-caption" style={{ fontWeight: 700, color: 'var(--staff-text)' }}>Admin access</span>
          <h2 id="sa-signout-title">Sign out of GeoFlora?</h2>
          <p>Save your work before signing out. Unsaved changes may be lost.</p>
          {signOutError && <p role="alert">{signOutError}</p>}
          <div className="sa-actions-end">
            <button type="button" className="staff-button" onClick={() => setSignOutOpen(false)}>Cancel</button>
            <button
              type="button"
              className="staff-button staff-primary"
              onClick={async () => {
                setSignOutError('')
                try {
                  if (apiMode) await auth.signOut()
                  navigate('/admin/access/signed-out')
                } catch {
                  setSignOutError('Could not reach the server, so you are still signed in. Try again.')
                }
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}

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

function CreateAdminDialog({ open, onClose, accounts, onCreate }) {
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
    const nextErrors = validateNewAdmin({ name, email }, accounts)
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
      aria-labelledby="sa-create-admin-title"
      slotProps={{ paper: { className: 'staff staff-dialog sa-dialog-wide' } }}
    >
      <form className="sa-dialog-body" onSubmit={handleSubmit} noValidate>
        <div>
          <h2 id="sa-create-admin-title">Create Admin account</h2>
          <p className="staff-caption">Invite a staff member to the workspace.</p>
        </div>
        <label className="staff-field">
          <span>Full name *</span>
          <input type="text" value={name} placeholder="New admin (sample)" onChange={e => setName(e.target.value)} />
          {errors.name
            ? <span className="sa-error-text">{errors.name}</span>
            : <span className="sa-page-note">Set once. The name cannot be changed later.</span>}
        </label>
        <label className="staff-field">
          <span>Staff email *</span>
          <input type="email" value={email} placeholder="new.admin@example.test" onChange={e => setEmail(e.target.value)} />
          {errors.email && <span className="sa-error-text">{errors.email}</span>}
        </label>
        <label className="staff-field">
          <span>Role</span>
          <input type="text" value="Admin" readOnly aria-readonly="true" style={{ background: '#f2f0eb' }} />
        </label>
        <label className="staff-field">
          <span>Access *</span>
          <select value={access} onChange={e => setAccess(e.target.value)}>
            <option value="Read and write">Read and write</option>
            <option value="Read only">Read only</option>
          </select>
        </label>
        <div className="sa-inset">
          <strong>First sign-in</strong>
          <p>A temporary password and sign-in link are emailed. The staff member must set a new password at first sign-in.</p>
        </div>
        <div className="sa-actions-end">
          <button type="button" className="staff-button" onClick={handleClose}>Cancel</button>
          <button type="submit" className="staff-button staff-primary">Create account</button>
        </div>
      </form>
    </Dialog>
  )
}

function OversightList({ state, onCreate }) {
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('All roles')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [createOpen, setCreateOpen] = useState(false)
  const [createdOpen, setCreatedOpen] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.accounts.filter(acc => {
      const matchQ = !q || acc.displayName.toLowerCase().includes(q) || acc.email.toLowerCase().includes(q)
      const matchRole = roleFilter === 'All roles' || acc.role === roleFilter
      const matchStatus = statusFilter === 'All statuses' || acc.status === statusFilter
      return matchQ && matchRole && matchStatus
    })
  }, [state.accounts, query, roleFilter, statusFilter])

  function clearFilters() {
    setQuery('')
    setRoleFilter('All roles')
    setStatusFilter('All statuses')
  }

  return (
    <>
      <Breadcrumb area="Admin account oversight" to={oversightBase} current="Staff accounts" />
      <Header
        title="Admin account oversight"
        actions={
          <>
            <Link className="staff-button" to={`${oversightBase}/me`}>My account</Link>
            <Link className="staff-button" to={`${oversightBase}/activity`}>Activity log</Link>
            <button type="button" className="staff-button staff-primary" onClick={() => setCreateOpen(true)}>
              Create Admin account
            </button>
          </>
        }
      />

      <Panel title="Search and filter">
        <div className="sa-filters">
          <label className="staff-field">
            <span>Search</span>
            <input type="search" value={query} placeholder="Staff name or email" onChange={e => setQuery(e.target.value)} />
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
          <button type="button" className="staff-button workflow-clear-filters" onClick={clearFilters}>Clear filters</button>
        </div>

        <div className="sa-table-wrap">
          <table className="sa-table">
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
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="sa-state-message">
                      <h3>No matching results</h3>
                      <p>Try a different search or clear the current filters.</p>
                      <button type="button" className="staff-button" onClick={clearFilters}>Clear filters</button>
                    </div>
                  </td>
                </tr>
              ) : filtered.map(acc => (
                <tr key={acc.id}>
                  <td>
                    <strong>{acc.displayName}</strong>
                    {acc.email && <span className="sa-email">{acc.email}</span>}
                  </td>
                  <td>{acc.access}</td>
                  <td><Badge tone={statusTone(acc.status)}>{acc.status}</Badge></td>
                  <td>{acc.lastSignIn}</td>
                  <td>
                    {acc.protectedType === 'self'
                      ? 'Locked identity'
                      : acc.protectedType === 'super-admin'
                        ? 'Protected'
                        : <Link className="staff-button" to={`${oversightBase}/${acc.id}`}>Open</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="sa-footer">
          <span className="staff-caption">Showing {filtered.length} records · Sample data</span>
          <div className="sa-pagination" aria-label="Pagination">
            <button type="button" className="staff-button" disabled>Previous</button>
            <strong>1</strong>
            <button type="button" className="staff-button" disabled>Next</button>
          </div>
        </div>
      </Panel>

      <section className="staff-panel workflow-stack">
        <div className="sa-inset">
          <strong>Protected identities</strong>
          <p>Admins create and manage Verifiers. Super Admin manages Admin accounts. Your own name and role cannot be edited.</p>
        </div>
        <p className="sa-page-note">{state.accounts.length} sample staff accounts in total · 20 per page</p>
      </section>

      <p className="sa-page-note">{sampleFooter}</p>

      <CreateAdminDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        accounts={state.accounts}
        onCreate={payload => {
          setCreateOpen(false)
          onCreate(payload)
          setCreatedOpen(true)
        }}
      />

      <Dialog
        open={createdOpen}
        onClose={() => setCreatedOpen(false)}
        aria-labelledby="sa-created-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="sa-dialog-body">
          <h2 id="sa-created-title">Admin account created</h2>
          <p>The new Admin account is ready. Share the temporary password securely so the staff member can complete first sign-in.</p>
          <div className="sa-actions-end">
            <button type="button" className="staff-button staff-primary" onClick={() => setCreatedOpen(false)}>
              Back to accounts
            </button>
          </div>
        </div>
      </Dialog>
    </>
  )
}

function ManageAdmin({ state, onSaveAccess, onToggleDisable, onResetPassword }) {
  const { id } = useParams()
  const account = state.accounts.find(a => a.id === id && !a.protectedType)
  const [draftAccess, setDraftAccess] = useState(null)
  const [dialog, setDialog] = useState(null)

  if (!account) return <Navigate to={oversightBase} replace />

  const selectedAccess = draftAccess?.id === account.id ? draftAccess.value : account.access
  const isDisabled = account.status === 'Disabled'

  return (
    <>
      <Breadcrumb area="Account Management" to={oversightBase} current="Manage Admin access" />
      <Header
        title="Manage Admin access"
        actions={<Link className="staff-button" to={oversightBase}>Back to accounts</Link>}
      />

      <section className="staff-panel workflow-stack" style={{ padding: 20, gap: 18 }}>
        <div className="staff-inline">
          <Badge tone="info">{account.role} · Sample</Badge>
          {isDisabled && <Badge tone="danger">Disabled</Badge>}
        </div>

        <div className="sa-meta-grid">
          <div className="sa-meta-item"><span>Name — locked</span><p>{account.name}</p></div>
          <div className="sa-meta-item"><span>Staff email</span><p>{account.email}</p></div>
          <div className="sa-meta-item"><span>Role — locked</span><p>{account.role}</p></div>
          <div className="sa-meta-item"><span>Verification</span><p>{account.verification}</p></div>
        </div>

        <div className="workflow-stack" style={{ gap: 10 }}>
          <h3>Access</h3>
          <div className="sa-access-toggle" role="group" aria-label="Admin access level">
            {['Read only', 'Read and write'].map(option => (
              <button
                key={option}
                type="button"
                className="sa-access-option"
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

        <div className="sa-actions-end">
          <button
            type="button"
            className={isDisabled ? 'staff-button' : 'staff-button sa-danger-solid'}
            onClick={() => setDialog('disable')}
          >
            {isDisabled ? 'Enable account' : 'Disable account'}
          </button>
          <button type="button" className="staff-button" onClick={() => setDialog('reset')}>Reset password</button>
          <button
            type="button"
            className="staff-button staff-primary"
            onClick={() => {
              onSaveAccess(account.id, selectedAccess)
              setDialog('saved')
            }}
          >
            Save access
          </button>
        </div>
      </section>

      <section className="staff-panel">
        <div className="sa-inset">
          <strong>Role boundaries</strong>
          <p>Only Admin access can be managed here. Your own account and the protected Super Admin are excluded.</p>
        </div>
      </section>

      <p className="sa-page-note">{sampleFooter}</p>

      <Dialog
        open={dialog === 'disable'}
        onClose={() => setDialog(null)}
        aria-labelledby="sa-disable-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="sa-dialog-body">
          <h2 id="sa-disable-title">{isDisabled ? 'Enable this Admin account?' : 'Disable this Admin account?'}</h2>
          <p>
            {isDisabled
              ? 'The Admin will be able to sign in again with their current role and access level.'
              : 'The Admin will be signed out and cannot sign in until access is enabled again. This action does not delete their recorded reviews.'}
          </p>
          <div className="sa-meta-item"><span>Staff account</span><p>{account.name} · {account.email}</p></div>
          {!isDisabled && (
            <div className="sa-inset sa-warning">
              <strong>Protected accounts excluded</strong>
              <p>Your own account and the Super Admin cannot be disabled here.</p>
            </div>
          )}
          <div className="sa-actions-end">
            <button type="button" className="staff-button" onClick={() => setDialog(null)}>Cancel</button>
            <button
              type="button"
              className={isDisabled ? 'staff-button staff-primary' : 'staff-button sa-danger-solid'}
              onClick={() => {
                onToggleDisable(account.id)
                setDialog('saved')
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
        aria-labelledby="sa-reset-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="sa-dialog-body">
          <h2 id="sa-reset-title">Reset this Admin password?</h2>
          <p>A new temporary password is sent to the staff email. They must change it at their next sign-in.</p>
          <div className="sa-meta-item"><span>Staff account</span><p>{account.name} · {account.email}</p></div>
          <div className="sa-actions-end">
            <button type="button" className="staff-button" onClick={() => setDialog(null)}>Cancel</button>
            <button
              type="button"
              className="staff-button staff-primary"
              onClick={() => {
                onResetPassword(account.id)
                setDialog('saved')
              }}
            >
              Reset password
            </button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={dialog === 'saved'}
        onClose={() => setDialog(null)}
        aria-labelledby="sa-saved-title"
        slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}
      >
        <div className="sa-dialog-body">
          <h2 id="sa-saved-title">Admin account changes saved</h2>
          <p>Admin access was updated. The change is recorded in the staff activity log.</p>
          <div className="sa-actions-end">
            <Link className="staff-button staff-primary" to={oversightBase}>Back to accounts</Link>
          </div>
        </div>
      </Dialog>
    </>
  )
}

function SuperAdminMyAccount({ state, onChangePassword, onSignOutOthers }) {
  const identity = useStaffLine('Harry · Super Admin · harry@example.test')
  const currentAccount = useStaffLine('Harry · Super Admin')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [errors, setErrors] = useState({})
  const [passwordSavedOpen, setPasswordSavedOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)

  const otherDevices = state.devices.filter(d => !d.current)
  const inputType = showPasswords ? 'text' : 'password'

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
    onChangePassword()
    setPasswordSavedOpen(true)
  }

  return (
    <>
      <Breadcrumb area="Account Management" to={oversightBase} current="My account" />
      <Header title="My account" actions={<Link className="staff-button" to={oversightBase}>Back to accounts</Link>} />

      <div className="sa-my-grid">
        <section className="staff-panel workflow-stack" style={{ padding: 20, gap: 14 }}>
          <div>
            <h2>Change password</h2>
            <p className="staff-caption">{identity}</p>
          </div>
          <form className="workflow-stack" style={{ gap: 14 }} onSubmit={handleSubmit} noValidate>
            <label className="staff-field">
              <span>Current password *</span>
              <input type={inputType} autoComplete="current-password" value={currentPassword} placeholder="••••••••••••" onChange={e => setCurrentPassword(e.target.value)} />
              {errors.currentPassword && <span className="sa-error-text">{errors.currentPassword}</span>}
            </label>
            <label className="staff-field">
              <span>New password *</span>
              <input type={inputType} autoComplete="new-password" value={newPassword} placeholder="••••••••••••" onChange={e => setNewPassword(e.target.value)} />
              {errors.newPassword && <span className="sa-error-text">{errors.newPassword}</span>}
            </label>
            <label className="staff-field">
              <span>Confirm new password *</span>
              <input type={inputType} autoComplete="new-password" value={confirmPassword} placeholder="••••••••••••" onChange={e => setConfirmPassword(e.target.value)} />
              {errors.confirmPassword && <span className="sa-error-text">{errors.confirmPassword}</span>}
            </label>
            <div>
              <button type="button" className="staff-button" aria-pressed={showPasswords} onClick={() => setShowPasswords(!showPasswords)}>
                {showPasswords ? 'Hide passwords' : 'Show passwords'}
              </button>
            </div>
            <div className="sa-inset">
              <strong>Password requirements</strong>
              <p>At least 10 characters, one letter and one number; different from your current password. Confirmation must match.</p>
            </div>
            <div className="sa-actions-end">
              <button type="submit" className="staff-button staff-primary">Save password</button>
            </div>
          </form>
        </section>

        <section className="staff-panel workflow-stack" style={{ padding: 20, gap: 14 }}>
          <h3>Signed-in devices</h3>
          {state.devices.map(device => (
            <div className="sa-device" key={device.id}>
              <strong>{device.label}</strong>
              <span>{device.meta}</span>
            </div>
          ))}
          <button type="button" className="staff-button" disabled={otherDevices.length === 0} onClick={() => setSignOutOpen(true)}>
            Sign out other sessions
          </button>
          <div className="sa-inset">
            <strong>Locked identity</strong>
            <p>Your name and account type cannot be edited. Two-factor sign-in is planned for a later version.</p>
          </div>
        </section>
      </div>

      <p className="sa-page-note">{sampleFooter}</p>

      <Dialog open={passwordSavedOpen} onClose={() => setPasswordSavedOpen(false)} aria-labelledby="sa-pw-saved-title" slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}>
        <div className="sa-dialog-body">
          <h2 id="sa-pw-saved-title">Password changed</h2>
          <p>Your password has been updated. Use it the next time you sign in.</p>
          <div className="sa-actions-end">
            <button type="button" className="staff-button staff-primary" onClick={() => setPasswordSavedOpen(false)}>Back to my account</button>
          </div>
        </div>
      </Dialog>

      <Dialog open={signOutOpen} onClose={() => setSignOutOpen(false)} aria-labelledby="sa-devices-title" slotProps={{ paper: { className: 'staff staff-dialog workflow-dialog' } }}>
        <div className="sa-dialog-body">
          <h2 id="sa-devices-title">Sign out all other devices?</h2>
          <p>This browser stays signed in. All other sessions lose access immediately.</p>
          <div className="sa-meta-item"><span>Current account</span><p>{currentAccount}</p></div>
          <div className="sa-actions-end">
            <button type="button" className="staff-button" onClick={() => setSignOutOpen(false)}>Cancel</button>
            <button type="button" className="staff-button staff-primary" onClick={() => { setSignOutOpen(false); onSignOutOthers() }}>
              Sign out other sessions
            </button>
          </div>
        </div>
      </Dialog>
    </>
  )
}

function OversightActivity({ state }) {
  const [staffFilter, setStaffFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('All actions')
  const [dateFilter, setDateFilter] = useState('Any date')
  const [selectedEvent, setSelectedEvent] = useState(null)

  const actionOptions = useMemo(() => ['All actions', ...Array.from(new Set(state.activity.map(e => e.action)))], [state.activity])
  const dateOptions = useMemo(() => ['Any date', ...Array.from(new Set(state.activity.map(e => e.dateGroup)))], [state.activity])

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
      <Breadcrumb area="Account Management" to={oversightBase} current="Staff activity log" />
      <Header title="Staff activity log" actions={<Link className="staff-button" to={oversightBase}>Back to accounts</Link>} />

      <Panel title="Search and filter">
        <div className="sa-filters">
          <label className="staff-field"><span>Staff member</span><input type="search" value={staffFilter} placeholder="All staff" onChange={e => setStaffFilter(e.target.value)} /></label>
          <label className="staff-field"><span>Action</span><select value={actionFilter} onChange={e => setActionFilter(e.target.value)}>{actionOptions.map(o => <option key={o}>{o}</option>)}</select></label>
          <label className="staff-field"><span>Date range</span><select value={dateFilter} onChange={e => setDateFilter(e.target.value)}>{dateOptions.map(o => <option key={o}>{o}</option>)}</select></label>
          <button type="button" className="staff-button workflow-clear-filters" onClick={clearFilters}>Clear filters</button>
        </div>

        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr><th>Date / time</th><th>Actor</th><th>Action</th><th>Item</th><th>Details</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={5}><div className="sa-state-message"><h3>No matching activity</h3><p>Clear the filters to see recorded sample events.</p><button type="button" className="staff-button" onClick={clearFilters}>Clear filters</button></div></td></tr>
              ) : filtered.map(evt => (
                <tr key={evt.id}>
                  <td>{evt.dateLabel}</td>
                  <td>{evt.actor}</td>
                  <td>{evt.action}</td>
                  <td>{evt.item}</td>
                  <td><button type="button" className="staff-button" onClick={() => setSelectedEvent(evt)}>Open</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="sa-footer">
          <span className="staff-caption">Showing {filtered.length} records · Sample data</span>
          <div className="sa-pagination" aria-label="Pagination">
            <button type="button" className="staff-button" disabled>Previous</button>
            <strong>1</strong>
            <button type="button" className="staff-button" disabled>Next</button>
          </div>
        </div>
      </Panel>

      <section className="staff-panel">
        <div className="sa-inset">
          <strong>Immutable activity history</strong>
          <p>Account changes and review decisions retain the actor, timestamp and recorded explanation. All events shown are samples.</p>
        </div>
      </section>

      <p className="sa-page-note">{sampleFooter}</p>

      <Dialog open={Boolean(selectedEvent)} onClose={() => setSelectedEvent(null)} aria-labelledby="sa-audit-title" slotProps={{ paper: { className: 'staff staff-dialog sa-dialog-audit' } }}>
        {selectedEvent && (
          <div className="sa-dialog-body">
            <div>
              <h2 id="sa-audit-title">Decision details</h2>
              <p className="staff-caption">Immutable review history · Sample event</p>
            </div>
            <div className="sa-meta-item"><span>Item and decision</span><p>{selectedEvent.decisionLabel || `${selectedEvent.item} · ${selectedEvent.action}`}</p></div>
            <div className="sa-meta-item"><span>Reviewer</span><p>{selectedEvent.reviewer}</p></div>
            <div className="sa-meta-item"><span>Date and time</span><p>{selectedEvent.fullDate}</p></div>
            <div className="sa-meta-item"><span>Full note</span><p>{selectedEvent.note}</p></div>
            <div className="sa-inset sa-success"><strong>{selectedEvent.checksTitle}</strong><p>{selectedEvent.checksBody}</p></div>
            <div className="sa-actions-end">
              <button type="button" className="staff-button staff-primary" onClick={() => setSelectedEvent(null)}>Back to activity</button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  )
}

export default function AdminOversight() {
  const [state, setState] = useState(loadOversightState)

  useEffect(() => { saveOversightState(state) }, [state])

  function addEvent(prev, { action, item, note, checksTitle, checksBody }) {
    const t = formatOversightTime()
    return [
      {
        id: `sa-evt-${Date.now()}`,
        dateLabel: t.dateLabel,
        fullDate: t.fullDate,
        dateGroup: t.dateGroup,
        actor: 'Harry · Super Admin',
        reviewer: 'Harry (sample) · Super Admin',
        action,
        item,
        decisionLabel: `${item} · ${action}`,
        note,
        checksTitle,
        checksBody,
      },
      ...prev.activity,
    ]
  }

  function handleCreate({ name, email, access }) {
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'admin'}-${Date.now()}`
    setState(prev => ({
      ...prev,
      accounts: [
        ...prev.accounts,
        { id: slug, name, displayName: name, email, role: 'Admin', access, status: 'Invited', lastSignIn: 'Not yet', verification: 'Pending first sign-in', protectedType: null },
      ],
      activity: addEvent(prev, {
        action: 'Created Admin account',
        item: name,
        note: `Invited ${email} as Admin with ${access} access. Temporary password required at first sign-in.`,
        checksTitle: 'Admin invitation recorded',
        checksBody: 'Actor, timestamp, and assigned role boundaries are stored in the activity history.',
      }),
    }))
  }

  function handleSaveAccess(id, nextAccess) {
    setState(prev => {
      const target = prev.accounts.find(a => a.id === id)
      if (!target) return prev
      return {
        ...prev,
        accounts: prev.accounts.map(a => (a.id === id ? { ...a, access: nextAccess } : a)),
        activity: addEvent(prev, {
          action: 'Updated Admin access',
          item: target.name,
          note: `Changed Admin access for ${target.email} to ${nextAccess}.`,
          checksTitle: 'Access update recorded',
          checksBody: 'Actor, timestamp, and updated access level are stored in the activity history.',
        }),
      }
    })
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
          action: nextStatus === 'Disabled' ? 'Disabled Admin account' : 'Enabled Admin account',
          item: target.name,
          note: `${nextStatus === 'Disabled' ? 'Disabled' : 'Re-enabled'} access for ${target.email}. Recorded reviews were retained.`,
          checksTitle: 'Account status recorded',
          checksBody: 'Actor, timestamp, and status transition are stored in the activity history.',
        }),
      }
    })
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
      }
    })
  }

  function handleChangePassword() {
    setState(prev => ({
      ...prev,
      activity: addEvent(prev, {
        action: 'Changed password',
        item: 'Harry · Super Admin',
        note: 'Updated own account password locally in the preview.',
        checksTitle: 'Security event recorded',
        checksBody: 'Password values are never stored or displayed in the activity log.',
      }),
    }))
  }

  function handleSignOutOthers() {
    setState(prev => ({
      ...prev,
      devices: prev.devices.filter(d => d.current),
      activity: addEvent(prev, {
        action: 'Signed out sessions',
        item: 'Harry · Super Admin',
        note: 'Signed out all other active devices while keeping this browser session open.',
        checksTitle: 'Session event recorded',
        checksBody: 'Only this current browser session remains active in the preview.',
      }),
    }))
  }

  return (
    <SuperAdminShell>
      <Routes>
        <Route index element={<OversightList state={state} onCreate={handleCreate} />} />
        <Route path="me" element={<SuperAdminMyAccount state={state} onChangePassword={handleChangePassword} onSignOutOthers={handleSignOutOthers} />} />
        <Route path="activity" element={<OversightActivity state={state} />} />
        <Route path=":id" element={<ManageAdmin state={state} onSaveAccess={handleSaveAccess} onToggleDisable={handleToggleDisable} onResetPassword={handleResetPassword} />} />
        <Route path="*" element={<Navigate to={oversightBase} replace />} />
      </Routes>
    </SuperAdminShell>
  )
}
