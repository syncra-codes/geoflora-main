import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import './editorStates.css'
import StaffShell from '../../components/StaffShell'
import { pickerSources } from '../sources/library'
import { ActionDialog, Badge, Breadcrumb, Evidence, Notice, PageTitle, Panel } from '../admin-workflow/workflowUi'
import '../admin-workflow/workflow.css'
import SourcePicker from './SourcePicker'
import { draftKey, initialDraft, readDraft, sections, warningTemplate } from './oleander'
import arrow from '../../assets/staff/editor-icon-chevron-right.svg'
import activeArrow from '../../assets/staff/editor-icon-chevron-right1.svg'
import back from '../../assets/staff/editor-icon-chevron-left.svg'
import info from '../../assets/staff/editor-icon-info.svg'
import hazard from '../../assets/staff/editor-icon-alert-triangle.svg'
import missing from '../../assets/staff/editor-icon-alert-triangle1.svg'
import safetyIcon from '../../assets/staff/editor-icon-alert-triangle2.svg'
import sourceWarning from '../../assets/staff/editor-icon-alert-triangle3.svg'
import profileWarning from '../../assets/staff/editor-icon-alert-triangle4.svg'
import check from '../../assets/staff/editor-icon-check.svg'
import checkPart from '../../assets/staff/editor-icon-check1.svg'
import ready from '../../assets/staff/editor-icon-check2.svg'
import upload from '../../assets/staff/editor-icon-image-plus.svg'
import emptyPhoto from '../../assets/staff/editor-icon-image-plus1.svg'
import citation from '../../assets/staff/editor-icon-link2.svg'
import map from '../../assets/staff/editor-icon-map-pinned1.svg'
import lock from '../../assets/staff/editor-icon-lock-keyhole.svg'
import eye from '../../assets/staff/editor-icon-eye.svg'

const parts = ['Leaf', 'Fruit', 'Flower', 'Seed', 'Bark', 'Root', 'Stem', 'Whole plant']

function focusHeading(event, headingId) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  window.history.replaceState(window.history.state, '', event.currentTarget.hash)
  requestAnimationFrame(() => {
    const heading = document.getElementById(headingId)
    heading?.focus({ preventScroll: true })
    heading?.closest('section')?.scrollIntoView({ block: 'start' })
  })
}

const EditorLocked = createContext(false)

function EditorSection({ id, title, description, status, expanded, onToggle, children }) {
  const locked = useContext(EditorLocked)
  return (
    <section id={id} className="staff-panel staff-editor-section" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} tabIndex={-1}>
        <button type="button" className="staff-section-toggle" aria-expanded={expanded}
          aria-controls={`${id}-body`} onClick={onToggle}>
          <span>{title}</span><span className="staff-section-title-meta"><span className="staff-section-status" data-status={status.kind}>{status.label}</span><span className="staff-collapse-chevron" aria-hidden="true" /></span>
        </button>
      </h2>
      <fieldset disabled={locked} id={`${id}-body`} className="staff-editor-section-body" hidden={!expanded}>
        <p>{description}</p>
        {children}
      </fieldset>
    </section>
  )
}

function EvidenceChip({ source, locator }) {
  return (
    <span className="staff-evidence-chip">
      <img src={citation} alt="" />
      {[source.title, source.year, locator].filter(Boolean).join(' · ')}
    </span>
  )
}

function SectionEvidence({ sourceOptions, links = {}, label, onOpen }) {
  return (
    <div className="staff-section-evidence">
      <strong>Sources for {label.toLowerCase()}</strong>
      <div className="staff-evidence-row">
        {sourceOptions.filter(source => source.id in links).map(source => (
          <EvidenceChip key={source.id} source={source} locator={links[source.id]} />
        ))}
        {Object.keys(links).length === 0 && <span className="staff-badge">No source linked</span>}
        <button type="button" className="staff-button" aria-label={`Add source for ${label}`} onClick={onOpen}>Add source</button>
      </div>
    </div>
  )
}

