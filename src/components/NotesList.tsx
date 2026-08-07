import type { FontSize, Note } from '../types'
import SettingsMenu, { type SyncStatus, type UpdateCheckStatus } from './SettingsMenu'

interface Props {
  notes: Note[]
  onOpen: (id: string) => void
  onCreate: () => void
  onDelete: (id: string) => void
  fontSize: FontSize
  onChangeFontSize: (size: FontSize) => void
  offlineReady: boolean
  syncStatus: SyncStatus
  userEmail?: string
  onGoToLogin: () => void
  onSignOut: () => void
  onCheckForUpdate: () => void
  updateCheckStatus: UpdateCheckStatus
}

function formatRelative(ts: number): string {
  const diffMs = Date.now() - ts
  const minutes = Math.round(diffMs / 60000)
  if (minutes < 1) return 'たった今'
  if (minutes < 60) return `${minutes}分前`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}時間前`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}日前`
  return new Date(ts).toLocaleDateString('ja-JP')
}

export default function NotesList({
  notes,
  onOpen,
  onCreate,
  onDelete,
  fontSize,
  onChangeFontSize,
  offlineReady,
  syncStatus,
  userEmail,
  onGoToLogin,
  onSignOut,
  onCheckForUpdate,
  updateCheckStatus,
}: Props) {
  return (
    <div className="app">
      <div className="topbar">
        <div className="topbar-title">Notes</div>
        <SettingsMenu
          fontSize={fontSize}
          onChangeFontSize={onChangeFontSize}
          offlineReady={offlineReady}
          syncStatus={syncStatus}
          userEmail={userEmail}
          onGoToLogin={onGoToLogin}
          onSignOut={onSignOut}
          onCheckForUpdate={onCheckForUpdate}
          updateCheckStatus={updateCheckStatus}
        />
      </div>

      {notes.length === 0 ? (
        <div className="notes-list-empty">
          まだノートがありません。
          <br />
          右下の + ボタンから作成してください。
        </div>
      ) : (
        <div className="notes-list">
          {notes.map((note) => (
            <div key={note.id} className="note-card" onClick={() => onOpen(note.id)}>
              <div className="note-card-main">
                <div className="note-card-title">{note.title || '無題のノート'}</div>
                <div className="note-card-meta">{formatRelative(note.updatedAt)}</div>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="ノートを削除"
                title="削除"
                onClick={(e) => {
                  e.stopPropagation()
                  if (window.confirm('このノートを削除しますか？この操作は取り消せません。')) {
                    onDelete(note.id)
                  }
                }}
              >
                🗑
              </button>
            </div>
          ))}
        </div>
      )}

      <button type="button" className="fab" onClick={onCreate} aria-label="新しいノートを作成">
        +
      </button>
    </div>
  )
}
