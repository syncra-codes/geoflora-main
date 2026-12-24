// An exact point is required, and the province always comes from it.
import mongoose from 'mongoose'
import { isLngLat } from './shared.js'

const QUERY_WRITES = ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace']

export function locatedInProvince(schema) {
  schema.pre('validate', async function () {
    if (!this.isNew && !this.isModified('location') && !this.isModified('provinceId')) return
    const coordinates = this.location?.coordinates
    if (!isLngLat(coordinates)) return // The field rules report it.

    // Code that has just derived it from this same point may hand it over, to save looking twice.
    const province = this.$locals.province ?? await mongoose.model('Province').findByPoint([...coordinates])
    if (!province) return this.invalidate('location', 'The point is not in a Luzon province.')

    const chosen = this.isNew || this.isModified('provinceId') ? this.provinceId : null
    if (chosen && !province._id.equals(chosen)) {
      return this.invalidate('provinceId', 'The province does not contain the point.')
    }
    this.provinceId = province._id
  })

  // Update queries skip the check above, so they may not touch these fields.
  schema.pre(QUERY_WRITES, function () {
    const paths = Object.entries(this.getUpdate() ?? {})
      .flatMap(([key, value]) => (key.startsWith('$') ? Object.keys(value ?? {}) : [key]))
    if (paths.some(path => /^(location|provinceId)(\.|$)/.test(path))) {
      throw new Error('Change location or provinceId with save(), so the province is checked.')
    }
  })
}
