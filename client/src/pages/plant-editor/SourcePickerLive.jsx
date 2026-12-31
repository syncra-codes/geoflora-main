// The "Link sources" dialog against the API. SourcePicker.jsx is the preview's version.
import { useCallback, useRef, useState } from 'react'
import { Dialog, useMediaQuery } from '@mui/material'
import checked from '../../assets/staff/picker-icon-check.svg'
import success from '../../assets/staff/picker-icon-check1.svg'
import info from '../../assets/staff/picker-icon-info.svg'
import alert from '../../assets/staff/picker-icon-alert-triangle.svg'
import SourceDialog from '../sources/SourceDialog'
import { sourceTypes } from '../sources/library'
import { sources } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { sourceOption } from '../../services/sources.service.js'
import { useLoad } from '../../utils/useLoad.js'
import { useDebouncedValue } from '../../utils/useDebouncedValue.js'
import '../sources/texts.css'

// existing: { sourceId: locator } already linked to the section. known: the sources behind them.
export default function SourcePickerLive({ section, existing, known, onClose, onLink }) {
  const searchInput = useRef(null)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query)
  const [type, setType] = useState('')
  const [selected, setSelected] = useState(() => Object.keys(existing))
  // Kept as they are picked, since a later search may not list them.
  const [picked, setPicked] = useState(() => known.filter(source => source.id in existing))
  const [locator, setLocator] = useState('')
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const load = useCallback(() => sources.options({ q: debouncedQuery, type }), [debouncedQuery, type])
  const { data, error: loadError, reload } = useLoad(load)
  const rows = data?.rows ?? []

  function toggle(source, on) {
    setSelected(ids => on ? [...ids, source.id] : ids.filter(id => id !== source.id))
    if (on) setPicked(list => [...list.filter(item => item.id !== source.id), source])
  }
  async function addSource(record) {
    setBusy(true)
    setError('')
    try {
      toggle(sourceOption(await sources.create(record)), true)
      setQuery('')
      setType('')
      setAdding(false)
      setSaved(true)
      reload()
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  if (adding) return <SourceDialog live busy={busy} mode="picker" error={error} onClose={() => setAdding(false)} onSave={addSource} />

  return (
    <Dialog open onClose={onClose} maxWidth={false} aria-labelledby="source-picker-title"
      transitionDuration={reduceMotion ? 0 : undefined}
      slotProps={{
        paper: { className: 'staff staff-dialog' },
        transition: { onEntered: () => searchInput.current?.focus() },
      }}>
      <form onSubmit={event => {
        event.preventDefault()
        onLink(Object.fromEntries(selected.map(id => [id, existing[id] ?? locator.trim()])), picked)
      }}>
        <div className="staff-dialog-heading">
          <h2 id="source-picker-title">Link sources</h2><span className="staff-badge">{section}</span>
        </div>
        <p role="status">{saved ? 'Source saved. Link sources to attach it to this section.' : 'Choose evidence to attach to this section.'}</p>
        <div className="staff-picker-filters">
          <label className="staff-field">
            Search
            <input ref={searchInput} name="source-search" autoComplete="off" type="search" placeholder="Title or author" value={query}
              onChange={event => setQuery(event.target.value)} />
          </label>
          <label className="staff-field">
            Source type
            <select name="source-type" value={type} onChange={event => setType(event.target.value)}>
              <option value="">All source types</option>
              {sourceTypes.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <fieldset className="staff-candidates">
          <legend className="staff-visually-hidden">Available sources</legend>
          {loadError ? <p role="alert">{errorText(loadError)}</p>
            : !data ? <p role="status">Loading sources…</p>
              : rows.length === 0 && <p role="status">{query.trim() || type ? 'No sources match your search.' : 'No sources in the library yet.'}</p>}
          {rows.map(source => {
            const isSelected = selected.includes(source.id)
            return (
              <label className="staff-source-option" data-selected={isSelected} key={source.id}>
                <span className="staff-checkbox">
                  <input type="checkbox" checked={isSelected} disabled={Boolean(source.blocked) && !isSelected}
                    onChange={event => toggle(source, event.target.checked)} />
                  {isSelected && <img src={checked} alt="" />}
                </span>
                <span className="staff-source-summary">
                  <strong>{source.title}</strong>
                  <span>{[source.author, source.year, source.type].filter(Boolean).join(' · ')}</span>
                </span>
                {isSelected && <span className="staff-badge staff-success"><img src={success} alt="" />Selected</span>}
                {source.blocked && <span className={`staff-badge ${source.blocked === 'GIS only' ? 'staff-info' : 'staff-warning'}`}>
                  <img src={source.blocked === 'GIS only' ? info : alert} alt="" />{source.blocked}
                </span>}
              </label>
            )
          })}
          {data && data.total > rows.length && <p>Showing {rows.length} of {data.total}. Search to find the others.</p>}
        </fieldset>
        <label className="staff-field">Page or section for newly linked sources · optional
          <input name="source-locator" autoComplete="off" value={locator} onChange={event => setLocator(event.target.value)} maxLength={100} />
        </label>
        <div className="staff-dialog-actions">
          <button type="button" className="staff-button staff-subtle" onClick={() => { setError(''); setAdding(true) }}>Add a new source</button>
          <button type="button" className="staff-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="staff-button staff-primary" disabled={selected.length === 0}>Link sources</button>
        </div>
      </form>
    </Dialog>
  )
}
