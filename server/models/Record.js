// A place where a plant was recorded. Records can become public, so no uploader identity is stored here.
import mongoose from 'mongoose'
import { locatedInProvince } from './location.js'
import { STAFF_ROLES, WORKFLOW_STATUSES, pointSchema, ref } from './shared.js'

const text = { type: String, trim: true }

const recordSchema = new mongoose.Schema(
  {
    plantId: ref('Plant', { required: true }),
    location: { type: pointSchema, required: true },
    coordinateUncertaintyM: { type: Number, min: 0 },
    provinceId: ref('Province', { required: true }),
    municipality: text,
    barangay: text,
    namedPlace: text,
    sourceLabel: { ...text, required: true },
    sourceId: ref('Source'),
    datasetKey: text,
    datasetTitle: text,
    datasetUrl: text,
    license: text,
    confidenceNote: text,
    removedAt: Date,
    sourceType: { type: String, enum: ['GBIF', 'iNaturalist', 'Excel', 'Manual', 'Sighting'], required: true },
    imageFileId: ref('media.files'),
    thumbFileId: ref('media.files'),
    observationYear: { type: Number, validate: { validator: Number.isInteger, message: 'Use a whole year.' } },
    confidence: { type: String, enum: ['low', 'medium', 'high'] },
    verificationFlag: { type: String, enum: ['verified', 'unverified'], default: 'unverified' },
    status: { type: String, enum: WORKFLOW_STATUSES, default: 'draft' },
    returnedByRole: { type: String, enum: STAFF_ROLES },
    submittedAt: Date,
    stageEnteredAt: Date,
    importBatchId: ref('ImportBatch'),
    dedupeKey: String,
  },
  { timestamps: true }
)

recordSchema.index({ location: '2dsphere' })
recordSchema.index({ plantId: 1, provinceId: 1, status: 1 })
recordSchema.index({ dedupeKey: 1 })
recordSchema.plugin(locatedInProvince)

export const Record = mongoose.model('Record', recordSchema)
export default Record
