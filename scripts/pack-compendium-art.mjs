#!/usr/bin/env node
import { createWriteStream } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateRawSync } from 'node:zlib'
import { writeArtManifest } from './compendium-art-fs.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')

function crc32(buf) {
  let crc = ~0
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i]
    for (let j = 0; j < 8; j += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return ~crc >>> 0
}

function dosDateTime(date = new Date()) {
  const dosTime = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((Math.floor(date.getSeconds() / 2)) & 0x1f)
  const dosDate = (((date.getFullYear() - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0xf) << 5) | (date.getDate() & 0x1f)
  return { dosTime, dosDate }
}

function u16(value) {
  const buf = Buffer.alloc(2)
  buf.writeUInt16LE(value)
  return buf
}

function u32(value) {
  const buf = Buffer.alloc(4)
  buf.writeUInt32LE(value)
  return buf
}

export async function packCompendiumArt(appRoot = root, outFile = path.join(appRoot, 'compendium-art-pack.zip')) {
  await writeArtManifest(appRoot)
  const dir = path.join(appRoot, 'compendium-art')
  const names = (await readdir(dir)).filter((name) => name === 'manifest.json' || name.endsWith('.webp') || name === 'README.md')
  const locals = []
  const centrals = []
  let offset = 0
  const { dosTime, dosDate } = dosDateTime()

  for (const name of names) {
    const filePath = path.join(dir, name)
    const info = await stat(filePath)
    if (!info.isFile()) continue
    const data = await readFile(filePath)
    const compressed = deflateRawSync(data)
    const nameBuf = Buffer.from(name)
    const crc = crc32(data)
    const local = Buffer.concat([
      Buffer.from('PK\u0003\u0004'),
      u16(20), u16(0), u16(8), u16(dosTime), u16(dosDate),
      u32(crc), u32(compressed.length), u32(data.length),
      u16(nameBuf.length), u16(0), nameBuf, compressed,
    ])
    const central = Buffer.concat([
      Buffer.from('PK\u0001\u0002'),
      u16(20), u16(20), u16(0), u16(8), u16(dosTime), u16(dosDate),
      u32(crc), u32(compressed.length), u32(data.length),
      u16(nameBuf.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset),
      nameBuf,
    ])
    locals.push(local)
    centrals.push(central)
    offset += local.length
  }

  const centralDir = Buffer.concat(centrals)
  const eocd = Buffer.concat([
    Buffer.from('PK\u0005\u0006'),
    u16(0), u16(0), u16(centrals.length), u16(centrals.length),
    u32(centralDir.length), u32(offset), u16(0),
  ])

  await new Promise((resolve, reject) => {
    const stream = createWriteStream(outFile)
    stream.on('error', reject)
    stream.on('finish', resolve)
    for (const chunk of locals) stream.write(chunk)
    stream.write(centralDir)
    stream.end(eocd)
  })
  return { outFile, files: names.length }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  const result = await packCompendiumArt()
  console.log(`Packed ${result.files} file(s) into ${path.relative(root, result.outFile)}`)
}
