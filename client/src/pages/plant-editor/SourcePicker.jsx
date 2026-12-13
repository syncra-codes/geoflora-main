import { useRef, useState } from 'react'
import { Dialog, useMediaQuery } from '@mui/material'
import checked from '../../assets/staff/picker-icon-check.svg'
import success from '../../assets/staff/picker-icon-check1.svg'
import info from '../../assets/staff/picker-icon-info.svg'
import alert from '../../assets/staff/picker-icon-alert-triangle.svg'
import { Link } from 'react-router-dom'
import { pickerSources } from '../sources/library'

export default function SourcePicker({ section, existing, onNavigate, onClose, onLink }) {
  const searchInput = useRef(null)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [selected, setSelected] = useState(Object.keys(existing))
  const [locator, setLocator] = useState(Object.values(existing)[0] ?? '')
  const sourceOptions = pickerSources()
  const sources = sourceOptions.filter(source => (
    (!type || type === source.type) &&
    `${source.title} ${source.description} ${source.year}`.toLowerCase().includes(query.trim().toLowerCase())
  ))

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
        <p>Choose evidence to attach to this section.</p>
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
          {sources.length === 0 && <p role="status">No sources match your search.</p>}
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
          <Link className="staff-button staff-subtle" to="/admin/sources" onClick={onNavigate}>Add a new source</Link>
          <button type="button" className="staff-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="staff-button staff-primary" disabled={selected.length === 0}>Link sources</button>
        </div>
        <p className="staff-caption">Sources shown here are illustrative.</p>
      </form>
    </Dialog>
  )
}
