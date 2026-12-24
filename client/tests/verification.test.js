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

test('lists sightings waiting for the Verifier and decides on one', async () => {
  const { verification, calls } = setup({
    data: [{
      id: 's1', reportedPlantName: 'Lagundi', matchedPlant: { id: 'p1', name: 'Lagundi' }, province: { name: 'Bataan' },
      status: 'in_verifier_review', submitter: 'User 0142', dateSeen: '2026-12-01T02:00:00Z',
    }],
    meta: { total: 1 },
  })

  const { rows } = await verification.sightings({ q: ' lag ', page: 1 })
  await verification.decide('sighting', 's1', 'keep_unverified')
  await verification.plantCounts('p1')

  assert.equal(calls[0].url, '/api/portal/verifier/sightings?q=lag&status=in_verifier_review&page=1&limit=10')
  assert.deepEqual(rows, [{ id: 's1', name: 'Lagundi', matched: 'Lagundi', province: 'Bataan', submitter: 'User 0142', seen: 'Dec 1, 2026' }])
  assert.deepEqual(calls[1], { method: 'POST', url: '/api/portal/verifier/sightings/s1/decision', body: { decision: 'keep_unverified' } })
  assert.equal(calls[2].url, '/api/portal/verifier/sightings/counts/p1')
})

test('reads names, records a decision and reads the history', async () => {
  const { verification, calls } = setup({ data: [], meta: { total: 0 } })

  await verification.names({ status: 'open', page: 1 })
  await verification.decideName('n1', { option: 'corrected_spelling', correctedName: ' Lagundi ', reason: ' Typo ', link: '' })
  await verification.history({ q: ' lag ', decision: 'approved', page: 2 })

  assert.equal(calls[0].url, '/api/portal/verifier/names?status=open&page=1&limit=20')
  assert.deepEqual(calls[1], {
    method: 'POST', url: '/api/portal/verifier/names/n1/decision',
    body: { option: 'corrected_spelling', correctedName: 'Lagundi', reason: 'Typo' },
  })
  assert.equal(calls[2].url, '/api/portal/verifier/history?q=lag&decision=approved&page=2&limit=20')
})

test('looks up plants and places without changing them', async () => {
  const { verification, calls } = setup({
    data: [{
      id: 'r1', englishName: 'Five-leaved chaste tree', scientificName: 'Vitex negundo', isToxic: false,
      sourceCount: 2, status: 'published', namedPlace: 'Plaza', municipality: 'Orani',
      plant: { id: 'p1', englishName: 'Lagundi' }, province: { name: 'Bataan' }, sourceLabel: 'Field visit',
    }],
    meta: { total: 1 },
  })

  const plants = await verification.referencePlants({ q: ' lag ', page: 1 })
  const places = await verification.locations({ q: '', page: 1 })

  assert.equal(calls[0].url, '/api/portal/verifier/reference/plants?q=lag&page=1&limit=20')
  assert.equal(calls[1].url, '/api/portal/verifier/reference/locations?page=1&limit=20')
  assert.deepEqual(plants.rows[0], {
    id: 'r1', name: 'Five-leaved chaste tree', scientific: 'Vitex negundo', toxic: false, sources: 2, status: 'Published',
  })
  assert.deepEqual(places.rows[0], {
    id: 'r1', place: 'Plaza, Orani', plant: 'Lagundi', province: 'Bataan', source: 'Field visit', status: 'published',
  })
})
