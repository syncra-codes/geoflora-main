// Plants, sources and shared warning texts, as the Admin screens use them.
import request from 'supertest'
import { AuditLog, Plant, Release, ReleaseItem, Source } from '../../models/index.js'
import { findFile } from '../../services/media.service.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { gif, jpeg } from '../setup/images.js'
import { freshWorkflowDb, makePlant, makeRecord, makeSource } from '../setup/workflow.js'

const app = authApp()
const tokens = {}
const MISSING = '0123456789abcdef01234567'

beforeAll(async () => {
  await freshWorkflowDb()
  const staff = {
    admin: { role: 'super_admin', displayName: 'Admin Person' },
    reader: { role: 'super_admin', accessLevel: 'read_only' },
    verifier: { role: 'admin' },
  }
  for (const [name, fields] of Object.entries(staff)) {
    tokens[name] = (await signIn(app, await createUser(fields))).token
  }
})
afterAll(disconnectDb)

const send = (method, path, body, token = tokens.admin) => {
  const req = request(app)[method](`/api/portal/admin${path}`).set(bearer(token))
  return body ? req.send(body) : req
}
const get = (path, token) => send('get', path, undefined, token)
const post = (path, body, token) => send('post', path, body, token)
const patch = (path, body, token) => send('patch', path, body, token)
const remove = (path, token) => send('delete', path, undefined, token)

const complete = async (name = 'Lagundi') => {
  const source = await makeSource({ title: `${name} field guide` })
  return {
    englishName: name,
    tagalogName: name,
    scientificName: `${name} exempli`,
    partsUsed: ['Leaf'],
    summary: 'A short summary.',
    description: 'A description.',
    habitat: 'Open ground.',
    isToxic: false,
    sourceLinks: ['basic', 'overview'].map(section => ({ section, sourceId: String(source._id) })),
  }
}
const names = res => res.body.data.map(row => row.englishName)

describe('who may use these routes', () => {
  const reads = ['/plants', '/sources', '/settings/warnings', '/records', '/gis/plants', '/provinces']

  test.each(reads)('%s needs a signed-in Admin', async path => {
    expect((await request(app).get(`/api/portal/admin${path}`)).status).toBe(401)
    expect((await get(path, tokens.verifier)).status).toBe(403)
    expect((await get(path, tokens.reader)).status).toBe(200)
  })

  test('a read-only Admin changes nothing', async () => {
    const res = await post('/plants', { englishName: 'Refused' }, tokens.reader)

    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('READ_ONLY_ACCESS')
    expect(await Plant.exists({ englishName: 'Refused' })).toBeNull()
  })
})

describe('creating a plant', () => {
  test('saves a draft with its own web name and records who did it', async () => {
    const res = await post('/plants', { englishName: 'Ulasimang Bató' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ slug: 'ulasimang-bato', status: 'draft', isToxic: null, completeness: 0 })
    expect((await post('/plants', { englishName: 'Ulasimang Bato' })).body.slug).toBe('ulasimang-bato-2')
    expect(await AuditLog.exists({ action: 'plant.create', targetId: res.body.id, actorName: 'Admin Person' }))
      .toBeTruthy()
  })

  test('gives plants made at the same moment their own web names', async () => {
    const made = await Promise.all([1, 2, 3, 4].map(() => post('/plants', { englishName: 'Twin Leaf' })))

    expect(made.map(res => res.status)).toEqual([201, 201, 201, 201])
    expect(new Set(made.map(res => res.body.slug)).size).toBe(4)
  })

  test('measures how complete it is', async () => {
    const res = await post('/plants', await complete('Sambong'))

    expect(res.body.completeness).toBe(100)
    expect(res.body.checks.every(check => check.passed)).toBe(true)
    expect(res.body.sources).toEqual([expect.objectContaining({ title: 'Sambong field guide' })])
  })

  test.each([
    ['no name', { summary: 'Nameless.' }],
    ['an unknown field', { englishName: 'Extra', status: 'published' }],
    ['a plant part that does not exist', { englishName: 'Extra', partsUsed: ['Thorn'] }],
    ['a source that does not exist', { englishName: 'Extra', sourceLinks: [{ section: 'basic', sourceId: MISSING }] }],
    ['preparation notes on a toxic plant', { englishName: 'Extra', isToxic: true, preparationNotes: 'Boil.' }],
  ])('is refused with %s', async (_label, body) => {
    const res = await post('/plants', body)

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(await Plant.exists({ englishName: 'Extra' })).toBeNull()
  })
})

