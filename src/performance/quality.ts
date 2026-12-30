export type QualityTier = 'low' | 'balanced' | 'high'
export type QualityMode = 'auto' | QualityTier
export interface QualityProfile {
  maxDpr: number
  reflectionSize: number
  reflectionIntervalMs: number
  reflectionFrameStride: number
  shadowSize: number
  transmissionScale: number
  shadowIntervalMs: number
}
// Preserve geometry, materials and weather in every tier. Only sampling cost changes.
export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  high: { maxDpr: 1.5, reflectionSize: 1024, reflectionIntervalMs: 66, reflectionFrameStride: 3, shadowSize: 1024, transmissionScale: 0.5, shadowIntervalMs: 66 },
  balanced: { maxDpr: 1, reflectionSize: 768, reflectionIntervalMs: 100, reflectionFrameStride: 4, shadowSize: 1024, transmissionScale: 0.35, shadowIntervalMs: 100 },
  low: { maxDpr: 0.75, reflectionSize: 512, reflectionIntervalMs: 150, reflectionFrameStride: 5, shadowSize: 512, transmissionScale: 0.25, shadowIntervalMs: 150 },
}
export function parseQualityMode(value: string | null): QualityMode | null {
  return value === 'auto' || value === 'high' || value === 'balanced' || value === 'low' ? value : null
}
export function initialAutoTier(cores?: number, saveData = false): QualityTier {
  // Logical CPU count cannot tell us GPU fill-rate or shader compilation cost.
  // Start within a modest budget, then earn High through sustained fast frames.
  return saveData || (cores != null && cores <= 2) ? 'low' : 'balanced'
}

/** Conservative adaptation: ignore warmup/tab-resume, require sustained samples,
 * then hold the new tier. Three fast windows are needed for an upgrade. */
export class QualityController {
  private warmupMs = 3000
  private holdMs = 0
  private totalMs = 0
  private samples = 0
  private verySlowSamples = 0
  private fastWindows = 0
  constructor(public tier: QualityTier) {}
  resetSamples() {
    this.totalMs = 0; this.samples = 0; this.fastWindows = 0
    this.verySlowSamples = 0
    this.warmupMs = 3000
  }
  sample(deltaMs: number): QualityTier | null {
    if (!Number.isFinite(deltaMs) || deltaMs <= 0) return null
    if (deltaMs > 2000) { this.resetSamples(); return null }
    if (this.warmupMs > 0) { this.warmupMs -= deltaMs; return null }
    if (this.holdMs > 0) { this.holdMs -= deltaMs; return null }
    this.totalMs += deltaMs; this.samples++
    if (deltaMs > 250) this.verySlowSamples++
    // Repeated genuinely slow visible frames must not be mistaken for tab
    // resume forever. Eight such samples are enough to reduce the budget.
    if (this.totalMs < 4000 || (this.samples < 90 && this.verySlowSamples < 8)) return null
    const mean = this.totalMs / this.samples
    this.totalMs = 0; this.samples = 0
    this.verySlowSamples = 0
    const tiers: QualityTier[] = ['low', 'balanced', 'high']
    let index = tiers.indexOf(this.tier)
    if (mean > 25 && index > 0) { index--; this.fastWindows = 0 }
    // A vsync-capped 16.7ms stream proves smooth playback, not spare GPU
    // capacity for High's 2.25x pixel load. Require real headroom for High.
    else if (mean < (index === 1 ? 12 : 18) && index < 2) {
      if (++this.fastWindows < 3) return null
      index++; this.fastWindows = 0
    } else { this.fastWindows = 0; return null }
    this.tier = tiers[index]
    this.holdMs = 20000
    return this.tier
  }
}
