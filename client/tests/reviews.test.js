import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { createReviews } from '../src/services/reviews.service.js'

function setup(reply = { data: [], meta: { total: 0 } }) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      calls.push({ method: options.method, url, body: options.body && JSON.parse(options.body) })
      return new Response(JSON.stringify(reply), { status: 200 })
    },
  })
  return { reviews: createReviews(api, { now: () => new Date('2026-12-24T04:00:00Z') }), calls }
}

const item = (changes = {}) => ({
  type: 'plant', id: 'p1', name: 'Lagundi', scientificName: 'Vitex negundo', toxic: false, stage: 'in_admin_review',
  submittedAt: '2026-12-21T04:00:00Z', since: '2026-12-21T04:00:00Z', ...changes,
})

test('asks for one page of a queue, with only the filters in use', async () => {
  const { reviews, calls } = setup()

  await reviews.queue({ view: 'catalog', sort: 'oldest', page: 1 })
  await reviews.queue({ view: 'gis', q: ' orani ', stage: 'approved', sort: 'newest', page: 2 })

  assert.equal(calls[0].url, '/api/portal/admin/review-queue?view=catalog&sort=oldest&page=1&limit=10')
  assert.equal(calls[1].url,
    '/api/portal/admin/review-queue?view=gis&q=orani&stage=approved&sort=newest&page=2&limit=10')
})

test('turns queue entries into rows, counting the days only while the Admin has them', async () => {
  const { reviews } = setup({
    data: [
      item(),
      item({ id: 'p2', since: '2026-12-23T03:00:00Z' }),
      item({ id: 'p3', since: '2026-12-24T01:00:00Z' }),
      item({ id: 'r1', type: 'record', stage: 'in_verifier_review', submittedAt: undefined, place: 'Orani, Bataan', sourceType: 'GBIF' }),
    ],
    meta: { total: 14 },
  })

  const { rows, total } = await reviews.queue({ view: 'catalog', sort: 'oldest', page: 1 })

  assert.equal(total, 14)
  assert.deepEqual(rows[0], {
    id: 'p1', name: 'Lagundi', scientific: 'Vitex negundo', stage: 'in_admin_review',
    submitted: 'Dec 21, 2026', waiting: '3 days', place: '', sourceType: '',
  })
  assert.deepEqual(rows.slice(1).map(row => row.waiting), ['1 day', 'Today', '—'])
  assert.deepEqual([rows[3].submitted, rows[3].place, rows[3].sourceType], ['—', 'Orani, Bataan', 'GBIF'])
})

test('sends a plant to the Verifier, returns it with notes, and comments on it', async () => {
  const { reviews, calls } = setup({})

  await reviews.sendToVerifier('p1', [true, true, true, true])
  await reviews.returnWithNotes('p1', '  Name the town in the habitat.  ')
  await reviews.comment('p1', ' Looks close. ')

  assert.deepEqual(calls.map(call => [call.method, call.url, call.body]), [
    ['POST', '/api/portal/admin/plants/p1/transitions', { action: 'send_to_verifier', checks: [true, true, true, true] }],
    ['POST', '/api/portal/admin/plants/p1/transitions', { action: 'return_with_notes', reason: 'Name the town in the habitat.' }],
    ['POST', '/api/portal/admin/plants/p1/comments', { body: 'Looks close.' }],
  ])
})