describe('the catalog list', () => {
  beforeAll(async () => {
    await makePlant({ englishName: 'Zeta Listed', isToxic: false, completeness: 100, status: 'approved' })
    await Plant.create({ slug: 'alpha-listed', englishName: 'Alpha Listed', isToxic: true, completeness: 20 })
  })

  test.each([
    ['q=listed&sort=name', ['Alpha Listed', 'Zeta Listed']],
    ['q=listed&sort=-name', ['Zeta Listed', 'Alpha Listed']],
    ['q=listed&status=approved', ['Zeta Listed']],
    ['q=listed&toxic=true', ['Alpha Listed']],
    ['q=listed&completeness=incomplete', ['Alpha Listed']],
    ['q=listed&completeness=complete', ['Zeta Listed']],
    ['q=listed&hasSources=false', ['Alpha Listed']],
    ['q=listed&hasSources=true', ['Zeta Listed']],
    ['q=(listed', []],
  ])('filters with %s', async (query, expected) => {
    expect(names(await get(`/plants?${query}`))).toEqual(expected)
  })

  test('is paged, with a count of the sources on each row', async () => {
    const res = await get('/plants?q=listed&sort=name&limit=1&page=2')

    expect(res.body.meta).toEqual({ page: 2, limit: 1, total: 2 })
    expect(res.body.data[0]).toMatchObject({ englishName: 'Zeta Listed', sourceCount: 1 })
    expect((await get('/plants?limit=101')).status).toBe(400)
  })

  test('finds a possible duplicate by either name', async () => {
    const byEnglish = await get('/plants/duplicates?english=alpha%20listed')
    const byScience = await get('/plants/duplicates?scientific=nothing%20at%20all')

    expect(names(byEnglish)).toEqual(['Alpha Listed'])
    expect(byScience.body.data).toEqual([])
  })
})

describe('editing a plant', () => {
  test('keeps the web name and recounts completeness', async () => {
    const { body: made } = await post('/plants', { englishName: 'Akapulko' })

    const res = await patch(`/plants/${made.id}`, { ...(await complete('Akapulko')), englishName: 'Ringworm Bush' })

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ slug: 'akapulko', englishName: 'Ringworm Bush', completeness: 100 })
  })

  test('is locked while the Verifier has it', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })

    const res = await patch(`/plants/${plant._id}`, { summary: 'Changed.' })

    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('LOCKED_IN_REVIEW')
    expect((await Plant.findById(plant._id)).summary).toBe('A short summary.')
  })

  test.each(['approved', 'published'])('sends an %s plant back to draft', async status => {
    const plant = await makePlant({ status })

    const res = await patch(`/plants/${plant._id}`, { summary: 'Changed.' })

    expect(res.body).toMatchObject({ status: 'draft', summary: 'Changed.' })
    expect(res.body.reviews.at(-1)).toMatchObject({ decision: 'reopened', reviewerName: 'Admin Person' })
  })

  test('that changes nothing leaves a published plant alone', async () => {
    const plant = await makePlant({ status: 'published' })
    const before = (await get(`/plants/${plant._id}`)).body

    const res = await patch(`/plants/${plant._id}`,
      { summary: before.summary, partsUsed: before.partsUsed, sourceLinks: before.sourceLinks })

    expect(res.body.status).toBe('published')
    expect(await AuditLog.exists({ targetId: plant._id })).toBeNull()
  })

  test('answers 404 for a plant that is not there', async () => {
    expect((await get(`/plants/${MISSING}`)).status).toBe(404)
    expect((await patch('/plants/nonsense', { summary: 'x' })).status).toBe(404)
  })
})

describe('the Admin review steps', () => {
  const step = (id, body) => post(`/plants/${id}/transitions`, body)

  test('move an entry to the Verifier and show the history', async () => {
    const { body: plant } = await post('/plants', await complete('Niyog'))

    expect((await step(plant.id, { action: 'submit' })).body.status).toBe('in_admin_review')
    const sent = await step(plant.id, { action: 'send_to_verifier', checks: [true, true, true, true], comment: 'Ready.' })

    expect(sent.body.status).toBe('in_verifier_review')
    const detail = (await get(`/plants/${plant.id}`)).body
    expect(detail.reviews.map(review => review.decision)).toEqual(['submitted', 'approved'])
    expect(detail.comments).toEqual([expect.objectContaining({ body: 'Ready.', authorName: 'Admin Person' })])
  })

  test('say what is missing', async () => {
    const { body: plant } = await post('/plants', { englishName: 'Unfinished' })

    const res = await step(plant.id, { action: 'submit' })

    expect(res.status).toBe(400)
    expect(res.body.error.details.map(detail => detail.field)).toContain('sourceLinks')
  })

  test('do not include the Verifier’s decisions', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })

    expect((await step(plant._id, { action: 'approve', checks: [true, true, true, true] })).status).toBe(400)
    expect((await Plant.findById(plant._id)).status).toBe('in_verifier_review')
  })
})

