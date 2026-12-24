import express from 'express'
import mongoose from 'mongoose'
import sharp from 'sharp'
import request from 'supertest'
import { errorHandler } from '../../middleware/error.middleware.js'
import { readGps } from '../../middleware/exif.middleware.js'
import { receiveFile } from '../../middleware/upload.middleware.js'
import { ReleaseItem } from '../../models/index.js'
import {
  canView, deleteImage, findFile, openFile, reconcilePublicVisibility, saveEvidence, saveImage,
} from '../../services/media.service.js'
import { disconnectDb, freshDb, newId } from '../setup/db.js'
import { geotaggedJpeg, gif, jpeg, pdf, png, sidewaysJpeg, svg } from '../setup/images.js'

beforeAll(freshDb)
afterAll(disconnectDb)

const owner = () => ({ ownerType: 'plant', ownerId: newId(), uploadedBy: newId() })
const bytes = async fileId => Buffer.concat(await openFile(fileId).toArray())
const info = async fileId => sharp(await bytes(fileId)).metadata()
const stored = () => mongoose.connection.db.collection('media.files').countDocuments()
const invalidImage = { status: 400, code: 'INVALID_IMAGE' }

describe('saving an image', () => {
  test('stores a full picture and a thumbnail as private WebP files', async () => {
    const who = owner()

    const { imageFileId, thumbFileId } = await saveImage(await jpeg(), who)

    expect(await info(imageFileId)).toMatchObject({ format: 'webp', width: 1200, height: 675 })
    expect(await info(thumbFileId)).toMatchObject({ format: 'webp', width: 400, height: 225 })
    const file = await findFile(imageFileId)
    expect(file.filename).toMatch(/^plants\/[0-9a-f-]{36}\.webp$/)
    expect(file.metadata).toEqual({ ...who, variant: 'full', visibility: 'restricted', contentType: 'image/webp' })
    expect((await findFile(thumbFileId)).metadata.variant).toBe('thumb')
  })

  test('never enlarges a small picture', async () => {
    const { imageFileId } = await saveImage(await png(60, 40), owner())

    expect(await info(imageFileId)).toMatchObject({ width: 60, height: 40 })
  })

  test('keeps no camera, owner or location details', async () => {
    const original = await geotaggedJpeg()
    expect((await sharp(original).metadata()).exif).toBeDefined()

    const { imageFileId, thumbFileId } = await saveImage(original, owner())

    for (const fileId of [imageFileId, thumbFileId]) {
      const saved = await info(fileId)
      expect([saved.exif, saved.xmp, saved.iptc]).toEqual([undefined, undefined, undefined])
      expect((await bytes(fileId)).toString('latin1')).not.toContain('Juan')
    }
  })

  test('turns a sideways photo upright before the note about it is dropped', async () => {
    const { imageFileId } = await saveImage(await sidewaysJpeg(), owner())

    expect(await info(imageFileId)).toMatchObject({ width: 400, height: 800 })
  })

  test.each([
    ['a text file', () => Buffer.from('not a picture at all')],
    ['an SVG', () => svg],
    ['a GIF', gif],
    ['a PDF', () => pdf],
    ['a cut-off JPEG', async () => (await jpeg()).subarray(0, 200)],
    ['a picture with too many pixels', () => png(7100, 7100)],
    ['nothing', () => undefined],
  ])('refuses %s and stores nothing', async (_what, make) => {
    const before = await stored()

    await expect(saveImage(await make(), owner())).rejects.toMatchObject(invalidImage)
    expect(await stored()).toBe(before)
  })
})

describe('saving credential evidence', () => {
  const who = () => ({ ownerId: newId(), uploadedBy: newId() })

  test('keeps a PDF exactly as sent', async () => {
    const fileId = await saveEvidence(pdf, who())

    expect(await bytes(fileId)).toEqual(pdf)
    expect((await findFile(fileId)).metadata)
      .toMatchObject({ ownerType: 'credential', visibility: 'restricted', contentType: 'application/pdf' })
  })

  test('re-encodes a photo of a document like any other image', async () => {
    const fileId = await saveEvidence(await geotaggedJpeg(), who())

    expect(await info(fileId)).toMatchObject({ format: 'webp', width: 1200 })
    expect((await info(fileId)).exif).toBeUndefined()
  })

  test('refuses other files', async () => {
    await expect(saveEvidence(svg, who())).rejects.toMatchObject(invalidImage)
  })
})

