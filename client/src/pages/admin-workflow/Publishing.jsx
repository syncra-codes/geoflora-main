import { useState } from 'react'
import PublishState from './PublishState'
import { useWorkflowPreview } from './useWorkflowPreview'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import releaseLeaf from '../../assets/staff/workflow-release-leaf.svg'
import { sampleSourceFlagged } from '../sources/library'
import releaseCheck from '../../assets/staff/workflow-release-check.svg'
import failedCheck from '../../assets/staff/workflow-release-warning.svg'
import passedCheck from '../../assets/staff/workflow-check.svg'
import {
  actor, baselineVersions, editorPath, formatDate, historyPath, isNewVersion, liveVersion, noteLimit,
  oleanderReview, publishPath, reasonMinimum, reviewPath, safetySource, scientificName,
  suggestedChangelog, suggestedVersion, versionPath,
} from './workflowState'
import { ActionDialog, Badge, Breadcrumb, ContentsSummary, Evidence, LiveVersion, Notice, PageTitle, Panel, PublishNavigation } from './workflowUi'

const checks = [
  ['Entries are complete', 'Every included entry has all required fields.'],
  ['Sources are linked', 'Every included entry and record has a linked source.'],
  ['Toxic plants are warned', 'Every toxic plant has a warning text.'],
  ['Sources are sound', 'No linked source has a problem.'],
]

function PublishHeading({ state, title = 'Publish', current, description }) {
  return (
    <>
      <Breadcrumb area="Publish" to={publishPath} current={current ?? title} />
      <PageTitle title={title} description={description} />
      <PublishNavigation />
      <LiveVersion release={liveVersion(state)} />
    </>
  )
}

function ReleaseChecks({ included, blocked, onSource }) {
  return (
    <Panel title="Pre-publish checks" extra={included && <Badge tone={blocked ? 'warning' : 'success'}>{blocked ? 3 : 4} of 4 pass</Badge>}>
      {included ? checks.map(([title, detail], index) => {
        const failed = blocked && index === checks.length - 1
        return (
          <div className={`workflow-check-row ${failed ? 'staff-danger' : 'workflow-inset'}`} key={title}>
            <img src={failed ? failedCheck : passedCheck} alt="" />
            <div><strong>{title}</strong>
              {failed ? <>
                <p>1 linked source is marked Problem found.</p>
                <p>Oleander · {safetySource}</p>
                <button className="staff-button" type="button" onClick={onSource}>Review Oleander evidence</button>
              </> : <p>{detail}</p>}
            </div>
          </div>
        )
      }) : <p>Select Oleander to run the release checks.</p>}
    </Panel>
  )
}

