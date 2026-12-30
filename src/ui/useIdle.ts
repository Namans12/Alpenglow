import { useEffect, useState } from 'react'

/** True once nobody has touched the page for `ms`, so controls and cursor can fade away. */
export function useIdle(ms: number, hold: boolean): boolean {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let timer = 0
    const wake = () => {
      setIdle(false); clearTimeout(timer)
      if (!hold) timer = window.setTimeout(() => setIdle(true), ms)
    }
    const events = ['pointermove', 'pointerdown', 'keydown', 'touchstart', 'focusin'] as const
    events.forEach(e => window.addEventListener(e, wake, { passive: true }))
    wake()
    return () => { clearTimeout(timer); events.forEach(e => window.removeEventListener(e, wake)) }
  }, [ms, hold])
  return idle
}
