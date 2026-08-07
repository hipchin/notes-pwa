import { useState } from 'react'
import { signIn, signUp } from '../sync'

interface Props {
  onContinueOffline: () => void
  onSignedIn: () => void
}

export default function AuthScreen({ onContinueOffline, onSignedIn }: Props) {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [signedUpNotice, setSignedUpNotice] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (mode === 'signUp') {
        await signUp(email, password)
        setSignedUpNotice(true)
      } else {
        await signIn(email, password)
        onSignedIn()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <h1>Notes</h1>
        <p className="auth-subtitle">ログインすると複数の端末でメモが同期されます</p>

        {signedUpNotice ? (
          <div className="auth-notice">
            登録できました。そのままログインしてください。
            <button type="button" className="auth-submit" onClick={() => setSignedUpNotice(false)}>
              ログイン画面へ
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <label className="auth-field">
              メールアドレス
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="auth-field">
              パスワード
              <input
                type="password"
                autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            {error && <div className="auth-error">{error}</div>}

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy ? '処理中...' : mode === 'signUp' ? '登録する' : 'ログイン'}
            </button>
          </form>
        )}

        {!signedUpNotice && (
          <button
            type="button"
            className="auth-toggle"
            onClick={() => {
              setMode((m) => (m === 'signIn' ? 'signUp' : 'signIn'))
              setError(null)
            }}
          >
            {mode === 'signIn' ? 'アカウントを作成する' : 'すでにアカウントをお持ちの方はこちら'}
          </button>
        )}

        <div className="auth-divider">または</div>

        <button type="button" className="auth-offline" onClick={onContinueOffline}>
          ログインせずこの端末だけで使う
        </button>
      </div>
    </div>
  )
}
