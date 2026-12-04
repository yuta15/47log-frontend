import { UserManager, WebStorageStateStore } from 'oidc-client-ts'
import type { User } from 'oidc-client-ts'

const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID?.trim()
const issuer = import.meta.env.VITE_COGNITO_ISSUER?.trim()
const cognitoOrigin = import.meta.env.VITE_COGNITO_ORIGIN?.trim()

const config =
  clientId && issuer && cognitoOrigin
    ? { clientId, issuer, cognitoOrigin }
    : null
export const authConfigured = config !== null

let manager: UserManager | undefined
let callback: Promise<void> | undefined

function cognitoUrl(path: string): URL {
  const url = new URL(path, config?.cognitoOrigin)
  if (url.protocol !== 'https:') throw new Error('Cognito must use HTTPS')
  return url
}

function getManager(): UserManager {
  if (!config) throw new Error('Cognito settings are missing')
  if (!manager) {
    if (new URL(config.issuer).protocol !== 'https:')
      throw new Error('Issuer must use HTTPS')
    const storage = new WebStorageStateStore({ store: window.sessionStorage })
    manager = new UserManager({
      authority: config.issuer,
      client_id: config.clientId,
      redirect_uri: new URL('/auth/callback', window.location.origin).href,
      response_type: 'code',
      disablePKCE: false,
      scope: 'openid email profile',
      extraQueryParams: { identity_provider: 'Google' },
      stateStore: storage,
      userStore: storage,
      automaticSilentRenew: false,
      loadUserInfo: false,
    })
  }
  return manager
}

export const signIn = () => getManager().signinRedirect()

export function completeSignIn(): Promise<void> {
  if (callback) return callback
  const url = window.location.href
  const task = async () => {
    const client = getManager()
    await client.signinRedirectCallback(url)
  }
  // StrictMode may mount the callback twice. A code can only be exchanged once.
  callback = task()
  const release = () => {
    callback = undefined
  }
  void callback.then(release, release)
  return callback
}

function activeToken(user: User | null): string | null {
  return user?.expired === false ? user.access_token : null
}

export async function loadAccessToken(): Promise<string | null> {
  if (!authConfigured) return null
  const client = getManager()
  const user = await client.getUser()
  const token = activeToken(user)
  if (user && !token) await client.removeUser()
  return token
}

export async function clearSession(): Promise<void> {
  if (authConfigured) await getManager().removeUser()
}

export async function signOut(): Promise<void> {
  if (!config) throw new Error('Cognito settings are missing')
  await clearSession()
  const url = cognitoUrl('/logout')
  url.searchParams.set('client_id', config.clientId)
  url.searchParams.set('logout_uri', new URL('/', window.location.origin).href)
  window.location.assign(url.toString())
}
