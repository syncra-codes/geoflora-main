// The delivery log for account and review emails.
import mongoose from 'mongoose'
import { ref } from './shared.js'

const notificationSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    subject: { type: String, required: true },
    status: { type: String, enum: ['queued', 'sent', 'failed'], default: 'queued' },
    attempts: { type: Number, default: 0, min: 0 },
    lastError: String,
    targetType: String,
    targetId: ref(null),
    sentAt: Date,
  },
  { timestamps: true }
)

notificationSchema.index({ status: 1, createdAt: -1 })
notificationSchema.index({ targetType: 1, targetId: 1 })

export const Notification = mongoose.model('Notification', notificationSchema)
export default Notification