export function Publish({ state, apply, error, clearError }) {
  const { preview, changePreview } = useWorkflowPreview()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const blocked = params.get('example') === 'blocked' || sampleSourceFlagged()
  const [included, setIncluded] = useState(true)
  const [version, setVersion] = useState(suggestedVersion)
  const [changelog, setChangelog] = useState(suggestedChangelog)
  const [modal, setModal] = useState(null)
  const versionValid = isNewVersion(version.trim())
  const canPublish = state.stage === 'approved' && included && !blocked && versionValid && changelog.trim().length > 0
  const disabledReason = !included ? 'Select an approved entry to continue.' :
    blocked ? 'Resolve the source problem to continue.' :
      !versionValid ? 'Enter a version number higher than 1.2.0.' :
        !changelog.trim() ? 'Enter a changelog to continue.' : ''

  function show(type) {
    clearError()
    setModal(type)
  }

  function close() {
    clearError()
    setModal(null)
  }

  if (['loading', 'empty', 'error', 'no-results'].includes(preview)) {
    return <>
      <PublishHeading state={state} current="Ready to publish" description="Release only changes that have passed the required review." />
      <PublishState preview={preview} onRecover={() => changePreview('loading')} />
    </>
  }
  if (state.stage === 'published') return <ReleaseResult state={state} />
  if (state.stage !== 'approved') {
    return (
      <>
        <PublishHeading state={state} current="Ready to publish" description="Select approved catalog changes and GIS records." />
        {state.stage === 'awaiting' && <Notice tone="info" title="Oleander is awaiting Verifier review">This entry becomes eligible for release after the Verifier approves it.</Notice>}
        {state.stage === 'draft' && <Notice tone="info" title="Oleander is a draft">The update from v{state.release.version} is retained after rollback.</Notice>}
        <Panel title="No approved changes ready">
          <p>Catalog: 0 entries · GIS: 0 records</p>
          <div className="staff-button-row">
            <Link className="staff-button" to={reviewPath}>Back to review queue</Link>
            {state.stage === 'awaiting' && <Link className="staff-button" to={oleanderReview}>Open Oleander review</Link>}
            {state.stage === 'draft' && <Link className="staff-button" to={oleanderReview}>View retained Oleander draft</Link>}
            <button className="staff-button" type="button" disabled>Publish version</button>
          </div>
        </Panel>
      </>
    )
  }

  return (
    <>
      <PublishHeading state={state} current={blocked ? 'Validation blocked' : 'Ready to publish'}
        description={blocked ? 'Resolve blocking checks before starting a release.' : 'Review and release approved changes.'} />
      {blocked ? <Notice tone="danger" title="Publication blocked">Oleander remains approved, but a linked sample safety source is marked Problem found.</Notice>
        : <Notice tone="info" title="After Verifier approval">This example assumes the Verifier approved the Oleander record and its safety source.</Notice>}
      <div className="workflow-columns workflow-publish-columns">
        <div className="workflow-stack">
          <Panel title="Changes since the live version">
            <div className="staff-evidence-row">
              <strong>Catalog · 1 approved entry</strong>
              <label className="staff-part"><input type="checkbox" checked={included} onChange={event => setIncluded(event.target.checked)} />Select all</label>
            </div>
            <div className="workflow-inset workflow-release-item">
              <div className="staff-inline">
                <label className="staff-part"><input type="checkbox" checked={included} onChange={event => setIncluded(event.target.checked)} />Oleander</label>
                <div><p className="staff-scientific">{scientificName}</p><p>Edited entry · Verifier approved</p></div>
              </div>
              <Link className="staff-button staff-subtle" to={blocked ? `${oleanderReview}?example=blocked` : oleanderReview}
                aria-label="Open approved Oleander">Open</Link>
            </div>
            <div className="staff-evidence-row workflow-rule"><strong>GIS · 0 approved records</strong><p>No records to include</p></div>
          </Panel>
          <ReleaseChecks included={included} blocked={blocked} onSource={() => show('source')} />
          <div><Link className="staff-button staff-subtle" to={blocked ? publishPath : `${publishPath}?example=blocked`}>
            {blocked ? 'Back to passing example' : 'View blocked validation example'}
          </Link></div>
        </div>
        <Panel title="New version">
          <form className="workflow-stack" onSubmit={event => {
            event.preventDefault()
            if (canPublish) show('publish')
          }}>
            <label className="staff-field">Version number *<input name="version" required autoComplete="off" value={version} maxLength={20}
              aria-invalid={!versionValid} aria-describedby="version-help" onChange={event => setVersion(event.target.value)} /></label>
            <p className={`staff-caption ${versionValid ? '' : 'staff-danger-text'}`} id="version-help">{versionValid
              ? 'Catalog changes suggest a minor version increase.' : 'Use a version number higher than 1.2.0, such as 1.3.0.'}</p>
            <label className="staff-field">Changelog *<textarea name="changelog" autoComplete="off" rows={4} required value={changelog} maxLength={noteLimit}
              onChange={event => setChangelog(event.target.value)} aria-describedby="changelog-count" /></label>
            <p className="staff-caption" id="changelog-count">{changelog.length} / {noteLimit} characters</p>
            <div className="workflow-rule"><strong>What the app will receive</strong><ContentsSummary plant={included} /></div>
            <div><button type="submit" className="staff-button staff-primary" disabled={!canPublish} aria-describedby={disabledReason ? 'publish-disabled' : undefined}>
              Publish version
            </button></div>
            {disabledReason && <p className="staff-warning-text" id="publish-disabled">{disabledReason}</p>}
            {!modal && error && <p role="alert" className="staff-danger-text">{error}</p>}
          </form>
        </Panel>
      </div>
      {modal === 'source' && <ActionDialog title="Linked source needs review" onClose={close}>
        <p>A safety citation attached to this approved record is marked Problem found.</p>
        <div className="staff-evidence-row"><Evidence>{safetySource}</Evidence><Badge tone="warning">Problem found</Badge></div>
        <p>Confirm the source in Sources Library and run the release checks again.</p>
        <div><Link to={`${oleanderReview}?example=blocked#safety`} className="staff-button">Open Oleander safety section</Link></div>
      </ActionDialog>}
      {modal === 'publish' && <ActionDialog title={`Publish version ${version.trim()}?`} confirm="Publish version" onClose={close}
        disabled={!canPublish} error={error} onConfirm={() => {
          if (apply({ type: 'publish', included, blocked: blocked || sampleSourceFlagged(), version: version.trim(), changelog: changelog.trim() })) {
            close()
            navigate(`${publishPath}/result`)
          }
        }}>
        <p>This release will become live in the sample workflow.</p>
        <ContentsSummary />
        <p className="workflow-inset">Oleander · Edited catalog entry</p>
      </ActionDialog>}
    </>
  )
}

