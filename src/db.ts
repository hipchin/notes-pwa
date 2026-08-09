import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Block, FontSize, Note } from './types'

interface NotesDB extends DBSchema {
  notes: {
    key: string
    value: Note
    indexes: { 'by-updatedAt': number }
  }
  blocks: {
    key: string
    value: Block
    indexes: { 'by-noteId': string }
  }
  settings: {
    key: string
    value: { key: string; value: unknown }
  }
}

const DB_NAME = 'notes-pwa'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<NotesDB>> | null = null

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<NotesDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const notes = db.createObjectStore('notes', { keyPath: 'id' })
        notes.createIndex('by-updatedAt', 'updatedAt')

        const blocks = db.createObjectStore('blocks', { keyPath: 'id' })
        blocks.createIndex('by-noteId', 'noteId')

        db.createObjectStore('settings', { keyPath: 'key' })
      },
    })
  }
  return dbPromise
}

export async function listNotes(): Promise<Note[]> {
  const db = await getDB()
  const notes = await db.getAllFromIndex('notes', 'by-updatedAt')
  return notes.reverse()
}

export async function createNote(): Promise<Note> {
  const db = await getDB()
  const now = Date.now()
  const note: Note = { id: crypto.randomUUID(), title: '無題のノート', createdAt: now, updatedAt: now }
  await db.put('notes', note)
  return note
}

export async function saveNote(note: Note) {
  const db = await getDB()
  await db.put('notes', note)
}

export async function deleteNote(id: string) {
  const db = await getDB()
  const tx = db.transaction(['notes', 'blocks'], 'readwrite')
  await tx.objectStore('notes').delete(id)
  const blockIndex = tx.objectStore('blocks').index('by-noteId')
  let cursor = await blockIndex.openCursor(IDBKeyRange.only(id))
  while (cursor) {
    await cursor.delete()
    cursor = await cursor.continue()
  }
  await tx.done
}

export async function listBlocks(noteId: string): Promise<Block[]> {
  const db = await getDB()
  const stored = await db.getAllFromIndex('blocks', 'by-noteId', noteId)
  const normalized = stored.map((block) => {
    const type = (block as Partial<Block>).type
    return type === 'heading' || type === 'subheading' || type === 'paragraph'
      ? block
      : { ...block, type: 'paragraph' as const }
  })

  // IndexedDB object stores accept additional fields, so no schema/version change is
  // needed. Persist the default once so legacy rows are migrated on first read.
  const migrated = normalized.filter((block, index) => block !== stored[index])
  if (migrated.length > 0) await putBlocks(migrated)
  return normalized
}

export async function putBlocks(blocks: Block[]) {
  if (blocks.length === 0) return
  const db = await getDB()
  const tx = db.transaction('blocks', 'readwrite')
  await Promise.all(blocks.map((b) => tx.store.put(b)))
  await tx.done
}

export async function deleteBlocks(ids: string[]) {
  if (ids.length === 0) return
  const db = await getDB()
  const tx = db.transaction('blocks', 'readwrite')
  await Promise.all(ids.map((id) => tx.store.delete(id)))
  await tx.done
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const db = await getDB()
  const row = await db.get('settings', key)
  return row ? (row.value as T) : fallback
}

export async function setSetting(key: string, value: FontSize | unknown) {
  const db = await getDB()
  await db.put('settings', { key, value })
}
