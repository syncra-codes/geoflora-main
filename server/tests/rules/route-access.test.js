// Who each route answers. A new route that forgets its check fails here without anyone listing it.
import request from 'supertest'
import { PASSWORD, authApp, bearer, createUser, signIn } from '../setup/auth.js'
import { disconnectDb, freshDb, newId } from '../setup/db.js'
import { routesOf } from '../setup/routes.js'

const app = authApp({ publicPerMinute: 10_000 })
const routes = routesOf(app)
const nameOf = ({ method, path }) => `${method.toUpperCase()} ${path}`
const under = prefix => routes.filter(route => route.path.startsWith(prefix))

const call = ({ method, path }, token) => {
  const filled = path.replace(':version', '1.0.0').replace(/:\w+/g, String(newId()))
  const req = request(app)[method](filled)
  return token ? req.set(bearer(token)) : req
}

// The only routes that answer someone who has not signed in. Adding to this list is a decision.
const OPEN = [
  'GET /health',
  'GET /api/media/:fileId',
  'GET /api/mobile/catalog/sync',
  'GET /api/mobile/catalog/version',
  'GET /api/public/map/pins',
  'GET /api/public/map/provinces',
  'GET /api/public/plants',
  'GET /api/public/plants/:slug',
  'GET /api/public/provinces',
  'GET /api/public/release',
  'GET /api/public/settings/warnings',
  'GET /api/public/sources',
  'POST /api/mobile/auth/login',
  'POST /api/mobile/auth/refresh',
  'POST /api/mobile/auth/register',
  'POST /api/portal/auth/login',
  'POST /api/portal/auth/logout',
  'POST /api/portal/auth/refresh',
  'POST /api/portal/auth/setup-password',
]

const tokens = {}

beforeAll(async () => {
  await freshDb()
  for (const [name, fields] of Object.entries({
    admin: { role: 'super_admin' },
    verifier: { role: 'admin' },
    viewingAdmin: { role: 'super_admin', accessLevel: 'read_only' },
    viewingVerifier: { role: 'admin', accessLevel: 'read_only' },
  })) {
    tokens[name] = (await signIn(app, await createUser(fields))).token
  }
  const registered = await request(app).post('/api/mobile/auth/register')
    .send({ email: 'phone@geoflora.test', password: PASSWORD, displayName: 'Phone Person' })
  tokens.phone = registered.body.accessToken
})
afterAll(disconnectDb)

// Sends every route in turn and returns the ones that did not answer as expected.
async function surprises(list, token, statuses, code) {
  const wrong = []
  for (const route of list) {
    const res = await call(route, token)
    const refused = statuses.includes(res.status) && res.body.error?.message
      && (!code || res.body.error.code === code)
    if (!refused) wrong.push(`${nameOf(route)} answered ${res.status} ${res.body.error?.code ?? ''}`)
  }
  return wrong
}

const closed = () => routes.filter(route => !OPEN.includes(nameOf(route)))
const changes = route => route.method !== 'get'

test('finds the routes of every group', () => {
  for (const [prefix, least] of [
    ['/api/portal/admin/', 45], ['/api/portal/verifier/', 20], ['/api/portal/auth/', 10],
    ['/api/mobile/', 10], ['/api/public/', 8],
  ]) {
    expect([prefix, under(prefix).length >= least]).toEqual([prefix, true])
  }
  expect(OPEN.filter(name => !routes.some(route => nameOf(route) === name))).toEqual([])
})

test('refuses a caller who has not signed in, everywhere but the open routes', async () => {
  expect(await surprises(closed(), undefined, [401])).toEqual([])
})

test('refuses an app user every staff route', async () => {
  const staff = closed().filter(route => route.path.startsWith('/api/portal/'))

  expect(await surprises(staff, tokens.phone, [403], 'FORBIDDEN')).toEqual([])
})

test('refuses staff every route that belongs to an app account', async () => {
  const phone = closed().filter(route => route.path.startsWith('/api/mobile/'))

  expect(await surprises(phone, tokens.admin, [401])).toEqual([])
  expect(await surprises(phone, tokens.verifier, [401])).toEqual([])
})

test('keeps Verifiers out of the Admin routes, and Admins out of the Verifier routes', async () => {
  const theirs = under('/api/portal/admin/')
  const ours = [...under('/api/portal/verifier/'), ...under('/api/portal/auth/credential-request')]

  expect(await surprises(theirs, tokens.verifier, [403], 'FORBIDDEN')).toEqual([])
  expect(await surprises(ours, tokens.admin, [403], 'FORBIDDEN')).toEqual([])
})

test('lets a read-only account change nothing', async () => {
  const admin = under('/api/portal/admin/').filter(changes)
  const verifier = [...under('/api/portal/verifier/'), ...under('/api/portal/auth/credential-request')].filter(changes)

  expect(await surprises(admin, tokens.viewingAdmin, [403], 'READ_ONLY_ACCESS')).toEqual([])
  expect(await surprises(verifier, tokens.viewingVerifier, [403], 'READ_ONLY_ACCESS')).toEqual([])
})
