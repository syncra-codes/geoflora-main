import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const publicOutput = join(root, 'public-site', 'out')
const staffOutput = join(root, 'client', 'dist')
const combinedOutput = join(root, 'dist-web')

if (!existsSync(join(publicOutput, 'index.html')) || !existsSync(join(staffOutput, 'index.html'))) {
  throw new Error('Build both public-site and client before assembling the web output.')
}
if (dirname(combinedOutput) !== root || !combinedOutput.startsWith(root + sep)) {
  throw new Error('Refusing to remove a build output outside the repository.')
}

rmSync(combinedOutput, { recursive: true, force: true })
mkdirSync(combinedOutput)
cpSync(staffOutput, combinedOutput, { recursive: true })
renameSync(join(combinedOutput, 'index.html'), join(combinedOutput, 'staff.html'))
cpSync(publicOutput, combinedOutput, { recursive: true })

// Next's static export stores segment data in folders, while client navigation
// requests the equivalent dot-separated .txt path on a plain static host.
function addSegmentAliases(directory, parts = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const pathParts = [...parts, entry.name]
    const path = join(directory, entry.name)
    if (entry.isDirectory()) {
      addSegmentAliases(path, pathParts)
      continue
    }
    const segmentIndex = pathParts.findIndex((part) => part.startsWith('__next.'))
    if (segmentIndex < 0 || segmentIndex === pathParts.length - 1 || !entry.name.endsWith('.txt')) continue
    const alias = join(combinedOutput, ...pathParts.slice(0, segmentIndex), pathParts.slice(segmentIndex).join('.'))
    copyFileSync(path, alias)
  }
}
addSegmentAliases(combinedOutput)
console.log('Built dist-web: public pages at / and staff app at /staff.html')
