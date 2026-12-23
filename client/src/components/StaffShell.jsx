import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import MenuIcon from '@mui/icons-material/Menu'
import AccountMenu from './AccountMenu'
import { useStaffName } from '../auth/useAuth.js'
import brand from '../assets/staff/editor-official-white-mark.png'
import dashboard from '../assets/staff/editor-icon-layout-dashboard.svg'
import leaf from '../assets/staff/editor-icon-leaf.svg'
import map from '../assets/staff/editor-icon-map-pinned.svg'
import library from '../assets/staff/editor-icon-library-big.svg'
import review from '../assets/staff/editor-icon-list-checks.svg'
import publish from '../assets/staff/editor-icon-upload-cloud.svg'
import users from '../assets/staff/editor-icon-users-round.svg'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-700.css'
import '@fontsource/poppins/latin-400-italic.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import './staff.css'

const navigation = [
  ['Dashboard', dashboard, '/admin'],
  ['Plant Data', leaf, '/catalog'],
  ['GIS', map, '/admin/gis'],
  ['Sources Library', library, '/admin/sources'],
  ['Review Queue', review, '/admin/review'],
  ['Publish', publish, '/admin/publish'],
  ['Account Management', users, '/admin/accounts'],
]

export default function StaffShell({ area, children, onNavigate }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const me = useStaffName({ name: 'Harry', initial: 'H', subtitle: 'Admin · Sample' })

  return (
    <div className="staff staff-shell">
      <a className="staff-skip" href="#staff-main">Skip to content</a>
      <aside className="staff-rail">
        <div className="staff-rail-header">
          <Link className="staff-brand" to="/catalog" onClick={onNavigate}><img src={brand} width="22" height="30" alt="" />GeoFlora</Link>
          <button className="staff-menu" aria-label="Admin navigation" aria-expanded={menuOpen}
            aria-controls="staff-navigation" onClick={() => setMenuOpen(!menuOpen)}>
            <MenuIcon fontSize="small" />
          </button>
        </div>
        <div className="staff-rail-body" data-open={menuOpen} id="staff-navigation">
          <p className="staff-eyebrow">Admin workspace</p>
          <nav aria-label="Admin workspace">
            {navigation.map(([name, icon, route]) => {
              const texts = area === 'Shared app texts' && route === '/admin/sources'
              const label = texts ? area : name
              const path = texts ? '/admin/texts' : route
              const content = <><img src={icon} width="17" height="17" alt="" />{label}</>
              return path ? (
                <Link key={label} to={path} onClick={event => {
                  onNavigate?.(event)
                  if (!event.defaultPrevented && path !== pathname) setMenuOpen(false)
                }} aria-current={label === area ? 'location' : undefined}>{content}</Link>
              ) : (
                <span key={label} aria-disabled="true">
                  {content}<span className="staff-visually-hidden"> (unavailable)</span>
                </span>
              )
            })}
          </nav>
          <div className="staff-account-area">
            <AccountMenu role="Admin" base="/admin/access" initial={me.initial} name={me.name} subtitle={me.subtitle}
              profileTo="/admin/accounts/me" profileLabel="My account"
              onNavigate={event => {
                onNavigate?.(event)
                if (!event.defaultPrevented && pathname !== '/admin/accounts/me') setMenuOpen(false)
              }} />
          </div>
        </div>
      </aside>
      <main className="staff-main" id="staff-main" tabIndex={-1}>{children}</main>
    </div>
  )
}
