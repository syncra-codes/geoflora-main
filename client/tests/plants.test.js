import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalogReadiness } from '../../server/services/readiness.js'
import { createApiClient } from '../src/services/api.js'
import { blankDraft, createPlants, decisionLabel, readiness, toBody, toDraft } from '../src/services/plants.service.js'

const stored = (changes = {}) => ({
  id: 'p1', slug: 'lagundi', englishName: 'Five-leaved chaste tree', tagalogName: 'Lagundi', scientificName: 'Vitex negundo',
  localNames: ['Dangla', 'Limo-limo'], partsUsed: ['Leaf'], summary: 'A short summary.', cultivation: { water: 'Often.' },
  isToxic: false, toxicParts: [], status: 'draft', completeness: 60, sourceCount: 1, sources: [], reviews: [], comments: [],
  sourceLinks: [{ section: 'basic', sourceId: 's1', locator: 'p. 4' }, { section: 'overview', sourceId: 's1' }],
  ...changes,
})

function setup(reply = stored(), status = 200) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      const upload = options.body instanceof FormData
      const body = upload ? Object.fromEntries(options.body) : options.body && JSON.parse(options.body)
      calls.push({ method: options.method, url, body })
      return new Response(JSON.stringify(reply), { status })
    },
  })
  return { plants: createPlants(api), calls }
}

test('asks for one page of plants, with only the filters in use', async () => {
  const { plants, calls } = setup({ data: [], meta: { total: 0 } })

  await plants.list({ sort: 'recent', page: 1 })
  await plants.list({ q: ' lagundi ', status: 'changes_requested', toxic: 'false', completeness: 'incomplete', hasSources: 'true', sort: '-name', page: 2 })

  assert.equal(calls[0].url, '/api/portal/admin/plants?sort=recent&page=1&limit=10')
  assert.equal(calls[1].url, '/api/portal/admin/plants?q=lagundi&status=changes_requested&toxic=false' +
    '&completeness=incomplete&hasSources=true&sort=-name&page=2&limit=10')
})

test('turns a plant into a table row', async () => {
  const { plants } = setup({
    data: [stored({ status: 'in_verifier_review' }), stored({ id: 'p2', englishName: undefined, tagalogName: 'Sambong', isToxic: null })],
    meta: { total: 12 },
  })

  const { rows, total } = await plants.list({ sort: 'recent', page: 1 })

  assert.equal(total, 12)
  assert.deepEqual(rows[0], {
    id: 'p1', name: 'Five-leaved chaste tree', scientific: 'Vitex negundo', toxic: 'Not toxic',
    completeness: 60, sources: 1, status: 'Awaiting verifier',
  })
  assert.deepEqual([rows[1].name, rows[1].toxic], ['Sambong', 'Toxicity not set'])
})

test('fills the editor from a stored plant', async () => {
  const { plants, calls } = setup(stored({
    imageUrl: '/api/media/f1',
    sources: [{ id: 's1', title: 'Field guide', year: 2020, type: 'Book', geographicOnly: false, checkStatus: 'problem_found' }],
  }))

  const plant = await plants.get('p1')

  assert.equal(calls[0].url, '/api/portal/admin/plants/p1')
  assert.equal(plant.draft.tagalog, 'Lagundi')
  assert.equal(plant.draft.localNames, 'Dangla, Limo-limo')
  assert.equal(plant.draft.water, 'Often.')
  assert.equal(plant.draft.toxic, false)
  assert.deepEqual(plant.draft.evidence, { basic: { s1: 'p. 4' }, overview: { s1: '' } })
  assert.deepEqual([plant.status, plant.imageUrl], ['draft', '/api/media/f1'])
  assert.deepEqual(plant.sources, [
    { id: 's1', title: 'Field guide', year: '2020', type: 'Book', blocked: 'Problem found' },
  ])
})

test('writes the editor back in the shape the server takes', () => {
  const body = toBody(toDraft(stored({ scientificSynonyms: ['Vitex paniculata', 'Vitex trifolia'] })))

  assert.deepEqual(body.localNames, ['Dangla', 'Limo-limo'])
  assert.deepEqual(body.scientificSynonyms, ['Vitex paniculata', 'Vitex trifolia'])
  assert.equal(body.cultivation.water, 'Often.')
  assert.equal(body.cultivation.light, '')
  assert.equal(body.isToxic, false)
  assert.deepEqual(body.sourceLinks, [
    { section: 'basic', sourceId: 's1', locator: 'p. 4' }, { section: 'overview', sourceId: 's1' },
  ])
})

