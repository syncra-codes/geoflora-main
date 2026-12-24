// Staff and app accounts.
import mongoose from 'mongoose'
import { ROLES } from './shared.js'

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Use an email address.'],
    },
    passwordHash: { type: String, select: false, required() { return this.status !== 'invited' } },
    displayName: { type: String, required: true, trim: true },
    role: { type: String, enum: ROLES, required: true },
    // The Super Admin: a super_admin who can manage the other Admin accounts.
    isOwner: { type: Boolean, default: false },
    accessLevel: { type: String, enum: ['read_write', 'read_only'], default: 'read_write' },
    profession: { type: String, trim: true },
    affiliation: { type: String, trim: true },
    status: { type: String, enum: ['invited', 'active', 'disabled'], default: 'invited' },
    mustChangePassword: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: Date,
    // An app account's pseudonym on its sightings.
    submitterCode: String,
  },
  { timestamps: true }
)

userSchema.index({ role: 1, status: 1 })

userSchema.pre('validate', function () {
  if (this.isOwner && this.role !== 'super_admin') this.invalidate('isOwner', 'Only a super_admin can be the owner.')
})

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash
    return ret
  },
})

export const User = mongoose.model('User', userSchema)
export default User
