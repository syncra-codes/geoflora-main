import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createAccounts } from '../src/services/accounts.service.js'
import { createApiClient } from '../src/services/api.js'

function setup(reply = { data: [], meta: { total: 0 } }) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      calls.push({ method: options.method, url, body: options.body && JSON.parse(options.body) })
      return new Response(JSON.stringify(reply))
    },
  })
  return { accounts: createAccounts(api), calls }
}

test('lists, creates and changes staff accounts', async () => {
  const { accounts, calls } = setup()

  await accounts.list({ role: 'admin', q: ' ana ', status: '', page: 1 })
  await accounts.create({ email: ' ana@geoflora.test ', displayName: ' Ana Cruz ', role: 'admin', accessLevel: 'read_only' })
  await accounts.change('u1', { status: 'disabled' })
  await accounts.resetPassword('u1')

  assert.equal(calls[0].url, '/api/portal/admin/accounts?role=admin&q=ana&page=1&limit=20')
  assert.deepEqual(calls[1].body, { email: 'ana@geoflora.test', displayName: 'Ana Cruz', role: 'admin', accessLevel: 'read_only' })
  assert.deepEqual(calls[2], { method: 'PATCH', url: '/api/portal/admin/accounts/u1', body: { status: 'disabled' } })
  assert.equal(calls[3].url, '/api/portal/admin/accounts/u1/reset-password')
})

test('decides a credential request and reads the activity log and dashboard', async () => {
  const { accounts, calls } = setup()

  await accounts.decide('q1', 'return', ' The document is unreadable. ')
  await accounts.decide('q1', 'approve')
  await accounts.activity({ dateFrom: '2026-12-01', dateTo: '', targetType: 'user', actorId: 'u1', page: 2 })
  await accounts.dashboard()

  assert.deepEqual(calls[0].body, { decision: 'return', note: 'The document is unreadable.' })
  assert.deepEqual(calls[1].body, { decision: 'approve' })
  assert.equal(calls[2].url, '/api/portal/admin/audit-logs?dateFrom=2026-12-01&targetType=user&actorId=u1&page=2&limit=20')
  assert.equal(calls[3].url, '/api/portal/admin/dashboard')
})

test('encodes account and credential request IDs in paths', async () => {
  const { accounts, calls } = setup()
  await accounts.get('id/1?x=2')
  await accounts.change('id/1?x=2', { status: 'active' })
  await accounts.resetPassword('id/1?x=2')
  await accounts.decide('req/1#a', 'approve')

  assert.equal(calls[0].url, '/api/portal/admin/accounts/id%2F1%3Fx%3D2')
  assert.equal(calls[1].url, '/api/portal/admin/accounts/id%2F1%3Fx%3D2')
  assert.equal(calls[2].url, '/api/portal/admin/accounts/id%2F1%3Fx%3D2/reset-password')
  assert.equal(calls[3].url, '/api/portal/admin/credential-requests/req%2F1%23a/decide')
})