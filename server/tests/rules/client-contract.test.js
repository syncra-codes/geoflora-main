// Every address the screens call is a route the server has. Renaming or removing one fails here.
// It checks the method and path only, not the data sent or returned.
import { readFile, readdir } from 'node:fs/promises'
import { createAccounts } from '../../../client/src/services/accounts.service.js'
import { createAuth } from '../../../client/src/services/auth.service.js'
import { blankRecord, createGis } from '../../../client/src/services/gis.service.js'
import { createImports } from '../../../client/src/services/imports.service.js'
import { createNames } from '../../../client/src/services/names.service.js'
import { createNotifications } from '../../../client/src/services/notifications.service.js'
import { blankDraft, createPlants } from '../../../client/src/services/plants.service.js'
import { createProfile } from '../../../client/src/services/profile.service.js'
import { createReleases } from '../../../client/src/services/releases.service.js'
import { createReviews } from '../../../client/src/services/reviews.service.js'
import { createSources } from '../../../client/src/services/sources.service.js'
import { createTriage } from '../../../client/src/services/triage.service.js'
import { createVerification } from '../../../client/src/services/verification.service.js'
import { createWarnings } from '../../../client/src/services/warnings.service.js'
import { authApp } from '../setup/auth.js'
import { routesOf } from '../setup/routes.js'

const root = new URL('../../../', import.meta.url)
const ID = '0123456789abcdef01234567'
const VERSION = '1.0.0'
// A `:name` in a route only stands for one of these, so `/plants/duplicates` is not taken for `/plants/:id`.
const PARAMS = new Set([ID, VERSION])

const routes = routesOf(authApp()).map(({ method, path }) => ({
  method: method.toUpperCase(),
  parts: path.split('/').filter(Boolean),
}))

function served({ method, path }) {
  const parts = path.split('?')[0].split('/').filter(Boolean)
  return routes.some(route => route.method === method && route.parts.length === parts.length &&
    route.parts.every((part, i) => (part.startsWith(':') ? PARAMS.has(parts[i]) : part === parts[i])))
}

const file = new Blob(['sample'])
const page = { page: 1 }
const auth = api => createAuth({
  api,
  storage: { getItem: () => '1', setItem() {}, removeItem() {} },
  wait: async () => {},
  setTimer: () => null,
  clearTimer() {},
})
// The server's answer that sends a first sign-in on to choosing a password.
const mustChange = path => {
  if (path.endsWith('/login')) {
    throw Object.assign(new Error(), { code: 'PASSWORD_CHANGE_REQUIRED', details: { setupToken: 'token' } })
  }
}

// For each service file, every function with the arguments to call it with: one list per address it can
// reach. `null` means it asks the server for nothing.
const services = {
  accounts: [createAccounts, {
    list: [[page]],
    get: [[ID]],
    create: [[{ email: 'a@geoflora.test', displayName: 'A', role: 'admin', accessLevel: 'full' }]],
    change: [[ID, {}]],
    resetPassword: [[ID]],
    decide: [[ID, 'approve']],
    activity: [[page]],
    dashboard: [[]],
  }],
  auth: [auth, {
    getState: null,
    subscribe: null,
    restore: [[]],
    signIn: [['a@geoflora.test', 'password']],
    changePassword: [['old', 'new']],
    setPassword: [['a@geoflora.test', 'temporary', 'new']],
    signOut: [[]],
  }],
  gis: [createGis, {
    plants: [[page]],
    records: [[{ plantId: ID }]],
    record: [[ID]],
    create: [[blankRecord(ID)]],
    update: [[ID, blankRecord(ID)]],
    remove: [[ID]],
    submit: [[ID, 'submit']],
    sendToVerifier: [[ID, []]],
    returnWithNotes: [[ID, 'note']],
    comment: [[ID, 'note']],
  }],
  imports: [createImports, {
    list: [[1]],
    upload: [[file]],
    fetch: [[[ID], ['gbif']]],
    get: [[ID]],
    accept: [[ID, [ID]]],
    reject: [[ID, [ID]]],
  }],
  names: [createNames, {
    list: [[{ applied: false, page: 1 }]],
    apply: [[ID, { plantId: ID, listAsLocalName: false }]],
  }],
  notifications: [createNotifications, { list: [[page]], retry: [[ID]] }],
  plants: [createPlants, {
    list: [[{ sort: 'name', page: 1 }]],
    get: [[ID]],
    create: [[blankDraft()]],
    update: [[ID, blankDraft()]],
    submit: [[ID, 'draft']],
    uploadImage: [[ID, file, { imageCredit: '', imageLicense: '' }]],
    removeImage: [[ID]],
    comment: [[ID, 'note']],
    duplicates: [[{ english: 'a', scientific: '' }]],
  }],
  profile: [createProfile, {
    sessions: [[]],
    signOutOthers: [[]],
    credentialRequest: [[]],
    requestChange: [[{ profession: '', affiliation: '', reason: 'reason', file }]],
  }],
  releases: [createReleases, {
    pending: [[]],
    history: [[1]],
    version: [[VERSION]],
    publish: [[{ version: VERSION, changelog: 'notes', changes: [] }]],
    rollback: [[VERSION, 'reason']],
  }],
  reviews: [createReviews, {
    queue: [[{ view: 'all', sort: 'name', page: 1 }]],
    sendToVerifier: [[ID, []]],
    returnWithNotes: [[ID, 'note']],
    comment: [[ID, 'note']],
  }],
  sources: [createSources, {
    list: [[{ sort: 'title', page: 1 }]],
    options: [[{}]],
    create: [[{ title: 'Title' }]],
    update: [[ID, { title: 'Title' }]],
    markChecked: [[ID]],
    report: [[ID, 'note']],
    usage: [[ID]],
    remove: [[ID]],
  }],
  triage: [createTriage, {
    list: [[page]],
    get: [[ID]],
    plants: [[]],
    match: [[ID, ID]],
    send: [[ID, []]],
    returnWithNotes: [[ID, 'note']],
    reject: [[ID, 'note']],
    comment: [[ID, 'note']],
  }],
  verification: [createVerification, {
    dashboard: [[]],
    queue: [[{ view: 'catalog', sort: 'oldest', page: 1 }]],
    entry: [[ID]],
    record: [[ID]],
    sightings: [[page]],
    sighting: [[ID]],
    referencePlant: [[ID]],
    referencePlants: [[page]],
    locations: [[page]],
    referenceSources: [[page]],
    sourceUsage: [[ID]],
    names: [[page]],
    decideName: [[ID, { option: 'accept', reason: 'reason' }]],
    history: [[page]],
    historyCsv: [[{}]],
    counts: [[]],
    plantCounts: [[ID]],
    duplicates: [[ID]],
    decide: [['entry', ID, 'approve'], ['record', ID, 'approve'], ['sighting', ID, 'approve']],
    undo: [[ID]],
    comment: [['entry', ID, 'note'], ['record', ID, 'note'], ['sighting', ID, 'note']],
  }],
  warnings: [createWarnings, {
    list: [[]],
    add: [[{ name: 'Name', text: 'Text', parts: 'leaves', severity: '' }]],
  }],
}

