import { describe, expect, it } from 'vitest'
import { initialAutoTier, parseQualityMode, QUALITY_PROFILES, QualityController } from './quality'
function run(controller: QualityController, count: number, delta = 33) {
  const changes = []
  for (let i = 0; i < count; i++) {
    const next = controller.sample(delta)
    if (next) changes.push(next)
  }
  return changes
}
describe('graphics quality budgets', () => {
  it('validates preferences and starts cautiously on constrained devices', () => {
    expect(parseQualityMode('ultra')).toBeNull()
    expect(parseQualityMode('balanced')).toBe('balanced')
    expect(initialAutoTier(4)).toBe('balanced')
    expect(initialAutoTier(16, true)).toBe('low')
    expect(initialAutoTier(2)).toBe('low')
    expect(initialAutoTier()).toBe('balanced')
  })
  it('reduces sampling work without disabling reflections or shadows', () => {
    const { low, balanced, high } = QUALITY_PROFILES
    expect(low.maxDpr).toBeLessThan(balanced.maxDpr)
    expect(balanced.maxDpr).toBeLessThan(high.maxDpr)
    expect(low.reflectionSize).toBeLessThan(high.reflectionSize)
    expect(low.reflectionIntervalMs).toBeGreaterThan(high.reflectionIntervalMs)
    expect(low.shadowSize).toBeGreaterThan(0)
    expect(low.transmissionScale).toBeGreaterThan(0)
  })
  it('ignores shader warmup and requires a sustained slow window', () => {
    const controller = new QualityController('high')
    expect(run(controller, 90)).toEqual([])
    expect(run(controller, 30)).toEqual([])
    expect(run(controller, 110)).toEqual(['balanced'])
  })
  it('holds a downgrade before changing again and never goes below low', () => {
    const controller = new QualityController('high')
    expect(run(controller, 250)).toEqual(['balanced'])
    expect(run(controller, 500)).toEqual([])
    expect(run(controller, 300)).toEqual(['low'])
    expect(run(controller, 1500)).toEqual([])
  })
  it('requires three fast windows to upgrade, preventing oscillation', () => {
    const controller = new QualityController('low')
    expect(run(controller, 700, 16)).toEqual([])
    expect(run(controller, 250, 16)).toEqual(['balanced'])
    expect(run(controller, 200, 16)).toEqual([])
  })
  it('does not promote smooth 60Hz Balanced playback into a heavier High budget',()=>{
    const controller=new QualityController('balanced')
    expect(run(controller,1800,16.7)).toEqual([])
    expect(controller.tier).toBe('balanced')
  })
  it('ignores invalid times and tab-resume gaps', () => {
    const controller = new QualityController('high')
    for (const delta of [NaN, Infinity, -1, 0, 5000]) expect(controller.sample(delta)).toBeNull()
    expect(run(controller, 100, 20)).toEqual([])
    expect(controller.tier).toBe('high')
  })
  it('still downgrades repeated extremely slow visible frames', () => {
    const controller = new QualityController('high')
    expect(run(controller, 12, 750)).toEqual(['balanced'])
  })
})
