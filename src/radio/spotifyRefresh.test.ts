import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getValidAccessToken, SCOPE_LIST } from './spotifyAuth'

const key = 'alpenglow.spotify.tokens'
const saved = { accessToken: 'test-access', refreshToken: 'test-refresh', expiresAt: 0, clientId: 'test-client', scope: SCOPE_LIST.join(' ') }
beforeEach(() => {
  vi.stubEnv('VITE_SPOTIFY_CLIENT_ID', 'test-client')
  localStorage.setItem(key, JSON.stringify(saved))
})
afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it.each([429, 500, 503])('preserves the saved session after HTTP %s and can retry', async status => {
  const fetcher = vi.fn().mockResolvedValueOnce(new Response('{}', { status }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'renewed', expires_in: 3600 })))
  vi.stubGlobal('fetch', fetcher)
  await expect(getValidAccessToken()).rejects.toThrow('login is saved')
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual(saved)
  await expect(getValidAccessToken()).resolves.toBe('renewed')
  expect(JSON.parse(localStorage.getItem(key)!).refreshToken).toBe(saved.refreshToken)
})
it('preserves authorization while offline', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  await expect(getValidAccessToken()).rejects.toThrow('temporarily unavailable')
  expect(localStorage.getItem(key)).not.toBeNull()
})
it('removes only an explicitly revoked grant', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 })))
  await expect(getValidAccessToken()).resolves.toBeNull()
  expect(localStorage.getItem(key)).toBeNull()
})
it('shares concurrent renewals and saves a rotated refresh token', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ access_token: 'renewed', refresh_token: 'rotated', expires_in: 3600 })))
  vi.stubGlobal('fetch', fetcher)
  expect(await Promise.all([getValidAccessToken(), getValidAccessToken(), getValidAccessToken()])).toEqual(['renewed', 'renewed', 'renewed'])
  expect(fetcher).toHaveBeenCalledOnce()
  expect(JSON.parse(localStorage.getItem(key)!).refreshToken).toBe('rotated')
})
it('does not let a late revoked grant delete a newer login', async () => {
  let finish!: (response: Response) => void
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(resolve => { finish = resolve })))
  const request = getValidAccessToken()
  localStorage.setItem(key, JSON.stringify({ ...saved, accessToken: 'new-session' }))
  finish(new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 }))
  await request
  expect(JSON.parse(localStorage.getItem(key)!).accessToken).toBe('new-session')
})
it('reuses a valid token normally but explicitly renews it on retry', async () => {
  localStorage.setItem(key, JSON.stringify({ ...saved, expiresAt: Date.now() + 3600000 }))
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ access_token: 'renewed', expires_in: 3600 })))
  vi.stubGlobal('fetch', fetcher)
  await expect(getValidAccessToken()).resolves.toBe('test-access')
  expect(fetcher).not.toHaveBeenCalled()
  await expect(getValidAccessToken(true)).resolves.toBe('renewed')
})
