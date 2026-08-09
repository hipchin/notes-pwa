import { useEffect, useRef, useState } from 'react'
import { deleteBlocks, listBlocks, putBlocks, saveNote } from '../db'
import {
  deleteBlockPromotingChildren,
  getVisibleBlocks,
  indent,
  insertAfter,
  insertFirstBlock,
  mergeWithPrevious,
  outdent,
  siblingsOf,
  toggleCollapsed,
  type OutlineResult,
} from '../outline'
import type { Block, BlockType, FontSize, Note } from '../types'
import OutlineRow from './OutlineRow'
import SettingsMenu from './SettingsMenu'

interface Props {
  note: Note
  onBack: () => void
  onTitleChange: (title: string) => void
  fontSize: FontSize
  onChangeFontSize: (size: FontSize) => void
  offlineReady: boolean
}

interface PendingFocus {
  id: string
  pos?: number | 'start' | 'end'
}

export default function NoteEditor({ note, onBack, onTitleChange, fontSize, onChangeFontSize, offlineReady }: Props) {
  const [blocks, setBlocks] = useState<Block[]>([])
  const [loading, setLoading] = useState(true)
  const [title, setTitle] = useState(note.title)
  const [pendingFocus, setPendingFocus] = useState<PendingFocus | null>(null)

  const refs = useRef<Map<string, HTMLTextAreaElement>>(new Map())
  const saveTimers = useRef<Map<string, number>>(new Map())
  const titleTimer = useRef<number | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setTitle(note.title)
    listBlocks(note.id).then((loaded) => {
      if (!alive) return
      if (loaded.length === 0) {
        const result = insertFirstBlock(note.id)
        setBlocks(result.blocks)
        putBlocks(result.changed).catch(console.error)
        setPendingFocus({ id: result.focusId!, pos: 'end' })
      } else {
        setBlocks(loaded)
      }
      setLoading(false)
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.id])

  useEffect(() => {
    if (!pendingFocus) return
    const el = refs.current.get(pendingFocus.id)
    if (el) {
      el.focus()
      const len = el.value.length
      const pos = pendingFocus.pos
      const p = pos === 'end' || pos === undefined ? len : pos === 'start' ? 0 : Math.min(pos, len)
      el.setSelectionRange(p, p)
    }
    setPendingFocus(null)
  }, [pendingFocus])

  useEffect(() => {
    return () => {
      for (const timer of saveTimers.current.values()) window.clearTimeout(timer)
      if (titleTimer.current) window.clearTimeout(titleTimer.current)
    }
  }, [])

  useEffect(() => {
    if (loading || blocks.length > 0) return
    const result = insertFirstBlock(note.id)
    setBlocks(result.blocks)
    putBlocks(result.changed).catch(console.error)
    setPendingFocus({ id: result.focusId!, pos: 'end' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, blocks.length, note.id])

  function applyResult(result: OutlineResult) {
    setBlocks(result.blocks)
    if (result.changed.length) putBlocks(result.changed).catch(console.error)
    if (result.removedIds?.length) deleteBlocks(result.removedIds).catch(console.error)
    if (result.changed.length || result.removedIds?.length) {
      saveNote({ ...note, updatedAt: Date.now() }).catch(console.error)
    }
    if (result.focusId) {
      setPendingFocus({
        id: result.focusId,
        pos: result.focusCursorPos ?? (result.focusAtStart ? 'start' : 'end'),
      })
    }
  }

  function scheduleSave(block: Block) {
    const existing = saveTimers.current.get(block.id)
    if (existing) window.clearTimeout(existing)
    const timer = window.setTimeout(() => {
      saveTimers.current.delete(block.id)
      putBlocks([block]).catch(console.error)
      saveNote({ ...note, updatedAt: Date.now() }).catch(console.error)
    }, 400)
    saveTimers.current.set(block.id, timer)
  }

  function flushSave(id: string) {
    const timer = saveTimers.current.get(id)
    if (!timer) return
    window.clearTimeout(timer)
    saveTimers.current.delete(id)
    const block = blocks.find((b) => b.id === id)
    if (block) putBlocks([block]).catch(console.error)
  }

  function handleChangeText(id: string, text: string) {
    const next = blocks.map((b) => (b.id === id ? { ...b, text } : b))
    setBlocks(next)
    const block = next.find((b) => b.id === id)
    if (block) scheduleSave(block)
  }

  function handleChangeType(id: string, type: BlockType) {
    const block = blocks.find((candidate) => candidate.id === id)
    if (!block || block.type === type) return
    applyResult({
      blocks: blocks.map((candidate) => (candidate.id === id ? { ...candidate, type } : candidate)),
      changed: [{ ...block, type }],
    })
  }

  function handleTitleChange(value: string) {
    setTitle(value)
    onTitleChange(value)
    if (titleTimer.current) window.clearTimeout(titleTimer.current)
    titleTimer.current = window.setTimeout(() => {
      saveNote({ ...note, title: value, updatedAt: Date.now() }).catch(console.error)
    }, 400)
  }

  function handleBackspace(id: string, empty: boolean) {
    if (empty) {
      applyResult(deleteBlockPromotingChildren(blocks, id))
    } else {
      applyResult(mergeWithPrevious(blocks, id))
    }
  }

  function handleArrowMove(id: string, direction: -1 | 1) {
    const visible = getVisibleBlocks(blocks)
    const idx = visible.findIndex((v) => v.block.id === id)
    const target = visible[idx + direction]
    if (target) setPendingFocus({ id: target.block.id, pos: 'end' })
  }

  const visible = getVisibleBlocks(blocks)

  return (
    <div className="app">
      <div className="topbar">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="ノート一覧に戻る" title="戻る">
          ←
        </button>
        <input
          className="note-title-input"
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="無題のノート"
          aria-label="ノートのタイトル"
        />
        <SettingsMenu fontSize={fontSize} onChangeFontSize={onChangeFontSize} offlineReady={offlineReady} />
      </div>

      {!loading && (
        <div className="outline">
          {visible.map((item) => {
            const siblings = siblingsOf(blocks, item.block.parentId)
            const idx = siblings.findIndex((b) => b.id === item.block.id)
            return (
              <OutlineRow
                key={item.block.id}
                item={item}
                canIndent={idx > 0}
                canOutdent={item.block.parentId !== null}
                registerRef={(id, el) => {
                  if (el) refs.current.set(id, el)
                  else refs.current.delete(id)
                }}
                onChangeText={handleChangeText}
                onChangeType={handleChangeType}
                onBlur={flushSave}
                onToggleCollapse={(id) => applyResult(toggleCollapsed(blocks, id))}
                onIndent={(id) => applyResult(indent(blocks, id))}
                onOutdent={(id) => applyResult(outdent(blocks, id))}
                onEnter={(id) => applyResult(insertAfter(blocks, note.id, id))}
                onBackspace={handleBackspace}
                onDelete={(id) => applyResult(deleteBlockPromotingChildren(blocks, id))}
                onArrowUp={(id) => handleArrowMove(id, -1)}
                onArrowDown={(id) => handleArrowMove(id, 1)}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
