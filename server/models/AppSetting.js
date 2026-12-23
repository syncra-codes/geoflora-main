// Shared warning and note texts written by Admins. Nothing is seeded.
import mongoose from 'mongoose'
import { PLANT_PARTS, ref } from './shared.js'

const appSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, trim: true },
    type: { type: String, enum: ['toxicity', 'preparation', 'general'], required: true },
    appliesTo: [{ type: String, enum: PLANT_PARTS }],
    severity: { type: String, enum: ['low', 'moderate', 'high'] },
    updatedBy: ref('User'),
  },
  { timestamps: true }
)

appSettingSchema.pre('validate', function () {
  if (this.type !== 'general' && !this.appliesTo?.length) {
    this.invalidate('appliesTo', 'Choose the plant parts this template applies to.')
  }
})

export const AppSetting = mongoose.model('AppSetting', appSettingSchema)
export default AppSetting
