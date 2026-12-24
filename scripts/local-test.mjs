// Runs the whole web app on this computer against a local test database: `npm run local`.
// Add `-- --fresh` to start again with new sample data and new passwords. Stop with Ctrl+C.
// It never reads server/.env, so it cannot touch another database or send real email.
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const folder = path.join(root, '.local-test')
const data = path.join(folder, 'db')
const accountsFile = path.join(folder, 'accounts.txt')
const fresh = process.argv.includes('--fresh')
const PORTS = { database: 27117, API: 5050, 'staff portal': 5173, 'public website': 3000 }
const uri = `mongodb://127.0.0.1:${PORTS.database}/geoflora_local`

const children = []
let stopping = false

function stop(code = 0) {
  if (stopping) return
  stopping = true
  // The website and portal run under a shell, so the whole tree has to go.
  for (const child of children) {
    if (child.exitCode !== null) continue
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else child.kill('SIGTERM')
  }
  process.exit(code)
}

function run(name, command, args, options = {}) {
  const child = spawn(command, args, { stdio: 'inherit', cwd: root, ...options })
  child.on('error', error => { console.error(`The ${name} could not start. ${error.message}`); stop(1) })
  child.on('exit', code => {
    if (stopping) return
    console.error(`The ${name} stopped (code ${code}). Stopping the rest.`)
    stop(1)
  })
  children.push(child)
  return child
}

const isFree = port => new Promise(done => {
  const probe = net.createServer()
    .once('error', () => done(false))
    .once('listening', () => probe.close(() => done(true)))
    .listen(port, '127.0.0.1')
})

function findMongod() {
  if (process.env.MONGOD_PATH) return process.env.MONGOD_PATH
  const installed = 'C:/Program Files/MongoDB/Server'
  if (!existsSync(installed)) return 'mongod'
  const newest = readdirSync(installed).sort((a, b) => Number(b) - Number(a))
    .map(version => path.join(installed, version, 'bin', 'mongod.exe')).find(existsSync)
  return newest ?? 'mongod'
}

async function answers(url) {
  for (let tries = 0; tries < 240; tries += 1) {
    try {
      await fetch(url)
      return true
    } catch {
      await new Promise(done => setTimeout(done, 500))
    }
  }
  return false
}

async function seedDatabase() {
  const load = name => import(pathToFileURL(path.join(root, 'server', name)).href)
  const { connectDb, disconnectDb } = await load('config/db.js')
  const { config } = await load('config/index.js')
  const { seed } = await load('scripts/seed.js')
  const { seedTestAccounts } = await load('scripts/seed-test-accounts.js')
  const { seedSampleData } = await load('scripts/sample-data.js')
  const { User } = await load('models/index.js')

  await connectDb(uri)
  if (fresh) await User.db.dropDatabase()
  if (!await User.exists({ email: 'admin@geoflora.test' }) || !existsSync(accountsFile)) {
    const accounts = await seedTestAccounts(config)
    writeFileSync(accountsFile, [
      'GeoFlora local test accounts. Do not share or commit this file.', '',
      ...accounts.map(account => `${account.name}\n  email:    ${account.email}\n  password: ${account.password}\n`),
    ].join('\n'))
  }
  await seed()
  await seedSampleData(config)
  await disconnectDb()
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop())

for (const [name, port] of Object.entries(PORTS)) {
  if (!await isFree(port)) {
    console.error(`Port ${port} (${name}) is in use. Close what is using it, then run this again.`)
    process.exit(1)
  }
}
for (const needed of ['server/node_modules', 'client/node_modules', 'public-site/node_modules']) {
  if (!existsSync(path.join(root, needed)) && !existsSync(path.join(root, 'node_modules'))) {
    console.error('Install the packages first: npm run install:all')
    process.exit(1)
  }
}

// Everything the app reads is set here. The real settings file and mail server are left out.
for (const name of Object.keys(process.env)) if (name.startsWith('SMTP_')) delete process.env[name]
Object.assign(process.env, {
  DOTENV_CONFIG_PATH: path.join(folder, 'no-settings-file'),
  NODE_ENV: 'development',
  PORT: String(PORTS.API),
  MONGODB_URI: uri,
  CORS_ORIGINS: 'http://localhost:5173,http://localhost:3000',
  PORTAL_URL: 'http://localhost:5173',
  JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),
  JWT_REFRESH_SECRET: randomBytes(32).toString('hex'),
})

if (fresh) rmSync(accountsFile, { force: true })
mkdirSync(data, { recursive: true })
run('database', findMongod(), ['--dbpath', data, '--port', String(PORTS.database), '--bind_ip', '127.0.0.1',
  '--quiet', '--logpath', path.join(folder, 'database.log')])

try {
  await seedDatabase()
} catch (error) {
  console.error(`The test database could not be prepared. ${error.message}`)
  stop(1)
}

run('API', process.execPath, ['server.js'], { cwd: path.join(root, 'server') })
run('staff portal', 'npm run dev:api --prefix client -- --port 5173 --strictPort', [], { shell: true })
run('public website', 'npm run dev --prefix public-site -- --port 3000', [], {
  shell: true, env: { ...process.env, NEXT_PUBLIC_API_URL: 'http://localhost:5050' },
})

const ready = await Promise.all(['http://localhost:5050/api/public/release', 'http://localhost:5173', 'http://localhost:3000'].map(answers))
console.log(ready.every(Boolean) ? `
GeoFlora is running on this computer.

  Staff portal    http://localhost:5173/admin/access/sign-in
  Public website  http://localhost:3000
  Accounts        ${accountsFile}

Emails are not sent. They are printed here, with any temporary password or reset link.
Press Ctrl+C to stop.
` : 'Something did not answer. Read the messages above.')
