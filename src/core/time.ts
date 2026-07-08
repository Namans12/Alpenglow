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

export function useSceneTime(): SceneTime {
  const [now, setNow] = useState(() => new Date())
  const [mode, setMode] = useState<TimeMode>('real')
  const [scrubMinutes, setScrubMinutes] = useState(720)
  const [playSpeed, setPlaySpeed] = useState(0)

  useEffect(() => {
    if (mode !== 'real') return
    const id = setInterval(() => setNow(new Date()), REAL_TICK_MS)
    return () => clearInterval(id)
  }, [mode])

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
    setMode((prev) => {
      if (prev === 'real') {
        const d = new Date()
        setScrubMinutes(d.getHours() * 60 + d.getMinutes())
        return 'scrub'
      }
      setNow(new Date())
      return 'real'
    })
  }, [])

  // Scrubbing overrides only the time of day; the calendar date stays real,
  // so seasons and moon phase remain today's.
  const date = useMemo(() => {
    if (mode === 'real') return now
    const d = new Date(now)
    d.setHours(Math.floor(scrubMinutes / 60), Math.floor(scrubMinutes % 60), 0, 0)
    return d
  }, [mode, now, scrubMinutes])

  return { date, mode, scrubMinutes, playSpeed, setScrubMinutes, setPlaySpeed, toggleMode }
}
