export const oversightStorageKey = 'geoflora:sa7-oversight-preview:v1'
export const oversightBase = '/super-admin/accounts'

export const initialOversightAccounts = [
  {
    id: 'harry',
    name: 'Harry',
    displayName: 'Harry · You',
    email: 'harry@example.test',
    role: 'Admin',
    access: 'Admin · protected',
    status: 'Active',
    lastSignIn: 'This browser',
    verification: 'Verified · sample',
    protectedType: 'self',
  },
  {
    id: 'admin-sample',
    name: 'Admin (sample)',
    displayName: 'Admin (sample)',
    email: 'admin@example.test',
    role: 'Admin',
    access: 'Read and write',
    status: 'Active',
    lastSignIn: 'Nov 27 · sample',
    verification: 'Verified · sample',
    protectedType: null,
  },
  {
    id: 'super-admin',
    name: 'Super Admin (sample)',
    displayName: 'Super Admin (sample)',
    email: '',
    role: 'Super Admin',
    access: 'Protected account',
    status: 'Protected',
    lastSignIn: '—',
    verification: 'Protected',
    protectedType: 'super-admin',
  },
]

export const initialOversightActivity = [
  {
    id: 'sa-evt-cred-approved',
    dateLabel: 'Nov 28 · 2:14 PM',
    fullDate: 'Nov 28, 2026 · 2:14 PM',
    dateGroup: 'Nov 28',
    actor: 'Harry · Admin',
    reviewer: 'Harry (sample) · Admin',
    action: 'Approved credential update',
    item: 'Verifier (sample) account',
    decisionLabel: 'Verifier (sample) account · Credential update approved',
    note: 'Sample reviewer explanation: requested profession and affiliation were compared against the attached supporting document before approval.',
    checksTitle: 'All required checks passed',
    checksBody: 'Current and requested details compared; supporting evidence attached; affiliation confirmed.',
  },
  {
    id: 'sa-evt-reset',
    dateLabel: 'Nov 28 · 12:10 PM',
    fullDate: 'Nov 28, 2026 · 12:10 PM',
    dateGroup: 'Nov 28',
    actor: 'Harry · Admin',
    reviewer: 'Harry (sample) · Admin',
    action: 'Reset access',
    item: 'Verifier (sample)',
    decisionLabel: 'Verifier (sample) · Reset access',
    note: 'Temporary password reset issued for verifier@example.test. Password change is required on next sign-in.',
    checksTitle: 'Access event recorded',
    checksBody: 'Actor, timestamp, and account target are retained in the immutable activity history.',
  },
]

export const initialOversightDevices = [
  { id: 'this-browser', label: 'This browser', meta: 'Active now · Current session', current: true },
  { id: 'other-device', label: 'Other example device', meta: 'Last active Nov 27 · Sample', current: false },
]

export function initialOversightState() {
  return {
    accounts: initialOversightAccounts,
    activity: initialOversightActivity,
    devices: initialOversightDevices,
  }
}

export function loadOversightState() {
  try {
    const raw = window.localStorage.getItem(oversightStorageKey)
    if (!raw) return initialOversightState()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.activity) || !Array.isArray(parsed.devices)) {
      return initialOversightState()
    }
    return parsed
  } catch {
    return initialOversightState()
  }
}

export function saveOversightState(state) {
  try {
    window.localStorage.setItem(oversightStorageKey, JSON.stringify(state))
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function formatOversightTime(date = new Date()) {
  const shortDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const shortTime = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const fullDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return {
    dateLabel: `${shortDate} · ${shortTime}`,
    fullDate: `${fullDate} · ${shortTime}`,
    dateGroup: shortDate,
  }
}

export function validateNewAdmin({ name, email }, existingAccounts) {
  const errors = {}
  const trimmedName = name.trim()
  const trimmedEmail = email.trim().toLowerCase()
  if (!trimmedName) errors.name = 'Enter the staff member’s full name.'
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Enter a valid staff email address.'
  } else if (existingAccounts.some(a => a.email.toLowerCase() === trimmedEmail)) {
    errors.email = 'That email address already belongs to a staff account.'
  }
  return errors
}

export function validatePassword({ currentPassword, newPassword, confirmPassword }) {
  const errors = {}
  if (!currentPassword) errors.currentPassword = 'Enter your current password.'
  if (!newPassword || newPassword.length < 10) {
    errors.newPassword = 'Use at least 10 characters.'
  } else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    errors.newPassword = 'Include at least one letter and one number.'
  } else if (currentPassword && newPassword === currentPassword) {
    errors.newPassword = 'Choose a password different from your current password.'
  }
  if (!confirmPassword || confirmPassword !== newPassword) {
    errors.confirmPassword = 'Confirmation must match the new password.'
  }
  return errors
}

export function statusTone(status) {
  if (status === 'Active' || status === 'Invited' || status === 'Saved') return 'success'
  if (status === 'Disabled') return 'danger'
  return 'neutral'
}