export function ReleaseResult({ state }) {
  const release = state.release
  if (!release || state.rollback) return <Navigate to={state.rollback ? historyPath : publishPath} replace />

  return (
    <>
      <PublishHeading state={state} current="Release published" description="View the live release and its contents." />
      <div className="staff-notice staff-success" role="status">
        <img src={releaseCheck} alt="" /><div><strong>Version {release.version} is live</strong><p>The sample release is recorded in version history.</p></div>
      </div>
      <Panel title="Release contents">
        <ReleaseItem plant={release.plant} description="Edited plant entry · 0 GIS records · 0 shared-text changes" />
        <p className="workflow-note">{release.changelog}</p>
        <div className="staff-button-row">
          <Link to={historyPath} className="staff-button">View version history</Link>
          <Link to={versionPath(release.version)} className="staff-button staff-subtle">View release details</Link>
        </div>
      </Panel>
      <Panel title="No remaining changes ready to publish"><p>Oleander has moved from the selection list into version history.</p></Panel>
    </>
  )
}

function ReleaseItem({ plant, description, draft = false }) {
  return (
    <div className="workflow-inset workflow-release-item">
      <div className="staff-inline"><img src={releaseLeaf} alt="" /><div><strong>{plant}</strong><p>{description}</p></div></div>
      <Badge tone={draft ? 'neutral' : 'success'}>{draft ? 'Draft' : 'Published'}</Badge>
    </div>
  )
}

