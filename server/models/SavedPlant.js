// An app account's bookmarks.
import mongoose from 'mongoose'
import { ref } from './shared.js'

const savedPlantSchema = new mongoose.Schema(
  {
    userId: ref('User', { required: true }),
    plantId: ref('Plant', { required: true }),
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

savedPlantSchema.index({ userId: 1, plantId: 1 }, { unique: true })

export const SavedPlant = mongoose.model('SavedPlant', savedPlantSchema)
export default SavedPlant
