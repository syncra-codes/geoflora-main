// The pieces of the plant editor that the preview and the API version both show.
import { useContext, useEffect, useRef, useState } from 'react'
import activeArrow from '../../assets/staff/editor-icon-chevron-right1.svg'
import back from '../../assets/staff/editor-icon-chevron-left.svg'
import missing from '../../assets/staff/editor-icon-alert-triangle1.svg'
import profileWarning from '../../assets/staff/editor-icon-alert-triangle4.svg'
import check from '../../assets/staff/editor-icon-check.svg'
import checkPart from '../../assets/staff/editor-icon-check1.svg'
import ready from '../../assets/staff/editor-icon-check2.svg'
import upload from '../../assets/staff/editor-icon-image-plus.svg'
import emptyPhoto from '../../assets/staff/editor-icon-image-plus1.svg'
import citation from '../../assets/staff/editor-icon-link2.svg'
import map from '../../assets/staff/editor-icon-map-pinned1.svg'
import eye from '../../assets/staff/editor-icon-eye.svg'
import { sections, warningTemplate } from './oleander'
import { EditorLocked, focusHeading, parts } from './editorShared'

export function EditorSection({ id, title, description, status, expanded, onToggle, children }) {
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

export function EvidenceChip({ source, locator }) {
  return (
    <span className="staff-evidence-chip">
      <img src={citation} alt="" />
      {[source.title, source.year, locator].filter(Boolean).join(' · ')}
    </span>
  )
}

export function SectionEvidence({ sourceOptions, links = {}, label, onOpen }) {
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

export function ProfilePreview({ newPlant, draft, image, mode, onMode, checks, openPanels, onToggle }) {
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

export function SectionNav({ section, statuses, onSelect }) {
  return (
    <nav className="staff-panel staff-sections" aria-label="Editor sections">
      <h2 className="staff-panel-title">Sections</h2>
      {sections.map(([id, title]) => (
        <a key={id} href={`#${id}`} aria-current={section === id ? 'location' : undefined} onClick={event => {
          onSelect(id)
          focusHeading(event, `${id}-heading`)
        }}>
          <img src={id === section ? activeArrow : statuses[id].kind === 'missing' ? missing : check} alt="" />
          <span className="staff-section-link-label">{title}<small data-status={statuses[id].kind}>{statuses[id].label}</small></span>
        </a>
      ))}
    </nav>
  )
}

export function NameFields({ field, draft, update }) {
  return <>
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
  </>
}

export function ImageDrop({ onFile, accept = 'image/jpeg,image/png', hint = 'JPG or PNG · Up to 5 MB' }) {
  return (
      <div className="staff-upload" onDragOver={event => event.preventDefault()} onDrop={event => {
        event.preventDefault()
        onFile(event.dataTransfer.files[0])
      }}>
        <span className="staff-upload-icon"><img src={upload} alt="" /></span>
        <div><strong>Drop an image or choose a file</strong><p className="staff-caption">{hint}</p></div>
        <label className="staff-button staff-file">Choose file
          <input className="staff-visually-hidden" type="file" accept={accept}
            onChange={event => { onFile(event.target.files[0]); event.target.value = '' }} />
        </label>
      </div>
  )
}

export function OverviewFields({ field, draft }) {
  return <>
      {field('summary', 'Brief summary *', { multiline: true, maxLength: 160, required: true, 'aria-describedby': 'summary-count' })}
      <p className="staff-caption" id="summary-count">Shown on the brief card · {draft.summary.length} / 160</p>
      {field('description', 'What it is *', { multiline: true, required: true })}
      {field('habitat', 'Where it grows *', { multiline: true, required: true })}
      <span className="staff-inline staff-unavailable" aria-disabled="true">
        <img src={map} alt="" />Plant locations in GIS · Unavailable
      </span>
      {field('season', 'When', { multiline: true, placeholder: 'Enter sourced flowering or fruiting information.' })}
  </>
}

export function CareFields({ field }) {
  return <>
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
  </>
}
