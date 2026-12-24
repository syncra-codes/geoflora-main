// The dialog for a new warning template. `submit` saves it, and throws with a message when it cannot.
import { useState } from 'react'
import { ActionDialog } from '../admin-workflow/workflowUi'

const parts = ['Whole plant', 'Leaf', 'Fruit', 'Flower', 'Seed', 'Bark', 'Root', 'Stem']

export default function TemplateForm({ close, submit }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [fields, setFields] = useState({ name: '', text: '', parts: '', severity: '' })
  const props = name => ({ value: fields[name], onChange: e => setFields({ ...fields, [name]: e.target.value }) })

  async function save() {
    setBusy(true)
    setError('')
    try {
      await submit(fields)
    } catch (caught) {
      setError(caught.message)
      setBusy(false)
    }
  }

  return <ActionDialog title="Add warning template" className="library-dialog text-entry" onClose={close}
    confirm="Save template" error={error} disabled={busy} onConfirm={save}>
    <p>Create a reusable warning message for plant safety sections.</p>
    <div className="library-fields">
      <label className="staff-field">Template name *<input {...props('name')} required pattern=".*\S.*" data-initial-focus placeholder="Enter template name" /></label>
      <label className="staff-field">Warning text *<input {...props('text')} required pattern=".*\S.*" placeholder="Enter the warning message shown to editors" /></label>
      <label className="staff-field">Applies to *<select {...props('parts')} required>
        <option value="">Select plant parts</option>
        {parts.map(part => <option key={part}>{part}</option>)}
      </select></label>
      <label className="staff-field">Severity<select {...props('severity')}><option value="">Select severity</option>
        <option>Low</option><option>Moderate</option><option>High</option>
      </select></label>
    </div>
  </ActionDialog>
}
