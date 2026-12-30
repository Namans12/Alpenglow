// Spotify OAuth via Authorization Code + PKCE — the flow meant for a pure
// client-side app with no backend: no client secret is ever needed, because
// possession of the code_verifier (kept only in this browser's storage)
// stands in for it. Everything here except the actual crypto/network calls
// is intentionally tiny and inspectable, since a broken auth flow is the
// single most opaque thing to debug in a music-player feature.

const AUTH_ENDPOINT = 'https://accounts.spotify.com/authorize'
const TOKEN_ENDPOINT = 'https://accounts.spotify.com/api/token'

export const SCOPE_LIST = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
]
const SCOPES = SCOPE_LIST.join(' ')

const STORAGE_KEY = 'alpenglow.spotify.tokens'
const VERIFIER_KEY = 'alpenglow.spotify.verifier'
const STATE_KEY = 'alpenglow.spotify.state'

export interface SpotifyTokens {
  accessToken: string
  refreshToken: string
  /** Epoch ms — when to start treating the access token as needing refresh. */
  expiresAt: number
  /** Which Spotify app minted these. Tokens are bound to one client_id — if
   *  VITE_SPOTIFY_CLIENT_ID changes (new dashboard app), the old tokens are
   *  useless and must not be silently reused. */
  clientId?: string
  /** The scopes Spotify actually granted, space-separated, as returned by the
   *  token endpoint — not the ones we asked for. */
  scope?: string
}

/**
 * Whether a stored token record can still be used for the app as currently
 * configured. Guards against the two silent-403 traps: tokens minted by a
 * *different* Spotify app (client_id changed), and tokens granted *fewer*
 * scopes than the code now needs (SCOPE_LIST grew since login). Records
 * written before this provenance was tracked count as unusable — one forced
 * re-login is far better than an unexplainable 403 on every API call.
 */
export function areTokensUsable(
  tokens: SpotifyTokens,
  clientId: string | null,
  requiredScopes: string[] = SCOPE_LIST,
): boolean {
  if (!tokens.clientId || !tokens.scope) return false
  if (!clientId || tokens.clientId !== clientId) return false
  const granted = new Set(tokens.scope.split(' ').filter(Boolean))
  return requiredScopes.every((s) => granted.has(s))
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** A PKCE code_verifier: 43–128 chars from the allowed unreserved set. */
export function generateCodeVerifier(length = 64): string {
  const allowed = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += allowed[b % allowed.length]
  return out
}

export async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return base64UrlEncode(new Uint8Array(digest))
}

function readClientIdOrNull(): string | null {
  return import.meta.env.VITE_SPOTIFY_CLIENT_ID || null
}

function readClientId(): string {
  const id = import.meta.env.VITE_SPOTIFY_CLIENT_ID
  if (!id) {
    throw new Error(
      'VITE_SPOTIFY_CLIENT_ID is not set - create a Spotify Developer app and put its Client ID in .env.local',
    )
  }
  return id
}

function readRedirectUri(): string {
  return import.meta.env.VITE_SPOTIFY_REDIRECT_URI || window.location.origin + window.location.pathname
}

export function isSpotifyConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SPOTIFY_CLIENT_ID)
}

/** Kicks off the redirect to Spotify's consent screen. Never returns. */
export async function beginSpotifyLogin(): Promise<void> {
  const verifier = generateCodeVerifier()
  const challenge = await generateCodeChallenge(verifier)
  const state = generateCodeVerifier(16)
  sessionStorage.setItem(VERIFIER_KEY, verifier)
  sessionStorage.setItem(STATE_KEY, state)

  const url = new URL(AUTH_ENDPOINT)
  url.searchParams.set('client_id', readClientId())
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('redirect_uri', readRedirectUri())
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('state', state)
  url.searchParams.set('scope', SCOPES)
  window.location.assign(url.toString())
}

/**
 * Call once on app mount. If the URL carries Spotify's redirect (`code` +
 * `state`), completes the token exchange and strips those params from the
 * address bar so a page refresh doesn't try to redeem an already-used code.
 * No-ops (returns null) on any other page load.
 */
