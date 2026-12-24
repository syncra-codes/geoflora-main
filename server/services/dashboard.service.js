// The two staff dashboards.
import { AuditLog, Plant, Record, Release, Sighting, Source, User } from '../models/index.js'
import { WORKFLOW_STATUSES } from '../models/shared.js'
import { decisions } from './history.service.js'
import { pendingForVerifier } from './queue.service.js'

async function liveRelease() {
  const live = await Release.findOne({ isLive: true }).lean()
  if (!live) return null
  const publisher = await User.findById(live.publishedBy, 'displayName').lean()
  return { version: live.version, publishedAt: live.publishedAt, publishedByName: publisher?.displayName }
}

async function recentActivity() {
  const entries = await AuditLog.find().sort({ createdAt: -1, _id: -1 }).limit(5).lean()
  return entries.map(({ action, summary, actorName, createdAt }) => ({ action, summary, actorName, createdAt }))
}

export async function adminDashboard() {
  const current = { removedAt: null }
  const [statuses, gis, sightings, locatedIds, plantIds, approvedRecords, returnedRecords, reportedSources, live, recent] =
    await Promise.all([
      Plant.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }]),
      Record.countDocuments({ ...current, status: 'in_admin_review' }),
      Sighting.countDocuments({ status: 'submitted' }),
      Record.distinct('plantId', current),
      Plant.distinct('_id'),
      Record.countDocuments({ ...current, status: 'approved' }),
      Record.countDocuments({ ...current, status: 'changes_requested' }),
      Source.countDocuments({ checkStatus: 'problem_found' }),
      liveRelease(),
      recentActivity(),
    ])
  const counted = new Map(statuses.map(row => [row._id, row.total]))
  const byStatus = Object.fromEntries(WORKFLOW_STATUSES.map(status => [status, counted.get(status) ?? 0]))
  const located = new Set(locatedIds.map(String))

  return {
    plants: { total: plantIds.length, byStatus },
    awaitingReview: { catalog: byStatus.in_admin_review, gis, sightings },
    approvedUnpublished: byStatus.approved + approvedRecords,
    live,
    attention: {
      changesRequested: byStatus.changes_requested + returnedRecords,
      plantsWithoutLocation: plantIds.filter(id => !located.has(String(id))).length,
      reportedSources,
    },
    recentActivity: recent,
  }
}

export async function verifierDashboard(actor) {
  const [pending, own] = await Promise.all([pendingForVerifier(), decisions({ reviewerId: actor._id })])
  return { pending, recent: own.slice(0, 5) }
}
