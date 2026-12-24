// Rows from a spreadsheet or occurrence fetch, held until an Admin decides on them.
import mongoose from 'mongoose'
import { pointSchema, ref } from './shared.js'

// Only a row that is already an error may lack a point.
function needsPoint() {
  return this.flag !== 'error'
}

const rowSchema = new mongoose.Schema({
  fields: mongoose.Schema.Types.Mixed,
  provinceId: ref('Province', { required: needsPoint }),
  location: { type: pointSchema, required: needsPoint },
  flag: { type: String, enum: ['ready', 'duplicate', 'closer', 'error'], required: true },
  decision: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
  recordId: ref('Record'),
})

const importBatchSchema = new mongoose.Schema(
  {
    origin: { type: String, enum: ['excel', 'occurrence_fetch'], required: true },
    sourceLabel: { type: String, required: true, trim: true },
    fileName: String,
    uploadedBy: ref('User', { required: true }),
    status: { type: String, enum: ['staged', 'closed'], default: 'staged' },
    // How each service did, for an occurrence fetch.
    report: mongoose.Schema.Types.Mixed,
    rows: [rowSchema],
  },
  { timestamps: true }
)

export const ImportBatch = mongoose.model('ImportBatch', importBatchSchema)
export default ImportBatch
