import { initialDraft } from '../plant-editor/oleander'

export const reviewPath = '/admin/review'
export const oleanderReview = `${reviewPath}/oleander`
export const editorPath = '/catalog/oleander/edit'
export const publishPath = '/admin/publish'
export const historyPath = `${publishPath}/history`
export const versionPath = version => `${historyPath}/${version}`
export const actor = 'Maria Santos (sample)'
export const reasonMinimum = 10
export const noteLimit = 500
export const storageKey = 'geoflora:oleander-admin-preview:v1'
export const scientificName = initialDraft.scientific
export const safetySource = 'Sample et al. · 2025 · p. 21'
export const originalSource = 'Sample et al. · 2025 · p. 14'
export const submittedRecord = {
  ...initialDraft,
  evidence: { ...initialDraft.evidence, safety: { sample: 'p. 21' } },
}
export const stages = {
  submitted: { label: 'Awaiting admin', tone: 'warning' },
  awaiting: { label: 'Awaiting verifier', tone: 'info' },
  changes: { label: 'Changes requested', tone: 'warning' },
  approved: { label: 'Verifier approved', tone: 'success' },
  published: { label: 'Published', tone: 'success' },
  draft: { label: 'Draft', tone: 'neutral' },
}

export const baselineVersions = [
  { version: '1.2.0', at: '2026-11-24T04:00:00Z', changelog: 'Prior catalog and distribution updates.' },
  { version: '1.1.0', at: '2026-11-20T04:00:00Z', changelog: 'Previous catalog snapshot.' },
]

const initialState = {
  stage: 'submitted',
  notes: '',
  comments: [],
  release: null,
  rollback: null,
}

export const suggestedVersion = '1.3.0'
export const suggestedChangelog = 'Updated the Oleander profile and added cited safety information.'

export function readWorkflow() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (saved && Object.hasOwn(stages, saved.stage) && Array.isArray(saved.comments)) return saved
  } catch {
    // Sample preview starts fresh if storage is unavailable or unreadable.
  }
  return initialState
}

export function liveVersion(state) {
  if (state.rollback) return baselineVersions[0]
  return state.release ?? baselineVersions[0]
}

export function formatDate(at, includeTime = false) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' } : {}),
  }).format(new Date(at))
}

export function isNewVersion(version) {
  if (!/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(version)) return false
  const base = baselineVersions[0].version.split('.').map(Number)
  const next = version.split('.').map(Number)
  const firstChange = next.findIndex((part, index) => part !== base[index])
  return firstChange >= 0 && next[firstChange] > base[firstChange]
}

export function changeWorkflow(state, action) {
  const at = new Date().toISOString()
  switch (action.type) {
    case 'send':
      if (state.stage === 'submitted' && action.checked) return { ...state, stage: 'awaiting', notes: '' }
      break
    case 'return':
      if (state.stage === 'submitted' && action.note.length >= reasonMinimum) {
        return { ...state, stage: 'changes', notes: action.note }
      }
      break
    case 'resubmission-example':
      if (state.stage === 'changes') return { ...state, stage: 'submitted', notes: '' }
      break
    case 'verified-example':
      if (state.stage === 'awaiting') return { ...state, stage: 'approved' }
      break
    case 'comment':
      if (action.note && action.note.length <= noteLimit) {
        return { ...state, comments: [...state.comments, { text: action.note, at, id: crypto.randomUUID() }] }
      }
      break
    case 'publish':
      if (state.stage === 'approved' && !state.release && action.included && !action.blocked &&
        isNewVersion(action.version) && action.changelog && action.changelog.length <= noteLimit) {
        return {
          ...state, stage: 'published',
          release: { version: action.version, changelog: action.changelog, at, plant: submittedRecord.english, record: submittedRecord },
        }
      }
      break
    case 'rollback':
      if (state.stage === 'published' && state.release && action.target === baselineVersions[0].version &&
        action.reason.length >= reasonMinimum && action.reason.length <= noteLimit) {
        return {
          ...state, stage: 'draft',
          rollback: { from: state.release.version, to: action.target, reason: action.reason, at, by: actor },
        }
      }
      break
    default:
      break
  }
  return state
}
