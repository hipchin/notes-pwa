import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import './App.css'
import AuthScreen from './components/AuthScreen'
import NoteEditor from './components/NoteEditor'
import NotesList from './components/NotesList'
import type { SettingsMenuProps, SyncStatus } from './components/SettingsMenu'
import { createNote, deleteNote, getSetting, listNotes, setSetting } from './db'
import { isSyncConfigured, onAuthChange, pullAndMerge, setCurrentUser, signOut, subscribeRealtime } from './sync'
import { FONT_FAMILY_STACK, FONT_SIZE_PX, type FontFamily, type FontSize, type Note } from './types'

type AuthPhase = 'checking' | 'needsAuth' | 'guest' | 'signedIn'

function navigate(direction: 'forward' | 'back', update: () => void) {
  if (!document.startViewTransition) {
    update()
    return
  }
  document.documentElement.dataset.nav = direction
  document.startViewTransition(update).finished.finally(() => {
    delete document.documentElement.dataset.nav
  })
}

export default function App() {
  const [notes, setNotes] = useState<Note[]>([])
  const [notesLoaded, setNotesLoaded] = useState(false)
  const [activeNote, setActiveNote] = useState<Note | null>(null)
  const [fontSize, setFontSize] = useState<FontSize>('medium')
  const [fontFamily, setFontFamily] = useState<FontFamily>('sans')
  const [textColor, setTextColor] = useState<string | null>(null)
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
    getSetting<FontFamily>('fontFamily', 'sans').then(setFontFamily)
    getSetting<string | null>('textColor', null).then(setTextColor)
  }, [])

  useEffect(() => {
    document.documentElement.style.setProperty('--font-size', `${FONT_SIZE_PX[fontSize]}px`)
  }, [fontSize])

  useEffect(() => {
    document.documentElement.style.setProperty('--font-family', FONT_FAMILY_STACK[fontFamily])
  }, [fontFamily])

  useEffect(() => {
    if (textColor) {
      document.documentElement.style.setProperty('--fg', textColor)
    } else {
      document.documentElement.style.removeProperty('--fg')
    }
  }, [textColor])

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
    if (!note) return
    navigate('forward', () => setActiveNote(note))
  }

  async function handleCreate() {
    const note = await createNote()
    setNotes((prev) => [note, ...prev])
    navigate('forward', () => setActiveNote(note))
  }

  async function handleDelete(id: string) {
    await deleteNote(id)
    setNotes((prev) => prev.filter((n) => n.id !== id))
  }

  function handleBack() {
    navigate('back', () => setActiveNote(null))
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

  function handleChangeFontFamily(family: FontFamily) {
    setFontFamily(family)
    setSetting('fontFamily', family).catch(console.error)
  }

  function handleChangeTextColor(color: string | null) {
    setTextColor(color)
    setSetting('textColor', color).catch(console.error)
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

  const settingsMenuProps: SettingsMenuProps = {
    fontSize,
    onChangeFontSize: handleChangeFontSize,
    fontFamily,
    onChangeFontFamily: handleChangeFontFamily,
    textColor,
    onChangeTextColor: handleChangeTextColor,
    offlineReady,
    syncStatus,
    userEmail,
    onGoToLogin: () => setAuthPhase('needsAuth'),
    onSignOut: handleSignOut,
    onCheckForUpdate: handleCheckForUpdate,
    updateCheckStatus,
  }

  return (
    <>
      {activeNote ? (
        <NoteEditor
          note={activeNote}
          onBack={handleBack}
          onTitleChange={handleTitleChange}
          syncTick={syncTick}
          settingsMenuProps={settingsMenuProps}
        />
      ) : (
        <NotesList
          notes={notes}
          onOpen={handleOpen}
          onCreate={handleCreate}
          onDelete={handleDelete}
          settingsMenuProps={settingsMenuProps}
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
