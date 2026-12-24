import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { createVerification } from '../src/services/verification.service.js'

function setup(reply = { data: [], meta: { total: 0 } }) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      calls.push({ method: options.method, url, body: options.body && JSON.parse(options.body) })
      return new Response(JSON.stringify(reply), { status: 200 })
    },
  })
  const now = () => new Date('2026-12-24T00:00:00Z')
  return { verification: createVerification(api, { now }), calls }
}

test('lists a queue with its filters and says how long each item has waited', async () => {
  const { verification, calls } = setup({
    data: [{
      type: 'plant', id: 'p1', name: 'Lagundi', scientificName: 'Vitex negundo', toxic: false,
      stage: 'in_verifier_review', submittedAt: '2026-12-20T02:00:00Z', since: '2026-12-21T02:00:00Z',
    }],
    meta: { total: 1 },
  })

  const { rows, total } = await verification.queue({ view: 'catalog', q: ' lag ', toxic: true, sort: 'oldest', page: 1 })

  assert.equal(calls[0].url, '/api/portal/verifier/queue?view=catalog&q=lag&toxic=true&sort=oldest&page=1&limit=20')
  assert.deepEqual(rows, [{
    type: 'plant', id: 'p1', name: 'Lagundi', scientific: 'Vitex negundo', toxic: false, place: '', sourceType: '',
    submitted: 'Dec 20, 2026', waiting: '2 days',
  }])
  assert.equal(total, 1)
})

test('filters map records by where they came from', async () => {
  const { verification, calls } = setup()

  await verification.queue({ view: 'gis', sourceType: 'GBIF', sort: 'plant', page: 2 })

  assert.equal(calls[0].url, '/api/portal/verifier/queue?view=gis&sourceType=GBIF&sort=plant&page=2&limit=20')
})

test('reads an entry with its sources and what changed', async () => {
  const { verification, calls } = setup({
    id: 'p1', status: 'in_verifier_review', englishName: 'Chaste tree', tagalogName: 'Lagundi', isToxic: false,
    sources: [{ id: 's1', title: 'Field guide', year: 2019, type: 'Book', checkStatus: 'unchecked' }],
    sourceLinks: [{ section: 'basic', sourceId: 's1', locator: 'p. 4' }],
    changedSections: ['overview'], reviews: [], comments: [], imageUrl: '/api/media/f1',
  })

  const entry = await verification.entry('p1')

  assert.equal(calls[0].url, '/api/portal/verifier/entries/p1')
  assert.equal(entry.name, 'Lagundi')
  assert.equal(entry.draft.english, 'Chaste tree')
  assert.deepEqual(entry.draft.evidence, { basic: { s1: 'p. 4' } })
  assert.equal(entry.sources[0].title, 'Field guide')
  assert.deepEqual(entry.changed, ['overview'])
})

test('sends each decision to the right kind of item, and takes one back', async () => {
  const { verification, calls } = setup({})

  await verification.decide('entry', 'p1', 'approve', { checks: [true, true, true, true] })
  await verification.decide('record', 'r1', 'flag', { reason: ' The point is in the sea. ' })
  await verification.undo('v1')
  await verification.comment('record', 'r1', ' Checked against the dataset. ')

  assert.deepEqual(calls, [
    { method: 'POST', url: '/api/portal/verifier/entries/p1/decision', body: { decision: 'approve', checks: [true, true, true, true] } },
    { method: 'POST', url: '/api/portal/verifier/records/r1/decision', body: { decision: 'flag', reason: 'The point is in the sea.' } },
    { method: 'POST', url: '/api/portal/verifier/decisions/v1/undo', body: undefined },
    { method: 'POST', url: '/api/portal/verifier/records/r1/comments', body: { body: 'Checked against the dataset.' } },
  ])
})
