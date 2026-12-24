// An app account's bookmarks. Only published plants can be saved or are listed.
import { ReleaseItem, SavedPlant } from '../models/index.js'
import { isId, notFound } from './content.js'
import { liveRelease } from './public-catalog.service.js'

async function publishedSlugs(plantIds) {
  const release = await liveRelease()
  if (!release) return new Map()
  const items = await ReleaseItem.find(
    { releaseId: release._id, itemType: 'plant', sourceEntityId: { $in: plantIds } }).lean()
  return new Map(items.map(item => [String(item.sourceEntityId), item.snapshot.slug]))
}

const view = (saved, slug) => ({ plantId: String(saved.plantId), slug, savedAt: saved.createdAt })

export async function listSaved(user) {
  const saved = await SavedPlant.find({ userId: user._id }).sort({ _id: -1 }).lean()
  const slugs = await publishedSlugs(saved.map(entry => entry.plantId))
  return {
    data: saved.filter(entry => slugs.has(String(entry.plantId)))
      .map(entry => view(entry, slugs.get(String(entry.plantId)))),
  }
}

export async function savePlant(user, plantId) {
  const slug = isId(plantId) ? (await publishedSlugs([plantId])).get(plantId.toLowerCase()) : undefined
  if (!slug) throw notFound()
  const key = { userId: user._id, plantId }
  // Saving twice leaves one bookmark.
  await SavedPlant.updateOne(key, { $setOnInsert: key }, { upsert: true })
  return view(await SavedPlant.findOne(key).lean(), slug)
}

export async function removeSaved(user, plantId) {
  if (isId(plantId)) await SavedPlant.deleteOne({ userId: user._id, plantId })
}
