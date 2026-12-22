export const sightingRows = [
  { id: 'pandan-quezon', name: 'Pandan-mabango', province: 'Quezon', tier: 1, status: 'Unverified' },
  { id: 'oregano-rizal', name: 'Oregano', province: 'Rizal', tier: 1, status: 'Unverified' },
]

export const sightingChecks = [
  'Photo evidence is clear enough to judge.',
  'Reported locality is plausible for this plant.',
  'No duplicate sighting already covers this record.',
]

const storageKey = 'geoflora:verifier-sightings-preview:v1'

export function readSightings() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey))
    if (value && value.decisions) return value
  } catch { /* Sample preview starts fresh if storage is unavailable. */ }
  return { decisions: {} }
}

export function saveSightings(state) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}
