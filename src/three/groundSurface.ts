import { bankY } from '../layers/geometry'
import { fbm1D } from './noise'

/** Shared foreground surface for vegetation and shoreline props. */
export function groundDepthAt(x: number, y: number): number {
  const shore = bankY(x)
  const t = Math.max(0, Math.min(1, (y - shore) / (900 - shore)))
  const raw = fbm1D(4242, x * 0.02 + t * 2.5, 4)
  const relief = Math.sign(raw) * Math.pow(Math.abs(raw), 0.6) * 1.4
  return 130 + 130 * t + 12 * t * relief
}
