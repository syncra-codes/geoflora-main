// One signed-in device. Expired sessions remove themselves.
import mongoose from 'mongoose'
import { ref } from './shared.js'

const sessionSchema = new mongoose.Schema(
  {
    userId: ref('User', { required: true }),
    refreshTokenHash: { type: String, required: true, unique: true },
    // The account's tokenVersion at sign-in; a newer one ends the session.
    tokenVersion: { type: Number, default: 0 },
    // The token before this one, to notice a copy being used.
    previousTokenHash: String,
    rotatedAt: Date,
    label: String,
    lastActiveAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
  },
  { timestamps: true }
)

sessionSchema.index({ userId: 1, revokedAt: 1 })
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const Session = mongoose.model('Session', sessionSchema)
export default Session
