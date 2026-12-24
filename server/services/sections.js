// Which parts of an entry were edited since the Verifier last decided on it.
import { createHash } from 'node:crypto'
import { Plant, Review } from '../models/index.js'

const SECTIONS = {
  basic: ['englishName', 'tagalogName', 'scientificName', 'scientificSynonyms', 'family', 'localNames',
    'partsUsed', 'imageFileId', 'imageCredit', 'imageLicense'],
  overview: ['summary', 'description', 'habitat', 'season'],
  care: ['cultivation'],
  uses: ['reportedUses', 'preparationNotes'],
  safety: ['isToxic', 'toxicParts', 'toxicWarningText', 'cautions'],
  sources: ['sourceLinks'],
}

const linkKey = link => `${link.section} ${link.sourceId} ${link.locator ?? ''}`

// Empty text, lists and groups count as not filled in.
function normal(field, value) {
  if (value === '' || (value && typeof value === 'object' && !value._bsontype && !Object.keys(value).length)) return null
  // The order sources were linked in means nothing.
  return field === 'sourceLinks' ? value.map(linkKey).sort() : value
}

export function sectionHashes(plant) {
  const data = plant.toObject()
  return Object.fromEntries(Object.entries(SECTIONS).map(([section, fields]) => [section,
    createHash('sha256').update(JSON.stringify(fields.map(field => normal(field, data[field])))).digest('hex')]))
}

export async function changedSections(plantId) {
  const last = await Review.findOne(
    { targetType: 'plant', targetId: plantId, undoneAt: null, sections: { $exists: true } }).sort({ _id: -1 })
  // A first check has nothing to compare with.
  if (!last) return []
  const now = sectionHashes(await Plant.findById(plantId))
  return Object.keys(SECTIONS).filter(section => last.sections[section] !== now[section])
}
