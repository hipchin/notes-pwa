import { useEffect, useRef } from 'react'
import type { VisibleBlock } from '../types'

interface Props {
  item: VisibleBlock
  canIndent: boolean
  canOutdent: boolean
  registerRef: (id: string, el: HTMLTextAreaElement | null) => void
  onChangeText: (id: string, text: string) => void
  onBlur: (id: string) => void
  onToggleCollapse: (id: string) => void
  onIndent: (id: string) => void
  onOutdent: (id: string) => void
  onEnter: (id: string) => void
  onBackspace: (id: string, empty: boolean) => void
  onDelete: (id: string) => void
  onArrowUp: (id: string) => void
  onArrowDown: (id: string) => void
}

export default function OutlineRow({
  item,
  canIndent,
  canOutdent,
  registerRef,
  onChangeText,
  onBlur,
  onToggleCollapse,
  onIndent,
  onOutdent,
  onEnter,
  onBackspace,
  onDelete,
  onArrowUp,
  onArrowDown,
}: Props) {
  const { block, depth, hasChildren } = item
  const elRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    const el = elRef.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
  }, [block.text])

  return (
    <div className="outline-row" style={{ paddingLeft: depth * 22 }}>
      <div className="outline-row-controls">
        <button
          type="button"
          className={`collapse-btn${hasChildren ? '' : ' spacer'}`}
          onClick={() => onToggleCollapse(block.id)}
          aria-label={block.collapsed ? '展開する' : '折りたたむ'}
          tabIndex={hasChildren ? 0 : -1}
        >
          {block.collapsed ? '▸' : '▾'}
        </button>
        <span className={`bullet${hasChildren ? ' has-children' : ''}`} aria-hidden="true" />
      </div>
      <textarea
        ref={(el) => {
          elRef.current = el
          registerRef(block.id, el)
        }}
        className="outline-text"
        rows={1}
        value={block.text}
        placeholder="入力..."
        onChange={(e) => onChangeText(block.id, e.target.value)}
        onBlur={() => onBlur(block.id)}
        onKeyDown={(e) => {
          const el = e.currentTarget
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            onEnter(block.id)
          } else if (e.key === 'Tab' && !e.shiftKey) {
            e.preventDefault()
            onIndent(block.id)
          } else if (e.key === 'Tab' && e.shiftKey) {
            e.preventDefault()
            onOutdent(block.id)
          } else if (e.key === 'Backspace' && el.selectionStart === 0 && el.selectionEnd === 0) {
            e.preventDefault()
            onBackspace(block.id, block.text.length === 0)
          } else if (e.key === 'ArrowUp' && el.selectionStart === 0 && el.selectionEnd === 0) {
            e.preventDefault()
            onArrowUp(block.id)
          } else if (
            e.key === 'ArrowDown' &&
            el.selectionStart === el.value.length &&
            el.selectionEnd === el.value.length
          ) {
            e.preventDefault()
            onArrowDown(block.id)
          }
        }}
      />
      <div className="outline-row-actions">
        <button
          type="button"
          onClick={() => onOutdent(block.id)}
          disabled={!canOutdent}
          aria-label="左へ移動（アウトデント）"
          title="左へ移動"
        >
          ⇤
        </button>
        <button
          type="button"
          onClick={() => onIndent(block.id)}
          disabled={!canIndent}
          aria-label="右へ移動（インデント）"
          title="右へ移動"
        >
          ⇥
        </button>
        <button type="button" onClick={() => onDelete(block.id)} aria-label="この行を削除" title="削除">
          ×
        </button>
      </div>
    </div>
  )
}
