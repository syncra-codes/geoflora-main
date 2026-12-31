// Staff accounts against the API. The Admin manages Verifiers; the Super Admin also manages Admins.
// AccountManagement.jsx and AdminOversight.jsx are the preview's versions.
import { useCallback, useState } from 'react'
import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { ChangePassword, SignedInDevices } from '../../components/AccountSecurity'
import { ActionDialog, Badge, Breadcrumb, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { Field, Loading } from '../verifier/verifierParts'
import { useAuth } from '../../auth/useAuth.js'
import { accounts } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { when } from '../admin-workflow/reviewText.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'
import { safeHref } from '../../utils/safeHref.js'
import '../admin-workflow/workflow.css'
import '../verifier/verifier.css'
import './accounts.css'

const AREAS = {
  admin: { base: '/admin/accounts', title: 'Account Management', one: 'Verifier', many: 'Verifiers' },
  super_admin: { base: '/super-admin/accounts', title: 'Admin account oversight', one: 'Admin', many: 'Admins' },
}
const ACCESS = { read_write: 'Read and write', read_only: 'Read only' }
const STATUS = { invited: ['warning', 'Invited'], active: ['success', 'Active'], disabled: ['neutral', 'Disabled'] }
const stack = { display: 'grid', gap: 14 }

const sent = account => account.emailStatus === 'sent'
  ? `A temporary password was emailed to ${account.email}.`
  : `The email to ${account.email} did not go out. Send a new password, or send it again from Email delivery.`

function Pager({ page, total, shown, onPage }) {
  return (
    <div className="staff-evidence-row workflow-page-count">
      <p className="staff-caption" role="status">Showing {shown} of {total}</p>
      <div className="staff-inline">
        <button type="button" className="staff-button" disabled={page === 1} onClick={() => onPage(page - 1)}>Previous</button>
        <b aria-label={`Page ${page}`}>{page}</b>
        <button type="button" className="staff-button" disabled={page * 20 >= total} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  )
}

function CreateDialog({ role, onClose, onCreated }) {
  const [form, setForm] = useState({ displayName: '', email: '', accessLevel: 'read_write' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = event => setForm(before => ({ ...before, [event.target.name]: event.target.value }))

  async function create() {
    setBusy(true)
    setError('')
    try {
      onCreated(await accounts.create({ ...form, role }))
    } catch (caught) {
      setError([errorText(caught), ...(caught.details ?? []).map(detail => detail.message)].join(' '))
      setBusy(false)
    }
  }

  return (
    <ActionDialog title={`Create ${AREAS[role].one} account`} confirm="Create account" onClose={onClose} onConfirm={create}
      error={error} disabled={busy || !form.displayName.trim() || !form.email.trim()}>
      <label className="staff-field">Name *<input name="displayName" autoComplete="off" data-initial-focus maxLength={100} value={form.displayName} onChange={set} /></label>
      <label className="staff-field">Email *<input type="email" name="email" autoComplete="off" maxLength={254} value={form.email} onChange={set} /></label>
      <label className="staff-field">Access<select name="accessLevel" value={form.accessLevel} onChange={set}>
        {Object.entries(ACCESS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <p className="staff-caption">The name cannot be changed later. A temporary password is sent by email.</p>
    </ActionDialog>
  )
}

function AccountList({ role }) {
  const area = AREAS[role]
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const debouncedQ = useDebouncedValue(q)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState(null)
  const load = useCallback(() => accounts.list({ role, q: debouncedQ, status, page }), [role, debouncedQ, status, page])
  const { data, error, reload } = useLoad(load)
  const readOnly = user?.accessLevel === 'read_only'

  return (
    <>
      <PageTitle title={area.title} description={`The ${area.many} who can sign in.`} />
      <div className="staff-button-row">
        {!readOnly && <button type="button" className="staff-button staff-primary" onClick={() => setCreating(true)}>Create {area.one} account</button>}
        <Link className="staff-button" to={`${area.base}/me`}>My account</Link>
        <Link className="staff-button" to={`${area.base}/activity`}>Activity log</Link>
        {role === 'admin' && user?.isOwner && <Link className="staff-button" to={AREAS.super_admin.base}>Admin accounts</Link>}
        {role === 'super_admin' && <Link className="staff-button" to={AREAS.admin.base}>Verifier accounts</Link>}
      </div>
      {created && <Notice tone={created.emailStatus === 'sent' ? 'success' : 'warning'} title={`${created.displayName} was added`}>{sent(created)}</Notice>}
      <section className="staff-panel workflow-panel" aria-label={area.many}>
        <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
          <label className="staff-field">Search<input type="search" name="account-search" autoComplete="off" maxLength={200}
            placeholder="Name or email" value={q} onChange={event => { setQ(event.target.value); setPage(1) }} /></label>
          <label className="staff-field">Status<select name="account-status" value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}>
            <option value="">All</option>
            {Object.entries(STATUS).map(([value, [, label]]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
        {!data ? <Loading what="Accounts" error={error} reload={reload} /> : <>
          {data.rows.length === 0 && <p>{q.trim() || status ? 'No matching accounts.' : `No ${area.one} accounts yet.`}</p>}
          {data.rows.map(account => <div className="workflow-inset workflow-release-item" key={account.id}>
            <div><strong>{account.displayName}</strong>
              <p className="staff-caption">{[account.email, ACCESS[account.accessLevel], account.lastLoginAt ? `Last sign-in ${when(account.lastLoginAt)}` : 'Never signed in'].join(' · ')}</p></div>
            <div className="staff-inline">
              {account.isOwner && <Badge tone="info">Super Admin</Badge>}
              {account.credentialPending && <Badge tone="warning">Credential request</Badge>}
              <Badge tone={STATUS[account.status][0]}>{STATUS[account.status][1]}</Badge>
              <Link className="staff-button" to={`${area.base}/${account.id}`} aria-label={`Open ${account.displayName}`}>Open</Link>
            </div>
          </div>)}
          <Pager page={page} total={data.total} shown={data.rows.length} onPage={setPage} />
        </>}
      </section>
      {creating && <CreateDialog role={role} onClose={() => setCreating(false)}
        onCreated={account => { setCreating(false); setCreated(account); reload() }} />}
    </>
  )
}

function CredentialReview({ request, account, readOnly, onDecided }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function decide(decision) {
    setBusy(true)
    setError('')
    try {
      await accounts.decide(request.id, decision, decision === 'return' ? note : '')
      onDecided()
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }

  return (
    <Panel title="Credential change request" extra={<Badge tone="warning">Waiting for you</Badge>}>
      {request.profession && <Field label="Profession">{`${account.profession || 'Not given'} → ${request.profession}`}</Field>}
      {request.affiliation && <Field label="Affiliation">{`${account.affiliation || 'Not given'} → ${request.affiliation}`}</Field>}
      <Field label="Reason">{request.reason}</Field>
      {(() => {
        const href = safeHref(request.evidenceUrl, { allowRelativeApi: true })
        return href ? <div><a className="staff-button" href={href} target="_blank" rel="noopener noreferrer">Open supporting document</a></div> : null
      })()}
      {!readOnly && <>
        <label className="staff-field">Note (needed to return)<textarea name="note" autoComplete="off" maxLength={500} value={note} onChange={event => setNote(event.target.value)} /></label>
        {error && <p role="alert" className="staff-danger-text">{error}</p>}
        <div className="staff-button-row">
          <button type="button" className="staff-button staff-primary" disabled={busy} onClick={() => decide('approve')}>Approve change</button>
          <button type="button" className="staff-button" disabled={busy || !note.trim()} onClick={() => decide('return')}>Return request</button>
        </div>
      </>}
    </Panel>
  )
}

const changes = {
  access: account => ({
    title: account.accessLevel === 'read_only' ? 'Allow changes?' : 'Make this account read-only?',
    confirm: 'Save access',
    body: { accessLevel: account.accessLevel === 'read_only' ? 'read_write' : 'read_only' },
  }),
  status: account => account.status === 'disabled'
    ? { title: 'Enable this account?', confirm: 'Enable account', body: { status: 'active' } }
    : { title: 'Disable this account?', confirm: 'Disable account', body: { status: 'disabled' }, destructive: true },
  password: () => ({ title: 'Send a new temporary password?', confirm: 'Send password' }),
}

function ManageAccount({ role }) {
  const area = AREAS[role]
  const { id } = useParams()
  const { user } = useAuth()
  const load = useCallback(() => accounts.get(id), [id])
  const { data, error, reload } = useLoad(load)
  const [asking, setAsking] = useState(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const [done, setDone] = useState('')
  const account = data?.id === id ? data : undefined
  const readOnly = user?.accessLevel === 'read_only'

  async function apply() {
    setBusy(true)
    setFailure('')
    try {
      if (asking.body) {
        await accounts.change(id, asking.body)
        setDone('Saved.')
      } else {
        setDone(sent(await accounts.resetPassword(id)))
      }
      setAsking(null)
      reload()
    } catch (caught) {
      setFailure(errorText(caught))
    }
    setBusy(false)
  }

  return (
    <>
      <Breadcrumb area={area.title} to={area.base} current="Manage account" />
      {!account ? <Loading what="The account" error={error} reload={reload} /> : <>
        <PageTitle title={account.displayName} description={account.email}
          status={<Badge tone={STATUS[account.status][0]}>{STATUS[account.status][1]}</Badge>} />
        {done && <Notice tone="info" title={done} />}
        {account.credentialRequest && <CredentialReview request={account.credentialRequest} account={account} readOnly={readOnly}
          onDecided={() => { setDone('The request was decided.'); reload() }} />}
        <Panel title="Account">
          <Field label="Role">{account.isOwner ? 'Super Admin' : area.one}</Field>
          <Field label="Access">{ACCESS[account.accessLevel]}</Field>
          <Field label="Profession">{account.profession}</Field>
          <Field label="Affiliation">{account.affiliation}</Field>
          <Field label="Last sign-in">{account.lastLoginAt ? when(account.lastLoginAt) : 'Never'}</Field>
          {account.isOwner && <p className="staff-caption">The Super Admin account cannot be disabled or made read-only.</p>}
          {!readOnly && account.id !== user?.id && !account.isOwner && <div className="staff-button-row">
            {Object.entries({ access: 'Change access', status: account.status === 'disabled' ? 'Enable account' : 'Disable account', password: 'Send new password' })
              .filter(([key]) => key !== 'password' || account.status !== 'disabled')
              .map(([key, label]) => <button type="button" className="staff-button" key={key}
                onClick={() => { setFailure(''); setAsking(changes[key](account)) }}>{label}</button>)}
          </div>}
        </Panel>
        <Panel title="Recent activity">
          {account.activity.length === 0 && <p>Nothing yet.</p>}
          {account.activity.map(item => <div key={`${item.createdAt}${item.summary}`}>
            <strong>{item.summary}</strong><p className="staff-caption">{item.actorName} · {when(item.createdAt)}</p></div>)}
        </Panel>
      </>}
      {asking && <ActionDialog title={asking.title} confirm={asking.confirm} destructive={asking.destructive} error={failure}
        disabled={busy} onClose={() => setAsking(null)} onConfirm={apply}>
        <p>{account.displayName} · {account.email}</p>
      </ActionDialog>}
    </>
  )
}

function MyAccount({ role }) {
  const area = AREAS[role]
  const { user } = useAuth()
  return (
    <>
      <Breadcrumb area={area.title} to={area.base} current="My account" />
      <PageTitle title="My account" description={`${user?.displayName} · ${user?.email}`} />
      <div style={stack}>
        <ChangePassword />
        <SignedInDevices />
      </div>
    </>
  )
}

const targets = {
  plant: 'Plants', record: 'Map records', sighting: 'Sightings', source: 'Sources', nameIssue: 'Names',
  release: 'Versions', user: 'Accounts', setting: 'Shared texts',
}

function ActivityLog({ role }) {
  const area = AREAS[role]
  const [filters, setFilters] = useState({ dateFrom: '', dateTo: '', targetType: '', actorId: '' })
  const [page, setPage] = useState(1)
  const loadPeople = useCallback(() => accounts.list({ page: 1 }), [])
  const people = useLoad(loadPeople).data?.rows ?? []
  const load = useCallback(() => accounts.activity({ ...filters, page }), [filters, page])
  const { data, error, reload } = useLoad(load)
  const set = event => { setFilters(before => ({ ...before, [event.target.name]: event.target.value })); setPage(1) }

  return (
    <>
      <Breadcrumb area={area.title} to={area.base} current="Activity log" />
      <PageTitle title="Staff activity log" description="Who did what. Entries cannot be changed." />
      <section className="staff-panel workflow-panel" aria-label="Activity">
        <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
          <label className="staff-field">From<input type="date" name="dateFrom" value={filters.dateFrom} onChange={set} /></label>
          <label className="staff-field">To<input type="date" name="dateTo" value={filters.dateTo} onChange={set} /></label>
          <label className="staff-field">About<select name="targetType" value={filters.targetType} onChange={set}>
            <option value="">Everything</option>
            {Object.entries(targets).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label className="staff-field">Person<select name="actorId" value={filters.actorId} onChange={set}>
            <option value="">Everyone</option>
            {people.map(person => <option key={person.id} value={person.id}>{person.displayName}</option>)}
          </select></label>
        </div>
        {!data ? <Loading what="The activity log" error={error} reload={reload} /> : <>
          {data.rows.length === 0 && <p>No matching entries.</p>}
          {data.rows.map(entry => <div className="workflow-inset" key={entry.id}>
            <strong>{entry.summary}</strong><p className="staff-caption">{entry.actorName} · {when(entry.createdAt)}</p></div>)}
          <Pager page={page} total={data.total} shown={data.rows.length} onPage={setPage} />
        </>}
      </section>
    </>
  )
}

export default function AccountsLive({ role }) {
  const area = AREAS[role]
  return (
    <StaffShell area="Account Management">
      <Routes>
        <Route index element={<AccountList key={role} role={role} />} />
        <Route path="me" element={<MyAccount role={role} />} />
        <Route path="activity" element={<ActivityLog role={role} />} />
        <Route path=":id" element={<ManageAccount role={role} />} />
        <Route path="*" element={<Navigate to={area.base} replace />} />
      </Routes>
    </StaffShell>
  )
}
