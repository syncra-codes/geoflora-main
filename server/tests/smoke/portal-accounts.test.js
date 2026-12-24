// Staff accounts, their temporary passwords, and Verifiers' credential requests.
import request from 'supertest'
import { AuditLog, CredentialRequest, Notification, User } from '../../models/index.js'
import { createDelivery } from '../../services/email.service.js'
import { authApp, bearer, createUser, PASSWORD, signIn } from '../setup/auth.js'
import { disconnectDb } from '../setup/db.js'
import { jpeg, pdf, svg } from '../setup/images.js'
import { freshWorkflowDb } from '../setup/workflow.js'

const outbox = []
let mailDown = false
const app = authApp({
  deliverMail: async message => {
    if (mailDown) throw new Error('The mail server did not answer.')
    outbox.push(message)
  },
})
const people = {}
const tokens = {}

beforeAll(async () => {
  await freshWorkflowDb()
  const staff = {
    owner: { role: 'super_admin', isOwner: true, displayName: 'Owner Person' },
    admin: { role: 'super_admin', displayName: 'Admin Person' },
    verifier: { role: 'admin', displayName: 'Vera Verifier', profession: 'Botanist', affiliation: 'Old Lab' },
    other: { role: 'admin', displayName: 'Other Verifier' },
    watcher: { role: 'admin', accessLevel: 'read_only', displayName: 'Read Only Verifier' },
  }
  for (const [name, fields] of Object.entries(staff)) {
    people[name] = await createUser(fields)
    tokens[name] = (await signIn(app, people[name])).token
  }
  await createUser({ role: 'mobile_user', displayName: 'Phone Person' })
})
afterAll(disconnectDb)

const call = (method, path, body, who = 'admin') => {
  const req = request(app)[method](`/api/portal${path}`).set(bearer(tokens[who]))
  return body ? req.send(body) : req
}
const accounts = (method, path = '', body, who) => call(method, `/admin/accounts${path}`, body, who)
const temporaryPassword = () => outbox.at(-1).text.match(/Temporary password: (\S+)/)[1]
const login = (email, password) => request(app).post('/api/portal/auth/login').send({ email, password })

async function invite(email, fields = {}, who = 'admin') {
  const res = await accounts('post', '', { email, displayName: 'New Person', role: 'admin', ...fields }, who)
  return { res, password: temporaryPassword(), id: res.body.id }
}

describe('the account list', () => {
  test('shows Verifiers, never app users or password hashes', async () => {
    const res = await accounts('get')

    expect(res.body.data.map(row => row.displayName).sort())
      .toEqual(['Other Verifier', 'Read Only Verifier', 'Vera Verifier'])
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 3 })
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/)
  })

  test('searches by name or email and filters', async () => {
    const byName = await accounts('get', '?q=vera')
    const byEmail = await accounts('get', `?q=${people.other.email}`)
    const readOnly = await accounts('get', '?accessLevel=read_only&status=active')

    expect(byName.body.meta.total).toBe(1)
    expect(byEmail.body.data[0].displayName).toBe('Other Verifier')
    expect(readOnly.body.data.map(row => row.displayName)).toEqual(['Read Only Verifier'])
  })

  test('shows Admin accounts to the Super Admin only', async () => {
    expect((await accounts('get', '?role=super_admin')).status).toBe(403)
    expect((await accounts('get', `/${people.owner._id}`)).status).toBe(403)
    expect((await accounts('get', '?role=super_admin', null, 'owner')).body.meta.total).toBe(2)
  })
})

