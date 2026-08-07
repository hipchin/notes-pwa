import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import './App.css'
import AuthScreen from './components/AuthScreen'
import NoteEditor from './components/NoteEditor'
import NotesList from './components/NotesList'
import type { SyncStatus } from './components/SettingsMenu'
import { createNote, deleteNote, getSetting, listNotes, setSetting } from './db'
import { isSyncConfigured, onAuthChange, pullAndMerge, setCurrentUser, signOut, subscribeRealtime } from './sync'
import { FONT_SIZE_PX, type FontSize, type Note } from './types'

type AuthPhase = 'checking' | 'needsAuth' | 'guest' | 'signedIn'

export default function App() {
  const [notes, setNotes] = useState<Note[]>([])
  const [notesLoaded, setNotesLoaded] = useState(false)
  const [activeNote, setActiveNote] = useState<Note | null>(null)
  const [fontSize, setFontSize] = useState<FontSize>('medium')
  const [authPhase, setAuthPhase] = useState<AuthPhase>(() => (isSyncConfigured() ? 'checking' : 'guest'))
  const [userEmail, setUserEmail] = useState<string | undefined>()
  const [syncTick, setSyncTick] = useState(0)
  const [updateCheckStatus, setUpdateCheckStatus] = useState<'idle' | 'checking' | 'checked'>('idle')

  const realtimeCleanup = useRef<() => void>(() => {})
  const swRegistration = useRef<ServiceWorkerRegistration | null>(null)

  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      swRegistration.current = registration ?? null
    },
  })

  async function handleCheckForUpdate() {
    if (!swRegistration.current) return
    setUpdateCheckStatus('checking')
    try {
      await swRegistration.current.update()
    } catch (err) {
      console.error(err)
    }
    setUpdateCheckStatus('checked')
    setTimeout(() => setUpdateCheckStatus('idle'), 2500)
  }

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

  useEffect(() => {
    if (!isSyncConfigured()) return
    const unsubscribeAuth = onAuthChange((session) => {
      realtimeCleanup.current()
      realtimeCleanup.current = () => {}

      if (session) {
        setCurrentUser(session.user.id)
        setUserEmail(session.user.email ?? undefined)
        setAuthPhase('signedIn')
        pullAndMerge(session.user.id)
          .then(refreshNotes)
          .catch(console.error)
        realtimeCleanup.current = subscribeRealtime(session.user.id, () => setSyncTick((t) => t + 1))
      } else {
        setCurrentUser(null)
        setUserEmail(undefined)
        setAuthPhase((prev) => (prev === 'guest' ? 'guest' : 'needsAuth'))
      }
    })
    return () => {
      unsubscribeAuth()
      realtimeCleanup.current()
    }
  }, [])

  useEffect(() => {
    if (syncTick === 0) return
    refreshNotes()
  }, [syncTick])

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

  function handleSignOut() {
    signOut().catch(console.error)
  }

  if (authPhase === 'checking') return null

  if (authPhase === 'needsAuth') {
    return <AuthScreen onContinueOffline={() => setAuthPhase('guest')} onSignedIn={() => {}} />
  }

  if (!notesLoaded) return null

  const syncStatus: SyncStatus = !isSyncConfigured() ? 'unconfigured' : authPhase === 'signedIn' ? 'signedIn' : 'guest'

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
          syncStatus={syncStatus}
          userEmail={userEmail}
          onGoToLogin={() => setAuthPhase('needsAuth')}
          onSignOut={handleSignOut}
          syncTick={syncTick}
          onCheckForUpdate={handleCheckForUpdate}
          updateCheckStatus={updateCheckStatus}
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
          syncStatus={syncStatus}
          userEmail={userEmail}
          onGoToLogin={() => setAuthPhase('needsAuth')}
          onSignOut={handleSignOut}
          onCheckForUpdate={handleCheckForUpdate}
          updateCheckStatus={updateCheckStatus}
        />
      )}

      {needRefresh && (
        <div className="update-toast">
          新しいバージョンがあります
          <button type="button" onClick={() => updateServiceWorker(true)}>
            更新
          </button>
        </div>
      )}
    </>
  )
}
