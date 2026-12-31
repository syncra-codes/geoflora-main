// The plant editor against the API. PlantEditor.jsx is the preview's version of this screen.
import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import './editorStates.css'
import StaffShell from '../../components/StaffShell'
import { ActionDialog, Breadcrumb, Notice } from '../admin-workflow/workflowUi'
import '../admin-workflow/workflow.css'
import SourcePickerLive from './SourcePickerLive'
import { sections, warningTemplate } from './oleander'
import { EditorLocked, focusHeading, parts, useActiveSection } from './editorShared'
import {
  CareFields, EditorSection, EvidenceChip, ImageDrop, NameFields, OverviewFields, ProfilePreview, SectionEvidence, SectionNav,
} from './editorParts'
import { useAuth } from '../../auth/useAuth.js'
import { plants, warnings } from '../../services/index.js'
import { errorText } from '../../services/api.js'
import { blankDraft, decisionLabel, readiness, STATUS } from '../../services/plants.service.js'
import { useLoad } from '../../utils/useLoad.js'
import { MEDIA_MAX_BYTES, validateUpload } from '../../utils/upload.js'
import arrow from '../../assets/staff/editor-icon-chevron-right.svg'
import info from '../../assets/staff/editor-icon-info.svg'

const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
// The server's limits.
const limits = {
  english: 200, tagalog: 200, scientific: 200, family: 200, season: 200, summary: 160, imageCredit: 200, imageLicense: 200,
}
const when = value => new Date(value).toLocaleString()

// The standard wording, and whatever toxicity warnings the team has written under Shared texts.
function WarningTemplates({ onInsert }) {
  const load = useCallback(() => warnings.list(), [])
  const { data } = useLoad(load)
  const shared = (data ?? []).filter(item => item.type === 'Toxicity')
  return (
    <label className="staff-field">Insert a shared warning
      <select value="" onChange={event => onInsert(event.target.value)}>
        <option value="" disabled>Choose a text</option>
        <option value={warningTemplate}>Standard warning</option>
        {shared.map(item => <option key={item.id} value={item.text}>{item.name}</option>)}
      </select>
    </label>
  )
}

function statusNotice(status, returned) {
  if (status === 'changes_requested') return { tone: 'warning', title: 'Changes requested', text: returned?.reason ?? 'Review the notes below, then resubmit.' }
  if (status === 'in_admin_review') return { tone: 'info', title: 'Awaiting Admin review', text: 'Sent from this editor. It is checked in the Review Queue.' }
  if (status === 'in_verifier_review') return { tone: 'info', title: 'With the Verifier', text: 'It cannot be changed until the Verifier decides.' }
  if (status === 'approved') return { tone: 'success', title: 'Approved', text: 'Saving a change returns this entry to draft, so it is reviewed again.' }
  if (status === 'published') return { tone: 'success', title: 'Published', text: 'Saving a change returns this entry to draft for review. The published version stays as it is.' }
  return null
}

