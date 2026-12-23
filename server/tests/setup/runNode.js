import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { testUri } from './testDb.js'

export const serverDir = fileURLToPath(new URL('../../', import.meta.url))

// Starts a fresh Node process that cannot see server/.env or the shell's settings.
export function spawnNode(args, env = {}) {
  const base = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    DOTENV_CONFIG_PATH: 'tests/setup/no-such.env',
    NODE_ENV: 'development',
    MONGODB_URI: testUri,
  }
  const child = spawn(process.execPath, args, { cwd: serverDir, env: { ...base, ...env } })
  child.output = ''
  child.stdout.on('data', chunk => { child.output += chunk })
  child.stderr.on('data', chunk => { child.output += chunk })
  child.exited = new Promise(resolve => child.on('close', code => resolve(code)))
  return child
}

export async function runNode(args, env) {
  const child = spawnNode(args, env)
  const code = await child.exited
  return { code, output: child.output }
}
