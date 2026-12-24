// A photo sent from the app. userId is internal and must never reach a public response.
import mongoose from 'mongoose'
import { locatedInProvince } from './location.js'
import { STAFF_ROLES, pointSchema, ref } from './shared.js'

const text = { type: String, trim: true }

const sightingSchema = new mongoose.Schema(
  {
    userId: ref('User', { required: true }),
    // The pseudonym a Verifier sees, such as "User 0142".
    submitterCode: { ...text, required: true },
    dateSeen: { type: Date, required: true },
    reportedPlantName: { ...text, required: true },
    matchedPlantId: ref('Plant'),
    location: { type: pointSchema, required: true },
    provinceId: ref('Province', { required: true }),
    namedPlace: text,
    imageFileId: ref('media.files', { required: true }),
    thumbFileId: ref('media.files', { required: true }),
    submitterNote: text,
    // The phone's own id for the sending, so a retry is not saved twice.
    clientRef: String,
    status: {
      type: String,
      enum: ['submitted', 'returned', 'in_verifier_review', 'approved', 'kept_unverified', 'rejected'],
      default: 'submitted',
    },
    triageNote: { ...text, maxlength: 500 },
    // What the submitter is told, so only a Verifier's rejection has one.
    rejectionReason: {
      ...text,
      maxlength: 500,
      required() { return this.status === 'rejected' && this.rejectedByRole !== 'super_admin' },
    },
    rejectedByRole: { type: String, enum: STAFF_ROLES },
    promotedRecordId: ref('Record'),
  },
  { timestamps: true }
)

sightingSchema.index({ location: '2dsphere' })
sightingSchema.index({ status: 1, createdAt: -1 })
sightingSchema.index({ userId: 1, createdAt: -1 })
sightingSchema.index({ userId: 1, clientRef: 1 }, { unique: true, partialFilterExpression: { clientRef: { $type: 'string' } } })
sightingSchema.plugin(locatedInProvince)

export const Sighting = mongoose.model('Sighting', sightingSchema)
export default Sighting
