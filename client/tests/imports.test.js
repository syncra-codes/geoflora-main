import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { createImports } from '../src/services/imports.service.js'

test('stages a file or a fetch, then accepts and rejects chosen rows', async () => {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      const form = options.body instanceof FormData
      calls.push({ method: options.method, url, body: form ? options.body : options.body && JSON.parse(options.body) })
      return new Response(JSON.stringify({ id: 'b1', data: [], meta: { total: 0 } }))
    },
  })
  const imports = createImports(api)

  await imports.upload(new Blob(['plant,latitude,longitude']))
  await imports.fetch(['p1'], ['GBIF'])
  await imports.get('b1')
  await imports.accept('b1', ['r1'])
  await imports.reject('b1', ['r2'])
  await imports.list(2)

  assert.equal(calls[0].url, '/api/portal/admin/imports/excel')
  assert.ok(calls[0].body.get('file'))
  assert.deepEqual(calls[1], { method: 'POST', url: '/api/portal/admin/imports/occurrences', body: { plantIds: ['p1'], sources: ['GBIF'] } })
  assert.equal(calls[2].url, '/api/portal/admin/imports/b1')
  assert.deepEqual(calls[3], { method: 'POST', url: '/api/portal/admin/imports/b1/accept', body: { rowIds: ['r1'] } })
  assert.equal(calls[4].url, '/api/portal/admin/imports/b1/reject')
  assert.equal(calls[5].url, '/api/portal/admin/imports?page=2&limit=10')
})