import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import StaffShell from '../../components/StaffShell'
import SourcePicker from './SourcePicker'
import { draftKey, readDraft, sections, sourceOptions, warningTemplate } from './oleander'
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
  const heading = document.getElementById(headingId)
  if (!heading || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  window.history.replaceState(window.history.state, '', event.currentTarget.hash)
  heading.focus({ preventScroll: true })
  heading.closest('section')?.scrollIntoView({ block: 'start' })
}

function EditorSection({ id, title, description, children }) {
  return (
    <section id={id} className="staff-panel staff-editor-section" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} tabIndex={-1}>{title}</h2>
      <p>{description}</p>
      {children}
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

function SectionEvidence({ links = {}, label, onOpen }) {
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

function ProfilePreview({ draft, image, mode, onMode, checks }) {
  return (
    <aside className="staff-preview-column" aria-label="Preview and review readiness">
      <section className="staff-panel" id="profile-preview">
        <h2 className="staff-panel-title" id="profile-preview-heading" tabIndex={-1}>Profile preview <img src={eye} alt="" /></h2>
        <div className="staff-segment" role="group" aria-label="Profile preview layout">
          {['Brief', 'Full'].map(view => <button type="button" key={view} aria-pressed={mode === view}
            onClick={() => onMode(view)}>{view}</button>)}
        </div>
        <div className="staff-plant-profile">
          <p className="staff-inline"><img src={back} alt="" />Plant profile</p>
          {image ? <img className="staff-profile-image" src={image} alt={draft.english || 'Draft plant'} /> : (
            <div className="staff-profile-placeholder"><img src={emptyPhoto} alt="" />No image uploaded</div>
          )}
          <h3>{draft.english || 'Unnamed plant'}</h3>
          <p className="staff-scientific">{draft.scientific}</p>
          <div className="staff-notice staff-danger">
            <img src={profileWarning} alt="" />
            <div><strong>Toxic plant</strong><p>{draft.warning || warningTemplate}</p></div>
          </div>
          {mode === 'Full' && <div className="staff-profile-copy"><p>{draft.summary}</p><p>{draft.description}</p><p>{draft.habitat}</p></div>}
          <p className="staff-caption">Overview · Care · Sources</p>
        </div>
      </section>
      <section className="staff-panel">
        <h2 className="staff-panel-title">Review readiness</h2>
        <ul className="staff-checklist">
          {checks.map(([done, pass, fail]) => (
            <li key={pass} data-done={done}><img src={done ? ready : missing} alt="" />{done ? pass : fail}</li>
          ))}
        </ul>
      </section>
      <section className="staff-panel">
        <h2 className="staff-panel-title">Illustrative entry</h2>
        <p className="staff-caption">Sample details and citation are for the design walkthrough.</p>
      </section>
    </aside>
  )
}

export default function PlantEditor() {
  const [draft, setDraft] = useState(readDraft)
  const [savedDraft, setSavedDraft] = useState(draft)
  const [saveStatus, setSaveStatus] = useState('')
  const [section, setSection] = useState('basic')
  const [picker, setPicker] = useState(null)
  const [preview, setPreview] = useState('Brief')
  const [image, setImage] = useState(null)
  const [imageError, setImageError] = useState('')
  const [editUse, setEditUse] = useState(Boolean(draft.reportedUses))
  const dirty = draft !== savedDraft
  const safetyLinked = Object.hasOwn(draft.evidence.safety ?? {}, 'sample')
  const checks = [
    [Boolean(draft.english.trim() && draft.tagalog.trim() && draft.scientific.trim() && draft.plantParts.length), 'Names complete', 'Names or plant parts missing'],
    [Boolean(draft.summary.trim()), 'Brief summary written', 'Brief summary missing'],
    [safetyLinked, 'Safety source linked', 'Safety source missing'],
    [Boolean(draft.warning.trim()), 'Toxic warning present', 'Toxic warning missing'],
  ]
  const completionItems = [...checks.map(([done]) => done), Boolean(draft.description.trim()),
    Boolean(draft.habitat.trim()), Boolean(Object.keys(draft.evidence.basic ?? {}).length)]
  const completion = Math.round(completionItems.filter(Boolean).length / completionItems.length * 100)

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
    setDraft(current => ({ ...current, [key]: value }))
    setSaveStatus('')
  }

  function saveDraft() {
    try {
      localStorage.setItem(draftKey, JSON.stringify(draft))
      setSavedDraft(draft)
      setSaveStatus('Draft saved on this browser.')
    } catch {
      setSaveStatus('Draft could not be saved. Check your browser storage and try again.')
    }
  }

  function chooseImage(file) {
    if (!file) return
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
        <Control name={name} autoComplete="off" value={draft[name]} onChange={event => update(name, event.target.value)} {...props} />
      </label>
    )
  }

  const evidence = (id, label) => <SectionEvidence label={label} links={draft.evidence[id]} onOpen={() => setPicker(id)} />
  const backLabel = 'Back to Plant Data'
  const goBack = event => {
    if (dirty && !window.confirm('Leave this page and discard unsaved changes?')) event.preventDefault()
  }

  return (
    <StaffShell area="Plant Data" onNavigate={goBack}>
      <nav className="staff-panel staff-breadcrumb" aria-label="Breadcrumb">
        <Link to="/catalog" onClick={goBack}>Plant Data</Link><img src={arrow} alt="" /><strong>Plant Editor</strong>
      </nav>
      <header className="staff-panel staff-editor-header">
        <div>
          <div className="staff-title-row"><h1>{draft.english || 'Unnamed plant'}</h1><span className="staff-badge">Draft</span></div>
          <p className="staff-scientific">{draft.scientific}</p>
          <div className="staff-completion">
            <label htmlFor="editor-completion">{completion}% complete</label>
            <progress id="editor-completion" aria-label="Draft completion" value={completion} max="100" />
          </div>
        </div>
        <div className="staff-header-actions">
          <div className="staff-button-row">
            <a className="staff-button" href="#profile-preview" onClick={event => focusHeading(event, 'profile-preview-heading')}>Preview</a>
            <button type="button" className="staff-button staff-primary" onClick={saveDraft}>Save draft</button>
            <button type="button" className="staff-button" disabled aria-describedby="submit-status">Submit for review</button>
          </div>
          <p className="staff-caption staff-warning-text" id="submit-status">{safetyLinked ? 'Review submission is unavailable in this preview.' : 'Safety source needed before submission'}</p>
          <p className="staff-inline staff-caption"><img src={info} alt="" />{dirty ? 'Unsaved changes · Sample record' : 'Sample record'}</p>
          <p className="staff-caption" role="status">{saveStatus}</p>
        </div>
      </header>
      <div className="staff-notice staff-danger">
        <img src={hazard} alt="" />
        <div><strong>Toxic plant</strong><p>A warning appears in the plant profile. Preparation notes are unavailable.</p></div>
      </div>
      <div className="staff-editor-grid">
        <nav className="staff-panel staff-sections" aria-label="Editor sections">
          <h2 className="staff-panel-title">Sections</h2>
          {sections.map(([id, title]) => (
            <a key={id} href={`#${id}`} aria-current={section === id ? 'location' : undefined} onClick={event => {
              setSection(id)
              focusHeading(event, `${id}-heading`)
            }}>
              <img src={id === section ? activeArrow : id === 'safety' && !safetyLinked ? missing : check} alt="" />{title}
            </a>
          ))}
        </nav>
        <div className="staff-editor-sections">
          <EditorSection id="basic" title="Basic Information" description="Names, taxonomy, relevant plant parts and the profile image.">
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
          <EditorSection id="overview" title="Overview" description="These details are used in the brief and full plant profile.">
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
          <EditorSection id="care" title="Growing and Care" description="Optional details for home growers. Add evidence for information you enter.">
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
          <EditorSection id="uses" title="Reported Uses" description="Document reported traditional uses with a source.">
            {editUse ? field('reportedUses', 'Reported use', { multiline: true }) : (
              <div className="staff-evidence-row"><p>No reported uses added</p><button type="button" className="staff-button" onClick={() => setEditUse(true)}>Add use</button></div>
            )}
            <div className="staff-notice staff-neutral"><img src={lock} alt="" /><div><strong>Preparation notes</strong><p>Unavailable for toxic plants.</p></div></div>
            {evidence('uses', 'Reported Uses')}
          </EditorSection>
          <EditorSection id="safety" title="Safety" description="Review the warning and link evidence before submitting.">
            <div className="staff-evidence-row"><strong className="staff-inline"><img src={safetyIcon} alt="" />Toxic plant</strong><span className="staff-badge staff-danger">On</span></div>
            <div className="staff-inline"><strong>Toxic parts</strong><span className="staff-badge staff-success">Whole plant</span></div>
            {field('warning', 'Warning text *', { multiline: true, required: true })}
            <div><button type="button" className="staff-button" onClick={() => update('warning', warningTemplate)}>Insert template</button></div>
            {field('cautions', 'Who should be careful', { multiline: true, placeholder: 'Add sourced notes when applicable.' })}
            {evidence('safety', 'Safety')}
          </EditorSection>
          <EditorSection id="sources" title="Sources" description="Review evidence across this draft.">
            {!safetyLinked && <div className="staff-notice staff-warning">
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
          <EditorSection id="notes" title="Review Notes" description="Reviewer comments and status history appear here.">
            <p>No review notes yet.</p>
          </EditorSection>
          <div className="staff-evidence-row staff-editor-footer">
            <Link className="staff-button" to="/catalog" onClick={goBack}>{backLabel}</Link>
            <button type="button" className="staff-button staff-primary" onClick={saveDraft}>Save draft</button>
          </div>
          <p className="staff-caption" aria-hidden="true">{saveStatus}</p>
        </div>
        <ProfilePreview draft={draft} image={image} mode={preview} onMode={setPreview} checks={checks} />
      </div>
      {picker && <SourcePicker section={sections.find(([id]) => id === picker)?.[1]} existing={draft.evidence[picker] ?? {}}
        onClose={() => setPicker(null)} onLink={links => { changeEvidence(picker, links); setPicker(null) }} />}
    </StaffShell>
  )
}
