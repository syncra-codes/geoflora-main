// A Verifier's request to change their profession or affiliation.
import mongoose from 'mongoose'
import { ref } from './shared.js'

const credentialRequestSchema = new mongoose.Schema(
  {
    userId: ref('User', { required: true }),
    profession: { type: String, trim: true },
    affiliation: { type: String, trim: true },
    reason: { type: String, required: true, trim: true },
    evidenceFileId: ref('media.files'),
    status: { type: String, enum: ['pending', 'approved', 'returned'], default: 'pending' },
    returnNote: { type: String, trim: true, required() { return this.status === 'returned' } },
    decidedBy: ref('User'),
    decidedAt: Date,
  },
  { timestamps: true }
)

credentialRequestSchema.index({ userId: 1, status: 1 })
// One request waiting at a time.
credentialRequestSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } })

export const CredentialRequest = mongoose.model('CredentialRequest', credentialRequestSchema)
export default CredentialRequest
