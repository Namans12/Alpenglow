import { useEffect, useState } from 'react'

export function useSceneActivity() {
  const [visible, setVisible] = useState(() => !document.hidden)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const motion = () => setReducedMotion(media?.matches ?? false)
    const visibility = () => setVisible(!document.hidden)
    media?.addEventListener('change', motion)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      media?.removeEventListener('change', motion)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  return { visible, reducedMotion }
}
