import { useRef, useState } from 'react'
import { Dialog, useMediaQuery } from '@mui/material'
import { useSearchParams } from 'react-router-dom'
import checked from '../../assets/staff/picker-icon-check.svg'
import success from '../../assets/staff/picker-icon-check1.svg'
import info from '../../assets/staff/picker-icon-info.svg'
import alert from '../../assets/staff/picker-icon-alert-triangle.svg'
import SourceDialog from '../sources/SourceDialog'
import { pickerSources, saveSource } from '../sources/library'
import '../sources/texts.css'

export default function SourcePicker({ section, existing, onClose, onLink }) {
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const searchInput = useRef(null)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [params] = useSearchParams()
  const emptyPreview = params.get('preview') === 'no-sources'
  const [selected, setSelected] = useState(emptyPreview ? [] : Object.keys(existing))
  const [locator, setLocator] = useState(Object.values(existing)[0] ?? '')
  // `?preview=no-sources` shows the empty library until a source is added.
  const sourceOptions = emptyPreview && !saved ? [] : pickerSources()
  const sources = sourceOptions.filter(source => (
    (!type || type === source.type) &&
    `${source.title} ${source.description} ${source.year}`.toLowerCase().includes(query.trim().toLowerCase())
  ))

  function addSource(record) {
    try {
      saveSource(record)
    } catch {
      setError('Unable to save this source in browser storage. Please try again.')
      return
    }
    setSelected(ids => [...ids, record.id])
    setQuery('')
    setType('')
    setAdding(false)
    setSaved(true)
  }

  if (adding) return <SourceDialog mode="picker" error={error} onClose={() => setAdding(false)} onSave={addSource} />

  return (
    <Dialog open onClose={onClose} maxWidth={false} aria-labelledby="source-picker-title"
      transitionDuration={reduceMotion ? 0 : undefined}
      slotProps={{
        paper: { className: 'staff staff-dialog' },
        transition: { onEntered: () => searchInput.current?.focus() },
      }}>
      <form onSubmit={event => {
        event.preventDefault()
        onLink(Object.fromEntries(selected.map(id => [id, locator.trim()])))
      }}>
        <div className="staff-dialog-heading">
          <h2 id="source-picker-title">Link sources</h2><span className="staff-badge">{section}</span>
        </div>
        <p role="status">{saved ? 'Source saved. Link sources to attach it to this section.' : 'Choose evidence to attach to this section.'}</p>
        <div className="staff-picker-filters">
          <label className="staff-field">
            Search
            <input ref={searchInput} name="source-search" autoComplete="off" type="search" placeholder="Title, author, or year" value={query}
              onChange={event => setQuery(event.target.value)} />
          </label>
          <label className="staff-field">
            Source type
            <select name="source-type" value={type} onChange={event => setType(event.target.value)}>
              <option value="">All source types</option>
              {[...new Set(sourceOptions.map(source => source.type))].map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <fieldset className="staff-candidates">
          <legend className="staff-visually-hidden">Available sources</legend>
          {sourceOptions.length === 0 ? <div className="staff-picker-empty">
            <h3>No sources in the library yet</h3>
            <p>Add a source to begin building evidence for this section.</p>
            <button type="button" className="staff-button staff-primary" onClick={() => { setError(''); setAdding(true) }}>Add source</button>
          </div> : sources.length === 0 && <p role="status">No sources match your search.</p>}
          {sources.map(source => {
            const isSelected = selected.includes(source.id)
            return (
              <label className="staff-source-option" data-selected={isSelected} key={source.id}>
                <span className="staff-checkbox">
                  <input type="checkbox" checked={isSelected} disabled={Boolean(source.status)} onChange={event => {
                    const value = event.target.checked
                    setSelected(ids => value ? [...ids, source.id] : ids.filter(id => id !== source.id))
                    if (value && !locator) setLocator(source.locator ?? '')
                  }} />
                  {isSelected && <img src={checked} alt="" />}
                </span>
                <span className="staff-source-summary">
                  <strong>{source.title}</strong>
                  <span>{[source.year, source.type, source.locator].filter(Boolean).join(' · ')}</span>
                  <span>{source.description}</span>
                </span>
                {isSelected && <span className="staff-badge staff-success"><img src={success} alt="" />Selected</span>}
                {source.status && <span className={`staff-badge ${source.id === 'gbif' ? 'staff-info' : 'staff-warning'}`}>
                  <img src={source.id === 'gbif' ? info : alert} alt="" />{source.status}
                </span>}
              </label>
            )
          })}
        </fieldset>
        <label className="staff-field">Page or section · optional
          <input name="source-locator" autoComplete="off" value={locator} onChange={event => setLocator(event.target.value)} maxLength={100} />
        </label>
        <div className="staff-dialog-actions">
          <button type="button" className="staff-button staff-subtle" onClick={() => { setError(''); setAdding(true) }}>Add a new source</button>
          <button type="button" className="staff-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="staff-button staff-primary" disabled={selected.length === 0}>Link sources</button>
        </div>
        <p className="staff-caption">Sources shown here are illustrative.</p>
      </form>
    </Dialog>
  )
}
