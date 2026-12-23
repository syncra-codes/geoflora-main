const key = 'geoflora:gis-oregano-review:v1'

export function readGisDecision() {
  try {
    const item = JSON.parse(sessionStorage.getItem(key))
    if (item === null) return { stage: 'submitted', note: 'Sample locality and citation checked.' }
    if (['changes', 'awaiting'].includes(item.stage) && typeof item.note === 'string') return item
  } catch {
    return null
  }
  return null
}

export function saveGisDecision(stage, note) {
  if (readGisDecision()?.stage !== 'submitted') return false
  try {
    sessionStorage.setItem(key, JSON.stringify({ stage, note }))
    return true
  } catch {
    return false
  }
}
