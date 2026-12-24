import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ActionDialog } from '../admin-workflow/workflowUi'

import { sourceTypes } from './library'

const usageTitles = {
  'usage-loading': 'Loading source references…',
  'usage-empty': 'Not used in any plant yet',
  'usage-error': 'Source references could not load',
  'usage-no-results': 'No matching plant uses found',
}

// live: real records, so no sample wording, and the server's own rule for a problem note.
export default function SourceDialog({ mode, record, onMode, onClose, onSave, error, live, busy }) {
  const [fields, setFields] = useState(record ?? { title: '', author: '', year: '', type: '' })
  const [note, setNote] = useState('')
  const [params] = useSearchParams()
  const preview = params.get('preview')
  const usagePreview = record?.id === 'sample' && Object.hasOwn(usageTitles, preview)
  const unused = usagePreview && preview === 'usage-empty'
  const noResults = usagePreview && preview === 'usage-no-results'
  function fieldProps(name) {
    return { required: true, value: fields[name], onChange: event => setFields({ ...fields, [name]: event.target.value }) }
  }

  if (mode === 'details') return (
    <ActionDialog error={error} title="Source details" className={usagePreview ? 'library-dialog library-usage' : 'library-dialog'} onClose={onClose} dismissLabel="Close"
      confirm="Edit source" onConfirm={() => onMode('edit')}>
      <p>Illustrative source · {record.type}</p>
      <section><h3>{record.author}</h3><p>{record.title} · {record.year}</p></section>
      <section><strong>Check status</strong><p>{record.status} · sample status</p>{record.problem && <p>{record.problem}</p>}</section>
      <section>
        <strong role={usagePreview ? (preview === 'usage-error' ? 'alert' : 'status') : undefined}>
          {usagePreview ? usageTitles[preview] : 'Used in'}
        </strong>
        <p>{unused ? 'This source can be removed without affecting a published entry.'
          : noResults ? 'Close this dialog to adjust the filter and see other uses.' : record.linked || record.usage}</p>
      </section>
      <div className="library-inset"><p>Citation and usage are illustrative.</p>
        {unused ? <p>An unused source can be deleted.</p>
          : noResults ? <p>Deletion depends on actual usage, not this filtered view.</p> : record.linked && <p>A source in use cannot be deleted.</p>}
        {/* The approved prototype routes both labels to reporting, never to deletion. */}
        <button type="button" className="staff-button workflow-destructive" onClick={() => onMode('report')}>
          {unused ? 'Delete source' : 'Report problem'}
        </button>
      </div>
    </ActionDialog>
  )
  if (mode === 'report') return (
    <ActionDialog error={error} title="Report source problem" className="library-dialog" onClose={onClose} dismissLabel="Close"
      confirm="Mark problem" disabled={busy || note.trim().length < (live ? 10 : 1)} onConfirm={() => onSave({ ...record, problem: note.trim(), status: 'Problem found' })}>
      <p>{live ? record.title : `${record.author} · Illustrative source`}</p>
      <section><strong>Linked content warning</strong><p>Affected entries may be blocked from publication.</p></section>
      <section><strong>Problem note *</strong>
        <label className="staff-field">Description<input data-initial-focus required placeholder="Example: citation cannot be verified." value={note} onChange={e => setNote(e.target.value)} /></label>
      </section>
      <p className="staff-caption">{live ? 'Write at least 10 characters.' : 'Example for design review; not a real finding.'}</p>
    </ActionDialog>
  )
  const picker = mode === 'picker'
  const adding = mode === 'add' || picker
  const title = picker ? 'Add source inside picker' : adding ? 'Add source' : 'Edit source'
  return (
    <ActionDialog error={error} title={title} className={picker ? 'library-dialog text-entry' : 'library-dialog'} onClose={onClose}
      confirm={adding ? 'Save source' : 'Save changes'} disabled={busy} onConfirm={() => onSave({
        id: record?.id ?? crypto.randomUUID(), status: 'Unchecked', usage: '0 plants', ...fields,
        title: fields.title.trim(), author: fields.author.trim(),
      })}>
      <p>{live ? (adding ? 'Create a source record.' : 'Source details.')
        : adding ? 'Create an illustrative source record.' : 'Illustrative source details.'}</p>
      <div className="library-fields">
        <label className="staff-field">Title *<input {...fieldProps('title')} data-initial-focus pattern=".*\S.*" placeholder="Enter source title" /></label>
        <label className="staff-field">Author *<input {...fieldProps('author')} pattern=".*\S.*" placeholder="Enter author or organization" /></label>
        <label className="staff-field">Year *<input {...fieldProps('year')} inputMode="numeric" pattern="[0-9]{4}" placeholder="Enter year" /></label>
        <label className="staff-field">Source type *<select {...fieldProps('type')}><option value="">Select source type</option>{sourceTypes.map(type => <option key={type}>{type}</option>)}</select></label>
      </div>
    </ActionDialog>
  )
}
