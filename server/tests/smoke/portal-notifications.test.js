// Review emails, the delivery log and sending a failed one again.
import request from 'supertest'
import { Notification, Plant } from '../../models/index.js'
import { createMailer } from '../../services/email.service.js'
import { authApp, bearer, createUser, settings, signIn } from '../setup/auth.js'
import { disconnectDb } from '../setup/db.js'
import { freshWorkflowDb, makePlant, makeRecord, REASON, YES } from '../setup/workflow.js'

const outbox = []
let mailDown = false
const deliverMail = async message => {
  if (mailDown) throw new Error('The mail server did not answer.')
  outbox.push(message)
}
const app = authApp({ deliverMail })
const mail = createMailer({ ...settings, deliverMail })
const people = {}
const tokens = {}
// Past the ten seconds in which a Verifier can take a decision back.
const later = () => new Date(Date.now() + 20_000)

beforeAll(async () => {
  await freshWorkflowDb()
  const staff = {
    admin: { role: 'super_admin', displayName: 'Admin Person' },
    otherAdmin: { role: 'super_admin', displayName: 'Other Admin' },
    watcher: { role: 'super_admin', accessLevel: 'read_only' },
    verifier: { role: 'admin', displayName: 'Verifier Person' },
    second: { role: 'admin' },
    reader: { role: 'admin', accessLevel: 'read_only' },
  }
  for (const [name, fields] of Object.entries(staff)) {
    people[name] = await createUser(fields)
    tokens[name] = (await signIn(app, people[name])).token
  }
  await createUser({ role: 'admin', status: 'disabled' })
})
afterAll(disconnectDb)

beforeEach(async () => {
  await Notification.deleteMany({})
  outbox.length = 0
  mailDown = false
})

const call = (method, path, body, who = 'admin') => {
  const req = request(app)[method](`/api/portal${path}`).set(bearer(tokens[who]))
  return body ? req.send(body) : req
}
const step = (type, id, body) => call('post', `/admin/${type}s/${id}/transitions`, body)
const decide = (path, body) => call('post', `/verifier/${path}/decision`, body, 'verifier')
const send = id => step('plant', id, { action: 'send_to_verifier', checks: YES })
const waitingPlant = (name, fields = {}) =>
  makePlant({ englishName: name, tagalogName: name, status: 'in_admin_review', ...fields })
const recipients = () => outbox.map(message => message.to).sort()

describe('handing an item to the Verifiers', () => {
  test('emails each Verifier who can act on it', async () => {
    const plant = await waitingPlant('Lagundi')

    await send(plant._id)

    expect(recipients()).toEqual([people.second.email, people.verifier.email].sort())
    expect(outbox[0].subject).toBe('Waiting for your review: Lagundi')
    expect(outbox[0].text).toContain('Admin Person sent the catalog entry “Lagundi”')
    expect(outbox[0].text).toContain('/verification')
  })

  test('does the same for a map record, naming the plant and place', async () => {
    const plant = await makePlant({ englishName: 'Sambong', tagalogName: 'Sambong' })
    const record = await makeRecord({ plantId: plant._id, status: 'in_admin_review' })

    await step('record', record._id, { action: 'send_to_verifier', checks: YES })

    expect(outbox[0].subject).toBe('Waiting for your review: Sambong in West Square')
  })

  test('saves the step even when no email can be sent', async () => {
    const plant = await waitingPlant('Unsent')
    mailDown = true

    const res = await send(plant._id)

    expect(res.status).toBe(200)
    expect((await Plant.findById(plant._id)).status).toBe('in_verifier_review')
    expect(await Notification.countDocuments({ status: 'failed' })).toBe(2)
  })
})

describe('an item the Verifier returns', () => {
  async function returned(name) {
    const plant = await waitingPlant(name)
    await send(plant._id)
    outbox.length = 0
    const res = await decide(`entries/${plant._id}`, { decision: 'request_changes', reason: REASON })
    return { plant, res }
  }

  test('emails the Admin who sent it, once it can no longer be undone', async () => {
    await returned('Returned Herb')

    await mail.sendDue()
    expect(outbox).toEqual([])
    await mail.sendDue(later())
    await mail.sendDue(later())

    expect(recipients()).toEqual([people.admin.email])
    expect(outbox[0].subject).toBe('Changes requested: Returned Herb')
    expect(outbox[0].text).toContain(REASON)
  })

  test('is sent by the running server once due', async () => {
    await Notification.create({
      type: 'review_returned', recipientEmail: 'due@geoflora.test', subject: 'Due', text: 'Body.', sendAfter: new Date(),
    })

    const timer = mail.startSending(50)
    await new Promise(done => setTimeout(done, 300))
    clearInterval(timer)

    expect(recipients()).toEqual(['due@geoflora.test'])
  })

  test('sends nothing if the decision is taken back', async () => {
    const { res } = await returned('Undone Herb')

    await call('post', `/verifier/decisions/${res.body.reviewId}/undo`, {}, 'verifier')
    await mail.sendDue(later())

    expect(outbox).toEqual([])
  })
})

describe('the delivery log', () => {
  const list = (query = '', who) => call('get', `/admin/notifications${query}`, null, who)
  const retry = (id, who) => call('post', `/admin/notifications/${id}/retry`, {}, who)

  test('lists what was sent, without its text', async () => {
    const plant = await waitingPlant('Listed')
    await send(plant._id)

    const res = await list(`?targetId=${plant._id}&status=sent`)

    expect(res.body.meta.total).toBe(2)
    expect(res.body.data[0]).toMatchObject({
      type: 'review_waiting', status: 'sent', attempts: 1, targetType: 'plant', canRetry: false,
    })
    expect(res.body.data[0].text).toBeUndefined()
  })

  test('sends a failed email again, without repeating the step', async () => {
    const plant = await waitingPlant('Retried')
    mailDown = true
    await send(plant._id)
    mailDown = false
    const [entry] = (await list('?status=failed')).body.data
    expect(entry).toMatchObject({ canRetry: true, lastError: 'The mail server did not answer.' })

    const res = await retry(entry.id)

    expect(res.body).toMatchObject({ status: 'sent', attempts: 2 })
    expect(res.body.lastError).toBeUndefined()
    expect(outbox).toHaveLength(1)
    expect((await retry(entry.id)).status).toBe(409)
    expect((await Plant.findById(plant._id)).status).toBe('in_verifier_review')
  })

  test('cannot resend a temporary password, because it was never kept', async () => {
    mailDown = true
    await call('post', '/admin/accounts', { email: 'new@geoflora.test', displayName: 'New', role: 'admin' })
    mailDown = false
    const [entry] = (await list('?status=failed')).body.data

    expect(entry.canRetry).toBe(false)
    expect((await retry(entry.id)).body.error.code).toBe('NOT_RETRYABLE')
    expect(await Notification.findOne().select('+text').lean()).not.toHaveProperty('text')
  })

  test('is for Admins, and only one who can make changes may resend', async () => {
    expect((await list('', 'verifier')).status).toBe(403)
    expect((await list('', 'watcher')).status).toBe(200)
    expect((await retry('0123456789abcdef01234567', 'watcher')).status).toBe(403)
    expect((await retry('0123456789abcdef01234567')).status).toBe(404)
  })

  test('limits how often emails are resent', async () => {
    const statuses = []
    for (let i = 0; i < 11; i += 1) statuses.push((await retry('0123456789abcdef01234567', 'otherAdmin')).status)

    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(404))
    expect(statuses[10]).toBe(429)
  })
})
