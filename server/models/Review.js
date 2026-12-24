// One review step on a plant, record, sighting or name.
import mongoose from 'mongoose'
import { STAFF_ROLES, TARGET_TYPES, ref } from './shared.js'

const reviewSchema = new mongoose.Schema(
  {
    targetType: { type: String, enum: [...TARGET_TYPES, 'nameIssue'], required: true },
    targetId: ref(null, { required: true }),
    reviewerId: ref('User', { required: true }),
    reviewerRole: { type: String, enum: STAFF_ROLES, required: true },
    decision: {
      type: String,
      enum: [
        'submitted', 'approved', 'changes_requested', 'rejected', 'flagged', 'kept_unverified', 'reopened',
        'name_decided', 'deferred',
      ],
      required: true,
    },
    // How many boxes a step needs depends on the step (BE-04).
    checklist: {
      type: [Boolean],
      validate: { validator: list => list.length <= 4, message: 'A checklist has at most 4 checks.' },
    },
    reason: { type: String, trim: true, maxlength: 500 },
    previousStatus: { type: String, required: true },
    // Undo only applies while the item is still in the status the decision gave it.
    newStatus: String,
    previousStageEnteredAt: Date,
    // Names only: the decision this one replaced, for undo.
    previousDecision: mongoose.Schema.Types.Mixed,
    // Entries only: a fingerprint of each section as the Verifier saw it.
    sections: mongoose.Schema.Types.Mixed,
    undoUntil: Date,
    undoneAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

reviewSchema.index({ targetType: 1, targetId: 1, createdAt: -1 })

export const Review = mongoose.model('Review', reviewSchema)
export default Review
