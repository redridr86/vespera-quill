import { mkdir, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { libraryRoot } from './library-fs.mjs'

const DEMO = {
  characters: [
    { id: 'pc-garrick', name: 'Garrick of Thornvale', title: 'Ally · Warrior', description: 'A weathered human warrior who once held the Northmarch wall.' },
    { id: 'ally-lyria', name: 'Lyria Ashenwood', title: 'Ally · Mage', description: 'An elf mage whose frost-light still answers when the dead stir.' },
    { id: 'rival-malrik', name: 'Malrik the Crow', title: 'Rival · Rogue', description: 'A rival who sells secrets from the burned banners.' },
    { id: 'npc-maren', name: 'Old Maren', title: 'Patron · NPC', description: 'The last archivist of the Northmarch.' },
    { id: 'enemy-sentinel', name: 'Ashen Sentinel', title: 'Undead Construct', description: 'A blackened guardian of the gate.' },
  ],
  personas: [
    { id: 'persona-wanderer', name: 'Wanderer', title: 'Player Persona', description: 'A traveler standing before the Ashen Gate.' },
    { id: 'persona-scribe', name: 'Ashen Scribe', title: 'Player Persona', description: 'A quiet scribe recording what the gate remembers.' },
  ],
}

async function isEmptyDir(dir) {
  try {
    const entries = await readdir(dir)
    return entries.filter((name) => name !== '.gitkeep').length === 0
  } catch {
    return true
  }
}

export async function seedDemoLibrary(appRoot) {
  const root = libraryRoot(appRoot)
  for (const [kind, items] of Object.entries(DEMO)) {
    const dir = path.join(root, kind)
    await mkdir(dir, { recursive: true })
    if (!(await isEmptyDir(dir))) continue
    for (const item of items) {
      const itemDir = path.join(dir, item.id)
      await mkdir(itemDir, { recursive: true })
      await writeFile(path.join(itemDir, 'meta.json'), JSON.stringify({ ...item, kind, updatedAt: Date.now() }, null, 2))
    }
  }

  const imagesDir = path.join(root, 'images')
  await mkdir(imagesDir, { recursive: true })
  if (await isEmptyDir(imagesDir)) {
    const itemDir = path.join(imagesDir, 'demo-ashen-gate')
    await mkdir(itemDir, { recursive: true })
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="100%" height="100%" fill="#12182c"/><text x="32" y="190" fill="#d4b06a" font-size="28">Ashen Gate demo image</text></svg>`
    await writeFile(path.join(itemDir, 'meta.json'), JSON.stringify({ id: 'demo-ashen-gate', name: 'Ashen Gate demo', kind: 'images', updatedAt: Date.now() }, null, 2))
    await writeFile(path.join(itemDir, 'image.svg'), svg)
  }
}
