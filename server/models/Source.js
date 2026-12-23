// A citation.
import mongoose from 'mongoose'
import { ref } from './shared.js'

const sourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    author: { type: String, trim: true },
    year: { type: Number, validate: { validator: Number.isInteger, message: 'Use a whole year.' } },
    type: { type: String, enum: ['Journal article', 'Dataset', 'Bulletin', 'Book', 'Other'], required: true },
    urlOrRef: { type: String, trim: true },
    geographicOnly: { type: Boolean, default: false },
    checkStatus: { type: String, enum: ['unchecked', 'checked', 'problem_found'], default: 'unchecked' },
    problemNote: { type: String, trim: true },
    createdBy: ref('User'),
  },
  { timestamps: true }
)

export const Source = mongoose.model('Source', sourceSchema)
export default Source
