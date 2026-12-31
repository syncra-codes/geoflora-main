import { useRef } from 'react'
import { Dialog, useMediaQuery } from '@mui/material'
import { Link, useLocation } from 'react-router-dom'
import successIcon from '../../assets/staff/picker-icon-check1.svg'
import infoIcon from '../../assets/staff/picker-icon-info.svg'
import infoNoticeIcon from '../../assets/staff/workflow-info.svg'
import warningIcon from '../../assets/staff/editor-icon-alert-triangle3.svg'
import dangerIcon from '../../assets/staff/editor-icon-alert-triangle.svg'
import chevron from '../../assets/staff/editor-icon-chevron-right.svg'
import citationIcon from '../../assets/staff/editor-icon-link2.svg'
import { actor, formatDate, historyPath, publishPath, stages } from './workflowState'
import './workflow.css'

const icons = { success: successIcon, info: infoIcon, warning: warningIcon, danger: dangerIcon }

export function Badge({ tone = 'neutral', children }) {
  return <span className={`staff-badge staff-${tone}`}>{icons[tone] && <img src={icons[tone]} alt="" />}{children}</span>
}

export function Stage({ stage }) {
  const { tone, label } = stages[stage]
  return <Badge tone={tone}>{label}</Badge>
}

export function Notice({ tone, title, children }) {
  return (
    <div className={`staff-notice staff-${tone}`}>
      {icons[tone] && <img src={tone === 'info' ? infoNoticeIcon : icons[tone]} alt="" />}
      <div><strong>{title}</strong>{children && <p>{children}</p>}</div>
    </div>
  )
}

export function Panel({ title, children, id, extra }) {
  return (
    <section id={id} className="staff-panel workflow-panel">
      <div className="workflow-panel-heading">
        <h2 className="staff-panel-title" tabIndex={id ? -1 : undefined}>{title}</h2>{extra}
      </div>
      {children}
    </section>
  )
}

export function Breadcrumb({ area, to, current }) {
  return (
    <nav className="staff-panel staff-breadcrumb" aria-label="Breadcrumb">
      <Link to={to}>{area}</Link><img src={chevron} alt="" /><strong aria-current="page">{current}</strong>
    </nav>
  )
}

export function PageTitle({ title, description, action, status }) {
  return (
    <header className="workflow-heading">
      <div><div className="staff-title-row"><h1 tabIndex={-1}>{title}</h1>{status}</div>{description && <p>{description}</p>}</div>
      {action}
    </header>
  )
}

export function PublishNavigation() {
  const onHistory = useLocation().pathname.startsWith(historyPath)
  return (
    <nav className="staff-segment workflow-tabs" aria-label="Publish views">
      <Link to={publishPath} aria-current={onHistory ? undefined : 'location'}>Ready to publish</Link>
      <Link to={historyPath} aria-current={onHistory ? 'location' : undefined}>Version history</Link>
    </nav>
  )
}

export function LiveVersion({ release }) {
  return (
    <div className="staff-panel workflow-live">
      <div className="staff-inline"><strong>v{release.version}</strong><Badge tone="success">Live</Badge></div>
      <p className="staff-caption">{formatDate(release.at)} · {actor}</p>
    </div>
  )
}

export function Evidence({ children }) {
  return <span className="staff-evidence-chip"><img src={citationIcon} alt="" />{children}</span>
}

export function ContentsSummary({ plant = true }) {
  return (
    <dl className="workflow-metrics">
      <div><dt>Catalog</dt><dd>{plant ? '1 plant' : '0 plants'}</dd></div>
      <div><dt>GIS</dt><dd>0 records</dd></div>
      <div><dt>Shared text</dt><dd>0 changes</dd></div>
    </dl>
  )
}

export function ActionDialog({ title, children, onClose, onConfirm, confirm, disabled, destructive, error, className = '', dismissLabel }) {
  const form = useRef(null)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  return (
    <Dialog open onClose={onClose} maxWidth={false} aria-labelledby="workflow-dialog-title"
      transitionDuration={reduceMotion ? 0 : undefined}
      slotProps={{
        paper: { className: `staff staff-dialog workflow-dialog ${className}`.trim() },
        transition: { onEntered: () => (form.current?.querySelector('[data-initial-focus]') ?? form.current?.querySelector('button'))?.focus() },
      }}>
      <form ref={form} onSubmit={event => {
        event.preventDefault()
        if (!disabled) onConfirm?.()
      }}>
        <h2 id="workflow-dialog-title">{title}</h2>
        {children}
        {error && <p role="alert" className="staff-danger-text">{error}</p>}
        <div className="staff-dialog-actions">
          <button type="button" className="staff-button" onClick={onClose}>
            {dismissLabel ?? (confirm ? 'Cancel' : 'Back to checks')}
          </button>
          {confirm && <button type="submit" className={`staff-button ${destructive ? 'workflow-destructive' : 'staff-primary'}`} disabled={disabled}>{confirm}</button>}
        </div>
      </form>
    </Dialog>
  )
}
