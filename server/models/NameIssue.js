// A plant name from an import or sighting that no catalog entry has.
import mongoose from 'mongoose'
import { ref } from './shared.js'

const DECIDING = ['different_species', 'corrected_spelling', 'keep']

const decisionSchema = new mongoose.Schema(
  {
    option: { type: String, enum: [...DECIDING, 'cannot_decide'], required: true },
    correctedName: { type: String, trim: true },
    reason: { type: String, trim: true, maxlength: 500 },
    link: { type: String, trim: true },
    reviewerId: ref('User', { required: true }),
    at: { type: Date, default: Date.now },
  },
  { _id: false }
)

const appliedSchema = new mongoose.Schema(
  {
    plantId: ref('Plant', { required: true }),
    by: ref('User', { required: true }),
    at: { type: Date, default: Date.now },
  },
  { _id: false }
)

const nameIssueSchema = new mongoose.Schema(
  {
    datasetRow: Number,
    label: { type: String, required: true, trim: true },
    scientificName: { type: String, trim: true },
    question: { type: String, required: true, trim: true },
    status: { type: String, enum: ['open', 'decided'], default: 'open' },
    decision: decisionSchema,
    applied: appliedSchema,
  },
  { timestamps: true }
)

nameIssueSchema.index({ status: 1, datasetRow: 1 })
nameIssueSchema.index({ status: 1, 'applied.plantId': 1 })

nameIssueSchema.pre('validate', function () {
  if (this.status === 'decided' && !DECIDING.includes(this.decision?.option)) {
    this.invalidate('status', 'A name stays open until someone decides it.')
  }
})

export const NameIssue = mongoose.model('NameIssue', nameIssueSchema)
export default NameIssue
