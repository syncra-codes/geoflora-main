// The Verifiers' past decisions on entries, records, sightings and names, and their CSV export.
import { NameIssue, Plant, Record, Review, Sighting, User } from '../models/index.js'
import { labels } from './workflow.service.js'

const TYPE_NAMES = { plant: 'Entry', record: 'Record', sighting: 'Sighting', nameIssue: 'Name' }

async function itemNames(reviews) {
  const ids = type => reviews.filter(review => review.targetType === type).map(review => review.targetId)
  const [plants, records, sightings, names] = await Promise.all([
    Plant.find({ _id: { $in: ids('plant') } }, 'englishName tagalogName'),
    Record.find({ _id: { $in: ids('record') } })
      .populate('plantId', 'englishName tagalogName').populate('provinceId', 'name'),
    Sighting.find({ _id: { $in: ids('sighting') } }, 'reportedPlantName provinceId').populate('provinceId', 'name'),
    NameIssue.find({ _id: { $in: ids('nameIssue') } }, 'label'),
  ])
  const at = (name, province) => [name, province?.name].filter(Boolean).join(' / ')
  return new Map([
    ...plants.map(plant => [String(plant._id), labels.plant(plant)]),
    ...records.map(record => [String(record._id), at(record.plantId && labels.plant(record.plantId), record.provinceId)]),
    ...sightings.map(sighting => [String(sighting._id), at(sighting.reportedPlantName, sighting.provinceId)]),
    ...names.map(issue => [String(issue._id), issue.label]),
  ])
}

// Every matching decision, newest first. An undone one never happened.
export async function decisions({ q, decision, reviewerId } = {}) {
  const reviews = await Review.find({
    reviewerRole: 'admin', undoneAt: null, ...(decision && { decision }), ...(reviewerId && { reviewerId }),
  }).sort({ _id: -1 }).lean()
  const [names, people] = await Promise.all([
    itemNames(reviews),
    User.find({ _id: { $in: reviews.map(review => review.reviewerId) } }, 'displayName').lean(),
  ])
  const reviewers = new Map(people.map(person => [String(person._id), person.displayName]))
  const rows = reviews.map(review => ({
    id: String(review._id),
    at: review.createdAt,
    type: TYPE_NAMES[review.targetType],
    item: names.get(String(review.targetId)) ?? 'Removed item',
    itemType: review.targetType,
    itemId: String(review.targetId),
    reviewerName: reviewers.get(String(review.reviewerId)),
    decision: review.decision,
    note: review.reason,
    checks: review.checklist?.length ? review.checklist : undefined,
  }))
  const text = q?.toLowerCase()
  return text ? rows.filter(row => row.item.toLowerCase().includes(text)) : rows
}

export async function historyPage({ page, limit, ...filters }) {
  const rows = await decisions(filters)
  return { data: rows.slice((page - 1) * limit, page * limit), meta: { page, limit, total: rows.length } }
}

// A spreadsheet runs a cell that starts like a formula, so those get a leading apostrophe.
const cell = value => {
  const text = String(value ?? '')
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export async function historyCsv(filters) {
  const rows = await decisions(filters)
  const lines = [
    ['Date', 'Reviewer', 'Type', 'Item', 'Decision', 'Note'],
    ...rows.map(row => [row.at.toISOString(), row.reviewerName, row.type, row.item, row.decision, row.note]),
  ]
  // The mark at the start tells Excel the file is UTF-8.
  return `\uFEFF${lines.map(line => line.map(cell).join(',')).join('\r\n')}\r\n`
}