export function VersionHistory({ state, apply, error, clearError }) {
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  const live = liveVersion(state)
  const target = baselineVersions[0].version
  const rows = state.release ? [state.release, ...baselineVersions] : baselineVersions
  const rollback = state.rollback

  function close() {
    clearError()
    setConfirming(false)
    setReason('')
  }

  return (
    <>
      <PublishHeading state={state} title="Version history" description="Review published versions and what each release included." />
      {rollback && <>
        <Notice tone="success" title={`Version ${live.version} is live again`}>Later Oleander changes remain available as a draft.</Notice>
        <Panel title={`Rolled back from v${rollback.from}`}>
          <p>{formatDate(rollback.at, true)} · {rollback.by}</p>
          <strong>Reason</strong><p className="workflow-note">{rollback.reason}</p>
        </Panel>
      </>}
      <section className="staff-panel workflow-panel" aria-label="Sample release history">
        <table className="workflow-table workflow-history-table">
          <caption className="staff-visually-hidden">Sample release history</caption>
          <thead><tr>{['Version', 'Published on and by', 'Contents', 'Changelog and actions'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{rows.map(row => {
            const isLive = row.version === live.version
            const restored = rollback?.to === row.version
            const canRollback = state.stage === 'published' && row.version === target
            return (
              <tr key={row.version}>
                <th scope="row"><div className="staff-inline"><strong>v{row.version}</strong>
                  <Badge tone={isLive ? 'success' : 'neutral'}>{isLive ? 'Live' : 'Previous'}</Badge></div></th>
                <td data-label="Published on and by"><strong>{formatDate(row.at)}</strong><span>{actor}</span></td>
                <td data-label="Contents">{restored ? 'Restored catalog snapshot' : row.plant
                  ? rollback ? 'Oleander update · changes now in draft' : '1 plant · 0 GIS · 0 texts' : 'Sample prior release'}</td>
                <td data-label="Changelog and actions">
                  <p className="workflow-note">{row.changelog}</p>
                  {canRollback
                    ? <button className="staff-button staff-subtle" type="button" aria-label={`Roll back to v${row.version}`} onClick={() => {
                      clearError()
                      setConfirming(true)
                    }}>Roll back</button>
                    : <Link to={versionPath(row.version)} className="staff-button" aria-label={`View version details for v${row.version}`}>
                      {restored ? 'View version details' : 'Open details'}
                    </Link>}
                </td>
              </tr>
            )
          })}</tbody>
        </table>
        <p className="staff-caption">Sample release history</p>
      </section>
      {confirming && state.stage === 'published' && (
        <ActionDialog title={`Roll back to version ${target}?`} confirm="Roll back" destructive onClose={close}
          disabled={reason.trim().length < reasonMinimum} error={error} onConfirm={() => {
            if (apply({ type: 'rollback', target, reason: reason.trim() })) close()
          }}>
          <p>Version {target} will become live in the sample workflow.</p>
          <div className="staff-notice staff-warning workflow-rollback-notice">
            <div className="staff-evidence-row"><strong>Now live: v{live.version}</strong><strong>Restore: v{target}</strong></div>
            <p>Changes made after v{target} stay as drafts, including the Oleander update.</p>
          </div>
          <label className="staff-field">Reason *<textarea name="rollback-reason" autoComplete="off" rows={3} data-initial-focus
            placeholder="Explain why you’re restoring this version." required maxLength={noteLimit}
            aria-describedby="rollback-minimum" value={reason} onChange={event => setReason(event.target.value)} /></label>
          <div className="staff-evidence-row staff-caption" id="rollback-minimum">
            <span>Enter at least {reasonMinimum} characters.</span><span>{reason.trim().length} characters entered</span>
          </div>
        </ActionDialog>
      )}
    </>
  )
}

export function VersionDetails({ state }) {
  const { version } = useParams()
  const row = [state.release, ...baselineVersions].find(release => release?.version === version)
  const isLive = version === liveVersion(state).version
  const rollback = state.rollback?.to === version ? state.rollback : null

  return (
    <>
      <Breadcrumb area="Publish" to={publishPath} current="Version details" />
      {(rollback || !row) && <div><Link to={historyPath} className="staff-button">← Version history</Link></div>}
      {row ? <>
        <PageTitle title={`Version ${row.version}`} description={rollback
          ? `Previous catalog snapshot restored on ${formatDate(rollback.at)} (sample).`
          : `${formatDate(row.at)} · ${actor}`}
          status={<Badge tone={isLive ? 'success' : 'neutral'}>{isLive ? 'Live' : 'Previous'}</Badge>} />
        {!rollback && <>
          <PublishNavigation />
          <LiveVersion release={liveVersion(state)} />
          <div><Link to={historyPath} className="staff-button staff-subtle">← Version history</Link></div>
        </>}
        {rollback ? <>
          <Panel title="Release details">
            <dl className="workflow-metrics">
              <div><dt>Restored by</dt><dd>{rollback.by}</dd></div>
              <div><dt>Restored from</dt><dd>v{rollback.from}</dd></div>
              <div><dt>Current live</dt><dd>v{rollback.to}</dd></div>
            </dl>
            <div className="workflow-rule workflow-stack"><strong>Rollback reason</strong><p className="workflow-note">{rollback.reason}</p></div>
          </Panel>
          <Panel title="Later changes">
            <ReleaseItem plant="Oleander" description={`Update from v${rollback.from} stays available as a draft.`} draft />
            <div className="staff-button-row">
              <Link to={oleanderReview} className="staff-button">View retained Oleander draft</Link>
              <Link to={editorPath} className="staff-button staff-subtle">Open original editor draft</Link>
            </div>
          </Panel>
        </> : <>
          <Panel title="Changelog"><p className="workflow-note">{row.changelog}</p>{row.plant && <ContentsSummary />}</Panel>
          {row.plant && <Panel title="Included items">
            <ReleaseItem plant={row.plant} description={`${scientificName} · Edited catalog entry`} />
            <div><Link to={oleanderReview} className="staff-button">View approved entry</Link></div>
          </Panel>}
        </>}
      </> : <PageTitle title="Version unavailable" description="This version is not in the sample release history." />}
    </>
  )
}
