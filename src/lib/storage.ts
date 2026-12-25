import type { AppSnapshot } from '../types'

export interface StorageAdapter {
  get<T>(key: string): Promise<T | null>
  set<T>(key: string, value: T): Promise<void>
  delete(key: string): Promise<void>
}

const DB_NAME = 'vespera-quill'
const STORE = 'kv'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export class IndexedDbAdapter implements StorageAdapter {
  async get<T>(key: string): Promise<T | null> {
    try {
      const db = await openDb()
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly')
        const req = tx.objectStore(STORE).get(key)
        req.onsuccess = () => resolve((req.result as T) ?? null)
        req.onerror = () => reject(req.error)
      })
    } catch {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : null
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    try {
      const db = await openDb()
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite')
        tx.objectStore(STORE).put(value, key)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      })
    } catch {
      localStorage.setItem(key, JSON.stringify(value))
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const db = await openDb()
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite')
        tx.objectStore(STORE).delete(key)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      })
    } catch {
      localStorage.removeItem(key)
    }
  }
}

/** Ready for a future Tauri SQLite backend. */
export class TauriSqliteAdapter implements StorageAdapter {
  constructor(private fallback: StorageAdapter) {}
  get<T>(key: string): Promise<T | null> {
    return this.fallback.get<T>(key)
  }
  set<T>(key: string, value: T): Promise<void> {
    return this.fallback.set(key, value)
  }
  delete(key: string): Promise<void> {
    return this.fallback.delete(key)
  }
}

/** Optional cloud sync hook. Phase 1 stores locally and leaves the interface ready. */
export class SupabaseSyncAdapter implements StorageAdapter {
  constructor(private local: StorageAdapter) {}
  get<T>(key: string): Promise<T | null> {
    return this.local.get<T>(key)
  }
  set<T>(key: string, value: T): Promise<void> {
    return this.local.set(key, value)
  }
  delete(key: string): Promise<void> {
    return this.local.delete(key)
  }
}

export const storage: StorageAdapter = new IndexedDbAdapter()
export const SNAPSHOT_KEY = 'vespera.snapshot.v2'

export async function loadSnapshot(): Promise<AppSnapshot | null> {
  return storage.get<AppSnapshot>(SNAPSHOT_KEY)
}

export async function saveSnapshot(snapshot: AppSnapshot): Promise<void> {
  await storage.set(SNAPSHOT_KEY, snapshot)
}
