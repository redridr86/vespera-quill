export interface StorageAdapter {
  readonly kind: 'indexeddb' | 'localstorage' | 'memory' | 'tauri-sqlite'
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

const DB_NAME = 'vespera-quill'
const STORE = 'kv'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export class IndexedDbAdapter implements StorageAdapter {
  readonly kind = 'indexeddb' as const

  async get(key: string): Promise<string | null> {
    const db = await openDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly')
      const req = tx.objectStore(STORE).get(key)
      req.onsuccess = () => resolve((req.result as string | undefined) ?? null)
      req.onerror = () => reject(req.error)
    })
  }

  async set(key: string, value: string): Promise<void> {
    const db = await openDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(value, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  }

  async remove(key: string): Promise<void> {
    const db = await openDb()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  }
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly kind = 'localstorage' as const
  async get(key: string): Promise<string | null> {
    return localStorage.getItem(key)
  }
  async set(key: string, value: string): Promise<void> {
    localStorage.setItem(key, value)
  }
  async remove(key: string): Promise<void> {
    localStorage.removeItem(key)
  }
}

export class MemoryAdapter implements StorageAdapter {
  readonly kind = 'memory' as const
  private data = new Map<string, string>()
  async get(key: string): Promise<string | null> {
    return this.data.get(key) ?? null
  }
  async set(key: string, value: string): Promise<void> {
    this.data.set(key, value)
  }
  async remove(key: string): Promise<void> {
    this.data.delete(key)
  }
}

/** Placeholder for a future Tauri SQLite adapter. Web preview uses IndexedDB. */
export class TauriSqliteAdapter implements StorageAdapter {
  readonly kind = 'tauri-sqlite' as const
  private fallback: StorageAdapter
  constructor(fallback: StorageAdapter) {
    this.fallback = fallback
  }
  get(key: string): Promise<string | null> {
    return this.fallback.get(key)
  }
  set(key: string, value: string): Promise<void> {
    return this.fallback.set(key, value)
  }
  remove(key: string): Promise<void> {
    return this.fallback.remove(key)
  }
}

export function createStorageAdapter(): StorageAdapter {
  const web =
    typeof indexedDB !== 'undefined'
      ? new IndexedDbAdapter()
      : typeof localStorage !== 'undefined'
        ? new LocalStorageAdapter()
        : new MemoryAdapter()
  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
  return isTauri ? new TauriSqliteAdapter(web) : web
}

export const storage = createStorageAdapter()

export const STORAGE_KEY = 'vespera-quill-studio-v1'
