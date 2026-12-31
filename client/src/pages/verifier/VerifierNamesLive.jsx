// Names the catalog does not know. The Verifier decides; the Admin applies the change.
import { useCallback, useState } from 'react'
import { ActionDialog, Badge, Breadcrumb, PageTitle, Panel } from '../admin-workflow/workflowUi'
import UndoResultDialog from './UndoResultDialog'
import { Loading } from './verifierParts'
import { useAuth } from '../../auth/useAuth.js'
import { verification } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { when } from '../admin-workflow/reviewText.js'
import { useLoad } from '../../utils/useLoad.js'

const options = [
  ['different_species', 'Use a different species'],
  ['corrected_spelling', 'Use a corrected spelling'],
  ['keep', 'Keep this name'],
  ['cannot_decide', 'Cannot decide yet'],
]
const labelOf = option => options.find(([value]) => value === option)?.[1] ?? option

function DecisionDialog({ name, onClose, onSaved }) {
  const [form, setForm] = useState({ option: 'corrected_spelling', correctedName: '', reason: '', link: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = event => setForm(before => ({ ...before, [event.target.name]: event.target.value }))
  const needsName = form.option === 'different_species' || form.option === 'corrected_spelling'

  async function save() {
    setBusy(true)
    setError('')
    try {
      onSaved(await verification.decideName(name.id, { ...form, correctedName: needsName ? form.correctedName : '' }))
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }

  return (
    <ActionDialog title={`Name decision · ${name.label}`} onClose={onClose} confirm="Save decision" className="verifier-dialog"
      error={error} onConfirm={save} disabled={busy || !form.reason.trim() || (needsName && !form.correctedName.trim())}>
      {name.question && <p>{name.question}</p>}
      <label className="staff-field">Decision *<select name="option" value={form.option} onChange={set}>
        {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      {needsName && <label className="staff-field">Name to use *<input name="correctedName" autoComplete="off" data-initial-focus
        maxLength={200} value={form.correctedName} onChange={set} /></label>}
      <label className="staff-field">Evidence / reason *<textarea name="reason" autoComplete="off" maxLength={500} value={form.reason} onChange={set} /></label>
      <label className="staff-field">Evidence link<input type="url" name="link" autoComplete="off" maxLength={500}
        placeholder="Optional https:// link" value={form.link} onChange={set} /></label>
      <p className="staff-caption">The Admin applies any name change.</p>
    </ActionDialog>
  )
}

export default function VerifierNamesLive() {
  const { user } = useAuth()
  const [status, setStatus] = useState('open')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)
  const [saved, setSaved] = useState(null)
  const [undoError, setUndoError] = useState('')
  const load = useCallback(() => verification.names({ status, page }), [status, page])
  const { data, error, reload } = useLoad(load)
  const readOnly = user?.accessLevel === 'read_only'

  async function undo() {
    setUndoError('')
    try {
      await verification.undo(saved.reviewId)
      reload()
    } catch (caught) {
      setUndoError(errorText(caught))
    }
    setSaved(null)
  }

  return (
    <>
      <Breadcrumb area="Verifier" to="/verification" current="Names and Labels" />
      <PageTitle title="Names and Labels" description="Names the catalog does not know yet." />
      <nav className="staff-segment workflow-tabs" aria-label="Name status">
        {[['open', 'Open'], ['decided', 'Decided'], ['', 'All']].map(([value, label]) => <button type="button" key={label}
          aria-pressed={status === value} onClick={() => { setStatus(value); setPage(1) }}>{label}</button>)}
      </nav>
      {undoError && <p role="alert" className="staff-danger-text">{undoError}</p>}
      {!data ? <Loading what="Names" error={error} reload={reload} /> : <Panel title="Names">
        {data.rows.length === 0 && <div className="verifier-empty"><strong>No names to show</strong>
          <p>Imports and sightings add names the catalog does not have.</p></div>}
        {data.rows.map(name => <div className="verifier-row" key={name.id}>
          <div><strong>{name.datasetRow ? `${name.datasetRow} · ` : ''}{name.label}</strong>
            <p className="staff-caption">{name.question}</p>
            {name.decision && <p className="staff-caption">{[labelOf(name.decision.option), name.decision.correctedName,
              name.decision.reason, name.decision.reviewerName, when(name.decision.at)].filter(Boolean).join(' · ')}</p>}
            {name.applied && <p className="staff-caption">Applied to <strong>{name.applied.plantName}</strong></p>}</div>
          <div className="staff-inline"><Badge tone={name.status === 'decided' ? 'success' : 'neutral'}>{name.status === 'decided' ? 'Decided' : 'Open'}</Badge>
            {name.status === 'open' && !readOnly && <button type="button" className="staff-button"
              aria-label={`Decide on ${name.label}`} onClick={() => setOpen(name)}>Decide</button>}</div>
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
      {open && <DecisionDialog name={open} onClose={() => setOpen(null)}
        onSaved={result => { setOpen(null); setSaved(result); reload() }} />}
      {saved && <UndoResultDialog undoUntil={Date.parse(saved.undoUntil)} onUndo={undo} onDone={() => setSaved(null)} doneLabel="Continue"
        title={saved.status === 'decided' ? 'Name decision saved' : 'Name remains open'}
        message="You can undo this for ten seconds." savedTitle="Saved" savedMessage="The decision is in Review History." />}
    </>
  )
}
