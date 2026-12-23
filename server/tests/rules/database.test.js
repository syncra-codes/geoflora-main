import { EventEmitter } from 'node:events'
import { createServer } from 'node:http'
import mongoose from 'mongoose'
import { connectDb, disconnectDb, isLocalMongoUri } from '../../config/db.js'
import { registerShutdown } from '../../config/shutdown.js'
import { assertResettable } from '../../scripts/reset-dev.js'
import { runNode } from '../setup/runNode.js'
import { testUri } from '../setup/testDb.js'

afterAll(() => disconnectDb())

describe('isLocalMongoUri', () => {
  test.each([
    'mongodb://127.0.0.1:27017/geoflora',
    'mongodb://localhost/geoflora',
    'mongodb://user:pass@[::1]:27017/geoflora?authSource=admin',
  ])('accepts %s', uri => expect(isLocalMongoUri(uri)).toBe(true))

  test.each([
    'mongodb+srv://user:pass@cluster.mongodb.net/geoflora',
    'mongodb://10.0.0.5:27017/geoflora',
    'mongodb://localhost:27017,db.example.com:27017/geoflora',
    'mongodb://localhost.example.com/geoflora',
    undefined,
  ])('rejects %s', uri => expect(isLocalMongoUri(uri)).toBe(false))
})

test('connects and disconnects', async () => {
  await connectDb(testUri)
  expect(mongoose.connection.readyState).toBe(1)
  await disconnectDb()
  expect(mongoose.connection.readyState).toBe(0)
})

test.each(['SIGINT', 'SIGTERM'])('%s closes the server and database, then exits 0', async signal => {
  const server = createServer()
  await new Promise(resolve => server.listen(0, resolve))
  const processRef = new EventEmitter()
  const steps = []
  const exited = new Promise(resolve => { processRef.exit = code => { steps.push(`exit ${code}`); resolve() } })
  registerShutdown({ server, processRef, disconnect: async () => { steps.push('disconnect') } })

  processRef.emit(signal)
  processRef.emit(signal)
  await exited

  expect(server.listening).toBe(false)
  expect(steps).toEqual(['disconnect', 'exit 0'])
})

test('reset refuses production and remote databases', () => {
  expect(() => assertResettable({ nodeEnv: 'production', mongodbUri: testUri })).toThrow('production')
  expect(() => assertResettable({ nodeEnv: 'development', mongodbUri: 'mongodb+srv://c.mongodb.net/geoflora' }))
    .toThrow('local')
  expect(() => assertResettable({ nodeEnv: 'development', mongodbUri: testUri })).not.toThrow()
})

test('reset-dev.js drops the local database', async () => {
  await connectDb(testUri)
  await mongoose.connection.collection('leftovers').insertOne({ a: 1 })

  const { code } = await runNode(['scripts/reset-dev.js'])

  expect(code).toBe(0)
  expect(await mongoose.connection.collection('leftovers').countDocuments()).toBe(0)
})

test('seed.js succeeds twice in a row', async () => {
  const owner = {
    SEED_ADMIN_EMAIL: 'owner@example.test',
    SEED_ADMIN_PASSWORD: 'owner-test-pass1',
    SEED_ADMIN_NAME: 'Test Owner',
  }
  for (const [run, env] of [[1, owner], [2, {}]]) {
    const { code, output } = await runNode(['scripts/seed.js'], env)
    expect({ run, code, output }).toMatchObject({ code: 0 })
  }
// Two real processes; a small CPU can take longer than the 5-second default.
}, 30_000)

test('seed.js stops with the variable name when there is no database URI', async () => {
  const { code, output } = await runNode(['scripts/seed.js'], { MONGODB_URI: '' })
  expect(code).toBe(1)
  expect(output).toContain('MONGODB_URI')
})