describe('creating an account', () => {
  test('emails a temporary password that must be replaced, and keeps it nowhere else', async () => {
    const { res, password, id } = await invite('New.Verifier@geoflora.test')

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      email: 'new.verifier@geoflora.test', role: 'admin', status: 'invited', accessLevel: 'read_write',
      emailStatus: 'sent',
    })
    expect(outbox.at(-1)).toMatchObject({ to: 'new.verifier@geoflora.test' })
    expect(outbox.at(-1).text).toContain('/verification/access/sign-in')
    const kept = JSON.stringify([res.body, await Notification.find().lean(), await AuditLog.find().lean()])
    expect(kept).not.toContain(password)
    expect(await Notification.findOne({ targetId: id })).toMatchObject({ status: 'sent', attempts: 1 })

    const first = await login('new.verifier@geoflora.test', password)
    expect(first.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED')
    const set = await request(app).post('/api/portal/auth/setup-password')
      .send({ setupToken: first.body.error.details.setupToken, newPassword: 'My-own-pass-22' })
    expect(set.body.user.status).toBe('active')
  })

  test('refuses an address already in use, an app role and a missing name', async () => {
    const taken = await accounts('post', '', { email: people.verifier.email, displayName: 'Copy', role: 'admin' })
    const app_ = await accounts('post', '', { email: 'a@geoflora.test', displayName: 'App', role: 'mobile_user' })
    const nameless = await accounts('post', '', { email: 'b@geoflora.test', displayName: ' ', role: 'admin' })

    expect(taken.body.error.code).toBe('EMAIL_IN_USE')
    expect(app_.status).toBe(400)
    expect(nameless.status).toBe(400)
  })

  test('lets only the Super Admin create an Admin', async () => {
    const fields = { email: 'second.admin@geoflora.test', displayName: 'Second', role: 'super_admin' }

    expect((await accounts('post', '', fields)).status).toBe(403)
    expect((await accounts('post', '', fields, 'owner')).status).toBe(201)
    expect(outbox.at(-1).text).toContain('/admin/access/sign-in')
  })

  test('keeps the account when the email cannot be sent, and says so', async () => {
    mailDown = true
    const res = await accounts('post', '', { email: 'down@geoflora.test', displayName: 'Down', role: 'admin' })
    mailDown = false

    expect(res.status).toBe(201)
    expect(res.body.emailStatus).toBe('failed')
    expect(await Notification.findOne({ targetId: res.body.id }))
      .toMatchObject({ status: 'failed', lastError: 'The mail server did not answer.' })
  })

  test('sends nothing from production without a mail server', async () => {
    const deliver = createDelivery({ nodeEnv: 'production', smtp: {} })

    await expect(deliver({ to: 'a@geoflora.test', subject: 's', text: 't' })).rejects.toThrow('Email is not set up')
  })
})

describe('changing an account', () => {
  test('disabling it signs the person out at once, and it can be enabled again', async () => {
    const user = await createUser({ role: 'admin' })
    const { token } = await signIn(app, user)

    const off = await accounts('patch', `/${user._id}`, { status: 'disabled' })

    expect(off.body.status).toBe('disabled')
    expect((await request(app).get('/api/portal/auth/me').set(bearer(token))).status).toBe(401)
    expect((await login(user.email, PASSWORD)).body.error.code).toBe('ACCOUNT_DISABLED')
    expect((await accounts('patch', `/${user._id}`, { status: 'active' })).body.status).toBe('active')
    expect((await login(user.email, PASSWORD)).status).toBe(200)
  })

  test('an account never set up stays invited when enabled again', async () => {
    const { id } = await invite('never@geoflora.test')

    await accounts('patch', `/${id}`, { status: 'disabled' })
    const res = await accounts('patch', `/${id}`, { status: 'active' })

    expect(res.body.status).toBe('invited')
  })

  test('sets the access level and records it', async () => {
    const res = await accounts('patch', `/${people.other._id}`, { accessLevel: 'read_only' })

    expect(res.body.accessLevel).toBe('read_only')
    const detail = await accounts('get', `/${people.other._id}`)
    expect(detail.body.activity.map(entry => entry.action)).toContain('user.access')
    await accounts('patch', `/${people.other._id}`, { accessLevel: 'read_write' })
  })

  test('keeps the guards', async () => {
    const patch = (id, body, who) => accounts('patch', `/${id}`, body, who)

    expect((await patch(people.owner._id, { status: 'disabled' })).status).toBe(403)
    expect((await patch(people.owner._id, { status: 'disabled' }, 'owner')).status).toBe(403)
    expect((await patch(people.admin._id, { accessLevel: 'read_only' })).status).toBe(403)
    expect((await patch(people.verifier._id, { displayName: 'Renamed' })).status).toBe(400)
    expect((await patch('0123456789abcdef01234567', { status: 'disabled' })).status).toBe(404)
  })
})

