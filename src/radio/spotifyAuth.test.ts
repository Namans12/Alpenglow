import { describe, expect, it } from 'vitest'
import { areTokensUsable, SCOPE_LIST, type SpotifyTokens } from './spotifyAuth'

const CLIENT = 'client-abc'

function tokens(overrides: Partial<SpotifyTokens> = {}): SpotifyTokens {
  return {
    accessToken: 'at',
    refreshToken: 'rt',
    expiresAt: Date.now() + 3_600_000,
    clientId: CLIENT,
    scope: SCOPE_LIST.join(' '),
    ...overrides,
  }
}

describe('areTokensUsable', () => {
  it('accepts tokens from the same app with all required scopes', () => {
    expect(areTokensUsable(tokens(), CLIENT)).toBe(true)
  })

  it('rejects tokens minted by a different Spotify app', () => {
    // The exact bug behind "I made a new dashboard app and nothing changed":
    // the old app's tokens still look like a valid login, but every Web API
    // call under the new client_id comes back 403.
    expect(areTokensUsable(tokens({ clientId: 'some-other-app' }), CLIENT)).toBe(false)
  })

  it('rejects legacy records that never recorded their provenance', () => {
    expect(areTokensUsable(tokens({ clientId: undefined }), CLIENT)).toBe(false)
    expect(areTokensUsable(tokens({ scope: undefined }), CLIENT)).toBe(false)
  })

  it('rejects tokens granted fewer scopes than the code now needs', () => {
    expect(areTokensUsable(tokens({ scope: 'streaming user-read-email' }), CLIENT)).toBe(false)
  })

  it('ignores scope order and extra granted scopes', () => {
    const shuffled = [...SCOPE_LIST].reverse().join(' ')
    expect(areTokensUsable(tokens({ scope: `${shuffled} some-extra-scope` }), CLIENT)).toBe(true)
  })

  it('rejects everything when the app is unconfigured', () => {
    expect(areTokensUsable(tokens(), null)).toBe(false)
  })
})
