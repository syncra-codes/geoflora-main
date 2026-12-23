// A staff note on a plant, record or sighting.
import mongoose from 'mongoose'
import { STAFF_ROLES, TARGET_TYPES, ref } from './shared.js'

const commentSchema = new mongoose.Schema(
  {
    targetType: { type: String, enum: TARGET_TYPES, required: true },
    targetId: ref(null, { required: true }),
    authorId: ref('User', { required: true }),
    authorRole: { type: String, enum: STAFF_ROLES, required: true },
    body: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

commentSchema.index({ targetType: 1, targetId: 1, createdAt: 1 })

export const Comment = mongoose.model('Comment', commentSchema)
export default Comment
