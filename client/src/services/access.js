// Which screens each role may open, and which screen explains a failed sign-in.
// The API enforces the same roles; this only keeps people out of screens that would not work.
export const isAccessPath = pathname => /^\/(admin|verification)\/access(\/|$)/.test(pathname)

const inVerification = pathname => /^\/(verification|verifier)(\/|$)/.test(pathname)

// The UI's Verifier is the admin role; its Admin is super_admin.
export const homeFor = user => user.role === 'admin' ? '/verification' : '/admin'

export function redirectFor(pathname, { status, user, ended }) {
  if (isAccessPath(pathname)) return null
  const base = inVerification(pathname) ? '/verification/access' : '/admin/access'
  if (status === 'unavailable') return `${base}/unavailable`
  if (status !== 'signed-in') return `${base}/${ended ?? 'sign-in'}`

  let allowed = user.role === 'super_admin'
  if (inVerification(pathname)) allowed = user.role === 'admin'
  else if (/^\/super-admin(\/|$)/.test(pathname)) allowed = user.isOwner
  return allowed ? null : homeFor(user)
}

const steps = {
  INVALID_CREDENTIALS: 'incorrect',
  TOO_MANY_ATTEMPTS: 'paused',
  ACCOUNT_DISABLED: 'disabled',
  PASSWORD_CHANGE_REQUIRED: 'setup',
  UNAVAILABLE: 'unavailable',
}

export const stepFor = error =>
  steps[error.code] ?? (error.status >= 400 && error.status < 500 ? 'refused' : 'unavailable')

export function describeUser({ displayName, role, isOwner }) {
  let subtitle = role === 'super_admin' ? 'Admin' : 'Verifier'
  if (isOwner) subtitle = 'Super Admin'
  return { name: displayName, initial: displayName.trim().charAt(0).toUpperCase(), subtitle }
}
