// Applying a Verifier's name decision, for Admins, and matching applied names on import.
import request from 'supertest'
import { AuditLog, NameIssue, Plant, Review } from '../../models/index.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, newId } from '../setup/db.js'
import { xlsx } from '../setup/spreadsheet.js'
import { freshWorkflowDb, makePlant } from '../setup/workflow.js'

const app = authApp()
const tokens = {}
let lagundi
let sambong

const admin = (method, path, body, who = 'admin') => {
  const req = request(app)[method](`/api/portal/admin${path}`).set(bearer(tokens[who]))
  return body ? req.send(body) : req
}
const verifier = (method, path, body) => {
  const req = request(app)[method](`/api/portal/verifier${path}`).set(bearer(tokens.verifier))
  return body ? req.send(body) : req
}

async function makeDecided(label, option, extra = {}) {
  const issue = await NameIssue.create({ label, question: 'Which plant is this?' })
  const res = await verifier('post', `/names/${issue._id}/decision`, {
    option, reason: 'Checked against herbarium sheet.', ...extra,
  })
  expect(res.status).toBe(200)
  // Move past the Verifier's ten-second undo window.
  await Review.updateMany({ targetId: issue._id }, { undoUntil: new Date(0) })
  return issue
}

const HEADER = ['Plant', 'Province', 'Municipality', 'Source type', 'Source', 'Year', 'Confidence', 'Latitude', 'Longitude']
const upload = file => request(app).post('/api/portal/admin/imports/excel')
  .set(bearer(tokens.admin)).attach('file', Buffer.from(file), 'names.xlsx')

beforeAll(async () => {
  await freshWorkflowDb()
  for (const [name, fields] of Object.entries({
    admin: { role: 'super_admin', displayName: 'Admin Person' },
    watcher: { role: 'super_admin', accessLevel: 'read_only' },
    verifier: { role: 'admin', displayName: 'Verifier Person' },
  })) {
    tokens[name] = (await signIn(app, await createUser(fields))).token
  }
  lagundi = await makePlant({ englishName: 'Chaste tree', tagalogName: 'Lagundi', scientificName: 'Vitex negundo' })
  sambong = await makePlant({ englishName: 'Blumea', tagalogName: 'Sambong', scientificName: 'Blumea balsamifera' })
})
afterAll(disconnectDb)
beforeEach(() => NameIssue.deleteMany())

describe('listing decided names for Admins', () => {
  test('lists only decided names and filters by applied status', async () => {
    await NameIssue.create({ label: 'Still open', question: 'Unknown.' })
    const waiting = await makeDecided('Dangla', 'keep')
    const done = await makeDecided('Lagundii', 'corrected_spelling', { correctedName: 'Lagundi' })
    await admin('post', `/names/${done._id}/apply`, { plantId: String(lagundi._id), listAsLocalName: false })

    const all = await admin('get', '/names')
    const pending = await admin('get', '/names?applied=false')
    const applied = await admin('get', '/names?applied=true')

    expect(all.status).toBe(200)
    expect(all.body.data.map(row => row.label).sort()).toEqual(['Dangla', 'Lagundii'])
    expect(pending.body.data.map(row => row.id)).toEqual([String(waiting._id)])
    expect(applied.body.data[0]).toMatchObject({
      id: String(done._id),
      applied: { plantId: String(lagundi._id), plantName: 'Lagundi', byName: 'Admin Person' },
    })
  })

  test('is closed to Verifiers and unauthenticated callers', async () => {
    expect((await verifier('get', '/../../admin/names')).status).not.toBe(200)
    expect((await request(app).get('/api/portal/admin/names').set(bearer(tokens.verifier))).status).toBe(403)
    expect((await request(app).get('/api/portal/admin/names')).status).toBe(401)
  })
})

