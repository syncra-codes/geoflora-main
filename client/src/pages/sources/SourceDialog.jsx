import { useState } from 'react'
import { ActionDialog } from '../admin-workflow/workflowUi'

import { sourceTypes } from './library'

export default function SourceDialog({ mode, record, onMode, onClose, onSave, error }) {
  const [fields, setFields] = useState(record ?? { title: '', author: '', year: '', type: '' })
  const [note, setNote] = useState('')
  function fieldProps(name) {
    return { required: true, value: fields[name], onChange: event => setFields({ ...fields, [name]: event.target.value }) }
  }

  if (mode === 'details') return (
    <ActionDialog error={error} title="Source details" className="library-dialog" onClose={onClose} dismissLabel="Close"
      confirm="Edit source" onConfirm={() => onMode('edit')}>
      <p>Illustrative source · {record.type}</p>
      <section><h3>{record.author}</h3><p>{record.title} · {record.year}</p></section>
      <section><strong>Check status</strong><p>{record.status} · sample status</p>{record.problem && <p>{record.problem}</p>}</section>
      <section><strong>Used in</strong><p>{record.linked || record.usage}</p></section>
      <div className="library-inset"><p>Citation and usage are illustrative.</p>
        {record.linked && <p>A source in use cannot be deleted.</p>}
        <button type="button" className="staff-button workflow-destructive" onClick={() => onMode('report')}>Report problem</button>
      </div>
    </ActionDialog>
  )
  if (mode === 'report') return (
    <ActionDialog error={error} title="Report source problem" className="library-dialog" onClose={onClose} dismissLabel="Close"
      confirm="Mark problem" disabled={!note.trim()} onConfirm={() => onSave({ ...record, problem: note.trim(), status: 'Problem found' })}>
      <p>{record.author} · Illustrative source</p>
      <section><strong>Linked content warning</strong><p>Affected entries may be blocked from publication.</p></section>
      <section><strong>Problem note *</strong>
        <label className="staff-field">Description<input data-initial-focus required placeholder="Example: citation cannot be verified." value={note} onChange={e => setNote(e.target.value)} /></label>
      </section>
      <p className="staff-caption">Example for design review; not a real finding.</p>
    </ActionDialog>
  )
  const picker = mode === 'picker'
  const adding = mode === 'add' || picker
  const title = picker ? 'Add source inside picker' : adding ? 'Add source' : 'Edit source'
  return (
    <ActionDialog error={error} title={title} className={picker ? 'library-dialog text-entry' : 'library-dialog'} onClose={onClose}
      confirm={adding ? 'Save source' : 'Save changes'} onConfirm={() => onSave({
        id: record?.id ?? crypto.randomUUID(), status: 'Unchecked', usage: '0 plants', ...fields,
        title: fields.title.trim(), author: fields.author.trim(),
      })}>
      <p>{adding ? 'Create an illustrative source record.' : 'Illustrative source details.'}</p>
      <div className="library-fields">
        <label className="staff-field">Title *<input {...fieldProps('title')} data-initial-focus pattern=".*\S.*" placeholder="Enter source title" /></label>
        <label className="staff-field">Author *<input {...fieldProps('author')} pattern=".*\S.*" placeholder="Enter author or organization" /></label>
        <label className="staff-field">Year *<input {...fieldProps('year')} inputMode="numeric" pattern="[0-9]{4}" placeholder="Enter year" /></label>
        <label className="staff-field">Source type *<select {...fieldProps('type')}><option value="">Select source type</option>{sourceTypes.map(type => <option key={type}>{type}</option>)}</select></label>
      </div>
    </ActionDialog>
  )
}
