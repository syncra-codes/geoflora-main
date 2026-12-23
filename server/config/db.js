// MongoDB connection
import mongoose from 'mongoose'

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
}

export async function disconnectDb() {
  await mongoose.disconnect()
}

// True only when every host in a mongodb:// URI is this machine.
export function isLocalMongoUri(uri) {
  const match = /^mongodb:\/\/(?:[^@/]*@)?([^/?]+)/.exec(uri ?? '')
  if (!match) return false
  return match[1].split(',').every(host => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host))
}
