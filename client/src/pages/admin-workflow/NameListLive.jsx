// Decided plant names waiting for an Admin to apply them to a catalog entry.
import { useCallback, useState } from 'react'
import { ActionDialog, Badge, Notice, Panel } from './workflowUi'
import { Loading } from '../verifier/verifierParts'
import { useAuth } from '../../auth/useAuth.js'
import { names, triage } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { when } from './reviewText.js'
import { useLoad } from '../../utils/useLoad.js'
import { safeHref } from '../../utils/safeHref.js'

const DECISION_LABELS = {
  different_species: 'Use a different species',
  corrected_spelling: 'Use a corrected spelling',
  keep: 'Keep this name',
}

function ApplyDialog({ item, onClose, onApplied }) {
  const loadPlants = useCallback(() => triage.plants(), [])
  const { data: catalog } = useLoad(loadPlants)
  const [plantId, setPlantId] = useState('')
  const [listAsLocalName, setListAsLocalName] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isMisspelling = item.decision?.option === 'corrected_spelling'

  const matched = catalog?.find(plant =>
    item.decision?.correctedName && plant.name.toLowerCase().includes(item.decision.correctedName.toLowerCase()))
  const chosenId = plantId || item.applied?.plantId || matched?.id || ''

  async function submit() {
    setBusy(true)
    setError('')
    try {
      await names.apply(item.id, { plantId: chosenId, listAsLocalName: isMisspelling ? false : listAsLocalName })
      onApplied()
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }

  return (
    <ActionDialog title={`Apply name · ${item.label}`} confirm="Apply" error={error}
      disabled={busy || !chosenId} onClose={onClose} onConfirm={submit}>
      <p>{DECISION_LABELS[item.decision?.option] ?? item.decision?.option}{item.decision?.correctedName ? ` · ${item.decision.correctedName}` : ''}</p>
      {item.decision?.reason && <p className="staff-caption">{item.decision.reason}</p>}
      <label className="staff-field">Catalog entry *
        <select value={chosenId} onChange={event => setPlantId(event.target.value)}>
          <option value="">Choose a plant</option>
          {(catalog ?? []).map(plant => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
        </select>
      </label>
      {isMisspelling
        ? <p className="staff-caption">Corrected spellings are remembered for future imports and are never listed publicly.</p>
        : <label className="staff-part">
          <input type="checkbox" checked={listAsLocalName} onChange={event => setListAsLocalName(event.target.checked)} />
          List “{item.label}” publicly as another local name (returns an approved or published plant to draft)
        </label>}
    </ActionDialog>
  )
}

export default function NameListLive({ onChanged }) {
  const { user } = useAuth()
  const readOnly = user?.accessLevel === 'read_only'
  const [filter, setFilter] = useState('pending')
  const [page, setPage] = useState(1)
  const [active, setActive] = useState(null)
  const [done, setDone] = useState('')
  const applied = filter === 'pending' ? false : filter === 'applied' ? true : undefined
  const load = useCallback(() => names.list({ applied, page }), [applied, page])
  const { data, error, reload } = useLoad(load)

  return (
    <>
      {done && <Notice tone="success" title={done} />}
      <div className="staff-inline" role="group" aria-label="Filter name decisions">
        {[['pending', 'Waiting to apply'], ['applied', 'Applied'], ['all', 'All decided']].map(([key, label]) => (
          <button key={key} type="button" className={`staff-button${filter === key ? ' staff-primary' : ''}`}
            aria-pressed={filter === key} onClick={() => { setFilter(key); setPage(1) }}>{label}</button>
        ))}
      </div>
      {!data ? <Loading what="Name decisions" error={error} reload={reload} /> : <Panel title="Decided names">
        {data.rows.length === 0 && <p role="status">No name decisions in this view.</p>}
        {data.rows.map(item => (
          <div className="workflow-inset workflow-release-item" key={item.id}>
            <div>
              <strong>{item.label}</strong>
              <p className="staff-caption">
                {[DECISION_LABELS[item.decision?.option] ?? item.decision?.option, item.decision?.correctedName,
                  item.decision?.reviewerName, item.decision?.at && when(item.decision.at)].filter(Boolean).join(' · ')}
              </p>
              {item.decision?.reason && <p className="staff-caption">{item.decision.reason}</p>}
              {(() => {
                const href = safeHref(item.decision?.link)
                return href ? <p className="staff-caption"><a href={href} target="_blank" rel="noopener noreferrer">{href}</a></p> : null
              })()}
              {item.applied && <p className="staff-caption">Applied to <strong>{item.applied.plantName}</strong> by {item.applied.byName} · {when(item.applied.at)}</p>}
            </div>
            <div className="staff-inline">
              <Badge tone={item.applied ? 'success' : 'warning'}>{item.applied ? 'Applied' : 'Waiting'}</Badge>
              {!readOnly && <button type="button" className="staff-button" onClick={() => setActive(item)}>
                {item.applied ? 'Change' : 'Apply'}
              </button>}
            </div>
          </div>
        ))}
        <div className="staff-evidence-row workflow-page-count">
          <p className="staff-caption" role="status">Showing {data.rows.length} of {data.total}</p>
          <div className="staff-inline">
            <button type="button" className="staff-button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <b aria-label={`Page ${page}`}>{page}</b>
            <button type="button" className="staff-button" disabled={page * 20 >= data.total} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </Panel>}
      {active && <ApplyDialog item={active} onClose={() => setActive(null)} onApplied={() => {
        setDone(`Applied “${active.label}”.`)
        setActive(null)
        reload()
        onChanged?.()
      }} />}
    </>
  )
}
