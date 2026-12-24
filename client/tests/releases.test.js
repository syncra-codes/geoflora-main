import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { createReleases } from '../src/services/releases.service.js'

function setup(reply) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      calls.push({ method: options.method, url, body: options.body && JSON.parse(options.body) })
      return new Response(JSON.stringify(reply))
    },
  })
  return { releases: createReleases(api), calls }
}

test('publishes only the chosen changes and rolls back with a reason', async () => {
  const { releases, calls } = setup({ data: [], meta: { total: 0 } })

  await releases.pending()
  await releases.publish({
    version: ' 1.1.0 ', changelog: ' First plants. ',
    changes: [{ type: 'plant', id: 'p1', name: 'Lagundi', change: 'new' }],
  })
  await releases.rollback('1.0.0', ' The last one was wrong. ')
  await releases.history(2)

  assert.equal(calls[0].url, '/api/portal/admin/releases/pending')
  assert.deepEqual(calls[1].body, { version: '1.1.0', changelog: 'First plants.', items: [{ type: 'plant', id: 'p1' }] })
  assert.deepEqual(calls[2], { method: 'POST', url: '/api/portal/admin/releases/1.0.0/rollback', body: { reason: 'The last one was wrong.' } })
  assert.equal(calls[3].url, '/api/portal/admin/releases?page=2&limit=20')
})