async function callsMadeBy(factory, name, args, answer) {
  const calls = []
  const api = {
    async request(path, { method = 'GET' } = {}) {
      calls.push({ method, path: `/api${path}` })
      answer?.(path)
      return { data: [], meta: { total: 0 } }
    },
    setToken() {},
    onUnauthorized() {},
  }
  const service = factory(api)
  // What a screen would do with this empty answer does not matter here, only what was asked for.
  await Promise.resolve().then(() => service[name](...args)).catch(() => {})
  return calls
}

const cases = Object.entries(services).flatMap(([file, [factory, functions]]) =>
  Object.entries(functions).flatMap(([name, argumentLists]) => (argumentLists ?? []).map((args, i) =>
    [`${file}.${name}${argumentLists.length > 1 ? ` #${i + 1}` : ''}`, factory, name, args])))

test.each(cases)('%s calls a route the server has', async (label, factory, name, args) => {
  const calls = await callsMadeBy(factory, name, args, label === 'auth.setPassword' ? mustChange : undefined)

  expect(calls).not.toEqual([])
  expect(calls.filter(call => !served(call))).toEqual([])
})

test('every service file is listed above', async () => {
  const files = await readdir(new URL('client/src/services/', root))
  const names = files.filter(name => name.endsWith('.service.js')).map(name => name.replace('.service.js', ''))

  expect(Object.keys(services).sort()).toEqual(names.sort())
})

test.each(Object.entries(services))('every function of %s is listed above', (_file, [factory, functions]) => {
  const service = factory({ request: async () => ({}), setToken() {}, onUnauthorized() {} })

  expect(Object.keys(functions).sort()).toEqual(Object.keys(service).sort())
})

const sourceFiles = async (folder, pattern) => (await readdir(new URL(folder, root), { recursive: true }))
  .map(name => name.replaceAll('\\', '/'))
  .filter(name => pattern.test(name))
  .map(async name => ({ name, text: await readFile(new URL(folder + name, root), 'utf8') }))

test('the staff portal calls the API only from its services', async () => {
  const files = await Promise.all(await sourceFiles('client/src/', /\.jsx?$/))
  const elsewhere = files.filter(file => !file.name.startsWith('services/') && /\bapi\.request\(/.test(file.text))

  expect(elsewhere.map(file => file.name)).toEqual([])
})

test('the public website calls routes the server has', async () => {
  const files = await Promise.all(await sourceFiles('public-site/app/', /\.tsx?$/))
  const call = /(?<!function )\b(?:getPublic|usePublic)(?:<[^()]*?>)?\(/g
  // The path as written, up to its query. Anything filled in at run time stands for an ID.
  const written = /^\s*["'`]((?:\$\{[^}]*\}|[^"'`?$])+)/
  const paths = []
  const unread = []

  for (const { name, text } of files) {
    for (const found of text.matchAll(call)) {
      const path = written.exec(text.slice(found.index + found[0].length))?.[1]
      if (path) paths.push(`/api/public${path.replace(/\$\{[^}]*\}/g, ID)}`)
      else unread.push(name)
    }
  }

  expect(paths.length).toBeGreaterThan(0)
  // `usePublic` passes on the path it was given.
  expect(unread).toEqual(['use-public.ts'])
  expect(paths.filter(path => !served({ method: 'GET', path }))).toEqual([])
})
