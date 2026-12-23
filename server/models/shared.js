// Values and rules used by more than one model.
import mongoose from 'mongoose'

const { Schema } = mongoose

export const ROLES = ['super_admin', 'admin', 'mobile_user']
export const STAFF_ROLES = ['super_admin', 'admin']
export const WORKFLOW_STATUSES = ['draft', 'in_admin_review', 'in_verifier_review', 'changes_requested', 'approved', 'published']
export const PLANT_PARTS = ['Leaf', 'Fruit', 'Flower', 'Seed', 'Bark', 'Root', 'Stem', 'Whole plant']
export const TARGET_TYPES = ['plant', 'record', 'sighting']

// Pass null for an id that can point at more than one collection.
export const ref = (model, options = {}) => ({ type: Schema.Types.ObjectId, ...(model && { ref: model }), ...options })

// GeoJSON order: longitude first.
export function isLngLat(value) {
  if (value?.length !== 2) return false
  const [lng, lat] = value
  return Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng) <= 180 && Math.abs(lat) <= 90
}

export const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true },
    coordinates: {
      type: [Number],
      required: true,
      validate: { validator: isLngLat, message: 'Use [longitude, latitude].' },
    },
  },
  { _id: false }
)

// True when any object inside the value has one of these keys.
export function containsKey(value, keys) {
  const plain = typeof value?.toObject === 'function' ? value.toObject() : value
  if (Array.isArray(plain)) return plain.some(item => containsKey(item, keys))
  if (Object.prototype.toString.call(plain) !== '[object Object]') return false
  return Object.entries(plain).some(([key, child]) => keys.has(key) || containsKey(child, keys))
}
