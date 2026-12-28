// Exits 2 when npm install is needed: a dependency folder is missing from
// node_modules, or package.json / package-lock.json changed since the last install.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const root = process.cwd()
const stampFile = path.join(root, '.vq-package-version')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

export function depsFingerprint() {
  const hash = crypto.createHash('sha256')
  hash.update(JSON.stringify({ d: pkg.dependencies ?? {}, dd: pkg.devDependencies ?? {} }))
  const lock = path.join(root, 'package-lock.json')
  if (fs.existsSync(lock)) hash.update(fs.readFileSync(lock))
  return `${pkg.version}:${hash.digest('hex').slice(0, 16)}`
}

if (process.argv.includes('--write')) {
  fs.writeFileSync(stampFile, depsFingerprint())
  process.exit(0)
}

const missing = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) })
  .filter((name) => !fs.existsSync(path.join(root, 'node_modules', ...name.split('/'), 'package.json')))
if (missing.length) {
  console.log(`Missing packages: ${missing.join(', ')}`)
  process.exit(2)
}
const prev = fs.existsSync(stampFile) ? fs.readFileSync(stampFile, 'utf8').trim() : ''
if (prev !== depsFingerprint()) {
  console.log('Dependency list changed since the last install.')
  process.exit(2)
}
process.exit(0)
