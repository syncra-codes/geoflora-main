import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { createAuth } from '../src/services/auth.service.js'

const user = { id: '1', displayName: 'Test Admin', role: 'super_admin', isOwner: false }
const signedIn = (token = 't1', minutes = 60) =>
  [200, { accessToken: token, sessionExpiresAt: new Date(Date.now() + minutes * 60_000).toISOString(), user }]
const refused = (status, code, details) => [status, { error: { code, message: code, details } }]

// Each path answers its replies in order; the last one repeats.
function setup(routes, { remembered = false } = {}) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      const path = url.replace('/api/portal/auth/', '')
      calls.push({ path, body: options.body && JSON.parse(options.body), token: options.headers.Authorization })
      const replies = routes[path]
      const reply = replies.length > 1 ? replies.shift() : replies[0]
      if (reply === 'offline') throw new TypeError('offline')
      const [status, body] = reply
      return new Response(body ? JSON.stringify(body) : null, { status })
    },
  })
  const values = new Map(remembered ? [['geoflora:signed-in', '1']] : [])
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
  const timers = []
  const clock = {
    wait: async () => {},
    setTimer: (run, delay) => timers.push({ run, delay }),
    clearTimer: id => { if (id) timers[id - 1].cleared = true },
  }
  const storageListeners = []
  const onStorage = handler => {
    storageListeners.push(handler)
    return () => {
      const index = storageListeners.indexOf(handler)
      if (index >= 0) storageListeners.splice(index, 1)
    }
  }
  const emitStorage = event => storageListeners.forEach(handler => handler(event))
  return { auth: createAuth({ api, storage, onStorage, ...clock }), api, calls, values, timers, emitStorage }
}

test('asks the server nothing for a visitor who never signed in', async () => {
  const { auth, calls } = setup({})
  await auth.restore()

  assert.equal(auth.getState().status, 'signed-out')
  assert.equal(calls.length, 0)
})

test('signing in keeps the profile and remembers that there is a session', async () => {
  const { auth, values, calls } = setup({ login: [signedIn()], me: [[200, { user }]] })
  let changes = 0
  auth.subscribe(() => { changes += 1 })

  assert.deepEqual(await auth.signIn('a@b.test', 'secret'), user)
  assert.equal(auth.getState().status, 'signed-in')
  assert.deepEqual(auth.getState().user, user)
  assert.equal(values.get('geoflora:signed-in'), '1')
  assert.ok(![...values.values()].includes('t1'), 'the token is never stored')
  assert.ok(changes > 0)
  assert.deepEqual(calls[0].body, { email: 'a@b.test', password: 'secret' })
})

test('a failed sign-in throws the reason and changes nothing', async () => {
  const { auth, values } = setup({ login: [refused(401, 'INVALID_CREDENTIALS')] })

  await assert.rejects(auth.signIn('a@b.test', 'no'), { code: 'INVALID_CREDENTIALS' })
  assert.notEqual(auth.getState().status, 'signed-in')
  assert.equal(values.size, 0)
})

test('restores a remembered session, asking only once however often it is called', async () => {
  const { auth, calls } = setup({ refresh: [signedIn()] }, { remembered: true })
  await Promise.all([auth.restore(), auth.restore()])

  assert.equal(auth.getState().status, 'signed-in')
  assert.equal(calls.length, 1)
})

test('tries a refused refresh once more, for two tabs refreshing together', async () => {
  const { auth, calls } = setup({ refresh: [refused(401, 'UNAUTHENTICATED'), signedIn()] }, { remembered: true })
  await auth.restore()

  assert.equal(auth.getState().status, 'signed-in')
  assert.equal(calls.length, 2)
})

test('forgets a session the server no longer accepts', async () => {
  const { auth, values } = setup({ refresh: [refused(401, 'UNAUTHENTICATED')] }, { remembered: true })
  await auth.restore()

  assert.equal(auth.getState().status, 'signed-out')
  assert.equal(values.size, 0)
})

test('keeps the session in mind when the server cannot be reached', async () => {
  const { auth, values } = setup({ refresh: ['offline'] }, { remembered: true })
  await auth.restore()

  assert.equal(auth.getState().status, 'unavailable')
  assert.equal(values.size, 1)
})

test('a slow start-up check does not undo a sign-in made meanwhile', async () => {
  const { auth, values } = setup({ login: [signedIn()], refresh: [refused(401, 'UNAUTHENTICATED')] }, { remembered: true })
  const restoring = auth.restore()
  await auth.signIn('a@b.test', 'secret')
  await restoring

  assert.equal(auth.getState().status, 'signed-in')
  assert.equal(values.size, 1)
})

