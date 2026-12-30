import { useCallback, useEffect, useRef, useState } from 'react'
import { initialAutoTier, parseQualityMode, QUALITY_PROFILES, QualityController, type QualityMode, type QualityTier } from './quality'

export const GRAPHICS_STORAGE_KEY = 'alpenglow.graphics-quality'
function readMode(): QualityMode {
  const query = parseQualityMode(new URLSearchParams(window.location.search).get('quality'))
  if (query) return query
  try { return parseQualityMode(localStorage.getItem(GRAPHICS_STORAGE_KEY)) ?? 'auto' }
  catch { return 'auto' }
}
function autoTier() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return initialAutoTier(navigator.hardwareConcurrency, connection?.saveData)
}
export function useGraphicsQuality() {
  const [mode, setMode] = useState<QualityMode>(readMode)
  const [automaticTier, setAutomaticTier] = useState<QualityTier>(autoTier)
  const modeRef = useRef(mode); modeRef.current = mode
  const controller = useRef<QualityController | null>(null)
  if (!controller.current) controller.current = new QualityController(automaticTier)
  useEffect(() => {
    const reset = () => controller.current?.resetSamples()
    document.addEventListener('visibilitychange', reset)
    return () => document.removeEventListener('visibilitychange', reset)
  }, [])
  const onFrame = useCallback((deltaMs: number) => {
    if (modeRef.current !== 'auto') return
    const next = controller.current?.sample(deltaMs)
    if (next) setAutomaticTier(next)
  }, [])
  const setQualityMode = useCallback((next: QualityMode) => {
    modeRef.current = next
    if (next === 'auto') {
      const tier = autoTier()
      controller.current = new QualityController(tier)
      setAutomaticTier(tier)
    }
    setMode(next)
    try { localStorage.setItem(GRAPHICS_STORAGE_KEY, next) } catch { /* Private mode / blocked storage still works in memory. */ }
  }, [])
  const tier = mode === 'auto' ? automaticTier : mode
  return { mode, tier, profile: QUALITY_PROFILES[tier], setQualityMode, onFrame }
}
