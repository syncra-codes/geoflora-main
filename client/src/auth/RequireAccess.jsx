// Keeps signed-out visitors and the wrong role away from staff screens. Off in preview mode.
import { Navigate, useLocation } from 'react-router-dom'
import { isAccessPath, redirectFor } from '../services/access.js'
import { apiMode } from '../services/index.js'
import { useAuth } from './useAuth.js'

export default function RequireAccess({ children }) {
  const { pathname } = useLocation()
  const state = useAuth()
  if (!apiMode || isAccessPath(pathname)) return children
  if (state.status === 'checking') return <p role="status">Checking your sign-in…</p>

  const to = redirectFor(pathname, state)
  return to ? <Navigate to={to} replace /> : children
}
