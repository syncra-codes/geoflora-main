import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiError, createApiClient, errorLines, seg } from '../src/services/api.js'

const json = (status, body) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function client(...replies) {
  const calls = []
  const fetch = async (url, options) => {
    calls.push({ url, ...options })
    const reply = replies.length > 1 ? replies.shift() : replies[0]
    if (reply instanceof Error) throw reply
    return reply.clone()
  }
  return { api: createApiClient({ fetch }), calls }
}

test('sends JSON to the same origin with cookies, and reads the answer', async () => {
  const { api, calls } = client(json(200, { ok: true }))

  assert.deepEqual(await api.request('/portal/auth/login', { method: 'POST', body: { email: 'a@b.test' } }), { ok: true })
  assert.equal(calls[0].url, '/api/portal/auth/login')
  assert.equal(calls[0].credentials, 'include')
  assert.equal(calls[0].headers['Content-Type'], 'application/json')
  assert.equal(calls[0].body, '{"email":"a@b.test"}')
  assert.equal(calls[0].headers.Authorization, undefined)
})

test('adds the access token once there is one', async () => {
  const { api, calls } = client(json(200, {}))
  api.setToken('abc')
  await api.request('/portal/auth/me')

  assert.equal(calls[0].headers.Authorization, 'Bearer abc')
})

test('leaves an upload for the browser to label', async () => {
  const { api, calls } = client(json(200, {}))
  const body = new FormData()
  await api.request('/upload', { method: 'POST', body })

  assert.equal(calls[0].body, body)
  assert.equal(calls[0].headers['Content-Type'], undefined)
})

test('returns nothing for an empty answer', async () => {
  const { api } = client(new Response(null, { status: 204 }))

  assert.equal(await api.request('/portal/auth/logout', { method: 'POST' }), null)
})

test('turns the error envelope into an error', async () => {
  const { api } = client(json(403, { error: { code: 'ACCOUNT_DISABLED', message: 'Disabled.', details: { a: 1 } } }))

  await assert.rejects(api.request('/x'), { status: 403, code: 'ACCOUNT_DISABLED', message: 'Disabled.', details: { a: 1 } })
})

test('calls a server it cannot reach unavailable', async () => {
  await assert.rejects(client(new TypeError('fetch failed')).api.request('/x'), { status: 0, code: 'UNAVAILABLE' })
  // What the dev proxy sends when the API is not running.
  await assert.rejects(client(new Response('proxy error', { status: 502 })).api.request('/x'), { code: 'UNAVAILABLE' })
})

test('refreshes once on 401 and repeats the request', async () => {
  const { api, calls } = client(json(401, { error: { code: 'UNAUTHENTICATED' } }), json(200, { ok: true }))
  api.setToken('old')
  api.onUnauthorized(async () => {
    api.setToken('new')
    return true
  })

  assert.deepEqual(await api.request('/portal/auth/me'), { ok: true })
  assert.equal(calls.length, 2)
  assert.equal(calls[1].headers.Authorization, 'Bearer new')
})

test('gives up when the refresh fails, and never refreshes without a token', async () => {
  const { api, calls } = client(json(401, { error: { code: 'INVALID_CREDENTIALS' } }))
  let refreshes = 0
  api.onUnauthorized(async () => {
    refreshes += 1
    return false
  })

  await assert.rejects(api.request('/portal/auth/login', { method: 'POST', body: {} }), { code: 'INVALID_CREDENTIALS' })
  assert.equal(refreshes, 0)

  api.setToken('old')
  await assert.rejects(api.request('/portal/auth/me'), { status: 401 })
  assert.equal(refreshes, 1)
  assert.equal(calls.length, 2)
})

test('hands back a file as it is', async () => {
  const api = createApiClient({ fetch: async () => new Response('a,b', { status: 200 }) })

  const file = await api.request('/report', { as: 'blob' })

  assert.equal(await file.text(), 'a,b')
})

test('encodes path segments safely', () => {
  assert.equal(seg('a/b?c#d'), 'a%2Fb%3Fc%23d')
  assert.equal(seg(123), '123')
})

test('formats errorLines without duplicating details[0]', () => {
  const single = new ApiError(400, 'VALIDATION_ERROR', 'Invalid input.', [{ field: 'email', message: 'must be valid' }])
  assert.deepEqual(errorLines(single), ['Invalid input.', 'email: must be valid'])

  const same = new ApiError(400, 'BAD', 'must be valid', [{ field: '', message: 'must be valid' }])
  assert.deepEqual(errorLines(same), ['must be valid'])

  const multi = new ApiError(400, 'VALIDATION_ERROR', 'Checks failed.', [
    { field: '', message: 'First issue.' },
    { field: '', message: 'Second issue.' },
  ])
  assert.deepEqual(errorLines(multi), ['Checks failed.', 'First issue.', 'Second issue.'])
})

test('forwards AbortSignal and rethrows AbortError unchanged', async () => {
  const controller = new AbortController()
  let receivedSignal
  const abortError = Object.assign(new Error('Aborted'), { name: 'AbortError' })
  const api = createApiClient({
    fetch: async (_url, options) => {
      receivedSignal = options.signal
      throw abortError
    },
  })

  await assert.rejects(api.request('/search', { signal: controller.signal }), error => error === abortError)
  assert.equal(receivedSignal, controller.signal)
})
