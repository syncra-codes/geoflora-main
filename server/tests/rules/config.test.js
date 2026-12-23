import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { buildConfig, requireConfig } from '../../config/index.js'
import { runNode, serverDir } from '../setup/runNode.js'

describe('buildConfig', () => {
  test('has local defaults for port, origins and proxy trust', () => {
    const config = buildConfig({})
    expect(config.port).toBe(5050)
    expect(config.corsOrigins).toEqual(['http://localhost:5173', 'http://localhost:3000'])
    expect(config.trustProxy).toBe(0)
    expect(config.mongodbUri).toBeUndefined()
  })

  test('reads a comma separated origin list and numbers', () => {
    const config = buildConfig({ CORS_ORIGINS: ' https://a.example , https://b.example ,', PORT: '6000', TRUST_PROXY: '1' })
    expect(config.corsOrigins).toEqual(['https://a.example', 'https://b.example'])
    expect(config.port).toBe(6000)
    expect(config.trustProxy).toBe(1)
  })

  test('uses the test database under NODE_ENV=test', () => {
    const env = { NODE_ENV: 'test', MONGODB_URI: 'mongodb://127.0.0.1/geoflora' }
    expect(buildConfig(env).mongodbUri).toBe('mongodb://127.0.0.1:27017/geoflora_test')
    expect(buildConfig({ ...env, MONGODB_URI_TEST: 'mongodb://127.0.0.1:1/x_test' }).mongodbUri)
      .toBe('mongodb://127.0.0.1:1/x_test')
  })

  test('requireConfig names every missing variable', () => {
    const config = buildConfig({ JWT_ACCESS_SECRET: 'a' })
    expect(() => requireConfig(config, ['mongodbUri', 'jwtAccessSecret', 'jwtRefreshSecret']))
      .toThrow('Missing required environment variables: MONGODB_URI, JWT_REFRESH_SECRET.')
  })
})

test('a value set only in the env file is used', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'geoflora-env-'))
  const file = path.join(dir, 'test.env')
  fs.writeFileSync(file, 'PORT=6123\n')
  const url = pathToFileURL(path.join(serverDir, 'config/index.js')).href
  const script = `const { config } = await import('${url}'); console.log(config.port)`

  const { code, output } = await runNode(['--input-type=module', '-e', script], { DOTENV_CONFIG_PATH: file })

  fs.rmSync(dir, { recursive: true })
  expect(output.trim()).toBe('6123')
  expect(code).toBe(0)
})
