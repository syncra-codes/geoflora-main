export const gisPlants = [
  { id: 'oregano', name: 'Oregano', scope: 'Place names only · Luzon', records: 12, provinces: 3, hasRecords: true },
  { id: 'physic-nut', name: 'Physic nut', scope: 'No recorded location yet', records: 0, provinces: 0, hasRecords: false },
]

export const distributionRecords = {
  oregano: [
    { id: 'laguna-b', locality: 'Small area B · Sample Town', province: 'Laguna', verification: 'Confirmed', checked: true, source: 'iNaturalist', year: 2025 },
    { id: 'rizal-a', locality: 'Brgy. Sample A · Sample City', province: 'Rizal', verification: 'Confirmed', checked: true, source: 'GBIF', year: 2026 },
    { id: 'batangas', locality: 'Province only', province: 'Batangas', verification: 'Unverified', checked: false, source: 'Crowd', year: 2026 },
  ],
}

export const sourceTypes = ['GBIF occurrence download', 'iNaturalist observation', 'Named-place record']
export const confidenceLevels = ['High', 'Medium', 'Low']

const storageKey = 'geoflora:gis-workspace-preview:v1'

export function readGisWorkspace() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey))
    if (value && value.drafts && value.submitted) return value
  } catch { /* Sample preview starts fresh if storage is unavailable. */ }
  return { drafts: [], submitted: [] }
}

export function saveGisWorkspace(state) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

// `flag` is 'ready', 'duplicate' or 'closer'. Only ready records start out selected.
export const importBatches = {
  oregano: [
    { id: 'rizal-ready', plant: 'Oregano', province: 'Rizal', year: 2026, dataset: 'GBIF', flag: 'ready' },
    { id: 'laguna-ready', plant: 'Oregano', province: 'Laguna', year: 2025, dataset: 'iNaturalist', flag: 'ready' },
    { id: 'batangas-flag', plant: 'Oregano', province: 'Batangas', year: 2026, dataset: 'GBIF', flag: 'duplicate' },
  ],
  'physic-nut': [
    { id: 'physic-nut-closer', plant: 'Physic nut', province: 'Unavailable', year: 2024, dataset: 'GBIF', flag: 'closer' },
  ],
}
