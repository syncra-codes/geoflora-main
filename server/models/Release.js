// A published version of the catalog. At most one is live.
import mongoose from 'mongoose'
import { ref } from './shared.js'

const version = { type: String, match: [/^\d+\.\d+\.\d+$/, 'Use a version such as 1.0.0.'] }

const releaseSchema = new mongoose.Schema({
  version: { ...version, required: true, unique: true },
  changelog: { type: String, required: true, trim: true },
  publishedBy: ref('User', { required: true }),
  publishedAt: { type: Date, default: Date.now },
  isLive: { type: Boolean, default: false },
  rolledBackFrom: version,
})

releaseSchema.index({ isLive: 1 }, { unique: true, partialFilterExpression: { isLive: true } })

export const Release = mongoose.model('Release', releaseSchema)
export default Release