function ProfilePreview({ newPlant, draft, image, mode, onMode, checks, openPanels, onToggle }) {
  const scrollRef = useRef(null)
  const [scrollIndicator, setScrollIndicator] = useState({ visible: false, top: 0, size: 100 })

  useEffect(() => {
    const node = scrollRef.current
    if (!node) return undefined
    const update = () => {
      const range = node.scrollHeight - node.clientHeight
      const size = Math.min(100, Math.max(16, node.clientHeight / node.scrollHeight * 100))
      setScrollIndicator({ visible: range > 2, size, top: range > 0 ? node.scrollTop / range * (100 - size) : 0 })
    }
    const observer = new ResizeObserver(update)
    observer.observe(node)
    for (const child of node.children) observer.observe(child)
    node.addEventListener('scroll', update, { passive: true })
    update()
    return () => { observer.disconnect(); node.removeEventListener('scroll', update) }
  }, [mode, openPanels, image])

  return (
    <aside className="staff-preview-column" aria-label="Preview and review readiness">
      <div className="staff-preview-scroll" ref={scrollRef}>
      <section className="staff-panel" id="profile-preview">
        <h2 className="staff-panel-title" id="profile-preview-heading" tabIndex={-1}>
          <button type="button" className="staff-section-toggle" aria-expanded={openPanels.profile}
            aria-controls="profile-preview-body" onClick={() => onToggle('profile')}>
            <span className="staff-inline">Profile preview <img src={eye} alt="" /></span><span className="staff-collapse-chevron" aria-hidden="true" />
          </button>
        </h2>
        <div id="profile-preview-body" className="staff-preview-body" hidden={!openPanels.profile}>
        <div className="staff-segment" role="group" aria-label="Profile preview layout">
          {['Brief', 'Full'].map(view => <button type="button" key={view} aria-pressed={mode === view}
            onClick={() => onMode(view)}>{view}</button>)}
        </div>
        <div className="staff-plant-profile">
          <p className="staff-inline"><img src={back} alt="" />Plant profile</p>
          {image ? <img className="staff-profile-image" src={image} alt={draft.english || 'Draft plant'} /> : (
            <div className="staff-profile-placeholder"><img src={emptyPhoto} alt="" />No image uploaded</div>
          )}
          <h3>{draft.english || (newPlant ? 'Add plant' : 'Unnamed plant')}{draft.tagalog.trim() && <span className="staff-tagalog"> ({draft.tagalog.trim()})</span>}</h3>
          <p className="staff-scientific">{draft.scientific}</p>
          {draft.toxic !== null && draft.toxic !== false && <div className="staff-notice staff-danger">
            <img src={profileWarning} alt="" />
            <div><strong>Toxic plant</strong><p>{draft.warning || warningTemplate}</p></div>
          </div>}
          {mode === 'Full' && <div className="staff-profile-copy"><p>{draft.summary}</p><p>{draft.description}</p><p>{draft.habitat}</p></div>}
          <p className="staff-caption">Overview · Care · Sources</p>
        </div>
        </div>
      </section>
      <section className="staff-panel">
        <h2 className="staff-panel-title">
          <button type="button" className="staff-section-toggle" aria-expanded={openPanels.readiness}
            aria-controls="review-readiness-body" onClick={() => onToggle('readiness')}>
            <span>Review readiness</span><span className="staff-collapse-chevron" aria-hidden="true" />
          </button>
        </h2>
        <div id="review-readiness-body" className="staff-preview-body" hidden={!openPanels.readiness}>
        <ul className="staff-checklist">
          {checks.map(([done, pass, fail]) => (
            <li key={pass} data-done={done}><img src={done ? ready : missing} alt="" />{done ? pass : fail}</li>
          ))}
        </ul>
        </div>
      </section>
      </div>
      {scrollIndicator.visible && <div className="staff-preview-indicator" aria-hidden="true">
        <span style={{ height: `${scrollIndicator.size}%`, top: `${scrollIndicator.top}%` }} />
      </div>}
    </aside>
  )
}

export default function PlantEditor({ revision = false, newPlant = false }) {
  const [params, setParams] = useSearchParams()
  const state = revision || newPlant ? null : params.get('preview')
  const readOnly = state === 'read-only'
  const saving = state === 'saving'
  const published = state === 'published'

  useEffect(() => {
    if (state !== 'loading' && !saving) return
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params)
      next.delete('preview')
      setParams(next, { replace: true })
    }, 800)
    return () => clearTimeout(timer)
  }, [params, setParams, state, saving])

  if (state === 'loading' || state === 'error') {
    const failed = state === 'error'
    return <StaffShell area="Plant Data">
      <Breadcrumb area="Plant Data" to="/catalog" current="Plant Editor" />
      <section className="staff-panel editor-state" role={failed ? 'alert' : 'status'}>
        <h1>{failed ? 'Plant entry could not load' : 'Loading plant entry…'}</h1>
        <p>{failed ? 'Your saved plant record is unchanged. Try again or return to Plant Data.' :
          'Opening Oleander’s Basic Information, sources and saved draft.'}</p>
        {failed ? <button className="staff-button staff-primary" onClick={() => {
          const next = new URLSearchParams(params)
          next.set('preview', 'loading')
          setParams(next, { replace: true })
        }}>Try again</button> : <div aria-hidden="true"><span /><span /><span /></div>}
      </section>
    </StaffShell>
  }
  return <EditorLocked.Provider value={readOnly || saving}>
    <EditorForm key={published ? 'published' : readOnly ? 'read-only' : 'draft'} revision={revision}
      newPlant={newPlant} readOnly={readOnly} saving={saving} published={published} />
  </EditorLocked.Provider>
}

