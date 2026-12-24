// Publishing and version history against the API. Publishing.jsx is the preview's version.
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { ActionDialog, Badge, Breadcrumb, Notice, PageTitle, Panel, PublishNavigation } from './workflowUi'
import { Loading } from '../verifier/verifierParts'
import { useAuth } from '../../auth/useAuth.js'
import { releases } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { when } from './reviewText.js'
import { useLoad } from '../../utils/useLoad.js'
import './workflow.css'

const publish = '/admin/publish'
const historyPath = `${publish}/history`
const reviewOf = item => `/admin/review/${item.type}/${item.id}`
const KIND = { plant: 'Catalog entry', record: 'Map record' }
const CHANGE = { new: 'New', updated: 'Updated', removed: 'Removed' }
const count = (total, word) => `${total} ${word}${total === 1 ? '' : 's'}`
const holds = counts => [count(counts.plants, 'plant'), count(counts.records, 'map record'), count(counts.sources, 'source'),
  count(counts.warnings, 'shared text')].join(' · ')
// The server explains what stands in the way, one line per item.
const why = error => [errorText(error), ...(error.details ?? []).map(detail => detail.message)]

function Heading({ title, description }) {
  return (
    <>
      <Breadcrumb area="Publish" to={publish} current={title} />
      <PageTitle title={title} description={description} />
      <PublishNavigation />
    </>
  )
}

function Ready({ data, reload, onPublished }) {
  const { user } = useAuth()
  const readOnly = user?.accessLevel === 'read_only'
  const [skipped, setSkipped] = useState([])
  const [version, setVersion] = useState(data.suggestedVersion)
  const [changelog, setChangelog] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState([])
  const chosen = data.changes.filter(item => !skipped.includes(item.id))
  const failed = data.checks.filter(check => !check.passed)
  const ready = Boolean(version.trim() && changelog.trim())

  async function confirm() {
    setBusy(true)
    setProblems([])
    try {
      onPublished(await releases.publish({ version, changelog, changes: chosen }))
    } catch (caught) {
      setProblems(why(caught))
      setBusy(false)
    }
  }

  return (
    <>
      <Panel title="Live version">
        {data.live ? <p><strong>v{data.live.version}</strong> · published {when(data.live.publishedAt)}</p> : <p>Nothing is published yet.</p>}
      </Panel>
      <div className="workflow-columns workflow-publish-columns">
        <div className="workflow-stack">
          <Panel title="Changes since the live version">
            {data.changes.length === 0 && <p>No approved changes. Entries and records appear here after the Verifier approves them.</p>}
            {data.changes.map(item => <div className="workflow-inset workflow-release-item" key={item.id}>
              <label className="staff-part"><input type="checkbox" checked={!skipped.includes(item.id)}
                onChange={event => setSkipped(before => event.target.checked ? before.filter(id => id !== item.id) : [...before, item.id])} />{item.name}</label>
              <div className="staff-inline"><Badge tone={item.change === 'removed' ? 'warning' : 'info'}>{CHANGE[item.change]}</Badge>
                <span className="staff-caption">{KIND[item.type]}</span>
                <Link className="staff-button staff-subtle" to={reviewOf(item)} aria-label={`Open ${item.name}`}>Open</Link></div>
            </div>)}
            <p className="staff-caption">{chosen.length} of {data.changes.length} chosen</p>
          </Panel>
          <Panel title="Pre-publish checks" extra={<Badge tone={failed.length ? 'warning' : 'success'}>{data.checks.length - failed.length} of {data.checks.length} pass</Badge>}>
            {data.checks.map(check => <div className={`workflow-check-row ${check.passed ? 'workflow-inset' : 'staff-danger'}`} key={check.key}>
              <div><strong>{check.label}{check.passed ? ' · passes' : ''}</strong>
                {check.problems.map(problem => <p key={`${problem.id}${problem.message}`}><Link to={reviewOf(problem)}>{problem.name}</Link>: {problem.message}</p>)}</div>
            </div>)}
          </Panel>
        </div>
        <Panel title="New version">
          <form className="workflow-stack" onSubmit={event => { event.preventDefault(); if (ready) setConfirming(true) }}>
            <label className="staff-field">Version number *<input name="version" autoComplete="off" maxLength={20} value={version}
              onChange={event => setVersion(event.target.value)} /></label>
            <label className="staff-field">Changelog *<textarea name="changelog" autoComplete="off" rows={4} maxLength={500}
              placeholder="What changed, for the app's users" value={changelog} onChange={event => setChangelog(event.target.value)} /></label>
            <p className="staff-caption">{changelog.length} / 500 characters</p>
            <p className="staff-caption">The app will hold {holds(data.counts)} with every change chosen.</p>
            {readOnly ? <p className="staff-warning-text">Your account is read-only.</p>
              : <div><button type="submit" className="staff-button staff-primary" disabled={!ready}>Publish version</button></div>}
            {problems.length > 0 && !confirming && <div role="alert" className="staff-danger-text">{problems.map(line => <p key={line}>{line}</p>)}</div>}
          </form>
          <div><button type="button" className="staff-button" onClick={reload}>Check again</button></div>
        </Panel>
      </div>
      {confirming && <ActionDialog title={`Publish version ${version.trim()}?`} confirm="Publish version" disabled={busy}
        onClose={() => setConfirming(false)} onConfirm={confirm}>
        <p>{chosen.length} {chosen.length === 1 ? 'change goes' : 'changes go'} live for the public website and app.</p>
        {problems.length > 0 && <div role="alert" className="staff-danger-text">{problems.map(line => <p key={line}>{line}</p>)}</div>}
      </ActionDialog>}
    </>
  )
}

