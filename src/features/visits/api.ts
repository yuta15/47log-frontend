type RegistrationStatus = 'UNREGISTERED' | 'ENABLED' | 'DISABLED'

export type Visit = {
  visitId: string
  prefectureId: number
  createdAt: string
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number) {
    super('API request failed')
    this.status = status
  }
}

async function request(token: string, path: string, options?: RequestInit) {
  const endpoint = import.meta.env.VITE_API_BASE_URL?.trim()
  if (!endpoint) throw new Error('API URL is missing')
  const url = new URL(path, endpoint)
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
    throw new Error('API must use HTTPS')
  }
  const headers = new Headers(options?.headers)
  headers.set('Authorization', `Bearer ${token}`)
  if (options?.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(url, {
    ...options,
    headers,
    redirect: 'error',
    cache: 'no-store',
  })
  if (!response.ok) throw new ApiError(response.status)
  return response
}

export async function getRegistration(token: string, signal?: AbortSignal) {
  const response = await request(token, '/users/me/status', { signal })
  const data = (await response.json()) as { status: RegistrationStatus }
  return data.status
}

export async function register(token: string, accountName: string) {
  await request(token, '/users', {
    method: 'POST',
    body: JSON.stringify({ accountName }),
  })
}

export async function activate(token: string) {
  await request(token, '/users/me/activate', { method: 'POST' })
}

export async function listVisits(token: string, signal?: AbortSignal) {
  const response = await request(token, '/visits', { signal })
  const data = (await response.json()) as { visits: Visit[] }
  return data.visits
}

export async function recordVisit(token: string, prefectureId: number) {
  const response = await request(token, '/visits', {
    method: 'POST',
    body: JSON.stringify({ prefectureId }),
  })
  return (await response.json()) as Visit
}
