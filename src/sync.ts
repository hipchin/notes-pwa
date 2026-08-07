import { createClient, type RealtimeChannel, type Session } from '@supabase/supabase-js'
import {
  deleteBlocks as dbDeleteBlocks,
  deleteNote as dbDeleteNote,
  listBlocks,
  listNotes,
  putBlocks as dbPutBlocks,
  saveNote as dbSaveNote,
  setWriteHook,
} from './db'
import type { Block, Note } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase = url && anonKey ? createClient(url, anonKey) : null

export function isSyncConfigured(): boolean {
  return supabase !== null
}

interface NoteRow {
  id: string
  user_id: string
  title: string
  created_at: number
  updated_at: number
}

interface BlockRow {
  id: string
  note_id: string
  user_id: string
  parent_id: string | null
  text: string
  order: number
  collapsed: boolean
  updated_at: number
}

function noteToRow(note: Note, userId: string): NoteRow {
  return { id: note.id, user_id: userId, title: note.title, created_at: note.createdAt, updated_at: note.updatedAt }
}

function rowToNote(row: NoteRow): Note {
  return { id: row.id, title: row.title, createdAt: row.created_at, updatedAt: row.updated_at }
}

function blockToRow(block: Block, userId: string): BlockRow {
  return {
    id: block.id,
    note_id: block.noteId,
    user_id: userId,
    parent_id: block.parentId,
    text: block.text,
    order: block.order,
    collapsed: block.collapsed,
    updated_at: block.updatedAt,
  }
}

function rowToBlock(row: BlockRow): Block {
  return {
    id: row.id,
    noteId: row.note_id,
    parentId: row.parent_id,
    text: row.text,
    order: row.order,
    collapsed: row.collapsed,
    updatedAt: row.updated_at,
  }
}

let currentUserId: string | null = null

export async function signUp(email: string, password: string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { error } = await supabase.auth.signUp({ email, password })
  if (error) throw error
}

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signOut() {
  if (!supabase) return
  await supabase.auth.signOut()
}

export function onAuthChange(callback: (session: Session | null) => void): () => void {
  if (!supabase) return () => {}
  supabase.auth.getSession().then(({ data }) => callback(data.session))
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => callback(session))
  return () => subscription.unsubscribe()
}

async function pushNote(note: Note) {
  if (!supabase || !currentUserId) return
  const { error } = await supabase.from('notes').upsert(noteToRow(note, currentUserId))
  if (error) console.error('sync: push note failed', error)
}

async function pushDeleteNote(id: string) {
  if (!supabase || !currentUserId) return
  const { error } = await supabase.from('notes').delete().eq('id', id)
  if (error) console.error('sync: delete note failed', error)
}

async function pushBlocks(blocks: Block[]) {
  if (!supabase || !currentUserId || blocks.length === 0) return
  const { error } = await supabase.from('blocks').upsert(blocks.map((b) => blockToRow(b, currentUserId!)))
  if (error) console.error('sync: push blocks failed', error)
}

async function pushDeleteBlocks(ids: string[]) {
  if (!supabase || !currentUserId || ids.length === 0) return
  const { error } = await supabase.from('blocks').delete().in('id', ids)
  if (error) console.error('sync: delete blocks failed', error)
}

/**
 * Wires local IndexedDB writes to push to Supabase in the background.
 * Call once with the signed-in user's id; call with null on sign-out.
 */
export function setCurrentUser(userId: string | null) {
  currentUserId = userId
}

setWriteHook({
  onSaveNote: (note) => void pushNote(note),
  onDeleteNote: (id) => void pushDeleteNote(id),
  onPutBlocks: (blocks) => void pushBlocks(blocks),
  onDeleteBlocks: (ids) => void pushDeleteBlocks(ids),
})

/**
 * One-time reconciliation after sign-in: remote rows newer than (or missing from)
 * local storage are pulled in; local-only rows are pushed up. Deletions are not
 * inferred here (a note/block absent from the server just hasn't synced yet) —
 * deletes propagate live via the realtime subscription instead, so this is safe
 * to call even if a peer device is currently offline.
 */
export async function pullAndMerge(userId: string): Promise<void> {
  if (!supabase) return

  const [notesRes, blocksRes, localNotes] = await Promise.all([
    supabase.from('notes').select('*').eq('user_id', userId),
    supabase.from('blocks').select('*').eq('user_id', userId),
    listNotes(),
  ])
  if (notesRes.error) throw notesRes.error
  if (blocksRes.error) throw blocksRes.error

  const remoteNotes = (notesRes.data as NoteRow[]).map(rowToNote)
  const remoteBlocks = (blocksRes.data as BlockRow[]).map(rowToBlock)
  const localNoteById = new Map(localNotes.map((n) => [n.id, n]))
  const remoteNoteIds = new Set(remoteNotes.map((n) => n.id))

  for (const remote of remoteNotes) {
    const local = localNoteById.get(remote.id)
    if (!local || remote.updatedAt > local.updatedAt) {
      await dbSaveNote(remote, { silent: true })
    }
  }

  for (const local of localNotes) {
    if (!remoteNoteIds.has(local.id)) {
      await pushNote(local)
      const blocks = await listBlocks(local.id)
      await pushBlocks(blocks)
    }
  }

  const localBlocksByNote = new Map<string, Block[]>()
  for (const note of localNotes) {
    localBlocksByNote.set(note.id, await listBlocks(note.id))
  }
  const localBlockById = new Map<string, Block>()
  for (const blocks of localBlocksByNote.values()) {
    for (const b of blocks) localBlockById.set(b.id, b)
  }

  const toWrite: Block[] = []
  for (const remote of remoteBlocks) {
    const local = localBlockById.get(remote.id)
    if (!local || remote.updatedAt > local.updatedAt) {
      toWrite.push(remote)
    }
  }
  if (toWrite.length > 0) await dbPutBlocks(toWrite, { silent: true })
}

let channel: RealtimeChannel | null = null

/**
 * Subscribes to live changes from other devices for this user and applies
 * them to local storage. Returns an unsubscribe function.
 */
export function subscribeRealtime(userId: string, onChange: () => void): () => void {
  if (!supabase) return () => {}
  channel?.unsubscribe()

  channel = supabase
    .channel(`notes-sync-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'notes', filter: `user_id=eq.${userId}` },
      async (payload) => {
        if (payload.eventType === 'DELETE') {
          await dbDeleteNote((payload.old as NoteRow).id, { silent: true })
        } else {
          await dbSaveNote(rowToNote(payload.new as NoteRow), { silent: true })
        }
        onChange()
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'blocks', filter: `user_id=eq.${userId}` },
      async (payload) => {
        if (payload.eventType === 'DELETE') {
          await dbDeleteBlocks([(payload.old as BlockRow).id], { silent: true })
        } else {
          await dbPutBlocks([rowToBlock(payload.new as BlockRow)], { silent: true })
        }
        onChange()
      },
    )
    .subscribe()

  return () => {
    channel?.unsubscribe()
    channel = null
  }
}