describe('applying a name decision', () => {
  test('remembers "keep" and optionally lists it as a local name, returning an approved plant to draft', async () => {
    const plant = await makePlant({ englishName: 'Keep herb', tagalogName: 'Keep herb', status: 'published' })
    const issue = await makeDecided('Limo-limo', 'keep')

    const res = await admin('post', `/names/${issue._id}/apply`, { plantId: String(plant._id), listAsLocalName: true })

    expect(res.status).toBe(200)
    expect(res.body.applied).toMatchObject({ plantId: String(plant._id), plantName: 'Keep herb', byName: 'Admin Person' })
    const saved = await Plant.findById(plant._id)
    expect(saved.status).toBe('draft')
    expect(saved.localNames).toContain('Limo-limo')
    expect(await AuditLog.countDocuments({ action: 'nameIssue.apply', targetId: issue._id })).toBe(1)

    const seen = await verifier('get', '/names?status=decided')
    expect(seen.body.data.find(row => row.id === String(issue._id)).applied).toMatchObject({
      plantId: String(plant._id), plantName: 'Keep herb',
    })
    await plant.deleteOne()
  })

  test('remembers "different_species" with or without listing it publicly', async () => {
    const issue = await makeDecided('Local mint', 'different_species', { correctedName: 'Sambong' })

    const first = await admin('post', `/names/${issue._id}/apply`, { plantId: String(sambong._id), listAsLocalName: false })
    expect(first.status).toBe(200)
    expect((await Plant.findById(sambong._id)).localNames).not.toContain('Local mint')

    const second = await admin('post', `/names/${issue._id}/apply`, { plantId: String(sambong._id), listAsLocalName: true })
    expect(second.status).toBe(200)
    expect((await Plant.findById(sambong._id)).localNames).toContain('Local mint')
    await Plant.updateOne({ _id: sambong._id }, { $pull: { localNames: 'Local mint' } })
  })

  test('remembers "corrected_spelling" but refuses to list a misspelling publicly', async () => {
    const issue = await makeDecided('Lagundee', 'corrected_spelling', { correctedName: 'Lagundi' })

    const refused = await admin('post', `/names/${issue._id}/apply`, { plantId: String(lagundi._id), listAsLocalName: true })
    expect(refused.status).toBe(400)

    const ok = await admin('post', `/names/${issue._id}/apply`, { plantId: String(lagundi._id), listAsLocalName: false })
    expect(ok.status).toBe(200)
    expect((await Plant.findById(lagundi._id)).localNames).not.toContain('Lagundee')
  })

  test('can be applied again to a different catalog entry', async () => {
    const issue = await makeDecided('Reassigned', 'keep')

    await admin('post', `/names/${issue._id}/apply`, { plantId: String(lagundi._id), listAsLocalName: false })
    const moved = await admin('post', `/names/${issue._id}/apply`, { plantId: String(sambong._id), listAsLocalName: false })

    expect(moved.status).toBe(200)
    expect(moved.body.applied.plantId).toBe(String(sambong._id))
  })

  test('refuses open names, undo window, locked plants, missing plants, and unauthorized roles', async () => {
    const open = await NameIssue.create({ label: 'Open name', question: 'Still waiting.' })
    expect((await admin('post', `/names/${open._id}/apply`, { plantId: String(lagundi._id) })).status).toBe(409)

    const fresh = await NameIssue.create({ label: 'Just decided', question: 'Undo active.' })
    await verifier('post', `/names/${fresh._id}/decision`, { option: 'keep', reason: 'Just now.' })
    expect((await admin('post', `/names/${fresh._id}/apply`, { plantId: String(lagundi._id) })).status).toBe(409)

    const lockedPlant = await makePlant({ englishName: 'Locked', tagalogName: 'Locked', status: 'in_verifier_review' })
    const issue = await makeDecided('Locked label', 'keep')
    expect((await admin('post', `/names/${issue._id}/apply`, {
      plantId: String(lockedPlant._id), listAsLocalName: true,
    })).status).toBe(409)
    await lockedPlant.deleteOne()

    expect((await admin('post', `/names/${issue._id}/apply`, { plantId: String(newId()) })).status).toBe(400)
    expect((await admin('post', `/names/${issue._id}/apply`, { plantId: String(lagundi._id) }, 'watcher')).status).toBe(403)
    expect((await request(app).post(`/api/portal/admin/names/${issue._id}/apply`)
      .set(bearer(tokens.verifier)).send({ plantId: String(lagundi._id) })).status).toBe(403)
  })

  test('matches an applied name on later spreadsheet imports without raising a new question', async () => {
    const issue = await makeDecided('Lagundiii', 'corrected_spelling', { correctedName: 'Lagundi' })
    await admin('post', `/names/${issue._id}/apply`, { plantId: String(lagundi._id), listAsLocalName: false })

    const file = xlsx([HEADER, ['lagundiii', 'West Square', 'Balanga', 'Book', 'Guide', 2024, 'high', 14.5, 120.5]])
    const res = await upload(file)

    expect(res.status).toBe(201)
    expect(res.body.rows[0]).toMatchObject({ flag: 'ready', plant: { id: String(lagundi._id) } })
    expect(await NameIssue.countDocuments({ label: /lagundiii/i })).toBe(1)
  })
})
