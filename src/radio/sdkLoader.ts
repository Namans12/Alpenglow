/** Shared SDK loading with bounded failures and retry after network errors. */
const pending = new Map<string, Promise<void>>()
export function loadPlayerSdk(src: string, callback: 'onYouTubeIframeAPIReady' | 'onSpotifyWebPlaybackSDKReady', ready: () => boolean): Promise<void> {
  if (ready()) return Promise.resolve()
  const existing = pending.get(src)
  if (existing) return existing
  const promise = new Promise<void>((resolve, reject) => {
    const previous = window[callback]
    const script = document.createElement('script')
    const finish = (error?: Error) => {
      clearTimeout(timer)
      if (window[callback] === onReady) window[callback] = previous
      script.onerror = null
      if (error) { script.remove(); reject(error) } else resolve()
    }
    const onReady = () => { try { previous?.() } finally { finish() } }
    const timer = window.setTimeout(() => finish(new Error('Music service took too long to load. Check your connection and retry.')), 15000)
    window[callback] = onReady
    script.src = src; script.async = true
    script.onerror = () => finish(new Error('Could not load the music service. Check your connection and retry.'))
    document.body.appendChild(script)
  })
  pending.set(src, promise)
  promise.catch(() => pending.delete(src))
  return promise
}
