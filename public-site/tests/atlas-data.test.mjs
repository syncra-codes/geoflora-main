import assert from 'node:assert/strict'
import { test } from 'node:test'
import { liveAtlas, project, recordedFor } from '../app/atlas-data.ts'

const geometry = {
  accessed: '2026-01-01', outline: 'M0,0Z', coverage: { left: 0, top: 0, right: 1, bottom: 1 },
  sources: { preview: { title: 'Preview', url: '' } },
  provinces: [
    { id: 'PH-BAN', name: 'Bataan', path: 'M1,1Z', records: [{ species: 'lagundi', dataset: 'preview', license: 'CC0', years: { 2020: 9 } }] },
    { id: 'PH-ABR', name: 'Abra', path: 'M2,2Z', records: [{ species: 'lagundi', dataset: 'preview', license: 'CC0', years: { 2020: 9 } }] },
  ],
}

test('puts a point where the outlines were drawn', () => {
  const { x, y } = project(121.0, 14.6)
  assert.ok(Math.abs(x - 296.5) < 0.5 && Math.abs(y - 227.5) < 0.5, `${x}, ${y}`)
})

test('takes records, sources, plants and pins from the API and keeps no preview record', () => {
  const records = [{ species: 'sambong', dataset: 'Field sheet', years: { 2024: 1 } }]
  const atlas = liveAtlas(geometry,
    { accessed: '2026-12-24', sources: { 'Field sheet': { title: 'Field sheet', url: '' } }, provinces: [{ id: 'PH-BAN', records }] },
    [{ location: { coordinates: [120.54, 14.68] }, plantSlug: 'sambong', provinceCode: 'PH-BAN', sourceLabel: 'Field sheet', observationYear: 2024 }],
    [{ slug: 'sambong', tagalogName: 'Sambong' }])

  assert.deepEqual(atlas.provinces.map(province => province.records), [records, []])
  assert.deepEqual(Object.keys(atlas.sources), ['Field sheet'])
  assert.deepEqual(atlas.plants, [{ id: 'sambong', name: 'Sambong' }])
  assert.equal(atlas.pins[0].x, project(120.54, 14.68).x)
  assert.equal(atlas.pins[0].species, 'sambong')
  assert.match(atlas.pins[0].label, /Field sheet.*2024/)
})
test('picks out one plant’s provinces and points', () => {
  const atlas = {
    ...geometry,
    provinces: [
      { id: 'PH-BAN', records: [{ species: 'sambong', years: {} }] },
      { id: 'PH-ABR', records: [{ species: 'lagundi', years: {} }] },
    ],
    pins: [{ species: 'sambong', x: 1 }, { species: 'lagundi', x: 2 }],
  }
  const found = recordedFor(atlas, 'sambong')
  assert.deepEqual([...found.provinces], ['PH-BAN'])
  assert.deepEqual(found.pins.map(pin => pin.x), [1])
})