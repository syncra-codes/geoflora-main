import { sourceOptions } from '../plant-editor/oleander'

export const sourceTypes = ['Journal article', 'Dataset', 'Bulletin', 'Book', 'Other']

const storageKey = 'geoflora:sources-library:v1'
const initial = [
  { id: 'sample', author: 'Sample et al.', title: 'Sample care reference', year: '2025', type: 'Journal article', usage: '3 plants', linked: 'Oleander · Basic Information and Safety', status: 'Checked' },
  { id: 'gbif', author: 'GBIF download', title: 'Dataset · geographic evidence', year: '2026', type: 'Dataset', usage: '12 records', status: 'Unchecked' },
]

export function loadLibrary() {
  try {
    const stored = localStorage.getItem(storageKey)
    if (stored === null) return initial
    const records = JSON.parse(stored)
    if (!Array.isArray(records) || records.some(row => !row || typeof row.id !== 'string' || typeof row.title !== 'string')) return null
    return records
  } catch {
    return null
  }
}

export function readLibrary() {
  return loadLibrary() ?? initial
}

export function saveSource(record) {
  const records = loadLibrary()
  if (!records) throw new Error('Source library unavailable')
  const next = records.some(row => row.id === record.id)
    ? records.map(row => row.id === record.id ? record : row)
    : [record, ...records]
  localStorage.setItem(storageKey, JSON.stringify(next))
  return next
}

export function pickerSources() {
  const records = readLibrary()
  const options = records.map(record => {
    const original = sourceOptions.find(option => option.id === record.id)
    if (record.id === 'gbif') return original
    return {
      ...original, id: record.id, title: record.author, description: record.title,
      type: record.type, year: record.year, status: record.problem ? 'Problem found' : undefined,
    }
  })
  return [...options, ...sourceOptions.filter(option => !records.some(record => record.id === option.id))]
}

export function sampleSourceFlagged() {
  return readLibrary().some(record => record.id === 'sample' && record.problem)
}
