#!/usr/bin/env node
import { createWriteStream } from 'node:fs'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { inflateRawSync } from 'node:zlib'
import { artDirIsEmpty, ensureArtDir, writeArtManifest } from './compendium-art-fs.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const PACK_URL = 'https://github.com/redridr86/vespera-quill/releases/latest/download/compendium-art-pack.zip'

function readU32(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)
}

function findEocd(bytes) {
  for (let i = bytes.length - 22; i >= 0; i -= 1) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) return i
  }
  return -1
}

export async function extractZip(buffer, destDir) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const eocd = findEocd(bytes)
  if (eocd < 0) throw new Error('Downloaded art pack is not a valid zip.')
  const count = bytes[eocd + 10] | (bytes[eocd + 11] << 8)
  let offset = readU32(bytes, eocd + 16)
  await mkdir(destDir, { recursive: true })
  let extracted = 0
  for (let i = 0; i < count && offset + 46 <= bytes.length; i += 1) {
    if (!(bytes[offset] === 0x50 && bytes[offset + 1] === 0x4b && bytes[offset + 2] === 0x01 && bytes[offset + 3] === 0x02)) break
    const method = bytes[offset + 10] | (bytes[offset + 11] << 8)
    const compressed = readU32(bytes, offset + 20)
    const nameLen = bytes[offset + 28] | (bytes[offset + 29] << 8)
    const extraLen = bytes[offset + 30] | (bytes[offset + 31] << 8)
    const commentLen = bytes[offset + 32] | (bytes[offset + 33] << 8)
    const localOffset = readU32(bytes, offset + 42)
    const name = new TextDecoder().decode(bytes.slice(offset + 46, offset + 46 + nameLen)).replace(/\\/g, '/')
    offset += 46 + nameLen + extraLen + commentLen
    if (!name || name.endsWith('/') || name.includes('..')) continue
    const base = path.basename(name)
    if (base !== 'manifest.json' && base !== 'README.md' && !base.endsWith('.webp')) continue
    const localNameLen = bytes[localOffset + 26] | (bytes[localOffset + 27] << 8)
    const localExtraLen = bytes[localOffset + 28] | (bytes[localOffset + 29] << 8)
    const dataStart = localOffset + 30 + localNameLen + localExtraLen
    const data = bytes.slice(dataStart, dataStart + compressed)
    const out = method === 0 ? data : method === 8 ? inflateRawSync(data) : null
    if (!out) continue
    await writeFile(path.join(destDir, base), out)
    extracted += 1
  }
  return extracted
}

export async function downloadCompendiumArtPack(appRoot = root, url = PACK_URL) {
  await ensureArtDir(appRoot)
  if (!(await artDirIsEmpty(appRoot))) {
    return { skipped: true, reason: 'compendium-art already has files' }
  }
  const res = await fetch(url, { redirect: 'follow' })
  if (!res.ok) {
    return { skipped: true, reason: `No art pack release is available yet (HTTP ${res.status}).` }
  }
  const zipPath = path.join(tmpdir(), `vespera-compendium-art-${Date.now()}.zip`)
  await pipeline(res.body, createWriteStream(zipPath))
  const { readFile } = await import('node:fs/promises')
  const extracted = await extractZip(await readFile(zipPath), path.join(appRoot, 'compendium-art'))
  await rm(zipPath, { force: true })
  await writeArtManifest(appRoot)
  const names = await readdir(path.join(appRoot, 'compendium-art'))
  return { skipped: false, extracted, files: names.length }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  try {
    const result = await downloadCompendiumArtPack()
    if (result.skipped) {
      console.log(`Compendium art pack: ${result.reason}`)
      console.log('The app will use built-in art plates until a GitHub Release art pack is uploaded.')
    } else {
      console.log(`Downloaded and extracted ${result.extracted} art pack file(s).`)
    }
  } catch (error) {
    console.log('Could not download the optional compendium art pack.')
    console.log(error instanceof Error ? error.message : String(error))
    console.log('Install will continue. You can add art later with generate-compendium-art.')
  }
}
