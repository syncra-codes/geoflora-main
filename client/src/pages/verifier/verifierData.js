export const catalogRows = [
  { id: 'oleander', name: 'Oleander', scientific: 'Nerium oleander', detail: 'Toxic · Sent Dec 9, 2026 · Resubmitted', toxic: true },
  { id: 'pandan', name: 'Pandan-mabango', scientific: '', detail: 'Sent Dec 8, 2026 · Awaiting your checks', toxic: false },
  { id: 'oregano', name: 'Oregano', scientific: 'Origanum vulgare', detail: 'Sent Dec 7, 2026 · Sample record', toxic: false },
]

export const gisRows = [
  { id: 'rizal', name: 'Oregano · Rizal', scientific: 'Origanum vulgare', detail: 'GBIF · 2023 · Named place · Medium confidence' },
  { id: 'laguna', name: 'Pandan-mabango · Laguna', scientific: '', detail: 'Named place · Sample record' },
  { id: 'quezon', name: 'Oleander · Quezon', scientific: 'Nerium oleander', detail: 'Named place · Sample record' },
]

export const entrySections = ['Safety', 'Basic Information', 'Overview', 'Growing and Care', 'Reported Uses', 'Sources', 'Review Notes', 'Review checks']
export const entryChecks = [
  'Names and species are correct.',
  'Reported uses are framed as reports and match their sources.',
  'Safety wording is clear; the toxic warning is present.',
  'Every source is real and supports its content.',
]
export const recordChecks = [
  'Plant and province match the evidence.',
  'Named place is within the supported Luzon scope.',
  'Source type and citation are correct.',
  'Duplicate records were checked.',
]
