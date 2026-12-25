import { isSafeLibraryId, libraryFolderName, type LibraryKind } from './libraryPaths'
import { idbDelete, idbGetBlob, idbList, idbPut, type LibraryRecord } from './libraryStore'
import { reportError } from './errorReport'

export type { LibraryRecord }

let bridgeAvailable: boolean | null = null
let bridgeCheckedAt = 0

async function detectBridge(force = false): Promise<boolean> {
  const stale = Date.now() - bridgeCheckedAt > 4000
  if (!force && bridgeAvailable !== null && !(bridgeAvailable === false && stale)) return bridgeAvailable
  try {
    const res = await fetch('./api/library/status')
    const json = (await res.json()) as { ok?: boolean; bridge?: string }
    bridgeAvailable = Boolean(res.ok && json.ok && json.bridge === 'filesystem')
  } catch (error) {
    bridgeAvailable = false
    reportError({
      source: 'library',
      message: error instanceof Error ? error.message : 'Library bridge unavailable',
      details: { fallback: 'indexeddb' },
    })
  }
  bridgeCheckedAt = Date.now()
  return bridgeAvailable
}

export async function libraryBridgeMode(): Promise<'filesystem' | 'indexeddb'> {
  return (await detectBridge()) ? 'filesystem' : 'indexeddb'
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      resolve(result.includes(',') ? result.split(',')[1] : result)
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function attachPreview(record: LibraryRecord): Promise<LibraryRecord> {
  if (await detectBridge()) {
    if (record.imageName) {
      return { ...record, imageUrl: `./api/library/${record.kind}/${record.id}/image?t=${record.updatedAt}` }
    }
    return record
  }
  const blob = await idbGetBlob(record.kind, record.id)
  if (!blob) return record
  return { ...record, imageUrl: URL.createObjectURL(blob) }
}

async function listFromIndexedDb(kind: LibraryKind): Promise<LibraryRecord[]> {
  const records = await idbList(kind)
  return Promise.all(records.map(attachPreview))
}

export async function listLibrary(kind: LibraryKind): Promise<LibraryRecord[]> {
  if (await detectBridge()) {
    try {
      const res = await fetch(`./api/library/${kind}`)
      if (!res.ok) throw new Error(`Library list failed: ${res.status}`)
      const json = (await res.json()) as { items: Array<{ id: string; kind: LibraryKind; folder: string; meta: Record<string, unknown>; imageName?: string | null }> }
      const records = json.items.map((item) => ({
        id: item.id,
        kind: item.kind,
        name: String(item.meta.name ?? item.id),
        folder: item.folder,
        meta: item.meta,
        imageName: item.imageName ?? undefined,
        updatedAt: Number(item.meta.updatedAt ?? Date.now()),
      }))
      const disk = await Promise.all(records.map(attachPreview))
      if (disk.length) return disk
      const local = await listFromIndexedDb(kind)
      return local.length ? local : disk
    } catch (error) {
      reportError({
        source: 'library',
        message: error instanceof Error ? error.message : 'Library list failed',
        details: { kind, fallback: 'indexeddb' },
        stack: error instanceof Error ? error.stack : undefined,
      })
      bridgeAvailable = false
      return listFromIndexedDb(kind)
    }
  }
  return listFromIndexedDb(kind)
}

export async function saveLibraryItem(
  kind: LibraryKind,
  input: { id?: string; name: string; meta: Record<string, unknown>; blob?: Blob; imageName?: string },
): Promise<LibraryRecord> {
  const rawId = input.id ?? crypto.randomUUID()
  const folder = input.id && isSafeLibraryId(input.id) ? input.id : libraryFolderName(input.name, rawId)
  const record: LibraryRecord = {
    id: folder,
    kind,
    name: input.name,
    folder,
    meta: { ...input.meta, id: folder, name: input.name, kind },
    imageName: input.imageName,
    updatedAt: Date.now(),
  }

  if (await detectBridge()) {
    try {
      const payload: Record<string, unknown> = { meta: record.meta }
      if (input.blob) {
        payload.imageBase64 = await blobToBase64(input.blob)
        payload.imageName = input.imageName || 'image.bin'
        record.imageName = String(payload.imageName)
      }
      const res = await fetch(`./api/library/${kind}/${folder}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error(`Library save failed: ${res.status}`)
    } catch (error) {
      reportError({
        source: 'library',
        message: error instanceof Error ? error.message : 'Library disk save failed',
        details: { kind, id: folder, fallback: 'indexeddb' },
        stack: error instanceof Error ? error.stack : undefined,
      })
      bridgeAvailable = false
    }
  }

  await idbPut(record, input.blob)
  return attachPreview(record)
}

export async function deleteLibraryItem(kind: LibraryKind, id: string): Promise<void> {
  if (await detectBridge()) {
    try {
      const res = await fetch(`./api/library/${kind}/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(`Library delete failed: ${res.status}`)
    } catch (error) {
      reportError({
        source: 'library',
        message: error instanceof Error ? error.message : 'Library disk delete failed',
        details: { kind, id },
      })
    }
  }
  await idbDelete(kind, id)
}

export function resetLibraryBridgeCache(): void {
  bridgeAvailable = null
  bridgeCheckedAt = 0
}
