import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSignOutDialog } from './useSignOutDialog'

export default function AccountMenu({ role, base, initial, name, subtitle, profileTo, profileLabel = 'My profile', onNavigate }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const { setOpen: setSignOutOpen, dialog } = useSignOutDialog(role, base)

  useEffect(() => {
    if (!open) return
    function onPointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return <div className="staff-account-menu" ref={containerRef}>
    <button type="button" className="staff-account staff-account-trigger" aria-haspopup="menu" aria-expanded={open}
      onClick={() => setOpen(!open)}>
      <span className="staff-avatar" aria-hidden="true">{initial}</span>
      <div><strong>{name}</strong><small>{subtitle}</small></div>
      <span className="staff-account-chevron" aria-hidden="true" data-open={open} />
    </button>
    {open && <div className="staff-account-popover" role="menu">
      <div className="staff-account-identity"><strong>{name}</strong><small>{subtitle}</small></div>
      <hr className="staff-account-divider" />
      {profileTo && <Link to={profileTo} role="menuitem" className="staff-account-item"
        onClick={event => { setOpen(false); onNavigate?.(event) }}>{profileLabel}</Link>}
      <button type="button" role="menuitem" className="staff-account-item staff-account-signout"
        onClick={() => { setOpen(false); setSignOutOpen(true) }}>Sign out</button>
    </div>}
    {dialog}
  </div>
}
