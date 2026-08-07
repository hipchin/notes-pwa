import { useEffect, useRef, useState } from 'react'
import type { FontSize } from '../types'

const OPTIONS: { value: FontSize; label: string }[] = [
  { value: 'small', label: '小' },
  { value: 'medium', label: '中' },
  { value: 'large', label: '大' },
  { value: 'xlarge', label: '特大' },
]

interface Props {
  fontSize: FontSize
  onChangeFontSize: (size: FontSize) => void
  offlineReady: boolean
}

export default function SettingsMenu({ fontSize, onChangeFontSize, offlineReady }: Props) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handleClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  return (
    <div className="popover-wrap" ref={wrapRef}>
      <button
        type="button"
        className="icon-btn"
        onClick={() => setOpen((v) => !v)}
        aria-label="設定"
        title="設定"
      >
        ⚙
      </button>
      {open && (
        <div className="popover">
          <h4>文字の大きさ</h4>
          <div className="font-size-group">
            {OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={opt.value === fontSize ? 'active' : ''}
                onClick={() => onChangeFontSize(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="popover-status">
            {offlineReady ? '✓ オフラインで利用可能' : '読み込み中...'}
            <br />
            データはこの端末内（IndexedDB）に保存されています。
          </div>
        </div>
      )}
    </div>
  )
}
