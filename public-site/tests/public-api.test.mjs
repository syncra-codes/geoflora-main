import assert from 'node:assert/strict'
import { test } from 'node:test'
import { careItems, featuredPlantsText, getPublic, safeHref } from '../app/public-api.ts'

test('safeHref permits only http and https URLs', () => {
  assert.equal(safeHref('https://example.com/source'), 'https://example.com/source')
  assert.equal(safeHref('http://example.org'), 'http://example.org')
  assert.equal(safeHref('javascript:alert(1)'), null)
  assert.equal(safeHref('httpfoo://example.com'), null)
  assert.equal(safeHref('data:text/html,hi'), null)
  assert.equal(safeHref(''), null)
  assert.equal(safeHref(undefined), null)
})

test('getPublic parses structured error envelope with status fallback', async () => {
  const realFetch = globalThis.fetch
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Plant not found.' } }), { status: 404 })
    await assert.rejects(getPublic('/plants/missing'), { status: 404, message: 'Plant not found.' })

    globalThis.fetch = async () => new Response('Bad gateway', { status: 502 })
    await assert.rejects(getPublic('/plants/x'), { status: 502, message: 'The server answered 502.' })
  } finally {
    globalThis.fetch = realFetch
  }
})

test('careItems returns ordered non-empty planting and care fields', () => {
  assert.deepEqual(careItems(undefined), [])
  assert.deepEqual(careItems({
    maintenance: 'Prune after flowering.',
    planting: '  Use stem cuttings.  ',
    water: '   ',
    harvest: 'Pick mature leaves.',
  }), [
    { key: 'planting', label: 'How to plant', value: 'Use stem cuttings.' },
    { key: 'maintenance', label: 'Care & maintenance', value: 'Prune after flowering.' },
    { key: 'harvest', label: 'Harvesting', value: 'Pick mature leaves.' },
  ])
})

test('featuredPlantsText formats dynamic names with Plant A and Plant B fallback', () => {
  assert.equal(featuredPlantsText(undefined), 'Plant A and Plant B')
  assert.equal(featuredPlantsText([]), 'Plant A and Plant B')
  assert.equal(featuredPlantsText(['  ', '']), 'Plant A and Plant B')
  assert.equal(featuredPlantsText(['Akapulko']), 'Akapulko')
  assert.equal(featuredPlantsText(['Akapulko', 'Ampalaya']), 'Akapulko and Ampalaya')
  assert.equal(featuredPlantsText(['Akapulko', 'Ampalaya', 'Bawang']), 'Akapulko and Ampalaya')
})