describe('the plant picture', () => {
  const upload = (id, file, filename = 'leaf.jpg') => request(app)
    .post(`/api/portal/admin/plants/${id}/image`).set(bearer(tokens.admin))
    .field('imageCredit', 'A. Botanist').attach('image', file, filename)

  test('is stored privately and replaces the old one', async () => {
    const plant = await makePlant()

    const first = await upload(plant._id, await jpeg())
    const second = await upload(plant._id, await jpeg(800, 600))

    expect(second.status).toBe(200)
    expect(second.body).toMatchObject({ imageCredit: 'A. Botanist' })
    expect(second.body.imageUrl).toMatch(/^\/api\/media\/[a-f\d]{24}$/)
    expect((await findFile(second.body.imageUrl.split('/').at(-1))).metadata)
      .toMatchObject({ ownerType: 'plant', visibility: 'restricted' })
    expect(await findFile(first.body.imageUrl.split('/').at(-1))).toBeNull()
  })

  test('sends a published plant back to draft and keeps the published picture', async () => {
    const plant = await makePlant({ status: 'approved' })
    const old = (await upload(plant._id, await jpeg())).body.imageUrl.split('/').at(-1)
    await ReleaseItem.create({
      releaseId: newId(), itemType: 'plant', sourceEntityId: plant._id, snapshot: { imageFileId: old },
    })
    await Plant.updateOne({ _id: plant._id }, { status: 'published' })

    const res = await upload(plant._id, await jpeg())

    expect(res.body.status).toBe('draft')
    expect(await findFile(old)).not.toBeNull()
  })

  test('must be a picture', async () => {
    const plant = await makePlant()

    expect((await upload(plant._id, await gif(), 'leaf.gif')).body.error.code).toBe('INVALID_IMAGE')
    expect((await post(`/plants/${plant._id}/image`, {})).status).toBe(400)
  })

  test('can be removed, returning an approved or published plant to draft', async () => {
    const plant = await makePlant({ status: 'approved' })
    const old = (await upload(plant._id, await jpeg())).body.imageUrl.split('/').at(-1)
    await Plant.updateOne({ _id: plant._id }, { status: 'published' })

    const res = await request(app).delete(`/api/portal/admin/plants/${plant._id}/image`).set(bearer(tokens.admin))

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'draft' })
    expect(res.body.imageUrl).toBeUndefined()
    expect(res.body.imageCredit).toBeUndefined()
    expect(await findFile(old)).toBeNull()
    expect(await AuditLog.countDocuments({ action: 'plant.image_remove', targetId: plant._id })).toBe(1)
  })

  test('keeps the GridFS file when removing an image still held by a release', async () => {
    const plant = await makePlant({ status: 'approved' })
    const old = (await upload(plant._id, await jpeg())).body.imageUrl.split('/').at(-1)
    await ReleaseItem.create({
      releaseId: newId(), itemType: 'plant', sourceEntityId: plant._id, snapshot: { imageFileId: old },
    })

    const res = await request(app).delete(`/api/portal/admin/plants/${plant._id}/image`).set(bearer(tokens.admin))

    expect(res.status).toBe(200)
    expect(res.body.imageUrl).toBeUndefined()
    expect(await findFile(old)).not.toBeNull()
  })

  test('cannot be removed while with the Verifier or by unauthorized roles', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })
    const del = who => request(app).delete(`/api/portal/admin/plants/${plant._id}/image`).set(bearer(tokens[who]))

    expect((await del('admin')).status).toBe(409)
    expect((await del('verifier')).status).toBe(403)
  })
})

