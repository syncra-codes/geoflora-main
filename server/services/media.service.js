// Images and evidence files, kept in MongoDB GridFS. Only this file knows where they are stored.
import { randomUUID } from 'node:crypto'
import { finished } from 'node:stream/promises'
import mongoose from 'mongoose'
import sharp from 'sharp'
import { config } from '../config/index.js'
import { AppError } from '../middleware/error.middleware.js'
import { ReleaseItem } from '../models/index.js'
import { STAFF_ROLES } from '../models/shared.js'

const FULL_WIDTH = 1200
const THUMB_WIDTH = 400
// A small file can unpack into a huge picture.
const MAX_PIXELS = 50_000_000

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: config.mediaBucket })
const files = () => mongoose.connection.db.collection(`${config.mediaBucket}.files`)
const toId = value => new mongoose.Types.ObjectId(String(value))

const invalidImage = () => new AppError(400, 'INVALID_IMAGE', 'Use a JPEG, PNG or WebP picture.')

// The first bytes decide the type. The name and the type the sender claims are not trusted.
const startsWith = (buffer, signature) => buffer.subarray(0, signature.length).equals(Buffer.from(signature))
const isImage = buffer => Buffer.isBuffer(buffer) && (
  startsWith(buffer, [0xff, 0xd8, 0xff]) ||
  startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ||
  (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP')
)
const isPdf = buffer => Buffer.isBuffer(buffer) && buffer.toString('latin1', 0, 5) === '%PDF-'

// Re-encoding drops EXIF, XMP and IPTC, so the orientation is applied to the pixels first.
async function encode(buffer, width) {
  if (!isImage(buffer)) throw invalidImage()
  try {
    return await sharp(buffer, { limitInputPixels: MAX_PIXELS })
      .autoOrient()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()
  } catch {
    throw invalidImage()
  }
}

async function store(buffer, filename, metadata) {
  const stream = bucket().openUploadStream(filename, { metadata })
  stream.end(buffer)
  await finished(stream)
  return stream.id
}

// ownerType: 'plant' or 'sighting'. New files are private until a release publishes them.
export async function saveImage(buffer, { ownerType, ownerId, uploadedBy }) {
  // Both are encoded before either is stored, so a bad file leaves nothing behind.
  const full = await encode(buffer, FULL_WIDTH)
  const thumb = await encode(buffer, THUMB_WIDTH)
  const save = (content, variant) => store(content, `${ownerType}s/${randomUUID()}.webp`,
    { ownerType, ownerId, uploadedBy, variant, visibility: 'restricted', contentType: 'image/webp' })

  return { imageFileId: await save(full, 'full'), thumbFileId: await save(thumb, 'thumb') }
}

// Proof for a credential request: a PDF kept as sent, or a picture of a document.
export async function saveEvidence(buffer, { ownerId, uploadedBy }) {
  const pdf = isPdf(buffer)
  const content = pdf ? buffer : await encode(buffer, FULL_WIDTH)
  return store(content, `credentials/${randomUUID()}.${pdf ? 'pdf' : 'webp'}`, {
    ownerType: 'credential',
    ownerId,
    uploadedBy,
    variant: 'full',
    visibility: 'restricted',
    contentType: pdf ? 'application/pdf' : 'image/webp',
  })
}

export async function findFile(fileId) {
  return /^[a-f\d]{24}$/i.test(String(fileId)) ? files().findOne({ _id: toId(fileId) }) : null
}

export const openFile = fileId => bucket().openDownloadStream(toId(fileId))

export function canView(file, user) {
  const { visibility, ownerType, uploadedBy } = file.metadata
  if (visibility === 'public') return true
  if (!user) return false
  if (uploadedBy && String(uploadedBy) === String(user._id)) return true
  // Evidence is personal: Admins only, apart from its sender.
  return ownerType === 'credential' ? user.role === 'super_admin' : STAFF_ROLES.includes(user.role)
}

// Releases (BE-05) call this with every file the live release shows.
export async function reconcilePublicVisibility(liveFileIds) {
  const live = liveFileIds.map(toId)
  await files().updateMany(
    { _id: { $in: live }, 'metadata.ownerType': { $ne: 'credential' } },
    { $set: { 'metadata.visibility': 'public' } })
  await files().updateMany({ _id: { $nin: live } }, { $set: { 'metadata.visibility': 'restricted' } })
}

// A file that any release holds is kept, so that rolling back never shows a broken picture.
export async function deleteImage(fileId) {
  const id = toId(fileId)
  const values = [id, String(id)]
  const held = await ReleaseItem.exists({
    $or: [{ 'snapshot.imageFileId': { $in: values } }, { 'snapshot.thumbFileId': { $in: values } }],
  })
  if (held) throw new AppError(409, 'FILE_IN_RELEASE', 'A published version still uses this file.')
  await bucket().delete(id)
}
