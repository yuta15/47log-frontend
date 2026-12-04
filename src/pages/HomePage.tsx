import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import ErrorState from '@/components/blocks/ErrorState'
import Button from '@/components/elements/Button'
import Container from '@/components/elements/Container'
import {
  authConfigured,
  clearSession,
  loadAccessToken,
  signIn,
  signOut,
} from '@/features/auth/session'
import VisitDashboard from '@/features/visits/VisitDashboard'

export default function HomePage() {
  const { state } = useLocation()
  const [token, setToken] = useState<string | null | undefined>(undefined)
  const [navigating, setNavigating] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    void loadAccessToken().then(
      (token) => {
        if (!cancelled) setToken(token)
      },
      () => {
        if (cancelled) return
        setToken(null)
        setError(
          'ログイン状態を確認できませんでした。再度ログインしてください。',
        )
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  const onExpired = useCallback(() => {
    setToken(null)
    setError('ログインの有効期限が切れました。再度ログインしてください。')
    void clearSession().catch(() => {})
  }, [])

  async function changeSession(
    transition: () => Promise<void>,
    failure: string,
  ) {
    setNavigating(true)
    setError('')
    try {
      await transition()
    } catch {
      setNavigating(false)
      setError(failure)
    }
  }

  return (
    <main className="flex-1 py-8">
      <Container className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold">47log</h1>
          <p>訪れた都道府県を記録しましょう。</p>
        </div>
        {error || state?.signInFailed ? (
          <ErrorState
            title={
              error || 'ログインできませんでした。もう一度お試しください。'
            }
          />
        ) : null}
        {token === undefined ? (
          <p role="status">ログイン状態を確認しています…</p>
        ) : token ? (
          <>
            <Button
              variant="outline"
              disabled={navigating}
              onClick={() =>
                void changeSession(async () => {
                  setToken(null)
                  await signOut()
                }, 'ログアウトを完了できませんでした。')
              }
            >
              ログアウト
            </Button>
            <VisitDashboard token={token} onExpired={onExpired} />
          </>
        ) : (
          <>
            <Button
              disabled={!authConfigured || navigating}
              onClick={() =>
                void changeSession(
                  signIn,
                  'ログインを開始できませんでした。再度お試しください。',
                )
              }
            >
              Googleでログイン
            </Button>
            {!authConfigured && (
              <p>この環境ではGoogleログインが設定されていません。</p>
            )}
          </>
        )}
      </Container>
    </main>
  )
}