test('drops the preparation notes of a toxic plant, which the server refuses', () => {
  const draft = { ...blankDraft(), english: 'Oleander', preparationNotes: 'Boil it.' }

  assert.equal(toBody(draft).preparationNotes, 'Boil it.')
  assert.equal(toBody({ ...draft, toxic: true }).preparationNotes, '')
})

test('checks what is missing the way the server does', () => {
  const usable = { id: 's1', title: 'Field guide' }
  const serverSources = [{ _id: 's1' }, { _id: 's2', geographicOnly: true }]
  const sources = [usable, { id: 's2', blocked: 'GIS only' }]
  const full = {
    ...blankDraft(), english: 'Oleander', tagalog: 'Adelfa', scientific: 'Nerium oleander', plantParts: ['Leaf'],
    summary: 'A shrub.', description: 'A shrub.', habitat: 'Gardens.', toxic: true, toxicParts: ['Leaf'],
    warning: 'Do not eat.', evidence: { basic: { s1: '' }, overview: { s1: '' }, safety: { s1: '' } },
  }
  const drafts = [
    blankDraft(),
    full,
    { ...full, toxic: false, evidence: { basic: { s2: '' }, overview: { s1: '' } } },
    { ...full, toxicParts: [], warning: '', evidence: { safety: { s2: '' } } },
  ]

  for (const draft of drafts) {
    const server = catalogReadiness(toBody(draft), serverSources).checks
    assert.deepEqual(readiness(draft, sources).map(([done, , , field]) => [field, done]),
      server.map(check => [check.field, check.passed]))
  }
})

test('names the steps in an entry history, telling the Admin hand-off from the Verifier approval', () => {
  const name = (decision, reviewerRole) => decisionLabel({ decision, reviewerRole })

  assert.equal(name('approved', 'super_admin'), 'Sent to the Verifier')
  assert.equal(name('approved', 'admin'), 'Approved')
  assert.equal(name('changes_requested', 'super_admin'), 'Changes requested')
  assert.equal(name('something_new', 'admin'), 'something_new')
})

test('saves a new plant, edits it, and sends it for review', async () => {
  const { plants, calls } = setup()
  const draft = { ...blankDraft(), english: 'Sambong' }

  await plants.create(draft)
  await plants.update('p1', draft)
  await plants.submit('p1', 'draft')
  await plants.submit('p1', 'changes_requested')

  assert.deepEqual(calls.slice(0, 2).map(call => [call.method, call.url, call.body.englishName]), [
    ['POST', '/api/portal/admin/plants', 'Sambong'],
    ['PATCH', '/api/portal/admin/plants/p1', 'Sambong'],
  ])
  assert.deepEqual(calls.slice(2).map(call => [call.url, call.body]), [
    ['/api/portal/admin/plants/p1/transitions', { action: 'submit' }],
    ['/api/portal/admin/plants/p1/transitions', { action: 'resubmit' }],
  ])
})

test('uploads a picture with its credit', async () => {
  const { plants, calls } = setup()

  await plants.uploadImage('p1', new Blob(['x'], { type: 'image/png' }), { imageCredit: 'R. Santos', imageLicense: 'CC BY' })
  await plants.removeImage('p1')
  await plants.comment('p1', ' Note for review. ')

  assert.equal(calls[0].url, '/api/portal/admin/plants/p1/image')
  assert.deepEqual([calls[0].body.imageCredit, calls[0].body.imageLicense], ['R. Santos', 'CC BY'])
  assert.equal(calls[0].body.image.size, 1)
  assert.deepEqual([calls[1].method, calls[1].url], ['DELETE', '/api/portal/admin/plants/p1/image'])
  assert.deepEqual(calls[2], { method: 'POST', url: '/api/portal/admin/plants/p1/comments', body: { body: 'Note for review.' } })
})

test('looks for plants that already use a name, only when there is a name', async () => {
  const { plants, calls } = setup({ data: [stored()] })

  assert.deepEqual(await plants.duplicates({ english: ' ', scientific: '' }), [])
  const found = await plants.duplicates({ english: 'Lagundi', scientific: '' })

  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/portal/admin/plants/duplicates?english=Lagundi')
  assert.deepEqual(found.map(row => row.id), ['p1'])
})