export async function completeSpotifyLoginIfRedirected(): Promise<SpotifyTokens | null> {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  const state = params.get('state')
  if (!code) return null

  const expectedState = sessionStorage.getItem(STATE_KEY)
  const verifier = sessionStorage.getItem(VERIFIER_KEY)
  sessionStorage.removeItem(STATE_KEY)
  sessionStorage.removeItem(VERIFIER_KEY)

  // Clean the URL regardless of outcome — a stale ?code=... must never
  // linger to be re-submitted on refresh.
  const cleanUrl = window.location.pathname + window.location.hash
  window.history.replaceState({}, '', cleanUrl)

  if (!verifier || !state || state !== expectedState) {
    throw new Error('Spotify login state mismatch - please try connecting again')
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: readRedirectUri(),
    client_id: readClientId(),
    code_verifier: verifier,
  })
  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!res.ok) throw new Error(`Spotify token exchange failed: ${res.status}`)
  const json = await res.json()
  const tokens: SpotifyTokens = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: Date.now() + json.expires_in * 1000,
    clientId: readClientId(),
    scope: json.scope ?? '',
  }
  saveTokens(tokens)
  return tokens
}

export function loadTokens(): SpotifyTokens | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  let parsed: SpotifyTokens
  try {
    parsed = JSON.parse(raw) as SpotifyTokens
  } catch {
    localStorage.removeItem(STORAGE_KEY)
    return null
  }
  if (!areTokensUsable(parsed, readClientIdOrNull())) {
    // Stale provenance: minted by a different Spotify app, or missing a scope
    // the code now needs. Reusing them looks "logged in" while every Web API
    // call 403s — so drop them and fall back to a clean login instead.
    localStorage.removeItem(STORAGE_KEY)
    return null
  }
  return parsed
}

function saveTokens(tokens: SpotifyTokens): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens))
}

export function clearTokens(): void {
  localStorage.removeItem(STORAGE_KEY)
}

class SpotifyRefreshError extends Error {
  constructor(public revoked: boolean, status: number) {
    super(revoked ? 'Spotify authorization expired or was revoked. Please reconnect.' : `Spotify could not renew the session (${status}). Your login is saved; retry the connection.`)
  }
}

async function refreshTokens(current: SpotifyTokens): Promise<SpotifyTokens> {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: current.refreshToken,
    client_id: readClientId(),
  })
  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!res.ok) {
    const error = await res.json().catch(() => ({}))
    // Only an explicitly rejected grant proves that this login is unusable.
    // Offline, rate limiting and server failures must not erase authorization.
    throw new SpotifyRefreshError(res.status === 400 && error.error === 'invalid_grant', res.status)
  }
  const json = await res.json()
  const tokens: SpotifyTokens = {
    accessToken: json.access_token,
    // Spotify doesn't always return a new refresh_token — keep the old one
    // when it doesn't.
    refreshToken: json.refresh_token ?? current.refreshToken,
    expiresAt: Date.now() + json.expires_in * 1000,
    clientId: readClientId(),
    // Refresh responses don't always restate the scope — carry the granted
    // set forward so a refresh never looks like a scope downgrade.
    scope: json.scope ?? current.scope ?? '',
  }
  const stored = loadTokens()
  if (stored?.accessToken === current.accessToken && stored.refreshToken === current.refreshToken) saveTokens(tokens)
  return tokens
}

let refreshing: { accessToken: string; refreshToken: string; promise: Promise<string | null> } | null = null

/** Returns a definitely-valid access token, refreshing first if the stored
 *  one is expired or close to it. Returns null if the user isn't logged in. */
export async function getValidAccessToken(forceRefresh = false): Promise<string | null> {
  const tokens = loadTokens()
  if (!tokens) return null
  const EXPIRY_MARGIN_MS = 60_000
  if (!forceRefresh && Date.now() < tokens.expiresAt - EXPIRY_MARGIN_MS) return tokens.accessToken
  if (refreshing?.accessToken === tokens.accessToken && refreshing.refreshToken === tokens.refreshToken) return refreshing.promise
  // The SDK and playlist request can ask simultaneously. Share one renewal,
  // especially when Spotify rotates the refresh token in its response.
  const pending = refreshTokens(tokens).then(value => value.accessToken).catch(error => {
    if (error instanceof SpotifyRefreshError && error.revoked) {
      const stored = loadTokens()
      if (stored?.accessToken === tokens.accessToken && stored.refreshToken === tokens.refreshToken) clearTokens()
      return null
    }
    throw new Error('Spotify session renewal is temporarily unavailable. Your login is saved; retry the connection.')
  }).finally(() => { if (refreshing?.promise === pending) refreshing = null })
  refreshing = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, promise: pending }
  return pending
}
