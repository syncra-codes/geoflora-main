// Catalog entries, over the API, and the shape the editor works with.
import { sourceOption } from './sources.service.js'

import { seg } from './api.js'

const PATH = '/portal/admin/plants'
const CARE = ['planting', 'light', 'water', 'soil', 'maintenance', 'pests', 'harvest', 'leaves', 'fruit']
const SECTIONS = ['basic', 'overview', 'care', 'uses', 'safety']

export const STATUS = {
  draft: 'Draft',
  in_admin_review: 'Awaiting admin',
  changes_requested: 'Changes requested',
  in_verifier_review: 'Awaiting verifier',
  approved: 'Approved',
  published: 'Published',
}

const DECISIONS = {
  submitted: 'Submitted', approved: 'Approved', changes_requested: 'Changes requested', rejected: 'Rejected',
  reopened: 'Reopened for editing',
}

// The server records the Admin's hand-off as an approval too (the screens' Admin is super_admin).
export const decisionLabel = ({ decision, reviewerRole }) =>
  decision === 'approved' && reviewerRole === 'super_admin' ? 'Sent to the Verifier' : DECISIONS[decision] ?? decision

// Editor name, server name.
const TEXT = [
  ['english', 'englishName'], ['tagalog', 'tagalogName'], ['scientific', 'scientificName'], ['family', 'family'],
  ['summary', 'summary'], ['description', 'description'], ['habitat', 'habitat'], ['season', 'season'],
  ['reportedUses', 'reportedUses'], ['preparationNotes', 'preparationNotes'], ['warning', 'toxicWarningText'],
  ['cautions', 'cautions'], ['imageCredit', 'imageCredit'], ['imageLicense', 'imageLicense'],
]

export const blankDraft = () => ({
  ...Object.fromEntries([...TEXT.map(([name]) => name), ...CARE, 'localNames', 'scientificSynonyms'].map(name => [name, ''])),
  plantParts: [],
  toxic: null,
  toxicParts: [],
  evidence: {},
})

export function toDraft(plant) {
  const evidence = {}
  for (const { section, sourceId, locator = '' } of plant.sourceLinks ?? []) {
    evidence[section] = { ...evidence[section], [sourceId]: locator }
  }
  return {
    ...blankDraft(),
    ...Object.fromEntries(TEXT.map(([name, stored]) => [name, plant[stored] ?? ''])),
    ...Object.fromEntries(CARE.map(name => [name, plant.cultivation?.[name] ?? ''])),
    localNames: (plant.localNames ?? []).join(', '),
    scientificSynonyms: (plant.scientificSynonyms ?? []).join(', '),
    plantParts: plant.partsUsed ?? [],
    toxic: plant.isToxic ?? null,
    toxicParts: plant.toxicParts ?? [],
    evidence,
  }
}

export function toBody(draft) {
  return {
    ...Object.fromEntries(TEXT.map(([name, stored]) => [stored, draft[name]])),
    // The server refuses preparation notes on a toxic plant.
    preparationNotes: draft.toxic ? '' : draft.preparationNotes,
    localNames: draft.localNames.split(',').map(name => name.trim()).filter(Boolean),
    scientificSynonyms: draft.scientificSynonyms.split(',').map(name => name.trim()).filter(Boolean),
    partsUsed: draft.plantParts,
    cultivation: Object.fromEntries(CARE.map(name => [name, draft[name]])),
    isToxic: draft.toxic,
    toxicParts: draft.toxicParts,
    sourceLinks: SECTIONS.flatMap(section => Object.entries(draft.evidence[section] ?? {})
      .map(([sourceId, locator]) => ({ section, sourceId, ...(locator.trim() && { locator: locator.trim() }) }))),
  }
}

