import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import {
  clearSession,
  completeSignIn,
  loadAccessToken,
  signIn,
} from '@/features/auth/session'

vi.mock('@/features/auth/session', () => ({
  authConfigured: true,
  loadAccessToken: vi.fn(),
  completeSignIn: vi.fn(),
  signIn: vi.fn(),
  clearSession: vi.fn(),
  signOut: vi.fn(),
}))

const renderApp = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'https://example.test')
  vi.mocked(loadAccessToken).mockResolvedValue('session-access-token')
  vi.mocked(clearSession).mockResolvedValue(undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe('Googleログインと訪問記録', () => {
  it('未ログイン状態ではGoogleログインを開始できる', async () => {
    vi.mocked(loadAccessToken).mockResolvedValue(null)
    const user = userEvent.setup()
    renderApp()
    await user.click(
      await screen.findByRole('button', { name: 'Googleでログイン' }),
    )
    expect(signIn).toHaveBeenCalledOnce()
  })

  it('Googleコールバックの失敗からトップに戻ってやり直せる', async () => {
    vi.mocked(loadAccessToken).mockResolvedValue(null)
    vi.mocked(completeSignIn).mockRejectedValue(new Error('callback rejected'))
    renderApp('/auth/callback?error=access_denied')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ログインできませんでした',
    )
    expect(
      await screen.findByRole('button', { name: 'Googleでログイン' }),
    ).toBeEnabled()
  })

  it('ログイン後にアカウントを作成し、登録した都道府県を再起動後もサーバーから読み直す', async () => {
    let status = 'UNREGISTERED'
    const saved: object[] = []
    const fetch = vi.fn(async (url: URL, options: RequestInit) => {
      if (
        new Headers(options.headers).get('Authorization') !==
        'Bearer session-access-token'
      ) {
        return new Response(null, { status: 401 })
      }
      if (url.pathname === '/users/me/status') return Response.json({ status })
      if (url.pathname === '/users' && options.method === 'POST') {
        expect(JSON.parse(String(options.body))).toEqual({
          accountName: 'test-user',
        })
        status = 'ENABLED'
        return new Response(null, { status: 201 })
      }
      if (url.pathname === '/visits' && options.method === 'POST') {
        const { prefectureId } = JSON.parse(String(options.body))
        expect(prefectureId).toBe(13)
        const visit = {
          visitId: 'visit-1',
          prefectureId,
          createdAt: '2026-01-01T00:00:00Z',
        }
        saved.push(visit)
        return Response.json(visit, { status: 201 })
      }
      if (url.pathname === '/visits') return Response.json({ visits: saved })
      return new Response(null, { status: 404 })
    })
    vi.stubGlobal('fetch', fetch)
    vi.mocked(completeSignIn).mockResolvedValue(undefined)
    const user = userEvent.setup()
    const initial = renderApp('/auth/callback?code=test-code&state=test-state')

    await user.type(await screen.findByLabelText('アカウント名'), 'test-user')
    await user.click(screen.getByRole('button', { name: 'アカウントを登録' }))
    await user.selectOptions(
      await screen.findByLabelText('訪問した都道府県'),
      '13',
    )
    await user.click(screen.getByRole('button', { name: '訪問を登録' }))
    expect(
      await screen.findByText('訪問記録を保存しました。'),
    ).toBeInTheDocument()
    expect(
      within(
        screen.getByRole('list', { name: '訪問済みの都道府県' }),
      ).getByText('東京都'),
    ).toBeInTheDocument()
    expect(completeSignIn).toHaveBeenCalledOnce()

    initial.unmount()
    renderApp()
    const list = await screen.findByRole('list', { name: '訪問済みの都道府県' })
    expect(within(list).getByText('東京都')).toBeInTheDocument()
    expect(
      within(screen.getByLabelText('訪問した都道府県')).queryByRole('option', {
        name: '東京都',
      }),
    ).not.toBeInTheDocument()
  })

  it('認証期限が切れたら訪問画面を閉じてログインを案内する', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 401 })),
    )
    renderApp()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '有効期限が切れました',
    )
    expect(
      await screen.findByRole('button', { name: 'Googleでログイン' }),
    ).toBeEnabled()
    expect(clearSession).toHaveBeenCalledOnce()
  })
})
