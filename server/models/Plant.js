// A catalog entry. A draft may be incomplete; readiness is checked on submission (BE-04).
import mongoose from 'mongoose'
import { PLANT_PARTS, STAFF_ROLES, WORKFLOW_STATUSES, ref } from './shared.js'

const CARE_FIELDS = ['planting', 'light', 'water', 'soil', 'maintenance', 'pests', 'harvest', 'leaves', 'fruit']
const text = { type: String, trim: true }

const sourceLinkSchema = new mongoose.Schema(
  {
    section: { type: String, enum: ['basic', 'overview', 'care', 'uses', 'safety'], required: true },
    sourceId: ref('Source', { required: true }),
    locator: text,
  },
  { _id: false }
)

const plantSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase words joined by hyphens.'],
    },
    englishName: { ...text, required() { return !this.tagalogName } },
    tagalogName: text,
    scientificName: text,
    scientificSynonyms: [String],
    family: text,
    localNames: [String],
    summary: { ...text, maxlength: 160 },
    description: text,
    habitat: text,
    season: text,
    partsUsed: [{ type: String, enum: PLANT_PARTS }],
    cultivation: Object.fromEntries(CARE_FIELDS.map(field => [field, text])),
    reportedUses: text,
    preparationNotes: text,
    isToxic: { type: Boolean, default: null },
    toxicParts: [{ type: String, enum: PLANT_PARTS }],
    toxicWarningText: text,
    cautions: text,
    imageCredit: text,
    imageLicense: text,
    imageFileId: ref('media.files'),
    thumbFileId: ref('media.files'),
    sourceLinks: {
      type: [sourceLinkSchema],
      validate: { validator: links => links.length <= 100, message: 'Link at most 100 sources.' },
    },
    completeness: { type: Number, min: 0, max: 100, default: 0 },
    submittedAt: Date,
    stageEnteredAt: Date,
    returnedByRole: { type: String, enum: STAFF_ROLES },
    status: { type: String, enum: WORKFLOW_STATUSES, default: 'draft' },
    assignedVerifierId: ref('User'),
    versionNote: text,
  },
  { timestamps: true }
)

plantSchema.index({ status: 1, updatedAt: -1 })
plantSchema.index({ englishName: 'text', tagalogName: 'text', scientificName: 'text' })

plantSchema.pre('validate', function () {
  if (this.isToxic && this.preparationNotes) {
    this.invalidate('preparationNotes', 'A toxic plant cannot have preparation notes.')
  }
})

export const Plant = mongoose.model('Plant', plantSchema)
export default Plant
