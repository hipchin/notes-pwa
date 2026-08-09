import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import './App.css'
import { CHANGELOG } from './changelog'
import { createNote, deleteNote, getSetting, listNotes, setSetting } from './db'
import NoteEditor from './components/NoteEditor'
import NotesList from './components/NotesList'
import { FONT_SIZE_PX, type FontSize, type Note } from './types'

export default function App() {
  const [notes, setNotes] = useState<Note[]>([])
  const [notesLoaded, setNotesLoaded] = useState(false)
  const [activeNote, setActiveNote] = useState<Note | null>(null)
  const [fontSize, setFontSize] = useState<FontSize>('medium')

  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({})

  useEffect(() => {
    listNotes().then((n) => {
      setNotes(n)
      setNotesLoaded(true)
    })
    getSetting<FontSize>('fontSize', 'medium').then(setFontSize)
  }, [])

  useEffect(() => {
    document.documentElement.style.setProperty('--font-size', `${FONT_SIZE_PX[fontSize]}px`)
  }, [fontSize])

  function refreshNotes() {
    listNotes().then(setNotes)
  }

  function handleOpen(id: string) {
    const note = notes.find((n) => n.id === id)
    if (note) setActiveNote(note)
  }

  async function handleCreate() {
    const note = await createNote()
    setNotes((prev) => [note, ...prev])
    setActiveNote(note)
  }

  async function handleDelete(id: string) {
    await deleteNote(id)
    setNotes((prev) => prev.filter((n) => n.id !== id))
  }

  function handleBack() {
    setActiveNote(null)
    refreshNotes()
  }

  function handleTitleChange(title: string) {
    if (!activeNote) return
    setActiveNote({ ...activeNote, title })
  }

  function handleChangeFontSize(size: FontSize) {
    setFontSize(size)
    setSetting('fontSize', size).catch(console.error)
  }

  if (!notesLoaded) return null

  return (
    <>
      {activeNote ? (
        <NoteEditor
          note={activeNote}
          onBack={handleBack}
          onTitleChange={handleTitleChange}
          fontSize={fontSize}
          onChangeFontSize={handleChangeFontSize}
          offlineReady={offlineReady}
        />
      ) : (
        <NotesList
          notes={notes}
          onOpen={handleOpen}
          onCreate={handleCreate}
          onDelete={handleDelete}
          fontSize={fontSize}
          onChangeFontSize={handleChangeFontSize}
          offlineReady={offlineReady}
        />
      )}

      {needRefresh && (
        <div className="update-toast">
          <div className="update-toast__row">
            新しいバージョンがあります
            <button type="button" onClick={() => updateServiceWorker(true)}>
              更新
            </button>
          </div>
          <ul className="update-toast__history">
            {CHANGELOG.map((entry) => (
              <li key={entry.version}>
                <span className="update-toast__version">
                  v{entry.version} ({entry.date})
                </span>
                <ul>
                  {entry.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
