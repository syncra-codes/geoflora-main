// The frozen copy that the public website and app read. It never names a person.
import mongoose from 'mongoose'
import { containsKey, isLngLat, ref } from './shared.js'

const IDENTITY_KEYS = new Set([
  'userId', 'submittedBy', 'createdBy', 'updatedBy', 'reviewedBy', 'reviewerId', 'authorId', 'actorId', 'actorName',
  'uploadedBy', 'publishedBy', 'decidedBy', 'assignedVerifierId', 'email', 'recipientEmail', 'displayName',
  'passwordHash', 'submitterCode', 'submitterNote', 'triageNote',
])

const releaseItemSchema = new mongoose.Schema({
  releaseId: ref('Release', { required: true, immutable: true }),
  itemType: { type: String, enum: ['plant', 'record', 'source', 'setting'], required: true, immutable: true },
  sourceEntityId: ref(null, { required: true, immutable: true }),
  snapshot: { type: mongoose.Schema.Types.Mixed, required: true, immutable: true },
})

releaseItemSchema.index({ releaseId: 1, itemType: 1 })
releaseItemSchema.index({ releaseId: 1, sourceEntityId: 1 })
releaseItemSchema.index({ 'snapshot.location': '2dsphere' }, { partialFilterExpression: { itemType: 'record' } })

releaseItemSchema.pre('validate', function () {
  if (!this.isNew) return
  if (containsKey(this.snapshot, IDENTITY_KEYS)) {
    this.invalidate('snapshot', 'A release item must not hold identity fields.')
  }
  if (this.itemType === 'record' && !isLngLat(this.snapshot?.location?.coordinates)) {
    this.invalidate('snapshot', 'A record item needs its exact point.')
  }
})

export const ReleaseItem = mongoose.model('ReleaseItem', releaseItemSchema)
export default ReleaseItem
