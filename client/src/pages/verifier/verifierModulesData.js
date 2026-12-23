// Sample data for the VR-5 Names and Labels, VR-6 Reference, VR-7.1 Review History
// and B2 Sightings modules. All records are illustrative and do not publish.

export const namesStorageKey = 'geoflora:vr5-names-preview:v1'

export const nameRows = [
  { id: 'row-7', row: 7, name: 'Oregano', scientific: 'Origanum vulgare', issue: 'Do the images show Origanum vulgare?' },
  { id: 'row-8', row: 8, name: 'Pepromia pellucida', scientific: '', issue: 'Is the spelling Peperomia pellucida?' },
  { id: 'row-31', row: 31, name: 'Dalandan', scientific: '', issue: 'Is this the local name for Citrus sinensis?' },
]

export const nameDecisionOptions = [
  'Use a different species',
  'Use a corrected spelling',
  'Keep as in the dataset',
  'Cannot decide yet',
]

export function initialNamesState() {
  return { decisions: {} }
}

export const plantRows = [
  { id: 'oleander', name: 'Oleander', scientific: 'Nerium oleander', toxic: true, sources: 5, status: 'Changes requested' },
  { id: 'pandan', name: 'Pandan', scientific: 'Pandanus amaryllifolius', toxic: false, sources: 4, status: 'In review' },
]

export const plantDetailSections = [
  'Basic Information',
  'Overview',
  'Growing and Care',
  'Reported Uses',
  'Safety',
  'Sources',
  'Review Notes',
]

export const plantDetailFields = {
  'Basic Information': [
    ['English name', 'Oleander'],
    ['Tagalog name', 'Oleander'],
    ['Other local names', 'Name + language or region'],
    ['Scientific name', 'Nerium oleander · dataset spelling'],
    ['Family', 'Example family'],
    ['Plant parts used', 'Leaf / Fruit / Flower / Seed / Bark / Root / Stem / Whole plant'],
    ['Linked citations', 'Sample et al. · 2025 · Page 14'],
  ],
  Overview: [['Brief summary', 'Illustrative profile for review.'], ['Habitat', 'Illustrative habitat text for the design walkthrough.']],
  'Growing and Care': [['Coverage', 'No care details submitted. This section is optional.']],
  'Reported Uses': [['Reported uses', 'No reported uses submitted.'], ['Preparation notes', 'Unavailable for toxic plants.']],
  Safety: [['Toxic flag', 'On · Whole plant'], ['Safety wording', 'Do not eat or prepare. For education only.']],
  Sources: [['Evidence linked to sections', 'Basic Information and Overview · p. 14. Safety · p. 21. All evidence is illustrative.']],
  'Review Notes': [['Resubmission', 'The sample source for the safety warning is attached for review.']],
}

export const locationRows = [
  { id: 'rizal', name: 'Oregano · Rizal', plant: 'Oregano', province: 'Rizal', detail: 'Brgy. Sample A · Luzon · GBIF · 2023' },
  { id: 'laguna', name: 'Pandan-mabango · Laguna', plant: 'Pandan-mabango', province: 'Laguna', detail: 'Named place · iNaturalist · 2022' },
  { id: 'quezon', name: 'Oleander · Quezon', plant: 'Oleander', province: 'Quezon', detail: 'Named place · Sample locality record' },
]

export const sourceRows = [
  { id: 'sample-et-al-2025', citation: 'Sample et al. · 2025', linked: 'Basic Information, Overview, Safety', pages: 'p. 14, p. 21' },
  { id: 'gbif-2023', citation: 'GBIF · 2023', linked: 'Rizal distribution record', pages: 'Dataset export' },
]

export const historyRows = [
  {
    id: 'hist-oregano',
    date: 'Nov 28',
    type: 'Entry',
    item: 'Oregano',
    reviewer: 'Verifier (sample) · Botanist',
    decision: 'Approved',
    tone: 'success',
    note: 'Sample reviewer explanation and completed checks.',
    at: 'Nov 28, 2026 · 2:14 PM',
  },
  {
    id: 'hist-pandan-sighting',
    date: 'Nov 28',
    type: 'Sighting',
    item: 'Pandan / Quezon',
    reviewer: 'Verifier (sample) · Botanist',
    decision: 'Tier 2 approved',
    tone: 'info',
    note: 'All three review checks passed before Tier 2 was recorded.',
    at: 'Nov 28, 2026 · 11:02 AM',
  },
  {
    id: 'hist-physicnut-record',
    date: 'Nov 27',
    type: 'Record',
    item: 'Physic nut / Batangas',
    reviewer: 'Verifier (sample) · Botanist',
    decision: 'Record flagged',
    tone: 'warning',
    note: 'Province and source citation could not be confirmed against the evidence.',
    at: 'Nov 27, 2026 · 4:40 PM',
  },
]

export const sightingsStorageKey = 'geoflora:b2-sightings-preview:v1'

export const sightingRows = [
  {
    id: 'pandan-quezon',
    countId: 'pandan-mabango',
    name: 'Pandan-mabango',
    species: 'Pandan · Pandanus amaryllifolius',
    province: 'Quezon',
    tier: 'Tier 1 · Unverified',
    dateSeen: 'Nov 26, 2026',
    submitter: 'User 0142',
    compareNote: 'Compare leaf shape, plant parts, habitat and cited profile.',
  },
  {
    id: 'oregano-rizal',
    countId: 'oregano',
    name: 'Oregano',
    species: 'Oregano · Origanum vulgare',
    province: 'Rizal',
    tier: 'Tier 1 · Unverified',
    dateSeen: 'Nov 24, 2026',
    submitter: 'User 0087',
    compareNote: 'Compare leaf shape, plant parts, habitat and cited profile.',
  },
]

export const sightingChecks = ['Species matches the photo', 'Province is plausible', 'Photo is clear evidence']

// Sightings that were already Tier 2 before this browser preview started.
export const reviewedSightingRows = [
  {
    id: 'pandan-quezon-nov21',
    countId: 'pandan-mabango',
    name: 'Pandan-mabango',
    species: 'Pandan · Pandanus amaryllifolius',
    province: 'Quezon',
    tier: 'Tier 2 · Verified',
    dateSeen: 'Nov 21, 2026',
    submitter: 'User 0088',
    compareNote: 'Compare leaf shape, plant parts, habitat and cited profile.',
  },
]

export const verifiedCountRows = [
  { id: 'pandan-mabango', plant: 'Pandan-mabango', province: 'Quezon' },
  { id: 'oregano', plant: 'Oregano', province: 'Rizal' },
]

export function initialSightingsState() {
  return { checks: {}, decisions: {} }
}