function EditorForm({ initial }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const { user } = useAuth()
  const [record, setRecord] = useState(initial ?? null)
  const [draft, setDraft] = useState(() => initial?.draft ?? blankDraft())
  const [savedDraft, setSavedDraft] = useState(draft)
  const [known, setKnown] = useState(initial?.sources ?? [])
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState(state?.saved ? 'Draft saved.' : '')
  const [error, setError] = useState('')
  const [imageError, setImageError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [confirmRemoveImage, setConfirmRemoveImage] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [leaveTo, setLeaveTo] = useState('')
  const [picker, setPicker] = useState(null)
  const [duplicates, setDuplicates] = useState([])
  const [section, chooseSection] = useActiveSection()
  const [preview, setPreview] = useState('Brief')
  const [openPanels, setOpenPanels] = useState({ profile: true, readiness: true })
  const [openSections, setOpenSections] = useState(() => Object.fromEntries(sections.map(([id]) => [id, true])))

  const status = record?.status ?? 'draft'
  const isNew = !record
  const readOnlyAccount = user?.accessLevel === 'read_only'
  const readOnly = readOnlyAccount || status === 'in_verifier_review'
  const dirty = draft !== savedDraft
  const toxic = draft.toxic === true
  const checks = readiness(draft, known)
  const ready = checks.every(([passed]) => passed)
  const completion = Math.round(checks.filter(([passed]) => passed).length / checks.length * 100)
  const submittable = status === 'draft' || status === 'changes_requested'
  const returned = record?.reviews.filter(review => review.reason && !review.undoneAt).at(-1)
  const notice = statusNotice(status, returned)
  const title = draft.english || draft.tagalog || (isNew ? 'Add plant' : 'Unnamed plant')

  const linked = id => draft.evidence[id] ?? {}
  const cited = id => known.some(source => !source.blocked && source.id in linked(id))
  const hasProblem = known.some(source => source.blocked === 'Problem found' && sections.some(([id]) => source.id in linked(id)))
  const optional = (filled, id) => !filled ? { kind: 'optional', label: 'Optional' } : Object.keys(linked(id)).length
    ? { kind: 'complete', label: 'Complete' } : { kind: 'missing', label: 'Needs source' }
  const required = (filled, sourced) => !filled ? { kind: 'missing', label: 'Needs info' } : sourced
    ? { kind: 'complete', label: 'Complete' } : { kind: 'missing', label: 'Needs source' }
  const noteCount = (record?.reviews.length ?? 0) + (record?.comments.length ?? 0)
  const passed = field => checks.find(check => check[3] === field)?.[0]
  const sectionStatus = {
    basic: required(passed('names'), cited('basic')),
    overview: required(passed('summary') && passed('overview'), cited('overview')),
    care: optional(['planting', 'light', 'water', 'soil', 'maintenance', 'pests', 'harvest', 'leaves', 'fruit'].some(key => draft[key].trim()), 'care'),
    uses: optional(Boolean(draft.reportedUses.trim()), 'uses'),
    safety: draft.toxic === false ? { kind: 'complete', label: 'Complete' }
      : required(toxic && draft.toxicParts.length && draft.warning.trim(), cited('safety')),
    sources: cited('basic') && cited('overview') && (!toxic || cited('safety'))
      ? { kind: 'complete', label: 'Complete' } : { kind: 'missing', label: 'Needs source' },
    notes: { kind: 'optional', label: noteCount === 1 ? '1 note' : noteCount ? `${noteCount} notes` : 'No notes' },
  }

  useEffect(() => {
    if (!dirty) return
    const warn = event => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // A new plant is compared with the catalog once the typing pauses.
  useEffect(() => {
    if (!isNew) return
    let current = true
    const timer = setTimeout(() => {
      plants.duplicates({ english: draft.english, scientific: draft.scientific })
        .then(rows => { if (current) setDuplicates(rows) }, () => {})
    }, 500)
    return () => { current = false; clearTimeout(timer) }
  }, [isNew, draft.english, draft.scientific])

  function update(key, value) {
    if (readOnly || busy) return
    setDraft(current => ({ ...current, [key]: value }))
    setMessage('')
    setError('')
  }

  // Takes what the server now holds.
  function apply(result) {
    setRecord(result)
    setDraft(result.draft)
    setSavedDraft(result.draft)
    setKnown(result.sources)
  }

  async function save() {
    if (readOnly || busy) return
    setBusy('saving')
    setError('')
    setMessage('')
    try {
      if (isNew) {
        const created = await plants.create(draft)
        navigate(`/catalog/${created.id}/edit`, { replace: true, state: { saved: true } })
        return
      }
      apply(await plants.update(record.id, draft))
      setMessage('Draft saved.')
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy('')
    }
  }

  // Saves first, so that what is reviewed is what is on screen.
  async function submit() {
    setBusy('submitting')
    setSubmitError('')
    try {
      let current = record
      if (dirty) {
        current = await plants.update(record.id, draft)
        apply(current)
      }
      await plants.submit(current.id, current.status)
      setConfirmSubmit(false)
      setMessage('Sent for review.')
      apply(await plants.get(current.id))
    } catch (caught) {
      setSubmitError(errorText(caught))
      setError(errorText(caught))
    } finally {
      setBusy('')
    }
  }

  async function chooseImage(file) {
    if (!file || readOnly || busy || isNew) return
    const invalid = validateUpload(file, {
      maxBytes: MEDIA_MAX_BYTES,
      types: imageTypes,
      extensions: ['.jpg', '.jpeg', '.png', '.webp'],
      label: 'picture',
    })
    if (invalid) {
      setImageError('Choose a JPG, PNG or WebP picture up to 5 MB.')
      return
    }
    setBusy('uploading')
    setImageError('')
    setMessage('')
    try {
      // The answer replaces the draft, so unsaved changes go first.
      if (dirty) apply(await plants.update(record.id, draft))
      apply(await plants.uploadImage(record.id, file, draft))
      setMessage('Picture saved.')
    } catch (caught) {
      setImageError(errorText(caught))
    } finally {
      setBusy('')
    }
  }

  async function removePicture() {
    setBusy('removing-image')
    setImageError('')
    setError('')
    try {
      apply(await plants.removeImage(record.id))
      setConfirmRemoveImage(false)
      setMessage('Picture removed.')
    } catch (caught) {
      setImageError(errorText(caught))
      setConfirmRemoveImage(false)
    } finally {
      setBusy('')
    }
  }

  async function postComment() {
    if (!commentText.trim() || readOnly || busy || isNew) return
    setBusy('commenting')
    setError('')
    try {
      await plants.comment(record.id, commentText)
      setCommentText('')
      apply(await plants.get(record.id))
      setMessage('Comment posted.')
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy('')
    }
  }

  function field(name, label, options = {}) {
    const { multiline, ...props } = options
    const Control = multiline ? 'textarea' : 'input'
    return (
      <label className="staff-field">{label}
        <Control name={name} autoComplete="off" maxLength={limits[name] ?? 5000} value={draft[name]}
          onChange={event => update(name, event.target.value)} {...props} />
      </label>
    )
  }

  const evidence = (id, label) => <SectionEvidence sourceOptions={known} label={label} links={draft.evidence[id]} onOpen={() => setPicker(id)} />
  const goBack = event => {
    if (!dirty) return
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    const target = event.currentTarget.href
    setLeaveTo(target ? new URL(target, window.location.href).pathname : '/catalog')
  }
  const toggleSection = id => () => setOpenSections(current => ({ ...current, [id]: !current[id] }))
  const toggleToxicPart = (part, on) => update('toxicParts', on ? [...draft.toxicParts, part] : draft.toxicParts.filter(item => item !== part))
  const submitLabel = status === 'changes_requested' ? 'Resubmit for review' : 'Submit for review'
  const recordStatus = busy === 'saving' ? 'Saving…' : busy === 'uploading' ? 'Uploading the picture…'
    : dirty ? 'Unsaved changes' : isNew ? 'Not saved yet' : STATUS[status]
  const saveButton = !readOnly && <button type="button" className="staff-button staff-primary" disabled={Boolean(busy)} onClick={save}>Save draft</button>

  return (
    <EditorLocked.Provider value={readOnly || Boolean(busy)}>
      <StaffShell area="Plant Data" onNavigate={goBack}>
        <nav className="staff-panel staff-breadcrumb" aria-label="Breadcrumb">
          <Link to="/catalog" onClick={goBack}>Plant Data</Link><img src={arrow} alt="" /><strong>Plant Editor</strong>
        </nav>
        {hasProblem && <p role="status" className="staff-notice staff-warning">A linked source has a reported problem. Review its details in Sources Library.</p>}
        <header className="staff-panel staff-editor-header">
          <div>
            <div className="staff-title-row"><h1>{title}{draft.english && draft.tagalog.trim() && <span className="staff-tagalog"> ({draft.tagalog.trim()})</span>}</h1><span className="staff-badge">{readOnly ? 'Read only' : STATUS[status]}</span></div>
            <p className="staff-scientific">{draft.scientific}</p>
            <div className="staff-completion">
              <label htmlFor="editor-completion">{completion}% complete</label>
              <progress id="editor-completion" aria-label="Draft completion" value={completion} max="100" />
            </div>
          </div>
          <div className="staff-header-actions">
            <div className="staff-button-row">
              <Link className="staff-button" to="/catalog" onClick={goBack}>Back to Plant Data</Link>
              <a className="staff-button" href="#profile-preview" onClick={event => {
                setOpenPanels(current => ({ ...current, profile: true }))
                focusHeading(event, 'profile-preview-heading')
              }}>Preview</a>
              {saveButton}
              {!readOnly && submittable && <button type="button" className="staff-button" disabled={isNew || !ready || Boolean(busy)}
                aria-describedby="submit-status" onClick={() => { setSubmitError(''); setConfirmSubmit(true) }}>{submitLabel}</button>}
            </div>
            {!readOnly && submittable && <p className="staff-caption staff-warning-text" id="submit-status">
              {isNew ? 'Save the draft before submitting' : ready ? 'Ready for review' : 'Complete required fields and link evidence before submitting'}
            </p>}
            <p className="staff-inline staff-caption"><img src={info} alt="" />{recordStatus}</p>
          </div>
        </header>
        {error && <div role="alert" className="staff-notice staff-danger"><div><strong>That did not work</strong><p>{error}</p></div></div>}
        {message && <p role="status" className="staff-notice staff-neutral">{message}</p>}
        {readOnlyAccount && <Notice tone="danger" title="Read-only access">Your account can view this entry but not change it.</Notice>}
        {notice && <Notice tone={notice.tone} title={notice.title}>{notice.text}</Notice>}
        {status === 'in_admin_review' && <div><Link className="staff-button" to={`/admin/review/plant/${record.id}`} onClick={goBack}>Open in the Review Queue</Link></div>}
        {duplicates.length > 0 && <Notice tone="warning" title="Possible existing plant">
          {duplicates.map(plant => <Link key={plant.id} className="staff-button" to={`/catalog/${plant.id}/edit`} onClick={goBack}>Open {plant.name}</Link>)}
        </Notice>}
        <div className="staff-editor-grid">
          <SectionNav section={section} statuses={sectionStatus} onSelect={id => {
            chooseSection(id)
            setOpenSections(current => ({ ...current, [id]: true }))
          }} />
          <div className="staff-editor-sections">
            <EditorSection id="basic" title="Basic Information" status={sectionStatus.basic} description="Names, taxonomy, relevant plant parts and the profile image."
              expanded={openSections.basic} onToggle={toggleSection('basic')}>
              <NameFields field={field} draft={draft} update={update} />
              {field('scientificSynonyms', 'Other scientific names', { placeholder: 'Comma-separated synonyms' })}
              <h3>Plant image</h3>
              {isNew ? <p className="staff-caption">Save the draft first, then add its picture.</p> : <>
                {record.imageUrl && <img className="staff-profile-image" src={record.imageUrl} alt={title} />}
                {record.imageUrl && !readOnly && <button type="button" className="staff-button workflow-destructive"
                  disabled={Boolean(busy)} onClick={() => setConfirmRemoveImage(true)}>Remove picture</button>}
                <ImageDrop onFile={chooseImage} accept={imageTypes.join(',')} hint="JPG, PNG or WebP · Up to 5 MB" />
                {imageError && <p role="alert" className="staff-danger-text">{imageError}</p>}
                <div className="staff-fields staff-fields-two">
                  {field('imageCredit', 'Image credit', { placeholder: 'Who took or made it' })}
                  {field('imageLicense', 'Image license', { placeholder: 'For example, CC BY 4.0' })}
                </div>
              </>}
              {evidence('basic', 'Basic Information')}
            </EditorSection>
            <EditorSection id="overview" title="Overview" status={sectionStatus.overview} description="These details are used in the brief and full plant profile."
              expanded={openSections.overview} onToggle={toggleSection('overview')}>
              <OverviewFields field={field} draft={draft} />
              {evidence('overview', 'Overview')}
            </EditorSection>
            <EditorSection id="care" title="Growing and Care" status={sectionStatus.care} description="Optional details for home growers. Add evidence for information you enter."
              expanded={openSections.care} onToggle={toggleSection('care')}>
              <CareFields field={field} />
              {evidence('care', 'Growing and Care')}
            </EditorSection>
            <EditorSection id="uses" title="Reported Uses" status={sectionStatus.uses} description="Document reported traditional uses with a source."
              expanded={openSections.uses} onToggle={toggleSection('uses')}>
              {field('reportedUses', 'Reported use', { multiline: true })}
              {toxic ? <div className="staff-notice staff-neutral"><div><strong>Preparation notes</strong><p>Unavailable for toxic plants. Saving removes any that were written.</p></div></div>
                : field('preparationNotes', 'Preparation notes', { multiline: true, placeholder: 'Add sourced notes when applicable.' })}
              {evidence('uses', 'Reported Uses')}
            </EditorSection>
            <EditorSection id="safety" title="Safety" status={sectionStatus.safety} description="Review the warning and link evidence before submitting."
              expanded={openSections.safety} onToggle={toggleSection('safety')}>
              <label className="staff-field">Toxic plant *
                <select value={draft.toxic === null ? '' : toxic ? 'on' : 'off'} onChange={event => update('toxic', event.target.value === '' ? null : event.target.value === 'on')}>
                  <option value="">Select</option><option value="on">On</option><option value="off">Off</option>
                </select>
              </label>
              {toxic ? <>
                <fieldset className="staff-parts">
                  <legend>Toxic parts *</legend>
                  {parts.map(part => <label className="staff-part" key={part}>
                    <input type="checkbox" checked={draft.toxicParts.includes(part)} onChange={event => toggleToxicPart(part, event.target.checked)} />{part}
                  </label>)}
                </fieldset>
                {field('warning', 'Warning text *', { multiline: true })}
                <WarningTemplates onInsert={text => update('warning', text)} />
              </> : <p className="staff-caption">Warning fields are inactive while Toxic plant is not On.</p>}
              {field('cautions', 'Who should be careful', { multiline: true, placeholder: 'Add sourced notes when applicable.' })}
              {evidence('safety', 'Safety')}
            </EditorSection>
            <EditorSection id="sources" title="Sources" status={sectionStatus.sources} description="Review evidence across this draft."
              expanded={openSections.sources} onToggle={toggleSection('sources')}>
              {sections.flatMap(([id, label]) => known.filter(source => source.id in linked(id)).map(source => (
                <div className="staff-evidence-row staff-linked-source" key={`${id}-${source.id}`}>
                  <EvidenceChip source={source} locator={linked(id)[source.id]} />
                  <span>{label}</span>
                  <button type="button" className="staff-button staff-subtle" aria-label={`Remove ${source.title} from ${label}`} onClick={() => {
                    const links = { ...linked(id) }
                    delete links[source.id]
                    update('evidence', { ...draft.evidence, [id]: links })
                  }}>Remove</button>
                </div>
              )))}
              <div><button type="button" className="staff-button" onClick={() => setPicker('safety')}>Add safety source</button></div>
            </EditorSection>
            <EditorSection id="notes" title="Review Notes" status={sectionStatus.notes} description="Reviewer comments and status history appear here."
              expanded={openSections.notes} onToggle={toggleSection('notes')}>
              {!noteCount && <p>No review notes yet.</p>}
              {record?.reviews.map(review => <div key={review.id}>
                <p><strong>{decisionLabel(review)}</strong> · {review.reviewerName} · {when(review.createdAt)}{review.undoneAt && ' · Taken back'}</p>
                {review.reason && <p>{review.reason}</p>}
              </div>)}
              {record?.comments.map(comment => <div key={comment.id}>
                <p><strong>{comment.authorName}</strong> · {when(comment.createdAt)}</p><p>{comment.body}</p>
              </div>)}
              {!isNew && !readOnly && <div className="staff-fields">
                <label className="staff-field">Post a comment
                  <textarea value={commentText} maxLength={2000} placeholder="Write a note for reviewers"
                    onChange={event => setCommentText(event.target.value)} /></label>
                <div><button type="button" className="staff-button" disabled={Boolean(busy) || !commentText.trim()}
                  onClick={postComment}>Post comment</button></div>
              </div>}
            </EditorSection>
            <div className="staff-evidence-row staff-editor-footer">
              <Link className="staff-button" to="/catalog" onClick={goBack}>Back to Plant Data</Link>
              {saveButton}
            </div>
          </div>
          <ProfilePreview newPlant={isNew} draft={{ ...draft, warning: draft.warning || 'No warning text written yet.' }}
            image={record?.imageUrl} mode={preview} onMode={setPreview} checks={checks}
            openPanels={openPanels} onToggle={id => setOpenPanels(current => ({ ...current, [id]: !current[id] }))} />
        </div>
        {confirmRemoveImage && <ActionDialog title="Remove this picture?" confirm="Remove picture" destructive
          disabled={Boolean(busy)} onClose={() => setConfirmRemoveImage(false)} onConfirm={removePicture}>
          <p>The image, credit, and license will be cleared from this entry. An approved or published entry returns to draft for review.</p>
        </ActionDialog>}
        {confirmSubmit && <ActionDialog title="Submit this plant for review?" confirm={submitLabel} error={submitError}
          disabled={Boolean(busy)} onClose={() => setConfirmSubmit(false)} onConfirm={submit}>
          <p>It goes to review. Nothing is published by this action.</p>
        </ActionDialog>}
        {leaveTo && <ActionDialog dismissLabel="Keep editing" title="Leave without saving?" confirm="Discard changes" destructive
          onClose={() => setLeaveTo('')} onConfirm={() => { setLeaveTo(''); navigate(leaveTo) }}>
          <p>Unsaved changes will be lost. Stay here to continue editing or discard the changes.</p>
        </ActionDialog>}
        {picker && <SourcePickerLive section={sections.find(([id]) => id === picker)?.[1]} existing={linked(picker)} known={known}
          onClose={() => setPicker(null)} onLink={(links, picked) => {
            setKnown(list => [...list.filter(item => !picked.some(source => source.id === item.id)), ...picked])
            update('evidence', { ...draft.evidence, [picker]: links })
            setPicker(null)
          }} />}
      </StaffShell>
    </EditorLocked.Provider>
  )
}

function EditorState({ error, onRetry }) {
  return <StaffShell area="Plant Data">
    <Breadcrumb area="Plant Data" to="/catalog" current="Plant Editor" />
    <section className="staff-panel editor-state" role={error ? 'alert' : 'status'}>
      <h1>{error ? 'Plant entry could not load' : 'Loading plant entry…'}</h1>
      {error ? <>
        <p>{errorText(error)}</p>
        <button className="staff-button staff-primary" onClick={onRetry}>Try again</button>
        <Link className="staff-button" to="/catalog">Back to Plant Data</Link>
      </> : <div aria-hidden="true"><span /><span /><span /></div>}
    </section>
  </StaffShell>
}

export default function PlantEditorLive() {
  const { id } = useParams()
  const load = useCallback(() => id ? plants.get(id) : Promise.resolve(null), [id])
  const { data, error, reload } = useLoad(load)

  if (!id) return <EditorForm key="new" />
  if (data?.id === id) return <EditorForm key={id} initial={data} />
  return <EditorState error={error} onRetry={reload} />
}
