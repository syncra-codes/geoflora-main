import { createServer } from 'node:net'
import { runNode, spawnNode } from '../setup/runNode.js'

const secrets = { JWT_ACCESS_SECRET: 'test-access', JWT_REFRESH_SECRET: 'test-refresh' }

function freePort() {
  return new Promise(resolve => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })
}

async function waitForHealth(port, child) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) break
    try {
      return await (await fetch(`http://localhost:${port}/health`)).json()
    } catch {
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }
  throw new Error(`Server never answered:\n${child.output}`)
}

test('server.js refuses to start without its secrets and does not print values', async () => {
  const { code, output } = await runNode(['server.js'], { JWT_ACCESS_SECRET: 'keep-me-private' })
  expect(code).toBe(1)
  expect(output).toContain('JWT_REFRESH_SECRET')
  expect(output).not.toContain('keep-me-private')
})

test('server.js connects and serves /health', async () => {
  const port = await freePort()
  const child = spawnNode(['server.js'], { ...secrets, PORT: String(port) })
  try {
    expect(await waitForHealth(port, child)).toEqual({ status: 'ok', service: 'geoflora-api' })
  } finally {
    child.kill()
    await child.exited
  }
})

test('server.js says which port it could not open', async () => {
  const blocker = createServer()
  await new Promise(resolve => blocker.listen(0, resolve))
  const { port } = blocker.address()

  const { code, output } = await runNode(['server.js'], { ...secrets, PORT: String(port) })

  blocker.close()
  expect(code).toBe(1)
  expect(output).toContain(`Cannot listen on port ${port}`)
})