describe('the sources library', () => {
  const citation = { title: 'Herbal manual', author: 'Cruz', year: 2024, type: 'Book' }

  test('adds, lists and edits a source', async () => {
    const made = await post('/sources', citation)

    expect(made.status).toBe(201)
    expect(made.body).toMatchObject({ ...citation, checkStatus: 'unchecked', usage: { plants: 0, records: 0 } })
    const edited = await patch(`/sources/${made.body.id}`, { checkStatus: 'checked' })
    expect(edited.body.checkStatus).toBe('checked')
    const listed = await get('/sources?q=herbal%20manual&checkStatus=checked&type=Book')
    expect(listed.body.data.map(row => row.id)).toEqual([made.body.id])
  })

  test('lists sources in the order asked for', async () => {
    const ids = []
    for (const [title, year] of [['Order b', 2001], ['order a', undefined], ['Order c', 2020]]) {
      ids.push((await post('/sources', { title, type: 'Other', ...(year && { year }) })).body.id)
    }
    const [b, a, c] = ids
    await patch(`/sources/${b}`, { author: 'Edited last' })
    const listed = async sort => (await get(`/sources?q=order&${sort}`)).body.data.map(row => row.id)

    expect(await listed('')).toEqual([b, c, a])
    expect(await listed('sort=added')).toEqual([c, a, b])
    expect(await listed('sort=title')).toEqual([a, b, c])
    expect(await listed('sort=year')).toEqual([c, b, a])
    expect((await get('/sources?sort=size')).status).toBe(400)
  })

  test.each([
    ['no title', { type: 'Book' }],
    ['an unknown type', { title: 'x', type: 'Blog' }],
    ['a problem set without a note', { title: 'x', type: 'Book', checkStatus: 'problem_found' }],
  ])('is refused with %s', async (_label, body) => {
    expect((await post('/sources', body)).status).toBe(400)
  })

  test('counts and lists where a source is used', async () => {
    const source = await makeSource()
    const plant = await makePlant({
      englishName: 'Cited Plant',
      sourceLinks: ['basic', 'overview'].map(section => ({ section, sourceId: source._id })),
    })
    await makeRecord({ plantId: plant._id, sourceId: source._id })

    const usage = (await get(`/sources/${source._id}/usage`)).body
    const row = (await get(`/sources?q=${encodeURIComponent(source.title)}`)).body.data
      .find(item => item.id === String(source._id))

    expect(row.usage).toEqual({ plants: 1, records: 1 })
    expect(usage.plants).toEqual([{ id: String(plant._id), name: expect.any(String), sections: ['basic', 'overview'] }])
    expect(usage.records).toHaveLength(1)
  })

  test('a reported problem blocks the handoff until it is cleared', async () => {
    const plant = await makePlant({ status: 'in_admin_review' })
    const sourceId = plant.sourceLinks[0].sourceId
    const send = () => post(`/plants/${plant._id}/transitions`,
      { action: 'send_to_verifier', checks: [true, true, true, true] })

    expect((await post(`/sources/${sourceId}/report-problem`, { note: 'short' })).status).toBe(400)
    const reported = await post(`/sources/${sourceId}/report-problem`, { note: 'This citation cannot be checked.' })

    expect(reported.body).toMatchObject({ checkStatus: 'problem_found', problemNote: 'This citation cannot be checked.' })
    expect((await send()).body.error.code).toBe('SOURCE_PROBLEM')
    expect((await Plant.findById(plant._id)).completeness).toBeLessThan(100)

    const cleared = await patch(`/sources/${sourceId}`, { checkStatus: 'checked' })
    expect(cleared.body.problemNote).toBeUndefined()
    expect((await send()).status).toBe(200)
  })

  test('deletes only a source that nothing uses', async () => {
    const used = await makePlant()
    const unused = await makeSource()

    const refused = await remove(`/sources/${used.sourceLinks[0].sourceId}`)

    expect(refused.status).toBe(409)
    expect(refused.body.error.code).toBe('SOURCE_IN_USE')
    expect((await remove(`/sources/${unused._id}`)).status).toBe(204)
    expect(await Source.exists({ _id: unused._id })).toBeNull()
  })

  test('keeps a source that a published version cites', async () => {
    const source = await makeSource()
    const release = await Release.create({ version: '1.0.0', changelog: 'x', publishedBy: newId() })
    await ReleaseItem.create({
      releaseId: release._id, itemType: 'source', sourceEntityId: source._id, snapshot: { title: source.title },
    })

    expect((await remove(`/sources/${source._id}`)).body.error.code).toBe('SOURCE_IN_USE')
  })
})

describe('shared warning texts', () => {
  const warning = { title: 'Toxic leaves', body: 'Do not eat.', type: 'toxicity', appliesTo: ['Leaf'], severity: 'high' }

  test('are added and edited', async () => {
    const made = await post('/settings/warnings', warning)

    expect(made.status).toBe(201)
    expect(made.body).toMatchObject({ ...warning, key: 'toxic-leaves' })
    expect((await post('/settings/warnings', warning)).body.key).toBe('toxic-leaves-2')

    const edited = await patch(`/settings/warnings/${made.body.id}`, { body: 'Never eat the leaves.' })
    expect(edited.body).toMatchObject({ key: 'toxic-leaves', body: 'Never eat the leaves.' })
    expect((await get('/settings/warnings')).body.data.map(row => row.id)).toContain(made.body.id)
  })

  test('about toxicity need the plant parts', async () => {
    expect((await post('/settings/warnings', { ...warning, appliesTo: [] })).status).toBe(400)
  })
})
