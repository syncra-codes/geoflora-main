import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { createTriage } from '../src/services/triage.service.js'
import { createNotifications } from '../src/services/notifications.service.js'

function setup(create, reply = { data: [], meta: { total: 0 } }) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      calls.push({ method: options.method, url, body: options.body && JSON.parse(options.body) })
      return new Response(JSON.stringify(reply), { status: 200 })
    },
  })
  return { service: create(api), calls }
}

test('lists a page of sightings by status and name', async () => {
  const { service, calls } = setup(createTriage, {
    data: [{
      id: 's1', reportedPlantName: 'Lagundi', matchedPlant: null, province: { name: 'Bataan' },
      status: 'submitted', submitter: 'User 0142', createdAt: '2026-12-09T23:00:00Z',
    }],
    meta: { total: 12 },
  })

  const { rows, total } = await service.list({ q: ' lag ', status: 'submitted', page: 2 })

  assert.equal(calls[0].url, '/api/portal/admin/sightings?q=lag&status=submitted&page=2&limit=10')
  assert.deepEqual(rows, [{
    id: 's1', name: 'Lagundi', matched: '', province: 'Bataan', status: 'submitted', submitter: 'User 0142',
    sent: 'Dec 10, 2026',
  }])
  assert.equal(total, 12)
})

test('matches a sighting to a plant and takes each triage step', async () => {
  const { service, calls } = setup(createTriage, {})

  await service.match('s1', 'p1')
  await service.send('s1', [true, true, true, true])
  await service.returnWithNotes('s1', ' The photo is blurred. ')
  await service.reject('s1', ' This is not a plant at all. ')
  await service.comment('s1', ' Looks familiar. ')

  assert.deepEqual(calls, [
    { method: 'PATCH', url: '/api/portal/admin/sightings/s1', body: { matchedPlantId: 'p1' } },
    { method: 'POST', url: '/api/portal/admin/sightings/s1/triage', body: { decision: 'approve', checks: [true, true, true, true] } },
    { method: 'POST', url: '/api/portal/admin/sightings/s1/triage', body: { decision: 'return', note: 'The photo is blurred.' } },
    { method: 'POST', url: '/api/portal/admin/sightings/s1/triage', body: { decision: 'reject', note: 'This is not a plant at all.' } },
    { method: 'POST', url: '/api/portal/admin/sightings/s1/comments', body: { body: 'Looks familiar.' } },
  ])
})

test('offers the plants a sighting can be matched to', async () => {
  const { service, calls } = setup(createTriage, {
    data: [{ id: 'p1', englishName: 'Five-leaved chaste tree', tagalogName: 'Lagundi', scientificName: 'Vitex negundo' }],
    meta: { total: 1 },
  })

  const plants = await service.plants()

  assert.equal(calls[0].url, '/api/portal/admin/gis/plants?limit=100')
  assert.deepEqual(plants, [{ id: 'p1', name: 'Lagundi (Vitex negundo)' }])
})

test('lists the delivery log and sends a failed email again', async () => {
  const { service, calls } = setup(createNotifications, {
    data: [{
      id: 'n1', subject: 'Waiting for your review: Lagundi', recipientEmail: 'v@geoflora.test', status: 'failed',
      attempts: 1, lastError: 'No mail server', canRetry: true, createdAt: '2026-12-09T23:00:00Z',
    }],
    meta: { total: 1 },
  })

  const { rows, total } = await service.list({ status: 'failed', targetId: 't1', page: 1 })
  await service.retry('n1')

  assert.equal(calls[0].url, '/api/portal/admin/notifications?status=failed&targetId=t1&page=1&limit=10')
  assert.equal(calls[1].url, '/api/portal/admin/notifications/n1/retry')
  assert.equal(calls[1].method, 'POST')
  assert.equal(rows[0].recipient, 'v@geoflora.test')
  assert.equal(rows[0].canRetry, true)
  assert.equal(total, 1)
})