describe('publishing and removing', () => {
  const visibility = async fileId => (await findFile(fileId)).metadata.visibility

  test('makes only the files of the live release public, and never evidence', async () => {
    const first = await saveImage(await png(), owner())
    const second = await saveImage(await png(), owner())
    const evidence = await saveEvidence(pdf, { ownerId: newId(), uploadedBy: newId() })

    await reconcilePublicVisibility([first.imageFileId, String(first.thumbFileId), evidence])
    expect(await visibility(first.imageFileId)).toBe('public')
    expect(await visibility(first.thumbFileId)).toBe('public')
    expect(await visibility(second.imageFileId)).toBe('restricted')
    expect(await visibility(evidence)).toBe('restricted')

    await reconcilePublicVisibility([second.imageFileId])
    expect(await visibility(first.imageFileId)).toBe('restricted')
    expect(await visibility(second.imageFileId)).toBe('public')
  })

  test('removes a file and its chunks', async () => {
    const { imageFileId } = await saveImage(await png(), owner())

    await deleteImage(imageFileId)

    expect(await findFile(imageFileId)).toBeNull()
    expect(await mongoose.connection.db.collection('media.chunks').countDocuments({ files_id: imageFileId })).toBe(0)
  })

  test.each(['imageFileId', 'thumbFileId'])('keeps a file that a release holds as %s', async field => {
    const fileId = (await saveImage(await png(), owner())).imageFileId
    await ReleaseItem.create({
      releaseId: newId(), itemType: 'plant', sourceEntityId: newId(), snapshot: { [field]: String(fileId) },
    })

    await expect(deleteImage(fileId)).rejects.toMatchObject({ status: 409, code: 'FILE_IN_RELEASE' })
    expect(await findFile(fileId)).not.toBeNull()
  })
})

describe('who may see a file', () => {
  const file = fields => ({ metadata: { ownerType: 'sighting', visibility: 'restricted', ...fields } })
  const person = role => ({ _id: newId(), role })

  test('lets the app user who sent a photo see it, and no other app user', () => {
    const sender = person('mobile_user')

    expect(canView(file({ uploadedBy: sender._id }), sender)).toBe(true)
    expect(canView(file({ uploadedBy: sender._id }), person('mobile_user'))).toBe(false)
    expect(canView(file({}), null)).toBe(false)
  })
})

describe('receiving an upload', () => {
  const app = express()
  app.post('/upload', receiveFile('image', { mediaMaxBytes: 1024 }), readGps, (req, res) => {
    res.json({ size: req.file?.size ?? null, gps: req.gps ?? null })
  })
  app.use(errorHandler)
  const upload = () => request(app).post('/upload')

  test('keeps the file in memory', async () => {
    const res = await upload().attach('image', Buffer.alloc(100), 'leaf.jpg')

    expect(res.body).toEqual({ size: 100, gps: null })
  })

  test.each([
    ['a file over the size limit', req => req.attach('image', Buffer.alloc(2000), 'big.jpg'), 413],
    ['a second file', req => req.attach('image', Buffer.alloc(9), 'a.jpg').attach('image', Buffer.alloc(9), 'b.jpg'), 400],
    ['a file in another field', req => req.attach('photo', Buffer.alloc(9), 'a.jpg'), 400],
    ['a broken form', req => req.set('Content-Type', 'multipart/form-data; boundary=x').send('--x\r\nbroken'), 400],
  ])('refuses %s', async (_what, send, status) => {
    const res = await send(upload())

    expect(res.status).toBe(status)
    expect(res.body.error.code).toBe(status === 413 ? 'PAYLOAD_TOO_LARGE' : 'BAD_UPLOAD')
  })

  test('reads where a photo was taken, before it is stripped', async () => {
    const gpsApp = express()
    gpsApp.post('/upload', receiveFile('image', { mediaMaxBytes: 5_000_000 }), readGps, (req, res) => {
      res.json({ gps: req.gps ?? null })
    })

    const res = await request(gpsApp).post('/upload').attach('image', await geotaggedJpeg(), 'leaf.jpg')

    expect(res.body.gps).toEqual({ lat: 14.5, lng: 120.5 })
  })
})