describe('resetting a password', () => {
  test('ends their sessions and emails a new temporary password', async () => {
    const user = await createUser({ role: 'admin' })
    const { token } = await signIn(app, user)

    const res = await accounts('post', `/${user._id}/reset-password`)

    expect(res.body.emailStatus).toBe('sent')
    expect((await request(app).get('/api/portal/auth/me').set(bearer(token))).status).toBe(401)
    expect((await login(user.email, PASSWORD)).status).toBe(401)
    expect((await login(user.email, temporaryPassword())).body.error.code).toBe('PASSWORD_CHANGE_REQUIRED')
  })

  test('is not for your own account or a disabled one', async () => {
    const user = await createUser({ role: 'admin', status: 'disabled' })

    expect((await accounts('post', `/${people.owner._id}/reset-password`, null, 'owner')).status).toBe(409)
    expect((await accounts('post', `/${user._id}/reset-password`)).status).toBe(409)
  })
})

describe('credential requests', () => {
  const submit = (who, fields = {}, file = pdf, name = 'proof.pdf') => {
    const req = request(app).post('/api/portal/auth/credential-request').set(bearer(tokens[who]))
    const all = { profession: 'Senior botanist', affiliation: 'New Institute', reason: 'I was promoted.', ...fields }
    for (const [key, value] of Object.entries(all)) if (value !== undefined) req.field(key, value)
    return file ? req.attach('evidence', file, name) : req
  }
  const decide = (id, body) => call('post', `/admin/credential-requests/${id}/decide`, body)
  const mine = who => call('get', '/auth/credential-request', null, who)

  test('needs a reason, a change and a real file', async () => {
    expect((await submit('verifier', { reason: ' ' })).status).toBe(400)
    expect((await submit('verifier', { profession: undefined, affiliation: undefined })).status).toBe(400)
    expect((await submit('verifier', {}, null)).status).toBe(400)
    expect((await submit('verifier', {}, svg, 'proof.svg')).status).toBe(400)
    expect((await submit('admin')).status).toBe(403)
    expect((await submit('watcher')).status).toBe(403)
    expect(await CredentialRequest.countDocuments()).toBe(0)
  })

  test('returned with a note, then sent again and approved', async () => {
    const sent = await submit('verifier')

    expect(sent.status).toBe(201)
    expect(sent.body).toMatchObject({ status: 'pending', profession: 'Senior botanist' })
    expect((await submit('verifier')).body.error.code).toBe('REQUEST_PENDING')
    expect(outbox.filter(message => message.subject.includes('to review')).map(message => message.to).sort())
      .toEqual([people.admin.email, people.owner.email].sort())

    const listed = await call('get', '/admin/credential-requests')
    expect(listed.body.data[0]).toMatchObject({
      user: { displayName: 'Vera Verifier' }, current: { profession: 'Botanist', affiliation: 'Old Lab' },
    })
    const evidence = listed.body.data[0].evidenceUrl
    expect((await request(app).get(evidence).set(bearer(tokens.admin))).status).toBe(200)
    expect((await request(app).get(evidence).set(bearer(tokens.other))).status).toBe(404)

    expect((await decide(sent.body.id, { decision: 'return' })).status).toBe(400)
    expect((await decide(sent.body.id, { decision: 'return', note: 'Which institute?' })).body.status).toBe('returned')
    expect((await mine('verifier')).body.request).toMatchObject({ status: 'returned', returnNote: 'Which institute?' })
    expect(outbox.at(-1)).toMatchObject({ to: people.verifier.email })

    const again = await submit('verifier', {}, await jpeg(), 'proof.jpg')
    const approved = await decide(again.body.id, { decision: 'approve' })

    expect(approved.body.status).toBe('approved')
    expect(await User.findById(people.verifier._id))
      .toMatchObject({ profession: 'Senior botanist', affiliation: 'New Institute' })
    expect((await decide(again.body.id, { decision: 'approve' })).status).toBe(409)
    const detail = await accounts('get', `/${people.verifier._id}`)
    expect(detail.body.credentialRequest).toBeNull()
  })

  test('shows a waiting request on the account', async () => {
    const sent = await submit('other', { affiliation: undefined })

    const detail = await accounts('get', `/${people.other._id}`)
    const list = await accounts('get', '?q=other')

    expect(detail.body.credentialRequest.id).toBe(sent.body.id)
    expect(list.body.data[0].credentialPending).toBe(true)
  })
})
