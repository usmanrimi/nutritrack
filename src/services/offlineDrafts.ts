/**
 * Temporary Offline Field Draft Store (IndexedDB — NOT localStorage)
 *
 * Used strictly for health-worker field measurement drafting when connectivity
 * is unavailable. Drafts are NEVER marked as saved to the server until an
 * explicit sync succeeds, and are cleared on logout.
 */

const DB_NAME = 'nutritrack_field_drafts_v1'
const STORE_NAME = 'measurement_drafts'

export interface MeasurementDraft {
  clientDraftId: string
  childId: string
  childLabel: string
  measurementDate: string
  weightKg: number
  heightCm: number
  notes: string
  createdAt: string
  syncStatus: 'unsynced' | 'conflict' | 'error'
  lastError?: string
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in this browser.'))
      return
    }
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'clientDraftId' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function saveDraft(draft: MeasurementDraft): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(draft)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function listDrafts(): Promise<MeasurementDraft[]> {
  try {
    const db = await openDb()
    const rows = await new Promise<MeasurementDraft[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => resolve((req.result as MeasurementDraft[]) || [])
      req.onerror = () => reject(req.error)
    })
    db.close()
    return rows
  } catch {
    return []
  }
}

export async function deleteDraft(clientDraftId: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(clientDraftId)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function clearAllDrafts(): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // ignore
  }
}
