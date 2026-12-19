import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('../dist-web/', import.meta.url)))
const port = Number(process.env.PORT || 4173)
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain' }
const staffPath = /^\/(super-admin|admin|catalog|verification|verifier)(\/|$)/

createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
  const name = staffPath.test(pathname) ? 'staff.html' : pathname === '/' ? 'index.html' : pathname.slice(1)
  let file = resolve(root, name)
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(400).end()
    return
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = resolve(root, `${name}.html`)
  if (!existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end('Not found')
    return
  }
  response.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' })
  createReadStream(file).pipe(response)
}).listen(port, '127.0.0.1', () => console.log(`Combined site: http://127.0.0.1:${port}`))
