// Who changed what and when. Entries are only ever added.
import mongoose from 'mongoose'
import { ROLES, containsKey, ref } from './shared.js'

export const SECRET_KEYS = new Set([
  'password', 'passwordHash', 'temporaryPassword', 'token', 'accessToken', 'refreshToken', 'refreshTokenHash',
])

const auditLogSchema = new mongoose.Schema(
  {
    actorId: ref('User', { required: true }),
    // Copied at the time, so later account changes do not rewrite history.
    actorName: { type: String, required: true },
    actorRole: { type: String, enum: ROLES, required: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: ref(null),
    summary: { type: String, required: true },
    metadata: mongoose.Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

auditLogSchema.index({ createdAt: -1 })
auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 })

auditLogSchema.pre('validate', function () {
  if (containsKey(this.metadata, SECRET_KEYS)) this.invalidate('metadata', 'Never log passwords or tokens.')
})

function refuse() {
  throw new Error('The audit log is append-only.')
}

auditLogSchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace', 'deleteMany', 'findOneAndDelete'],
  refuse
)
auditLogSchema.pre('deleteOne', { document: true, query: true }, refuse)
auditLogSchema.pre('save', function () {
  if (!this.isNew) refuse()
})

export const AuditLog = mongoose.model('AuditLog', auditLogSchema)
export default AuditLog
