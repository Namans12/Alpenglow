import { useFrame } from '@react-three/fiber'
import { createContext, useContext, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react'

export interface WindClock {
  /** Shared render-clock time. It is updated once per frame by the provider. */
  readonly elapsed: number
  readonly elapsedRef: MutableRefObject<number>
  /** Normalised wind speed and horizontal direction from WeatherState. */
  readonly windSpeed: number
  readonly windDirX: number
}

const WindClockContext = createContext<WindClock | null>(null)

/**
 * One clock for every animated 3D weather element. The elapsed value is a
 * getter over a ref, so consumers can read a fresh value inside useFrame
 * without causing a React render on every animation tick.
 */
export function WindClockProvider({
  windSpeed,
  windDirX,
  children,
}: {
  windSpeed: number
  windDirX: number
  children: ReactNode
}) {
  const elapsedRef = useRef(0)
  useFrame((_state, delta) => {
    if (document.hidden || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    // Tab resume must not teleport the whole landscape by minutes of motion.
    elapsedRef.current += Math.min(delta, 0.05)
  }, -100)

  const clock = useMemo<WindClock>(() => {
    const value = {
      elapsedRef,
      windSpeed,
      windDirX,
      get elapsed() {
        return elapsedRef.current
      },
    }
    return value
  }, [windSpeed, windDirX, elapsedRef])

  return <WindClockContext.Provider value={clock}>{children}</WindClockContext.Provider>
}

export function useWindClock(): WindClock {
  const clock = useContext(WindClockContext)
  if (!clock) throw new Error('useWindClock must be used inside WindClockProvider')
  return clock
}