test('signing out ends the session on both sides', async () => {
  const { auth, api, calls, values, timers } = setup({ login: [signedIn()], logout: [[204]], me: [[200, {}]] })
  await auth.signIn('a@b.test', 'secret')
  await auth.signOut()

  assert.deepEqual([auth.getState().status, auth.getState().ended, auth.getState().user], ['signed-out', 'signed-out', null])
  assert.equal(calls.at(-1).path, 'logout')
  assert.equal(calls.at(-1).token, 'Bearer t1')
  assert.equal(values.size, 0)
  assert.equal(timers[0].cleared, true)
  await api.request('/portal/auth/me')
  assert.equal(calls.at(-1).token, undefined)
})

test('says so when signing out could not reach the server', async () => {
  const { auth } = setup({ login: [signedIn()], logout: ['offline'] })
  await auth.signIn('a@b.test', 'secret')

  await assert.rejects(auth.signOut(), { code: 'UNAVAILABLE' })
  assert.equal(auth.getState().status, 'signed-in')
})

test('a request that can no longer be refreshed expires the session', async () => {
  const { auth, api } = setup({
    login: [signedIn()],
    me: [refused(401, 'UNAUTHENTICATED')],
    refresh: [refused(401, 'UNAUTHENTICATED')],
  })
  await auth.signIn('a@b.test', 'secret')

  await assert.rejects(api.request('/portal/auth/me'), { status: 401 })
  assert.deepEqual([auth.getState().status, auth.getState().ended], ['signed-out', 'expired'])
})

test('a request whose token ran out carries on with a new one', async () => {
  const { auth, api, calls } = setup({
    login: [signedIn('t1')],
    me: [refused(401, 'UNAUTHENTICATED'), [200, { user }]],
    refresh: [signedIn('t2')],
  })
  await auth.signIn('a@b.test', 'secret')

  assert.deepEqual(await api.request('/portal/auth/me'), { user })
  assert.equal(calls.at(-1).token, 'Bearer t2')
})

test('expires when the session time is up', async () => {
  const { auth, timers } = setup({ login: [signedIn('t1', 30)] })
  await auth.signIn('a@b.test', 'secret')

  assert.ok(timers[0].delay > 29 * 60_000 && timers[0].delay <= 30 * 60_000)
  timers[0].run()
  assert.deepEqual([auth.getState().status, auth.getState().ended], ['signed-out', 'expired'])
})

test('replaces a temporary password and signs in', async () => {
  const { auth, calls } = setup({
    login: [refused(403, 'PASSWORD_CHANGE_REQUIRED', { setupToken: 'setup-1' })],
    'setup-password': [signedIn()],
  })
  await auth.setPassword('a@b.test', 'temporary', 'My-own-pass-2')

  assert.deepEqual(calls.at(-1).body, { setupToken: 'setup-1', newPassword: 'My-own-pass-2' })
  assert.equal(auth.getState().status, 'signed-in')
})

test('does not replace a password when the temporary one is wrong', async () => {
  const { auth, calls } = setup({ login: [refused(401, 'INVALID_CREDENTIALS')] })

  await assert.rejects(auth.setPassword('a@b.test', 'wrong', 'My-own-pass-2'), { code: 'INVALID_CREDENTIALS' })
  assert.equal(calls.length, 1)
})

test('keeps the new session after changing the password', async () => {
  const { auth, api, calls } = setup({
    login: [signedIn('t1')],
    'change-password': [signedIn('t2')],
    sessions: [[200, { data: [] }]],
  })

  await auth.signIn('admin@geoflora.test', 'old-password')
  await auth.changePassword('old-password', 'NewPassword-12')
  await api.request('/portal/auth/sessions')

  assert.deepEqual(calls[1].body, { currentPassword: 'old-password', newPassword: 'NewPassword-12' })
  assert.equal(calls[2].token, 'Bearer t2')
})

test('signs out when another tab removes the session flag', async () => {
  const { auth, api, calls, emitStorage } = setup({
    login: [signedIn('t1')],
    sessions: [[200, { data: [] }]],
  })

  await auth.signIn('admin@geoflora.test', 'password-123')
  assert.equal(auth.getState().status, 'signed-in')

  emitStorage({ key: 'other-key', newValue: null })
  assert.equal(auth.getState().status, 'signed-in')

  emitStorage({ key: 'geoflora:signed-in', newValue: null })
  assert.deepEqual(auth.getState(), { status: 'signed-out', user: null, ended: 'signed-out' })

  await api.request('/portal/auth/sessions')
  assert.equal(calls[1].token, undefined)
})
