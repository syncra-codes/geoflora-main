import { useState } from 'react'
import { Link } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import { ActionDialog, Badge, Breadcrumb, PageTitle, Panel } from '../admin-workflow/workflowUi'
import { warningTemplate } from '../plant-editor/oleander'
import './library.css'
import './texts.css'

const key = 'geoflora:warning-templates:v1'
const samples = [
  { id: 'toxic', name: 'Toxic plant warning', detail: 'Shown in Safety section · Default', type: 'Toxicity', text: warningTemplate, usage: '3 plants', checked: true },
  { id: 'notice', name: 'Not for consumption notice', detail: 'Shown in Reported Uses · Preparation notes', type: 'Preparation', usage: '12 records' },
]

function readTemplates() {
  try {
    const items = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(items) && items.every(item => item && ['id', 'name', 'text', 'detail'].every(field =>
      typeof item[field] === 'string')) ? items : null
  } catch { return null }
}

function TemplateForm({ close, save }) {
  const [error, setError] = useState('')
  const [fields, setFields] = useState({ name: '', text: '', parts: '', severity: '' })
  const props = name => ({ value: fields[name], onChange: e => setFields({ ...fields, [name]: e.target.value }) })
  return <ActionDialog title="Add warning template" className="library-dialog text-entry" onClose={close}
    confirm="Save template" error={error} onConfirm={() => {
      const items = readTemplates()
      const template = {
        id: crypto.randomUUID(), name: fields.name.trim(), text: fields.text.trim(), type: 'Toxicity',
        detail: [fields.parts, fields.severity].filter(Boolean).join(' · '), usage: '0 plants',
      }
      try {
        if (!items) throw new Error()
        const next = [template, ...items]
        localStorage.setItem(key, JSON.stringify(next))
        save(next)
      } catch { setError('Template could not be saved. Check browser storage and try again.') }
    }}>
    <p>Create a reusable warning message for plant safety sections.</p>
    <div className="library-fields">
      <label className="staff-field">Template name *<input {...props('name')} required pattern=".*\S.*" data-initial-focus placeholder="Enter template name" /></label>
      <label className="staff-field">Warning text *<input {...props('text')} required pattern=".*\S.*" placeholder="Enter the warning message shown to editors" /></label>
      <label className="staff-field">Applies to *<select {...props('parts')} required>
        <option value="">Select plant parts</option>
        {['Whole plant', 'Leaf', 'Flower', 'Seed', 'Bark', 'Root', 'Stem'].map(part => <option key={part}>{part}</option>)}
      </select></label>
      <label className="staff-field">Severity<select {...props('severity')}><option value="">Select severity</option>
        <option>Low</option><option>Moderate</option><option>High</option>
      </select></label>
    </div>
  </ActionDialog>
}

export default function SharedTexts() {
  const [templates, setTemplates] = useState(readTemplates)
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState(null)
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [sort, setSort] = useState('')
  const [page, setPage] = useState(0)
  const [saved, setSaved] = useState(false)
  const rows = [...(templates ?? []), ...samples].filter(row => (!type || row.type === type) &&
    row.name.toLowerCase().includes(query.trim().toLowerCase()))
  if (sort) rows.sort((a, b) => a.name.localeCompare(b.name))
  function clear() {
    setQuery('')
    setType('')
    setSort('')
    setPage(0)
  }
  return <StaffShell area="Shared app texts">
    <Breadcrumb area="Admin" to="/admin" current="Shared app texts" />
    <PageTitle title="Shared app texts" description="Manage reusable text templates used across plant profiles." />
    <div className="staff-inline">
      <Link className="staff-button" to="/catalog/oleander/revise">Back to Oleander</Link>
      <button className="staff-button staff-primary" onClick={() => setAdding(true)}>Add warning template</button>
    </div>
    {!templates && <p role="alert">Saved templates could not be loaded. Only samples are shown.</p>}
    {saved && <p role="status">Template saved</p>}
    <Panel title="Search and filter">
      <div className="workflow-filters">
        <label className="staff-field">Search<input type="search" placeholder="Template name" value={query} onChange={e => { setQuery(e.target.value); setPage(0) }} /></label>
        <label className="staff-field">Template type<select value={type} onChange={e => { setType(e.target.value); setPage(0) }}>
          <option value="">All types</option><option>Toxicity</option><option>Preparation</option>
        </select></label>
        <label className="staff-field">Sort by<select value={sort} onChange={e => { setSort(e.target.value); setPage(0) }}>
          <option value="">Recently added</option><option>Template name A–Z</option>
        </select></label>
        <button className="staff-button staff-subtle" disabled={!query && !type && !sort} onClick={clear}>Clear filters</button>
      </div>
      {rows.length ? <div className="library-table"><table className="workflow-table template-list" aria-label="Shared app texts">
        <thead><tr>{['Template name', 'Type', 'Status', 'Used in', 'Action'].map(title => <th key={title} scope="col">{title}</th>)}</tr></thead>
        <tbody>{rows.slice(page * 10, page * 10 + 10).map(row => <tr key={row.id}>
          <th scope="row">{row.name}<em className="staff-scientific">{row.detail}</em></th>
          <td data-label="Type">{row.type}</td>
          <td data-label="Status"><Badge tone={row.checked ? 'success' : 'neutral'}>{row.checked ? 'Checked' : 'Unchecked'}</Badge></td>
          <td data-label="Used in">{row.usage}</td>
          <td data-label="Action"><button className="staff-button" disabled={!row.text} aria-label={'Open ' + row.name} onClick={() => setSelected(row)}>Open</button></td>
        </tr>)}</tbody>
      </table></div> : <p role="status">No matching templates</p>}
      <footer className="library-footer"><small>Showing {rows.length} illustrative {rows.length === 1 ? 'template' : 'templates'}</small>
        <div className="staff-inline"><button className="staff-button" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
          {page + 1}<button className="staff-button" disabled={(page + 1) * 10 >= rows.length} onClick={() => setPage(page + 1)}>Next</button></div>
      </footer>
    </Panel>
    {adding && <TemplateForm close={() => setAdding(false)} save={items => {
      setTemplates(items)
      clear()
      setAdding(false)
      setSaved(true)
    }} />}
    {selected && <ActionDialog title={selected.name} dismissLabel="Close" onClose={() => setSelected(null)}>
      <p>{selected.text}</p><p>{selected.detail}</p>
    </ActionDialog>}
  </StaffShell>
}
