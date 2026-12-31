import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import MenuIcon from '@mui/icons-material/Menu'
import AccountMenu from '../../components/AccountMenu'
import { useStaffName } from '../../auth/useAuth.js'
import brand from '../../assets/staff/editor-official-white-mark.png'
import dashboard from '../../assets/verifier/verifier-dashboard.svg'
import review from '../../assets/verifier/verifier-review.svg'
import sightings from '../../assets/verifier/verifier-sightings.svg'
import tags from '../../assets/verifier/verifier-tags.svg'
import reference from '../../assets/verifier/verifier-reference.svg'
import history from '../../assets/verifier/verifier-history.svg'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-700.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import '../../components/staff.css'

const navigation = [
  ['Dashboard', dashboard, '/verification'],
  ['Review Queue', review, '/verification/queue'],
  ['Sightings', sightings, '/verification/sightings'],
  ['Names & Labels', tags, '/verification/names'],
  ['Reference', reference, '/verification/reference'],
  ['Review History', history, '/verification/history'],
]

export default function VerifierShell({ children }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const me = useStaffName({ name: 'Bruce', initial: 'B', subtitle: 'Verifier · Sample' })
  const profileRoute = pathname.startsWith('/verification/profile')
  const area = profileRoute ? null
    : pathname === '/verification' || pathname === '/verification/' ? 'Dashboard'
    : pathname.startsWith('/verification/sightings') ? 'Sightings'
    : pathname.startsWith('/verification/names') ? 'Names & Labels'
    : pathname.startsWith('/verification/reference') ? 'Reference'
    : pathname.startsWith('/verification/history') ? 'Review History'
    : 'Review Queue'

  return <div className="staff staff-shell verifier-shell">
    <a className="staff-skip" href="#staff-main">Skip to content</a>
    <aside className="staff-rail">
      <div className="staff-rail-header">
        <Link className="staff-brand" to="/verification"><img src={brand} width="22" height="30" alt="" />GeoFlora</Link>
        <button className="staff-menu" type="button" aria-label="Verifier navigation" aria-expanded={menuOpen}
          aria-controls="verifier-navigation" onClick={() => setMenuOpen(!menuOpen)}><MenuIcon fontSize="small" /></button>
      </div>
      <div className="staff-rail-body" data-open={menuOpen} id="verifier-navigation">
        <p className="staff-eyebrow">Verifier workspace</p>
        <nav aria-label="Verifier workspace">
          {navigation.map(([label, icon, path]) => path
            ? <Link key={label} to={path} aria-current={area === label ? 'location' : undefined} onClick={() => setMenuOpen(false)}>
              <img src={icon} width="16" height="16" alt="" />{label}</Link>
            : <span key={label} aria-disabled="true"><img src={icon} width="16" height="16" alt="" />{label}
              <span className="staff-visually-hidden"> (future phase)</span></span>)}
        </nav>
        <div className="staff-account-area">
          <AccountMenu role="Verifier" base="/verification/access" initial={me.initial} name={me.name} subtitle={me.subtitle}
            profileTo="/verification/profile" profileLabel="My profile" onNavigate={() => setMenuOpen(false)} />
        </div>
      </div>
    </aside>
    <main className="staff-main" id="staff-main" tabIndex={-1}>{children}</main>
  </div>
}