export function PublishLive() {
  const { data, error, reload } = useLoad(releases.pending)
  const [published, setPublished] = useState(null)

  return (
    <StaffShell area="Publish">
      <Heading title="Publish" description="Release the changes that passed both reviews." />
      {published && <Notice tone="success" title={`Version ${published.version} is live`}>{holds(published.counts)}</Notice>}
      {!data ? <Loading what="Approved changes" error={error} reload={reload} />
        : <Ready key={data.suggestedVersion} data={data} reload={reload} onPublished={release => { setPublished(release); reload() }} />}
    </StaffShell>
  )
}

export function VersionHistoryLive() {
  const { user } = useAuth()
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const [done, setDone] = useState(null)
  const load = useCallback(() => releases.history(page), [page])
  const { data, error, reload } = useLoad(load)
  const readOnly = user?.accessLevel === 'read_only'
  const live = data?.rows.find(row => row.isLive)?.version
  const older = (a, b) => a.localeCompare(b, undefined, { numeric: true }) < 0
  const close = () => { setTarget(null); setReason(''); setFailure('') }

  async function rollback() {
    setBusy(true)
    setFailure('')
    try {
      setDone(await releases.rollback(target, reason))
      close()
      reload()
    } catch (caught) {
      setFailure(errorText(caught))
    }
    setBusy(false)
  }

  return (
    <StaffShell area="Publish">
      <Heading title="Version history" description="Published versions and what each one holds." />
      {done && <Notice tone="success" title={`Version ${done.version} is live again`}>Later changes stay as drafts.</Notice>}
      {!data ? <Loading what="Version history" error={error} reload={reload} /> : <Panel title="Versions">
        {data.rows.length === 0 && <p>Nothing has been published yet.</p>}
        {data.rows.map(row => <div className="workflow-inset workflow-release-item" key={row.version}>
          <div><div className="staff-inline"><strong>v{row.version}</strong><Badge tone={row.isLive ? 'success' : 'neutral'}>{row.isLive ? 'Live' : 'Previous'}</Badge></div>
            <p>{row.changelog}</p>
            <p className="staff-caption">{[when(row.publishedAt), row.publishedBy.name, holds(row.counts)].filter(Boolean).join(' · ')}</p></div>
          <div className="staff-inline">
            <Link className="staff-button" to={`${historyPath}/${row.version}`} aria-label={`Open version ${row.version}`}>Open details</Link>
            {!readOnly && !row.isLive && (!live || older(row.version, live)) && <button type="button" className="staff-button staff-subtle"
              aria-label={`Roll back to version ${row.version}`} onClick={() => setTarget(row.version)}>Roll back</button>}
          </div>
        </div>)}
        <div className="staff-evidence-row workflow-page-count">
          <p className="staff-caption" role="status">Showing {data.rows.length} of {data.total}</p>
          <div className="staff-inline">
            <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <b aria-label={`Page ${page}`}>{page}</b>
            <button type="button" className="staff-button" disabled={page * 20 >= data.total} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </Panel>}
      {target && <ActionDialog title={`Roll back to version ${target}?`} confirm="Roll back" destructive onClose={close}
        onConfirm={rollback} error={failure} disabled={busy || reason.trim().length < 10}>
        <p>Version {target} becomes live. Changes made after it stay as drafts.</p>
        <label className="staff-field">Reason *<textarea name="reason" autoComplete="off" rows={3} maxLength={500} data-initial-focus
          value={reason} onChange={event => setReason(event.target.value)} /></label>
        <p className="staff-caption">At least 10 characters · {reason.length} / 500</p>
      </ActionDialog>}
    </StaffShell>
  )
}

export function VersionDetailsLive() {
  const { version } = useParams()
  const load = useCallback(() => releases.version(version), [version])
  const { data, error, reload } = useLoad(load)
  const release = data?.version === version ? data : undefined

  return (
    <StaffShell area="Publish">
      <Breadcrumb area="Publish" to={historyPath} current="Version details" />
      {!release ? <Loading what="The version" error={error} reload={reload} /> : <>
        <PageTitle title={`Version ${release.version}`} description={[when(release.publishedAt), release.publishedBy.name].filter(Boolean).join(' · ')}
          status={<Badge tone={release.isLive ? 'success' : 'neutral'}>{release.isLive ? 'Live' : 'Previous'}</Badge>} />
        <div><Link to={historyPath} className="staff-button">← Version history</Link></div>
        <Panel title="Changelog"><p className="workflow-note">{release.changelog}</p><p className="staff-caption">{holds(release.counts)}</p></Panel>
        <Panel title="Included items">
          {release.items.length === 0 && <p>No entries or map records.</p>}
          {release.items.map(item => <div className="workflow-inset workflow-release-item" key={item.id}>
            <strong>{item.name}</strong><span className="staff-caption">{KIND[item.type]}</span></div>)}
        </Panel>
      </>}
    </StaffShell>
  )
}
