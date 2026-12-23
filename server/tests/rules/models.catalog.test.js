import { AppSetting, Plant, Source } from '../../models/index.js'
import { disconnectDb, freshDb, newId } from '../setup/db.js'

beforeAll(freshDb)
afterAll(disconnectDb)

const plant = (over = {}) => ({ slug: 'sample-plant', englishName: 'Sample plant', ...over })

describe('plants', () => {
  test('a draft needs only a slug and one name', async () => {
    const saved = await Plant.create(plant())
    expect(saved.status).toBe('draft')
    expect(saved.isToxic).toBeNull()
    await expect(new Plant({ slug: 'nameless' }).validate()).rejects.toThrow('englishName')
    await expect(new Plant({ slug: 'tagalog-only', tagalogName: 'Halaman' }).validate()).resolves.toBeUndefined()
  })

  test('rejects a duplicate slug', async () => {
    await Plant.create(plant({ slug: 'taken' }))
    await expect(Plant.create(plant({ slug: 'taken' }))).rejects.toMatchObject({ code: 11000 })
  })

  test('a toxic plant cannot carry preparation notes', async () => {
    await expect(new Plant(plant({ isToxic: true, preparationNotes: 'Boil the leaves' })).validate())
      .rejects.toThrow('preparationNotes')
    await expect(new Plant(plant({ isToxic: false, preparationNotes: 'Boil the leaves' })).validate())
      .resolves.toBeUndefined()
  })

  test.each([
    ['partsUsed.0', { partsUsed: ['Thorn'] }],
    ['summary', { summary: 'x'.repeat(161) }],
    ['status', { status: 'live' }],
    ['completeness', { completeness: 101 }],
    ['returnedByRole', { returnedByRole: 'mobile_user' }],
    ['sourceLinks.0.section', { sourceLinks: [{ section: 'misc', sourceId: newId() }] }],
    ['sourceLinks', { sourceLinks: Array.from({ length: 101 }, () => ({ section: 'uses', sourceId: newId() })) }],
  ])('rejects a bad %s', async (path, over) => {
    await expect(new Plant(plant(over)).validate()).rejects.toMatchObject({ errors: { [path]: expect.anything() } })
  })

  test('can be searched by name', async () => {
    await Plant.create(plant({ slug: 'findable', scientificName: 'Vitex negundo' }))
    expect(await Plant.countDocuments({ $text: { $search: 'Vitex' } })).toBe(1)
  })
})

test('a source has a known type and check status', async () => {
  const source = await Source.create({ title: 'A study', type: 'Journal article' })
  expect(source.checkStatus).toBe('unchecked')
  expect(source.geographicOnly).toBe(false)
  await expect(new Source({ title: 'x', type: 'Blog' }).validate()).rejects.toThrow('type')
  await expect(new Source({ title: 'x', type: 'Book', checkStatus: 'ok' }).validate()).rejects.toThrow('checkStatus')
})

describe('shared texts', () => {
  const text = (over = {}) => ({ key: 'toxic-warning', title: 'Toxic warning', type: 'toxicity', appliesTo: ['Leaf'], ...over })

  test('warning templates name the plant parts they apply to', async () => {
    await expect(new AppSetting(text({ appliesTo: [] })).validate()).rejects.toThrow('appliesTo')
    await expect(new AppSetting(text({ type: 'general', appliesTo: [] })).validate()).resolves.toBeUndefined()
  })

  test('keys are unique', async () => {
    await AppSetting.create(text())
    await expect(AppSetting.create(text())).rejects.toMatchObject({ code: 11000 })
  })
})
