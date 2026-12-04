import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import ErrorState from '@/components/blocks/ErrorState'
import Button from '@/components/elements/Button'
import {
  activate,
  ApiError,
  getRegistration,
  listVisits,
  recordVisit,
  register,
} from './api'
import type { Visit } from './api'
import { prefectures } from './prefectures'

type View =
  | { status: 'loading' | 'load-failed' | 'UNREGISTERED' | 'DISABLED' }
  | { status: 'ENABLED'; visits: Visit[] }

const fieldClassName =
  'mt-1 w-full rounded-md border border-border bg-background p-2'

export default function VisitDashboard({
  token,
  onExpired,
}: {
  token: string
  onExpired: () => void
}) {
  const [view, setView] = useState<View>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [accountName, setAccountName] = useState('')
  const [selection, setSelection] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    async function load() {
      try {
        const status = await getRegistration(token, signal)
        if (signal.aborted) return
        if (status === 'ENABLED') {
          const visits = await listVisits(token, signal)
          if (!signal.aborted) setView({ status, visits })
        } else if (status === 'DISABLED' || status === 'UNREGISTERED') {
          setView({ status })
        } else {
          setView({ status: 'load-failed' })
        }
      } catch (error) {
        if (signal.aborted) return
        if (error instanceof ApiError && error.status === 401) onExpired()
        else setView({ status: 'load-failed' })
      }
    }
    void load()
    return () => controller.abort()
  }, [attempt, onExpired, token])

  function reload() {
    setView({ status: 'loading' })
    setAttempt((value) => value + 1)
  }

  async function perform(operation: () => Promise<void>, failure: string) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await operation()
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onExpired()
      else setError(failure)
    } finally {
      setBusy(false)
    }
  }

  function registerAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void perform(async () => {
      try {
        await register(token, accountName)
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 409)) throw error
      }
      reload()
    }, 'アカウントを登録できませんでした。入力内容を確認して、再度お試しください。')
  }

  function saveVisit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selection) return
    void perform(async () => {
      const visit = await recordVisit(token, Number(selection))
      setView((current) =>
        current.status === 'ENABLED'
          ? { status: 'ENABLED', visits: [...current.visits, visit] }
          : current,
      )
      setSelection('')
      setNotice('訪問記録を保存しました。')
    }, '保存結果を確認できませんでした。再試行する前に、一覧を再読み込みしてください。')
  }

  if (view.status === 'loading') return <p role="status">読み込み中…</p>
  if (view.status === 'load-failed') {
    return (
      <ErrorState title="訪問記録を読み込めませんでした" onRetry={reload} />
    )
  }
  if (view.status === 'UNREGISTERED') {
    return (
      <form className="max-w-form space-y-4" onSubmit={registerAccount}>
        <h2 className="text-xl font-semibold">はじめにアカウントを登録</h2>
        <label className="block" htmlFor="account-name">
          アカウント名
          <input
            id="account-name"
            className={fieldClassName}
            required
            maxLength={64}
            pattern={'[A-Za-z0-9](?:[A-Za-z0-9_\\-]{0,62}[A-Za-z0-9])?'}
            aria-describedby="account-name-hint"
            value={accountName}
            onChange={(event) => setAccountName(event.target.value)}
          />
        </label>
        <p id="account-name-hint" className="text-sm text-muted-foreground">
          半角英数字・ハイフン・アンダースコアで1〜64文字。先頭と末尾は英数字。
        </p>
        <Button type="submit" disabled={busy}>
          アカウントを登録
        </Button>
        {error && <ErrorState title={error} />}
      </form>
    )
  }
  if (view.status === 'DISABLED') {
    return (
      <section className="space-y-4">
        <p>利用を再開すると、以前の訪問記録を表示できます。</p>
        <Button
          disabled={busy}
          onClick={() =>
            void perform(async () => {
              await activate(token)
              reload()
            }, '利用を再開できませんでした。再度お試しください。')
          }
        >
          利用を再開
        </Button>
        {error && <ErrorState title={error} />}
      </section>
    )
  }
  if (view.status !== 'ENABLED') return null

  const visited = new Set(view.visits.map((visit) => visit.prefectureId))
  const remaining = prefectures.filter(
    (prefecture) => !visited.has(prefecture.id),
  )
  return (
    <section className="space-y-5" aria-label="訪問記録">
      <form className="max-w-form space-y-3" onSubmit={saveVisit}>
        <label className="block" htmlFor="prefecture">
          訪問した都道府県
          <select
            id="prefecture"
            className={fieldClassName}
            value={selection}
            disabled={!remaining.length || busy}
            required
            onChange={(event) => setSelection(event.target.value)}
          >
            <option value="">都道府県を選択</option>
            {remaining.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={!selection || busy}>
          訪問を登録
        </Button>
      </form>
      {error && <ErrorState title={error} onRetry={reload} />}
      {notice && <p role="status">{notice}</p>}
      <h2 className="text-xl font-semibold">訪問済み {visited.size} / 47</h2>
      {visited.size === 0 ? (
        <p>まだ訪問記録がありません。</p>
      ) : (
        <ul className="list-inside list-disc" aria-label="訪問済みの都道府県">
          {prefectures
            .filter(({ id }) => visited.has(id))
            .map(({ id, name }) => (
              <li key={id}>{name}</li>
            ))}
        </ul>
      )}
    </section>
  )
}