function EditorForm({ revision, newPlant, readOnly, saving, published }) {
  const storageKey = published ? 'geoflora:published-oleander-draft:v1' : draftKey
  const navigate = useNavigate()
  const sourceOptions = pickerSources()
  const [confirmRevision, setConfirmRevision] = useState(false)
  const [previousSubmission] = useState(() => {
    if (!newPlant) return null
    try {
      const record = JSON.parse(localStorage.getItem('geoflora:new-plant-submission:v1'))
      return record?.stage === 'awaiting-admin' && record.draft ? record : null
    } catch { return null }
  })
  const [submitted, setSubmitted] = useState(Boolean(previousSubmission))
  const [submittedAt, setSubmittedAt] = useState(previousSubmission?.at)
  const [submitError, setSubmitError] = useState('')
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [leaveDestination, setLeaveDestination] = useState('/catalog')
  const [validation, setValidation] = useState(false)
  const [draft, setDraft] = useState(() => {
    if (newPlant) {
      const blank = Object.fromEntries(Object.entries(initialDraft).map(([key, value]) =>
        [key, typeof value === 'string' ? '' : Array.isArray(value) ? [] : {}]))
      try {
        return { ...blank, toxic: null, wholePlant: false, ...(previousSubmission?.draft ?? JSON.parse(localStorage.getItem('geoflora:new-plant:v1') || '{}')) }
      } catch { return { ...blank, toxic: null, wholePlant: false } }
    }
    if (!revision) return readDraft(storageKey)
    try {
      const saved = JSON.parse(localStorage.getItem('geoflora:oleander-revision:v1'))
      return saved?.draft ? { ...initialDraft, ...saved.draft } : structuredClone(initialDraft)
    } catch { return structuredClone(initialDraft) }
  })
  const [savedDraft, setSavedDraft] = useState(draft)
  const [saveStatus, setSaveStatus] = useState('')
  const [section, setSection] = useState('basic')
  const selectedByLink = useRef(false)
  const [picker, setPicker] = useState(null)
  const [preview, setPreview] = useState('Brief')
  const [openPanels, setOpenPanels] = useState({ profile: true, readiness: true })
  const [openSections, setOpenSections] = useState(() => Object.fromEntries(sections.map(([id]) => [id, true])))
  const [image, setImage] = useState(null)
  const [imageError, setImageError] = useState('')
  const [editUse, setEditUse] = useState(Boolean(draft.reportedUses))
  const dirty = draft !== savedDraft
  const publishedUnsaved = published && (dirty || (draft === initialDraft && !saveStatus))
  let recordStatus = newPlant ? 'Illustrative record' : 'Sample record'
  if (saveStatus === 'saved' || published) recordStatus = 'Draft saved'
  if (dirty) recordStatus = 'Unsaved changes'
  if (saving || publishedUnsaved) recordStatus = 'Unsaved changes · Sample record'
  if (saveStatus === 'error') recordStatus = 'Draft could not be saved'
  const toxic = draft.toxic === true || (!newPlant && draft.toxic !== false)
  const validEvidence = id => sourceOptions.some(source => !source.status && Object.hasOwn(draft.evidence[id] ?? {}, source.id))
  const safetyLinked = toxic && (newPlant ? validEvidence('safety') : Object.hasOwn(draft.evidence.safety ?? {}, 'sample'))
  const checks = [
    [Boolean(draft.english.trim() && draft.tagalog.trim() && draft.scientific.trim() && draft.plantParts.length), 'Names complete', 'Names or plant parts missing'],
    [Boolean(draft.summary.trim()), 'Brief summary written', 'Brief summary missing'],
    ...newPlant ? [[draft.toxic !== null, 'Toxicity selected', 'Select toxicity']] : [],
    ...newPlant ? [
      [Boolean(draft.description.trim() && draft.habitat.trim()), 'Overview complete', 'Overview details missing'],
      [validEvidence('basic') && validEvidence('overview'), 'Required sources linked', 'Basic information or overview source missing'],
    ] : [],
    ...(newPlant && toxic ? [[draft.wholePlant === true, 'Toxic parts selected', 'Select toxic parts']] : []),
    ...(!newPlant || toxic ? [
      [safetyLinked, 'Safety source linked', 'Safety source missing'],
      [Boolean(draft.warning.trim()), 'Toxic warning present', 'Toxic warning missing'],
    ] : []),
  ]
  const readyToSubmit = checks.every(([done]) => done)
  const duplicate = newPlant && [draft.english, draft.scientific].some(value =>
    [initialDraft.english, initialDraft.scientific].some(existing => value.trim().toLowerCase() === existing.toLowerCase()))
  const completionItems = checks.map(([done]) => done)
  if (!newPlant) completionItems.push(Boolean(draft.description.trim()), Boolean(draft.habitat.trim()),
    Boolean(Object.keys(draft.evidence.basic ?? {}).length))
  const completion = Math.round(completionItems.filter(Boolean).length / completionItems.length * 100)
  const hasEvidence = id => Boolean(Object.keys(draft.evidence[id] ?? {}).length)
  const optionalStatus = (filled, id) => !filled ? { kind: 'optional', label: 'Optional' } : hasEvidence(id)
    ? { kind: 'complete', label: 'Complete' } : { kind: 'missing', label: 'Needs source' }
  const requiredStatus = (filled, sourced) => !filled ? { kind: 'missing', label: 'Needs info' } : sourced
    ? { kind: 'complete', label: 'Complete' } : { kind: 'missing', label: 'Needs source' }
  const sectionStatus = {
    basic: requiredStatus(draft.english.trim() && draft.tagalog.trim() && draft.scientific.trim() && draft.plantParts.length, hasEvidence('basic')),
    overview: requiredStatus(draft.summary.trim() && draft.description.trim() && draft.habitat.trim(), hasEvidence('overview')),
    care: optionalStatus(['planting', 'light', 'water', 'soil', 'maintenance', 'pests', 'harvest', 'leaves', 'fruit'].some(key => draft[key].trim()), 'care'),
    uses: optionalStatus(Boolean(draft.reportedUses.trim()), 'uses'),
    safety: newPlant && draft.toxic === false ? { kind: 'complete', label: 'Complete' } : requiredStatus(draft.warning.trim(), safetyLinked),
    sources: (newPlant && draft.toxic === false || safetyLinked) && hasEvidence('basic') && hasEvidence('overview')
      ? { kind: 'complete', label: 'Complete' } : { kind: 'missing', label: 'Needs source' },
    notes: { kind: 'optional', label: revision ? '1 note' : 'No notes' },
  }

  useEffect(() => {
    let frame = 0
    const updateActiveSection = () => {
      frame = 0
      if (selectedByLink.current) return
      const breadcrumb = document.querySelector('.staff-breadcrumb')
      const threshold = Math.max(0, breadcrumb?.getBoundingClientRect().bottom ?? 0) + 30
      const nodes = sections.map(([id]) => document.getElementById(id)).filter(Boolean)
      if (!nodes.length) return
      let active = nodes[0]
      for (const node of nodes) {
        if (node.getBoundingClientRect().top <= threshold) active = node
        else break
      }
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      if (atBottom && nodes[nodes.length - 1].getBoundingClientRect().top < window.innerHeight) active = nodes[nodes.length - 1]
      setSection(current => current === active.id ? current : active.id)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(updateActiveSection)
    }
    const resumeTracking = () => { selectedByLink.current = false; schedule() }
    const observer = new ResizeObserver(schedule)
    const content = document.querySelector('.staff-editor-sections')
    if (content) observer.observe(content)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('wheel', resumeTracking, { passive: true })
    window.addEventListener('touchmove', resumeTracking, { passive: true })
    window.addEventListener('keydown', resumeTracking)
    window.addEventListener('pointerdown', resumeTracking)
    schedule()
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('wheel', resumeTracking)
      window.removeEventListener('touchmove', resumeTracking)
      window.removeEventListener('keydown', resumeTracking)
      window.removeEventListener('pointerdown', resumeTracking)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => {
    if (!dirty) return
    const warn = event => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => () => {
    if (image) URL.revokeObjectURL(image)
  }, [image])

  function update(key, value) {
    if (readOnly || saving) return
    setDraft(current => ({ ...current, [key]: value }))
    setSaveStatus('')
  }

  function saveDraft() {
    if (readOnly || saving) return
    try {
      localStorage.setItem(newPlant ? 'geoflora:new-plant:v1' : storageKey, JSON.stringify(draft))
      setSavedDraft(draft)
      setSaveStatus('saved')
    } catch {
      setSaveStatus('error')
    }
  }

  function newPlantFeedback() {
    if (saveStatus === 'error') return {
      title: 'Draft could not be saved', text: 'Your changes are still shown. Try saving again before leaving this page.',
      tone: 'warning', action: 'Try saving again', onClick: saveDraft,
    }
    if (saveStatus === 'saved') return {
      title: 'Draft saved', text: 'Your illustrative draft is saved. It has not been submitted for review.',
      action: 'Continue editing', onClick: () => setSaveStatus(''),
    }
    if (duplicate) return {
      title: 'Possible existing plant', text: 'An Oleander record already exists. Review it before creating another plant entry.',
      tone: 'warning', action: 'Open existing Oleander', to: '/catalog/oleander/edit',
    }
    if (readyToSubmit) return {
      title: 'Ready for review', text: 'Required content and sample evidence are present. Submission sends the draft to Admin review.',
    }
    if (validation) return {
      title: 'Complete the required fields', text: 'Enter required names, summary and linked evidence. Toxic plants also require toxic parts and warning text.',
      tone: 'warning', action: 'Return to form', onClick: () => setValidation(false),
    }
    return {
      title: 'New plant draft', text: 'Start with names and taxonomy. All content in this prototype is illustrative.',
      action: 'Check required fields', onClick: () => setValidation(true),
    }
  }
  const feedback = newPlant ? newPlantFeedback() : null
  const saveMessage = saveStatus === 'saved' ? 'Draft saved on this browser.' :
    saveStatus === 'error' ? 'Draft could not be saved. Check your browser storage and try again.' : ''

  function chooseImage(file) {
    if (!file || readOnly || saving) return
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setImageError('Choose a JPG or PNG image up to 5 MB.')
      return
    }
    setImage(URL.createObjectURL(file))
    setImageError('')
  }

  function changeEvidence(id, links) {
    update('evidence', { ...draft.evidence, [id]: links })
  }

  function field(name, label, options = {}) {
    const { multiline, ...props } = options
    const Control = multiline ? 'textarea' : 'input'
    return (
      <label className="staff-field">{label}
        <Control name={name} autoComplete="off" aria-invalid={newPlant && validation && props.required && !draft[name].trim() || undefined} value={draft[name]} onChange={event => update(name, event.target.value)} {...props} />
      </label>
    )
  }

  const evidence = (id, label) => <SectionEvidence sourceOptions={sourceOptions} label={label} links={draft.evidence[id]} onOpen={() => setPicker(id)} />
  const backLabel = 'Back to Plant Data'
  const goBack = event => {
    if (newPlant && dirty) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return
      event.preventDefault()
      const target = event.currentTarget.href
      setLeaveDestination(target ? new URL(target, window.location.href).pathname : '/catalog')
      setConfirmLeave(true)
      return
    }
    if (dirty && !window.confirm('Leave this page and discard unsaved changes?')) event.preventDefault()
  }

  if (submitted) return (
    <StaffShell area="Review Queue">
      <Breadcrumb area="Review Queue" to="/admin/review" current="Catalog review" />
      <Link className="staff-button" to="/admin/review">Back to Review Queue</Link>
      <PageTitle title={newPlant ? draft.english : 'Oleander'} description={newPlant ? draft.scientific + ' · Illustrative submitted record' : 'Nerium oleander · Catalog entry · Sample record'} />
      {newPlant ? <Notice tone="info" title="Plant submitted">The illustrative draft is awaiting Admin review. It is not published.</Notice> : <>
      <Notice tone="info" title="Revision resubmitted">Oleander is awaiting Verifier review. Safety source and reviewer note are included.</Notice>
      <Panel title="Review status" extra={<Badge tone="info">Awaiting verifier</Badge>}>
        <p><strong>Harry · Admin</strong></p>
        <p>Revised the Safety source and resubmitted Oleander for Verifier review.</p>
        <p className="staff-caption">Submitted just now · Awaiting Verifier</p>
        <div className="staff-evidence-row"><Evidence>Sample et al. · 2025 · p. 14</Evidence><Evidence>Sample et al. · 2025 · {draft.evidence.safety.sample}</Evidence></div>
        <p className="staff-caption">Publish becomes available only after the Verifier approves.</p>
      </Panel>
      </>}
      {newPlant && <Panel title="Review status" extra={<Badge tone="info">Awaiting admin</Badge>}>
        <div className="staff-notice staff-neutral"><div><strong>Harry · Admin</strong>
          {submittedAt && <p><time dateTime={submittedAt}>{new Date(submittedAt).toLocaleString()}</time></p>}
          <p>Submitted {draft.english} for Admin review.</p>
        </div></div>
        <div className="staff-evidence-row">{sourceOptions.flatMap(source => {
          const locators = Object.values(draft.evidence).filter(links => Object.hasOwn(links, source.id)).map(links => links[source.id])
          return [...new Set(locators)].map(locator => <EvidenceChip key={source.id + locator} source={source} locator={locator} />)
        })}</div>
        <p className="staff-caption">The review and Verifier approval process must finish before publishing.</p>
      </Panel>}
      {newPlant && <button className="staff-button" onClick={() => {
        try {
          localStorage.removeItem('geoflora:new-plant:v1')
          localStorage.removeItem('geoflora:new-plant-submission:v1')
          window.location.reload()
        } catch { setSubmitError('Cannot start another draft. Check browser storage and try again.') }
      }}>Start another draft</button>}
      {submitError && <p role="alert">{submitError}</p>}
    </StaffShell>
  )

  return (
    <StaffShell area="Plant Data" onNavigate={goBack}>
      <nav className="staff-panel staff-breadcrumb" aria-label="Breadcrumb">
        <Link to="/catalog" onClick={goBack}>Plant Data</Link><img src={arrow} alt="" /><strong>Plant Editor</strong>
      </nav>
      {sourceOptions.some(source => source.status === 'Problem found' && Object.values(draft.evidence).some(links => source.id in links)) && <p role="status" className="staff-notice staff-warning">A linked source has a reported problem. Review its details in Sources Library.</p>}
      <header className="staff-panel staff-editor-header">
        <div>
          <div className="staff-title-row"><h1>{draft.english || (newPlant ? 'Add plant' : 'Unnamed plant')}{draft.tagalog.trim() && <span className="staff-tagalog"> ({draft.tagalog.trim()})</span>}</h1><span className="staff-badge">{readOnly ? 'Read only' : 'Draft'}</span></div>
          <p className="staff-scientific">{newPlant ? (draft.scientific || 'New draft') + ' · Illustrative record' : draft.scientific}</p>
          <div className="staff-completion">
            <label htmlFor="editor-completion">{completion}% complete</label>
            <progress id="editor-completion" aria-label="Draft completion" value={completion} max="100" />
          </div>
        </div>
        <div className="staff-header-actions">
          <div className="staff-button-row">
            {(newPlant || readOnly || saving || published) && <Link className="staff-button" to="/catalog" onClick={goBack}>Back to Plant Data</Link>}
            <a className="staff-button" href="#profile-preview" onClick={event => {
              setOpenPanels(current => ({ ...current, profile: true }))
              focusHeading(event, 'profile-preview-heading')
            }}>Preview</a>
            {!readOnly && <>
            <button type="button" disabled={saving} className={newPlant || saving || published ? "staff-button" : "staff-button staff-primary"} onClick={saveDraft}>Save draft</button>
            <button type="button" className={newPlant && readyToSubmit ? "staff-button staff-primary" : "staff-button"} disabled={(!revision && !newPlant) || !readyToSubmit} aria-describedby="submit-status" onClick={() => setConfirmRevision(true)}>{revision ? 'Resubmit for review' : 'Submit for review'}</button>
            </>}
          </div>
          {!readOnly && <>
          <p className="staff-caption staff-warning-text" id="submit-status">{newPlant ? (readyToSubmit ? 'Ready for review' : 'Complete required fields and link evidence before submitting') : safetyLinked ? (revision ? 'Safety source ready for resubmission' : 'Review submission is unavailable in this preview.') : 'Safety source needed before submission'}</p>
          <p className="staff-inline staff-caption"><img src={info} alt="" />{recordStatus}</p>
          {feedback?.to && <Link className="staff-button" to={feedback.to} onClick={goBack}>{feedback.action}</Link>}
          {feedback?.onClick && <button type="button" className="staff-button" onClick={feedback.onClick}>{feedback.action}</button>}
          {!newPlant && <p className="staff-caption" role="status">{saving ? 'Saving…' : saveMessage}</p>}
          </>}
        </div>
      </header>
      {revision && <Notice tone={safetyLinked ? 'success' : 'info'} title={safetyLinked ? 'Revision ready · Oleander' : 'Changes requested · Oleander'}>{safetyLinked ? 'Safety source linked. Review the changes before resubmitting.' : 'Reviewer note: Add a reliable source for the toxic-plant warning before resubmitting.'}</Notice>}
      {feedback && <Notice tone={feedback.tone || 'info'} title={feedback.title}>{feedback.text}</Notice>}
      {readOnly ? <Notice tone="danger" title="Read-only access">You have read-only access to this draft. Changes cannot be saved or submitted here.</Notice> : toxic && <div className="staff-notice staff-danger">
        <img src={hazard} alt="" />
        <div><strong>Toxic plant</strong><p>A warning appears in the plant profile. Preparation notes are unavailable.</p></div>
      </div>}
      <div className="staff-editor-grid">
        <nav className="staff-panel staff-sections" aria-label="Editor sections">
          <h2 className="staff-panel-title">Sections</h2>
          {sections.map(([id, title]) => (
            <a key={id} href={`#${id}`} aria-current={section === id ? 'location' : undefined} onClick={event => {
              selectedByLink.current = true
              setSection(id)
              setOpenSections(current => ({ ...current, [id]: true }))
              focusHeading(event, `${id}-heading`)
            }}>
              <img src={id === section ? activeArrow : sectionStatus[id].kind === 'missing' ? missing : check} alt="" />
              <span className="staff-section-link-label">{title}<small data-status={sectionStatus[id].kind}>{sectionStatus[id].label}</small></span>
            </a>
          ))}
        </nav>
        <div className="staff-editor-sections">
          <EditorSection id="basic" title="Basic Information" status={sectionStatus.basic} description="Names, taxonomy, relevant plant parts and the profile image."
            expanded={openSections.basic} onToggle={() => setOpenSections(current => ({ ...current, basic: !current.basic }))}>
            <h3>Names and taxonomy</h3>
            <div className="staff-fields staff-fields-two">
              {field('english', 'English name *', { required: true })}
              {field('tagalog', 'Tagalog name *', { required: true })}
              {field('scientific', 'Scientific name *', { required: true })}
              {field('family', 'Family', { placeholder: 'Enter a plant family' })}
            </div>
            {field('localNames', 'Other local names', { placeholder: 'Name + language or region' })}
            <fieldset className="staff-parts">
              <legend>Plant parts used *</legend>
              {parts.map(part => (
                <label className="staff-part" key={part}>
                  <span className="staff-checkbox">
                    <input type="checkbox" name="plantParts" checked={draft.plantParts.includes(part)} onChange={event =>
                      update('plantParts', event.target.checked ? [...draft.plantParts, part] : draft.plantParts.filter(item => item !== part))
                    } />
                    {draft.plantParts.includes(part) && <img src={checkPart} alt="" />}
                  </span>{part}
                </label>
              ))}
            </fieldset>
            <h3>Plant image</h3>
            <div className="staff-upload" onDragOver={event => event.preventDefault()} onDrop={event => {
              event.preventDefault()
              chooseImage(event.dataTransfer.files[0])
            }}>
              <span className="staff-upload-icon"><img src={upload} alt="" /></span>
              <div><strong>Drop an image or choose a file</strong><p className="staff-caption">JPG or PNG · Up to 5 MB</p></div>
              <label className="staff-button staff-file">Choose file
                <input className="staff-visually-hidden" type="file" accept="image/jpeg,image/png"
                  onChange={event => { chooseImage(event.target.files[0]); event.target.value = '' }} />
              </label>
            </div>
            {imageError && <p role="alert" className="staff-danger-text">{imageError}</p>}
            <p className="staff-caption">{image ? 'Image added to this preview session.' : 'Image credit and license appear after an image is uploaded.'}</p>
            {evidence('basic', 'Basic Information')}
          </EditorSection>
          <EditorSection id="overview" title="Overview" status={sectionStatus.overview} description="These details are used in the brief and full plant profile."
            expanded={openSections.overview} onToggle={() => setOpenSections(current => ({ ...current, overview: !current.overview }))}>
            {field('summary', 'Brief summary *', { multiline: true, maxLength: 160, required: true, 'aria-describedby': 'summary-count' })}
            <p className="staff-caption" id="summary-count">Shown on the brief card · {draft.summary.length} / 160</p>
            {field('description', 'What it is *', { multiline: true, required: true })}
            {field('habitat', 'Where it grows *', { multiline: true, required: true })}
            <span className="staff-inline staff-unavailable" aria-disabled="true">
              <img src={map} alt="" />Plant locations in GIS · Unavailable
            </span>
            {field('season', 'When', { multiline: true, placeholder: 'Enter sourced flowering or fruiting information.' })}
            {evidence('overview', 'Overview')}
          </EditorSection>
          <EditorSection id="care" title="Growing and Care" status={sectionStatus.care} description="Optional details for home growers. Add evidence for information you enter."
            expanded={openSections.care} onToggle={() => setOpenSections(current => ({ ...current, care: !current.care }))}>
            {field('planting', 'How to plant it', { multiline: true, placeholder: 'Enter sourced planting information.' })}
            <div className="staff-fields staff-fields-three">
              {field('light', 'Light', { placeholder: 'Add details' })}
              {field('water', 'Water', { placeholder: 'Add details' })}
              {field('soil', 'Soil', { placeholder: 'Add details' })}
            </div>
            {field('maintenance', 'Care and maintenance', { multiline: true, placeholder: 'Enter care or seasonal notes.' })}
            {field('pests', 'Pests and problems', { multiline: true, placeholder: 'Enter sourced pest or disease notes.' })}
            {field('harvest', 'Harvest and handling', { multiline: true, placeholder: 'Enter sourced handling notes.' })}
            {field('leaves', 'Caring for the leaf', { multiline: true, placeholder: 'Enter sourced leaf-care information.' })}
            {field('fruit', 'When it bears fruit', { multiline: true, placeholder: 'Enter sourced fruiting details.' })}
            {evidence('care', 'Growing and Care')}
          </EditorSection>
          <EditorSection id="uses" title="Reported Uses" status={sectionStatus.uses} description="Document reported traditional uses with a source."
            expanded={openSections.uses} onToggle={() => setOpenSections(current => ({ ...current, uses: !current.uses }))}>
            {editUse ? field('reportedUses', 'Reported use', { multiline: true }) : (
              <div className="staff-evidence-row"><p>No reported uses added</p><button type="button" className="staff-button" onClick={() => setEditUse(true)}>Add use</button></div>
            )}
            <div className="staff-notice staff-neutral"><img src={lock} alt="" /><div><strong>Preparation notes</strong><p>Unavailable for toxic plants.</p></div></div>
            {evidence('uses', 'Reported Uses')}
          </EditorSection>
          <EditorSection id="safety" title="Safety" status={sectionStatus.safety} description="Review the warning and link evidence before submitting."
            expanded={openSections.safety} onToggle={() => setOpenSections(current => ({ ...current, safety: !current.safety }))}>
            <div className="staff-evidence-row"><strong className="staff-inline"><img src={safetyIcon} alt="" />Toxic plant</strong><select className="staff-button" aria-label="Toxic plant" value={newPlant && draft.toxic === null ? '' : toxic ? 'on' : 'off'} onChange={event => update('toxic', event.target.value === '' ? null : event.target.value === 'on')}>{newPlant && <option value="">Select</option>}<option value="on">On</option><option value="off">Off</option></select></div>
            <div className="staff-inline"><strong>Toxic parts {toxic && '*'}</strong><label className="staff-part"><input type="checkbox" disabled={newPlant && !toxic} checked={draft.wholePlant !== false} onChange={event => update('wholePlant', event.target.checked)} />Whole plant</label></div>
            {toxic ? field('warning', 'Warning text *', { multiline: true, required: true }) : <p className="staff-caption">Warning fields are inactive while Toxic plant is Off.</p>}
            {toxic && <div><button type="button" className="staff-button" onClick={() => update('warning', warningTemplate)}>Insert template</button></div>}
            {field('cautions', 'Who should be careful', { multiline: true, placeholder: 'Add sourced notes when applicable.' })}
            {evidence('safety', 'Safety')}
          </EditorSection>
          <EditorSection id="sources" title="Sources" status={sectionStatus.sources} description="Review evidence across this draft."
            expanded={openSections.sources} onToggle={() => setOpenSections(current => ({ ...current, sources: !current.sources }))}>
            {(!newPlant || toxic) && !safetyLinked && <div className="staff-notice staff-warning">
              <img src={sourceWarning} alt="" /><div><strong>Safety source needed</strong><p>Link evidence to the Safety section before submitting for review.</p></div>
            </div>}
            {sections.flatMap(([id, label]) => sourceOptions.filter(source => source.id in (draft.evidence[id] ?? {})).map(source => (
              <div className="staff-evidence-row staff-linked-source" key={`${id}-${source.id}`}>
                <EvidenceChip source={source} locator={draft.evidence[id][source.id]} />
                <span>{label}</span>
                <button type="button" className="staff-button staff-subtle" aria-label={`Remove ${source.title} from ${label}`} onClick={() => {
                  const links = { ...draft.evidence[id] }
                  delete links[source.id]
                  changeEvidence(id, links)
                }}>Remove</button>
              </div>
            )))}
            <div><button type="button" className="staff-button" onClick={() => setPicker('safety')}>Add safety source</button></div>
          </EditorSection>
          <EditorSection id="notes" title="Review Notes" status={sectionStatus.notes} description="Reviewer comments and status history appear here."
            expanded={openSections.notes} onToggle={() => setOpenSections(current => ({ ...current, notes: !current.notes }))}>
            <p>{revision ? 'Illustrative Verifier note: Add a reliable source for the toxic-plant warning before resubmitting.' : 'No review notes yet.'}</p>
          </EditorSection>
          <div className="staff-evidence-row staff-editor-footer">
            <Link className="staff-button" to="/catalog" onClick={goBack}>{backLabel}</Link>
            {!readOnly && <button type="button" className="staff-button staff-primary" disabled={saving} onClick={saveDraft}>Save draft</button>}
          </div>
          <p className="staff-caption" aria-hidden="true">{saveMessage}</p>
        </div>
        <ProfilePreview newPlant={newPlant} draft={draft} image={image} mode={preview} onMode={setPreview} checks={checks}
          openPanels={openPanels} onToggle={id => setOpenPanels(current => ({ ...current, [id]: !current[id] }))} />
      </div>
      {confirmRevision && <ActionDialog title={newPlant ? 'Submit this plant for review?' : 'Resubmit Oleander for review?'} confirm={newPlant ? 'Submit for review' : 'Send to Verifier'} onClose={() => setConfirmRevision(false)} error={submitError} onConfirm={() => {
        if (!readyToSubmit) return
        try {
          localStorage.setItem(newPlant ? 'geoflora:new-plant:v1' : draftKey, JSON.stringify(draft))
          const at = new Date().toISOString()
          localStorage.setItem(newPlant ? 'geoflora:new-plant-submission:v1' : 'geoflora:oleander-revision:v1', JSON.stringify({ draft, stage: newPlant ? 'awaiting-admin' : 'awaiting-verifier', at }))
          setSubmittedAt(at)
          setSubmitError('')
          setSavedDraft(draft)
          setConfirmRevision(false)
          setSubmitted(true)
          window.scrollTo(0, 0)
        } catch { setSubmitError(newPlant ? 'Plant could not be submitted. Check browser storage and try again.' : 'Revision could not be saved. Check browser storage and try again.') }
      }}>
        <p>{newPlant ? 'The draft will enter Admin review. It will not be published by this action.' : 'The revised entry returns to the Verifier with the linked safety source and reviewer note.'}</p>
        {!newPlant && <div className="staff-evidence-row"><Badge tone="warning">Changes requested</Badge><img src={arrow} alt="to" /><Badge tone="info">Awaiting verifier</Badge></div>}
      </ActionDialog>}
      {confirmLeave && <ActionDialog dismissLabel="Keep editing" title="Leave without saving?" confirm="Discard changes" destructive onClose={() => setConfirmLeave(false)} onConfirm={() => { setConfirmLeave(false); navigate(leaveDestination) }}><p>Unsaved changes will be lost. Stay here to continue editing or discard the changes.</p></ActionDialog>}
      {picker && <SourcePicker onNavigate={goBack} section={sections.find(([id]) => id === picker)?.[1]} existing={draft.evidence[picker] ?? (revision && picker === 'safety' ? { sample: 'p. 21' } : {})}
        onClose={() => setPicker(null)} onLink={links => { changeEvidence(picker, links); setPicker(null) }} />}
    </StaffShell>
  )
}
