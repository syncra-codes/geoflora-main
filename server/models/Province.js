// The reference list of provinces, with boundaries to place a point in one.
import mongoose from 'mongoose'

const boundarySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Polygon', 'MultiPolygon'], required: true },
    coordinates: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: false }
)

const provinceSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, match: [/^PH-[A-Z0-9]{2,3}$/, 'Use an ISO 3166-2 code.'] },
  name: { type: String, required: true, unique: true, trim: true },
  islandGroup: { type: String, enum: ['Luzon', 'Visayas', 'Mindanao'], required: true },
  aliases: [String],
  boundary: { type: boundarySchema, required: true },
})

provinceSchema.index({ boundary: '2dsphere' })

// The drawn coastline is rough: town centres on the water sit up to about 1 km outside it.
const COAST_ALLOWANCE_M = 2000

// Only Luzon is in scope, so a point elsewhere belongs to no province.
provinceSchema.statics.findByPoint = async function (coordinates) {
  const point = { type: 'Point', coordinates }
  const find = boundary => this.findOne({ islandGroup: 'Luzon', boundary })
  return (
    (await find({ $geoIntersects: { $geometry: point } })) ??
    find({ $near: { $geometry: point, $maxDistance: COAST_ALLOWANCE_M } })
  )
}

export const Province = mongoose.model('Province', provinceSchema)
export default Province
