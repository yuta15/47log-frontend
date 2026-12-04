import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import Container from '@/components/elements/Container'
import { completeSignIn } from '@/features/auth/session'

export default function AuthCallbackPage() {
  const navigate = useNavigate()

  useEffect(() => {
    let cancelled = false
    void completeSignIn().then(
      () => {
        if (!cancelled) void navigate('/', { replace: true })
      },
      () => {
        if (!cancelled) {
          void navigate('/', { replace: true, state: { signInFailed: true } })
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [navigate])

  return (
    <main className="flex-1 py-8">
      <Container>
        <p role="status">ログインを確認しています…</p>
      </Container>
    </main>
  )
}