// What review needs, as the server will judge it (server/services/readiness.js), so the editor can
// show it before the draft is saved. Each check: [passed, passed text, missing text, server field].
export function readiness(draft, sources) {
  const plant = toBody(draft)
  const usable = new Set(sources.filter(source => !source.blocked).map(source => source.id))
  const cited = section => plant.sourceLinks.some(link => link.section === section && usable.has(link.sourceId))
  const check = (field, passed, done, missing) => [Boolean(passed), done, missing, field]
  const text = value => value.trim()

  const checks = [
    check('names', text(plant.englishName) && text(plant.tagalogName) && text(plant.scientificName) && plant.partsUsed.length,
      'Names complete', 'Names or plant parts missing'),
    check('summary', text(plant.summary), 'Brief summary written', 'Brief summary missing'),
    check('isToxic', typeof plant.isToxic === 'boolean', 'Toxicity selected', 'Select toxicity'),
    check('overview', text(plant.description) && text(plant.habitat), 'Overview complete', 'Overview details missing'),
    check('sourceLinks', cited('basic') && cited('overview'),
      'Required sources linked', 'Basic information or overview source missing'),
  ]
  if (plant.isToxic) {
    checks.push(
      check('toxicParts', plant.toxicParts.length, 'Toxic parts selected', 'Select toxic parts'),
      check('safetySource', cited('safety'), 'Safety source linked', 'Safety source missing'),
      check('toxicWarningText', text(plant.toxicWarningText), 'Toxic warning present', 'Toxic warning missing'),
      check('preparationNotes', !plant.preparationNotes, 'No preparation notes', 'Remove the preparation notes'),
    )
  }
  return checks
}

const toxicity = value => ({ true: 'Toxic', false: 'Not toxic' })[value] ?? 'Toxicity not set'

const row = plant => ({
  id: plant.id,
  name: plant.englishName || plant.tagalogName,
  scientific: plant.scientificName ?? '',
  toxic: toxicity(plant.isToxic),
  completeness: plant.completeness,
  sources: plant.sourceCount,
  status: STATUS[plant.status],
})

const view = plant => ({
  id: plant.id,
  draft: toDraft(plant),
  status: plant.status,
  returnedByRole: plant.returnedByRole,
  imageUrl: plant.imageUrl,
  sources: plant.sources.map(sourceOption),
  reviews: plant.reviews,
  comments: plant.comments,
})

export function createPlants(api) {
  const send = async (path, method, body) => view(await api.request(`${PATH}${path}`, { method, body }))

  return {
    async list({ q = '', sort, page, ...filters }) {
      const params = new URLSearchParams()
      if (q.trim()) params.set('q', q.trim())
      for (const name of ['status', 'toxic', 'completeness', 'hasSources']) {
        if (filters[name]) params.set(name, filters[name])
      }
      params.set('sort', sort)
      params.set('page', page)
      params.set('limit', 10)
      const { data, meta } = await api.request(`${PATH}?${params}`)
      return { rows: data.map(row), total: meta.total }
    },
    get: async id => view(await api.request(`${PATH}/${seg(id)}`)),
    create: draft => send('', 'POST', toBody(draft)),
    update: (id, draft) => send(`/${seg(id)}`, 'PATCH', toBody(draft)),
    submit: (id, status) => api.request(`${PATH}/${seg(id)}/transitions`,
      { method: 'POST', body: { action: status === 'changes_requested' ? 'resubmit' : 'submit' } }),
    uploadImage(id, file, { imageCredit, imageLicense }) {
      const form = new FormData()
      form.append('image', file)
      form.append('imageCredit', imageCredit)
      form.append('imageLicense', imageLicense)
      return send(`/${seg(id)}/image`, 'POST', form)
    },
    removeImage: id => send(`/${seg(id)}/image`, 'DELETE'),
    comment: (id, body) => api.request(`${PATH}/${seg(id)}/comments`, { method: 'POST', body: { body: body.trim() } }),
    async duplicates({ english, scientific }) {
      const params = new URLSearchParams()
      if (english.trim()) params.set('english', english.trim())
      if (scientific.trim()) params.set('scientific', scientific.trim())
      if (!params.size) return []
      return (await api.request(`${PATH}/duplicates?${params}`)).data.map(row)
    },
  }
}
