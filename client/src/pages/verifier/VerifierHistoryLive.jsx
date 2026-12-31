// Every decision a Verifier has recorded, with a CSV of whatever the filters show.
import { useCallback, useState } from 'react'
import { ActionDialog, Badge, Breadcrumb, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { Loading } from './verifierParts'
import { DECIDED } from './verifierText.js'
import { verification } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { when } from '../admin-workflow/reviewText.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'

const tones = { approved: 'success', rejected: 'danger', flagged: 'warning', changes_requested: 'warning' }

function save(blob, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

export default function VerifierHistoryLive() {
  const [q, setQ] = useState('')
  const debouncedQ = useDebouncedValue(q)
  const [decision, setDecision] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)
  const [exportError, setExportError] = useState('')
  const load = useCallback(() => verification.history({ q: debouncedQ, decision, page }), [debouncedQ, decision, page])
  const { data, error, reload } = useLoad(load)

  async function exportRows() {
    setBusy(true)
    setExportError('')
    try {
      save(await verification.historyCsv({ q, decision }), 'review-history.csv')
    } catch (caught) {
      setExportError(errorText(caught))
    }
    setBusy(false)
  }

  return (
    <>
      <Breadcrumb area="Verifier" to="/verification" current="Review History" />
      <PageTitle title="Review History" description="Recorded Verifier decisions." action={
        <button type="button" className="staff-button staff-primary" disabled={busy || !data?.total} onClick={exportRows}>Export filtered rows (CSV)</button>} />
      {exportError && <p role="alert" className="staff-danger-text">{exportError}</p>}
      <section className="staff-panel workflow-panel" aria-label="Search and filter">
        <div className="staff-button-row" style={{ alignItems: 'end' }} role="search">
          <label className="staff-field">Search<input type="search" name="history-search" autoComplete="off" maxLength={200}
            placeholder="Item name" value={q} onChange={event => { setQ(event.target.value); setPage(1) }} /></label>
          <label className="staff-field">Decision<select name="history-decision" value={decision}
            onChange={event => { setDecision(event.target.value); setPage(1) }}>
            <option value="">All</option>
            {Object.entries(DECIDED).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
      </section>
      {!data ? <Loading what="The history" error={error} reload={reload} /> : <Panel title="Recorded decisions">
        {data.rows.length === 0 && <div className="verifier-empty"><strong>{q.trim() || decision ? 'No matching decisions' : 'No decisions yet'}</strong></div>}
        {data.rows.map(row => <div className="verifier-row" key={row.id}>
          <div><strong>{row.item}</strong><p className="staff-caption">{[when(row.at), row.type, row.reviewerName].filter(Boolean).join(' · ')}</p></div>
          <div className="staff-inline"><Badge tone={tones[row.decision] ?? 'neutral'}>{DECIDED[row.decision] ?? row.decision}</Badge>
            <button type="button" className="staff-button" aria-label={`View details for ${row.item}`} onClick={() => setOpen(row)}>View details</button></div>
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
      {open && <ActionDialog title="Decision details" onClose={() => setOpen(null)} dismissLabel="Back to history" className="verifier-dialog">
        <p><strong>{open.item} · {DECIDED[open.decision] ?? open.decision}</strong></p>
        <p className="staff-caption">{[open.type, open.reviewerName, when(open.at)].filter(Boolean).join(' · ')}</p>
        {open.checks && <p className="staff-caption">{open.checks.filter(Boolean).length} of {open.checks.length} checks ticked</p>}
        <p>{open.note || 'No note.'}</p>
      </ActionDialog>}
    </>
  )
}
