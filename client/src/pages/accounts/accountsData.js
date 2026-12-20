export const storageKey = 'geoflora:ad7-accounts-preview:v1'
export const accountsBase = '/admin/accounts'

export const initialAccounts = [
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
    id: 'verifier',
    name: 'Verifier (sample)',
    displayName: 'Verifier (sample)',
    email: 'verifier@example.test',
    role: 'Verifier',
    access: 'Read and write',
    status: 'Active',
    lastSignIn: 'Nov 27 · sample',
    verification: 'Verified · sample',
    protectedType: null,
    profession: 'Botanist (sample)',
    affiliation: 'Sample research group',
    credentialRequest: {
      status: 'Pending review',
      currentProfession: 'Botanist (sample)',
      currentAffiliation: 'Sample research group',
      requestedProfession: 'Senior botanist (sample)',
      requestedAffiliation: 'Sample research institute',
      reason: 'Please update my professional details to match the attached supporting document. Sample request for design review.',
      evidence: 'credential-evidence.pdf · Sample attachment. Compare the document with both current and requested values before deciding.',
    },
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

export const initialActivity = [
  {
    id: 'evt-oregano-approved',
    dateLabel: 'Nov 28 · 2:14 PM',
    fullDate: 'Nov 28, 2026 · 2:14 PM',
    dateGroup: 'Nov 28',
    actor: 'Ana Reyes · Verifier',
    reviewer: 'Ana Reyes (sample) · Botanist',
    action: 'Approved',
    item: 'Oregano',
    note: 'Sample reviewer explanation: names, source evidence and safety wording were checked before approval.',
    checksTitle: 'All required checks passed',
    checksBody: 'Names and species; source and reported-use evidence; safety wording and toxic warning.',
  },
  {
    id: 'evt-verifier-reset',
    dateLabel: 'Nov 28 · 12:10 PM',
    fullDate: 'Nov 28, 2026 · 12:10 PM',
    dateGroup: 'Nov 28',
    actor: 'Harry · Admin',
    reviewer: 'Harry (sample) · Admin',
    action: 'Reset access',
    item: 'Verifier (sample)',
    note: 'Temporary password reset issued for verifier@example.test. Password change is required on next sign-in.',
    checksTitle: 'Access event recorded',
    checksBody: 'Actor, timestamp, and account target are retained in the immutable activity history.',
  },
]

export const initialDevices = [
  {
    id: 'this-browser',
    label: 'This browser',
    meta: 'Active now · Current session',
    current: true,
  },
  {
    id: 'other-device',
    label: 'Other example device',
    meta: 'Last active Nov 27 · Sample',
    current: false,
  },
]

export function initialAccountsState() {
  return {
    accounts: initialAccounts,
    activity: initialActivity,
    devices: initialDevices,
    lastOutcome: null,
  }
}

export function loadAccountsState() {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return initialAccountsState()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.activity) || !Array.isArray(parsed.devices)) {
      return initialAccountsState()
    }
    return parsed
  } catch {
    return initialAccountsState()
  }
}

export function saveAccountsState(state) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(state))
  } catch {
    // Ignore storage quota or private browsing errors in the preview.
  }
}

export function formatEventTime(date = new Date()) {
  const shortDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const shortTime = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const fullDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return {
    dateLabel: `${shortDate} · ${shortTime}`,
    fullDate: `${fullDate} · ${shortTime}`,
    dateGroup: shortDate,
  }
}

export function validateNewVerifier({ name, email }, existingAccounts) {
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

export function validatePasswordChange({ currentPassword, newPassword, confirmPassword }) {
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
  if (status === 'Active' || status === 'Invited' || status === 'Approved' || status === 'Saved') return 'success'
  if (status === 'Disabled') return 'danger'
  if (status === 'Pending review') return 'warning'
  return 'neutral'
}
