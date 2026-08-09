import { useEffect, useRef, useState } from 'react'
import type { BlockType, VisibleBlock } from '../types'

const TYPE_OPTIONS: { type: BlockType; label: string }[] = [
  { type: 'heading', label: '見出し' },
  { type: 'subheading', label: 'サブタイトル' },
  { type: 'paragraph', label: '本文' },
]

interface Props {
  item: VisibleBlock
  canIndent: boolean
  canOutdent: boolean
  registerRef: (id: string, el: HTMLTextAreaElement | null) => void
  onChangeText: (id: string, text: string) => void
  onChangeType: (id: string, type: BlockType) => void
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
  onChangeType,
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
  const menuRef = useRef<HTMLDivElement | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeOption, setActiveOption] = useState(0)

  function openTypeMenu() {
    const current = TYPE_OPTIONS.findIndex((option) => option.type === block.type)
    setActiveOption(current < 0 ? 0 : current)
    setMenuOpen(true)
  }

  function chooseType(type: BlockType) {
    onChangeType(block.id, type)
    setMenuOpen(false)
    requestAnimationFrame(() => elRef.current?.focus())
  }

  useEffect(() => {
    const el = elRef.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
  }, [block.text])

  useEffect(() => {
    if (menuOpen) menuRef.current?.focus()
  }, [menuOpen])

  const typeLabel = TYPE_OPTIONS.find((option) => option.type === block.type)?.label ?? '本文'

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
        className={`outline-text outline-text--${block.type}`}
        rows={1}
        value={block.text}
        placeholder="入力..."
        aria-label={`${typeLabel}のテキスト`}
        onChange={(e) => {
          if (block.text === '' && e.target.value === '/') {
            openTypeMenu()
            return
          }
          onChangeText(block.id, e.target.value)
        }}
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
        <div className="block-type-control">
          <button
            type="button"
            className="block-type-button"
            onClick={() => (menuOpen ? setMenuOpen(false) : openTypeMenu())}
            aria-label={`ブロック種類（現在: ${typeLabel}）`}
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            title="ブロック種類"
          >
            {typeLabel}
          </button>
          {menuOpen && (
            <div
              ref={menuRef}
              className="block-type-menu"
              role="listbox"
              aria-label="ブロック種類を選択"
              aria-activedescendant={`block-type-${block.id}-${TYPE_OPTIONS[activeOption].type}`}
              tabIndex={0}
              onBlur={(event) => {
                if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) setMenuOpen(false)
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault()
                  const delta = event.key === 'ArrowDown' ? 1 : -1
                  setActiveOption((activeOption + delta + TYPE_OPTIONS.length) % TYPE_OPTIONS.length)
                } else if (event.key === 'Enter') {
                  event.preventDefault()
                  chooseType(TYPE_OPTIONS[activeOption].type)
                } else if (event.key === 'Escape') {
                  event.preventDefault()
                  setMenuOpen(false)
                  requestAnimationFrame(() => elRef.current?.focus())
                }
              }}
            >
              {TYPE_OPTIONS.map((option, index) => (
                <button
                  id={`block-type-${block.id}-${option.type}`}
                  key={option.type}
                  type="button"
                  role="option"
                  aria-selected={block.type === option.type}
                  className={index === activeOption ? 'active' : ''}
                  onPointerMove={() => setActiveOption(index)}
                  onClick={() => chooseType(option.type)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>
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
