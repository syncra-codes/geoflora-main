export const sections = [
  ['basic', 'Basic Information'],
  ['overview', 'Overview'],
  ['care', 'Growing and Care'],
  ['uses', 'Reported Uses'],
  ['safety', 'Safety'],
  ['sources', 'Sources'],
  ['notes', 'Review Notes'],
]

export const sourceOptions = [
  { id: 'sample', title: 'Sample et al.', year: '2025', type: 'Journal', locator: 'p. 14', description: 'Illustrative evidence for this entry.' },
  { id: 'gbif', title: 'GBIF occurrence download', year: '2026', type: 'Dataset', description: 'Geographic evidence only.', status: 'GIS only' },
  { id: 'psa', title: 'PSA bulletin', year: '2021', type: 'Bulletin', description: 'Review this source before publishing.', status: 'Problem found' },
]

export const warningTemplate = 'Do not eat or prepare. For education only.'

export const initialDraft = {
  english: 'Oleander',
  tagalog: 'Oleander',
  scientific: 'Nerium oleander',
  family: '',
  localNames: '',
  plantParts: ['Leaf'],
  summary: 'Illustrative profile for review. This entry includes a toxic-plant warning.',
  description: 'Oleander is the sample plant for this editor walkthrough.',
  habitat: 'Illustrative habitat text for the design walkthrough.',
  season: '',
  planting: '',
  light: '',
  water: '',
  soil: '',
  maintenance: '',
  pests: '',
  harvest: '',
  leaves: '',
  fruit: '',
  reportedUses: '',
  warning: warningTemplate,
  cautions: '',
  evidence: { basic: { sample: 'p. 14' }, overview: { sample: 'p. 14' } },
}

export const draftKey = 'geoflora:sample-oleander:v1'

export function readDraft(key = draftKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    return saved && typeof saved === 'object' ? { ...initialDraft, ...saved } : initialDraft
  } catch {
    return initialDraft
  }
}
