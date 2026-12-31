import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { createNames } from '../src/services/names.service.js'

function setup(reply = { data: [], meta: { total: 0 } }) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      calls.push({ method: options.method, url, body: options.body && JSON.parse(options.body) })
      return new Response(JSON.stringify(reply), { status: 200 })
    },
  })
  return { names: createNames(api), calls }
}

test('lists decided names with optional applied filter', async () => {
  const { names, calls } = setup()

  await names.list({ applied: false, page: 2 })
  await names.list({ page: 1 })

  assert.equal(calls[0].url, '/api/portal/admin/names?applied=false&page=2&limit=20')
  assert.equal(calls[1].url, '/api/portal/admin/names?page=1&limit=20')
})

test('applies a name decision to a catalog entry', async () => {
  const { names, calls } = setup({})

  await names.apply('n1', { plantId: 'p1', listAsLocalName: true })

  assert.deepEqual(calls[0], {
    method: 'POST',
    url: '/api/portal/admin/names/n1/apply',
    body: { plantId: 'p1', listAsLocalName: true },
  })
})
