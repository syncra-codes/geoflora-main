// Sightings as their sender sees them: their own, with the outcome and nothing staff wrote for each other.
import mongoose from 'mongoose'
import { NameIssue, Plant, Sighting, User } from '../models/index.js'
import { checkDocument, invalid, mediaUrl } from './content.js'
import { deleteImage, saveImage } from './media.service.js'

const NAME_FIELDS = ['englishName', 'tagalogName', 'scientificName', 'localNames', 'scientificSynonyms']
// Compares names without minding capital letters.
const ANY_CASE = { locale: 'en', strength: 2 }

// Kept as unverified, returned to the queue and waiting all read as still pending.
const STATUS = { approved: 'approved', rejected: 'not_accepted' }

const receipt = sighting => ({
  id: String(sighting._id),
  clientRef: sighting.clientRef,
  reportedPlantName: sighting.reportedPlantName,
  matchedPlantId: sighting.matchedPlantId ? String(sighting.matchedPlantId) : undefined,
  dateSeen: sighting.dateSeen,
  location: { type: 'Point', coordinates: [...sighting.location.coordinates] },
  province: { code: sighting.provinceId.code, name: sighting.provinceId.name },
  namedPlace: sighting.namedPlace,
  submitterNote: sighting.submitterNote,
  status: STATUS[sighting.status] ?? 'pending_review',
  // Only the Verifier's reason is for the sender; the Admin's triage note never is.
  rejectionReason: sighting.rejectedByRole === 'admin' ? sighting.rejectionReason : undefined,
  imageUrl: mediaUrl(sighting.imageFileId),
  thumbUrl: mediaUrl(sighting.thumbFileId),
  createdAt: sighting.createdAt,
})

const withProvince = query => query.populate('provinceId', 'code name')

export async function listMine(user, { page, limit }) {
  const filter = { userId: user._id }
  const [sightings, total] = await Promise.all([
    withProvince(Sighting.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)),
    Sighting.countDocuments(filter),
  ])
  return { data: sightings.map(receipt), meta: { page, limit, total } }
}

// "User 0142": what a Verifier sees in place of the account. One for each sender, given on first use.
async function pseudonym(userId) {
  const known = await User.findById(userId, 'submitterCode')
  if (known.submitterCode) return known.submitterCode
  const { value } = await mongoose.connection.collection('counters').findOneAndUpdate(
    { _id: 'submitter' }, { $inc: { value: 1 } }, { upsert: true, returnDocument: 'after' })
  await User.updateOne({ _id: userId, submitterCode: null }, { submitterCode: `User ${String(value).padStart(4, '0')}` })
  return (await User.findById(userId, 'submitterCode')).submitterCode
}

// A name the catalog does not have becomes a question for the Verifier, once.
async function askAboutName(label) {
  const known = await Plant.exists({ $or: NAME_FIELDS.map(field => ({ [field]: label })) }).collation(ANY_CASE)
  if (known || await NameIssue.exists({ label }).collation(ANY_CASE)) return
  await NameIssue.create({ label, question: 'A sighting used this name, which no catalog entry has. Which plant is it?' })
}

export async function submitSighting(user, fields, photo, gps) {
  const { clientRef, lat, lng, matchedPlantId, ...written } = fields
  const sentBefore = async () => {
    const found = clientRef && await withProvince(Sighting.findOne({ userId: user._id, clientRef }))
    return found ? { created: false, receipt: receipt(found) } : null
  }
  const earlier = await sentBefore()
  if (earlier) return earlier

  if (!photo) throw invalid('photo', 'Add a photo of the plant.')
  const point = lat === undefined ? gps : { lat, lng }
  if (!point) throw invalid('location', 'Add where you saw it. The photo has no location.')
  if (matchedPlantId && !await Plant.exists({ _id: matchedPlantId })) {
    throw invalid('matchedPlantId', 'That plant is not in the catalog.')
  }

  const sighting = new Sighting({
    ...written,
    userId: user._id,
    submitterCode: await pseudonym(user._id),
    matchedPlantId,
    clientRef,
    location: { type: 'Point', coordinates: [point.lng, point.lat] },
    // Stand-ins until the photo is stored, which happens only if the rest is sound.
    imageFileId: new mongoose.Types.ObjectId(),
    thumbFileId: new mongoose.Types.ObjectId(),
  })
  await checkDocument(sighting)

  const files = await saveImage(photo.buffer, { ownerType: 'sighting', ownerId: sighting._id, uploadedBy: user._id })
  sighting.set(files)
  try {
    await sighting.save()
  } catch (error) {
    await Promise.all([deleteImage(files.imageFileId), deleteImage(files.thumbFileId)])
    // The same reference arrived twice at once.
    const twin = error.code === 11000 && await sentBefore()
    if (twin) return twin
    throw error
  }

  // The sighting is saved; failing here must not make the phone send it again.
  await askAboutName(sighting.reportedPlantName)
    .catch(error => console.error(`Name question not raised: ${error.message}`))

  await sighting.populate('provinceId', 'code name')
  return { created: true, receipt: receipt(sighting) }
}
