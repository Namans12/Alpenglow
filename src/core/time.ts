import { useCallback, useEffect, useMemo, useState } from 'react'

export type TimeMode = 'real' | 'scrub'

export interface SceneTime {
  date: Date
  mode: TimeMode
  scrubMinutes: number
  playSpeed: number
  setScrubMinutes: (m: number) => void
  setPlaySpeed: (s: number) => void
  toggleMode: () => void
}

const REAL_TICK_MS = 30_000
const MINUTES_PER_DAY = 1440

export interface SceneTimeOptions {
  /** When set, start in scrub mode parked at this minute (dev preview). */
  initialScrubMinutes?: number
}

export function useSceneTime(opts: SceneTimeOptions = {}): SceneTime {
  const [now, setNow] = useState(() => new Date())
  const [mode, setMode] = useState<TimeMode>(
    opts.initialScrubMinutes != null ? 'scrub' : 'real',
  )
  const [scrubMinutes, setScrubMinutes] = useState(opts.initialScrubMinutes ?? 720)
  const [playSpeed, setPlaySpeed] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), REAL_TICK_MS)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (mode !== 'scrub' || playSpeed === 0) return
    const id = setInterval(
      () =>
        setScrubMinutes(
          (m) => (m + playSpeed + MINUTES_PER_DAY) % MINUTES_PER_DAY,
        ),
      1000,
    )
    return () => clearInterval(id)
  }, [mode, playSpeed])

  const toggleMode = useCallback(() => {
    if (mode === 'real') {
      const d = new Date()
      setScrubMinutes(d.getHours() * 60 + d.getMinutes())
      setMode('scrub')
    } else {
      setNow(new Date())
      setMode('real')
    }
  }, [mode])

  // Scrubbing overrides only the time of day; the calendar date stays real
  // (kept fresh by the unconditional 30s tick above), so seasons and moon
  // phase remain today's.
  const date = useMemo(() => {
    if (mode === 'real') return now
    const d = new Date(now)
    d.setHours(Math.floor(scrubMinutes / 60), Math.floor(scrubMinutes % 60), 0, 0)
    return d
  }, [mode, now, scrubMinutes])

  return { date, mode, scrubMinutes, playSpeed, setScrubMinutes, setPlaySpeed, toggleMode }
}
