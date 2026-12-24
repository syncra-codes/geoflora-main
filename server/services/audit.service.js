// Who did what. Entries are only ever added: there is no way to change or remove one here.
import { AuditLog } from '../models/index.js'
import { SECRET_KEYS } from '../models/AuditLog.js'

const isPlainObject = value => Boolean(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value))

function withoutSecrets(value) {
  if (Array.isArray(value)) return value.map(withoutSecrets)
  if (!isPlainObject(value)) return value
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !SECRET_KEYS.has(key))
    .map(([key, child]) => [key, withoutSecrets(child)]))
}

// The entry, not yet saved, so a caller can check it before making its change.
export function buildAuditEntry({ actor, action, targetType, targetId, summary, metadata }) {
  return new AuditLog({
    actorId: actor._id,
    actorName: actor.displayName,
    actorRole: actor.role,
    action,
    targetType,
    targetId,
    summary,
    metadata: withoutSecrets(metadata),
  })
}

export const recordAudit = entry => buildAuditEntry(entry).save()

// A plain date means that whole day in the Philippines.
const dayStart = date => new Date(`${date}T00:00:00+08:00`)
const DAY_MS = 86_400_000

const view = ({ _id, actorId, actorName, actorRole, action, targetType, targetId, summary, metadata, createdAt }) => ({
  id: String(_id),
  actorId: String(actorId),
  actorName,
  actorRole,
  action,
  targetType,
  targetId: targetId ? String(targetId) : undefined,
  summary,
  metadata,
  createdAt,
})

export async function listAuditLogs({ actorId, action, targetType, dateFrom, dateTo, page, limit }) {
  const filter = {
    ...(actorId && { actorId }),
    ...(action && { action }),
    ...(targetType && { targetType }),
    ...((dateFrom || dateTo) && {
      createdAt: {
        ...(dateFrom && { $gte: dayStart(dateFrom) }),
        ...(dateTo && { $lt: new Date(dayStart(dateTo).getTime() + DAY_MS) }),
      },
    }),
  }
  const [entries, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ])
  return { data: entries.map(view), meta: { page, limit, total } }
}
