// The Verifier's names, reference pages, and what changed since the last check.
import request from 'supertest'
import { NameIssue } from '../../models/index.js'
import { authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb } from '../setup/db.js'
import { freshWorkflowDb, makePlant, makeRecord, makeSource, REASON, YES } from '../setup/workflow.js'

const app = authApp()
const tokens = {}

beforeAll(async () => {
  await freshWorkflowDb()
  const staff = {
    admin: { role: 'super_admin', displayName: 'Admin Person' },
    verifier: { role: 'admin', displayName: 'Verifier Person' },
    watcher: { role: 'admin', accessLevel: 'read_only' },
  }
  for (const [name, fields] of Object.entries(staff)) {
    tokens[name] = (await signIn(app, await createUser(fields))).token
  }
})
afterAll(disconnectDb)

const call = (method, path, body, who) => {
  const req = request(app)[method](`/api/portal${path}`).set(bearer(tokens[who]))
  return body ? req.send(body) : req
}
const admin = (method, path, body) => call(method, `/admin${path}`, body, 'admin')
const verifier = (method, path, body, who = 'verifier') => call(method, `/verifier${path}`, body, who)

describe('names', () => {
  const name = (fields = {}) => NameIssue.create(
    { datasetRow: 8, label: 'Pepromia pellucida', question: 'Is the spelling right?', ...fields })
  const decide = (id, body, who) => verifier('post', `/names/${id}/decision`, body, who)
  const keep = { option: 'keep', reason: 'The dataset is right.' }

  test('are listed by dataset row, open ones on their own', async () => {
    await NameIssue.deleteMany({})
    await name({ datasetRow: 31, label: 'Dalandan' })
    await name({ datasetRow: 7, label: 'Oregano' })

    const res = await verifier('get', '/names?status=open')

    expect(res.body.data.map(row => row.label)).toEqual(['Oregano', 'Dalandan'])
  })

  test('need a reason, the right spelling and a web link', async () => {
    const issue = await name()

    expect((await decide(issue._id, { option: 'keep' })).status).toBe(400)
    expect((await decide(issue._id, { option: 'corrected_spelling', reason: 'Typo.' })).status).toBe(400)
    expect((await decide(issue._id, { ...keep, link: 'javascript:alert(1)' })).status).toBe(400)
    expect((await decide(issue._id, keep, 'watcher')).status).toBe(403)
    expect((await decide('0123456789abcdef01234567', keep)).status).toBe(404)
  })

  test('are decided once, show in history, and can be taken back', async () => {
    const issue = await name({ label: 'Takeback name' })

    const res = await decide(issue._id, {
      option: 'corrected_spelling', correctedName: 'Peperomia pellucida', reason: 'Typo.',
      link: 'https://example.org/peperomia',
    })

    expect(res.body).toMatchObject({
      status: 'decided',
      decision: { option: 'corrected_spelling', correctedName: 'Peperomia pellucida', reviewerName: 'Verifier Person' },
    })
    expect((await decide(issue._id, keep)).status).toBe(409)
    const history = await verifier('get', '/history?q=takeback')
    expect(history.body.data[0]).toMatchObject({ type: 'Name', item: 'Takeback name', decision: 'name_decided' })

    const undone = await verifier('post', `/decisions/${res.body.reviewId}/undo`, {})

    expect(undone.body.status).toBe('open')
    expect((await NameIssue.findById(issue._id)).decision).toBeUndefined()
  })

  test('stay open when they cannot be decided yet, and undo goes back to that', async () => {
    const issue = await name()
    const deferred = await decide(issue._id, { option: 'cannot_decide', reason: 'Needs a specimen.' })
    expect(deferred.body.status).toBe('open')

    const res = await decide(issue._id, keep)
    await verifier('post', `/decisions/${res.body.reviewId}/undo`, {})

    expect((await NameIssue.findById(issue._id)).decision.option).toBe('cannot_decide')
  })
})

describe('reference pages', () => {
  test('list plants and show one, with nothing to change it', async () => {
    const plant = await makePlant({ englishName: 'Reference Leaf', tagalogName: 'Reference Leaf', status: 'published' })

    const list = await verifier('get', '/reference/plants?q=reference&status=published')
    const one = await verifier('get', `/reference/plants/${plant._id}`)

    expect(list.body.data).toEqual([expect.objectContaining({ id: String(plant._id), sourceCount: 1 })])
    expect(one.body).toMatchObject({ summary: 'A short summary.', sources: [expect.any(Object)] })
    expect((await verifier('patch', `/reference/plants/${plant._id}`, { summary: 'x' })).status).toBe(404)
  })

  test('list map records by plant or town, without removed ones', async () => {
    const plant = await makePlant({ englishName: 'Mapped Leaf', tagalogName: 'Mapped Leaf' })
    await makeRecord({ plantId: plant._id, municipality: 'Orani' })
    await makeRecord({ plantId: plant._id, municipality: 'Orani', removedAt: new Date() })

    const byName = await verifier('get', '/reference/locations?q=mapped')
    const byTown = await verifier('get', '/reference/locations?q=orani')

    expect(byName.body.meta.total).toBe(1)
    expect(byTown.body.data[0]).toMatchObject({ municipality: 'Orani', plant: { id: String(plant._id) } })
  })

  test('list sources with the last updated first', async () => {
    const ids = []
    for (const title of ['Order one', 'Order two', 'Order three']) ids.push(String((await makeSource({ title }))._id))
    const [first, second, third] = ids
    await admin('patch', `/sources/${second}`, { author: 'Edited last' })

    const list = await verifier('get', '/reference/sources?q=order%20')

    // Neither the order they were added in nor the order they are stored in.
    expect(list.body.data.map(source => source.id)).toEqual([second, third, first])
  })

  test('list sources and where each is cited', async () => {
    const plant = await makePlant({ englishName: 'Cited Leaf', tagalogName: 'Cited Leaf' })
    const [{ sourceId }] = plant.sourceLinks

    const list = await verifier('get', '/reference/sources?limit=100')
    const usage = await verifier('get', `/reference/sources/${sourceId}/usage`)

    expect(list.body.data.map(source => source.id)).toContain(String(sourceId))
    expect(usage.body.plants).toEqual([{ id: String(plant._id), name: 'Cited Leaf', sections: ['basic', 'overview'] }])
  })
})

describe('changed sections', () => {
  test('are those edited since the Verifier last decided', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })
    const entry = () => verifier('get', `/entries/${plant._id}`)
    expect((await entry()).body.changedSections).toEqual([])

    await verifier('post', `/entries/${plant._id}/decision`, { decision: 'request_changes', reason: REASON })
    const edited = await admin('patch', `/plants/${plant._id}`, { habitat: 'Forest edge.', cautions: 'Wash hands.' })
    expect(edited.status).toBe(200)
    await admin('post', `/plants/${plant._id}/transitions`, { action: 'resubmit' })

    expect((await entry()).body.changedSections).toEqual(['overview', 'safety'])

    await verifier('post', `/entries/${plant._id}/decision`, { decision: 'approve', checks: YES })
    expect((await entry()).body.changedSections).toEqual([])
  })

  test('forget a decision that was taken back', async () => {
    const plant = await makePlant({ status: 'in_verifier_review' })

    const res = await verifier('post', `/entries/${plant._id}/decision`, { decision: 'approve', checks: YES })
    await verifier('post', `/decisions/${res.body.reviewId}/undo`, {})

    expect((await verifier('get', `/entries/${plant._id}`)).body.changedSections).toEqual([])
  })
})
