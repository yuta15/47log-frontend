import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const oidc = vi.hoisted(() => ({
  configure: vi.fn(),
  signinRedirectCallback: vi.fn(),
  getUser: vi.fn(),
  removeUser: vi.fn(),
}))

vi.mock('oidc-client-ts', () => ({
  UserManager: class {
    constructor(settings: unknown) {
      oidc.configure(settings)
    }
    signinRedirectCallback = oidc.signinRedirectCallback
    getUser = oidc.getUser
    removeUser = oidc.removeUser
  },
  WebStorageStateStore: class {},
}))

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.stubEnv('VITE_COGNITO_ISSUER', 'https://issuer.example.test/pool')
  vi.stubEnv('VITE_COGNITO_ORIGIN', 'https://login.example.test')
  vi.stubEnv('VITE_COGNITO_CLIENT_ID', 'client-id')
})

afterEach(() => vi.unstubAllEnvs())

describe('OAuth セッション', () => {
  it('PKCEを使い、重複マウント時もコールバック処理は一度だけ実行する', async () => {
    const { completeSignIn } = await import('@/features/auth/session')
    oidc.signinRedirectCallback.mockResolvedValue({})
    await Promise.all([completeSignIn(), completeSignIn()])
    expect(oidc.signinRedirectCallback).toHaveBeenCalledOnce()
    expect(oidc.configure).toHaveBeenCalledWith(
      expect.objectContaining({
        authority: 'https://issuer.example.test/pool',
        client_id: 'client-id',
        response_type: 'code',
        disablePKCE: false,
        extraQueryParams: { identity_provider: 'Google' },
      }),
    )
  })

  it('再読み込み時は有効なアクセストークンだけを返す', async () => {
    const { loadAccessToken } = await import('@/features/auth/session')
    oidc.getUser.mockResolvedValue({ expired: false, access_token: 'valid' })
    expect(await loadAccessToken()).toBe('valid')
    oidc.getUser.mockResolvedValue({ expired: true, access_token: 'expired' })
    expect(await loadAccessToken()).toBeNull()
    expect(oidc.removeUser).toHaveBeenCalledOnce()
  })
})
