import type { LibraryKind } from './libraryPaths'

export interface LibraryRecord {
  id: string
  kind: LibraryKind
  name: string
  folder: string
  meta: Record<string, unknown>
  imageName?: string
  imageUrl?: string
  updatedAt: number
}

const DB_NAME = 'vespera-quill-library'
const STORES: LibraryKind[] = ['characters', 'personas', 'images']
const BLOB_STORE = 'blobs'

function openLibraryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) db.createObjectStore(BLOB_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function idbList(kind: LibraryKind): Promise<LibraryRecord[]> {
  const db = await openLibraryDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(kind, 'readonly')
    const req = tx.objectStore(kind).getAll()
    req.onsuccess = () => resolve((req.result as LibraryRecord[]) ?? [])
    req.onerror = () => reject(req.error)
  })
}

export async function idbGet(kind: LibraryKind, id: string): Promise<LibraryRecord | null> {
  const db = await openLibraryDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(kind, 'readonly')
    const req = tx.objectStore(kind).get(id)
    req.onsuccess = () => resolve((req.result as LibraryRecord) ?? null)
    req.onerror = () => reject(req.error)
  })
}

export async function idbPut(record: LibraryRecord, blob?: Blob): Promise<void> {
  const db = await openLibraryDb()
  const tx = db.transaction([record.kind, BLOB_STORE], 'readwrite')
  tx.objectStore(record.kind).put(record)
  if (blob) tx.objectStore(BLOB_STORE).put(blob, `${record.kind}:${record.id}`)
  await txDone(tx)
}

export async function idbDelete(kind: LibraryKind, id: string): Promise<void> {
  const db = await openLibraryDb()
  const tx = db.transaction([kind, BLOB_STORE], 'readwrite')
  tx.objectStore(kind).delete(id)
  tx.objectStore(BLOB_STORE).delete(`${kind}:${id}`)
  await txDone(tx)
}

export async function idbGetBlob(kind: LibraryKind, id: string): Promise<Blob | null> {
  const db = await openLibraryDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readonly')
    const req = tx.objectStore(BLOB_STORE).get(`${kind}:${id}`)
    req.onsuccess = () => resolve((req.result as Blob) ?? null)
    req.onerror = () => reject(req.error)
  })
}
