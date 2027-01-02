import { describe, expect, it } from 'vitest'
import { ASIDE, AWAY, TOWARDS, bustle, errand, stroll, whereabouts, type WalkPlan, type Walker } from './walkers'

const plan: WalkPlan = { people: 6, frames: 10, cell: [1.05, 2.1], cols: 15, rows: 12, stride: 1.42, doors: [[1, 10.6], [-1, 11.8], [1, 20], [-1, 34], [1, 52]], walls: [-5, 5.4], lane: [-1.1, 1.4] }
const seeded = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647
const walker = (o: Partial<Walker> = {}): Walker => ({ who: 0, from: 0, to: 4, lane: 0.2, speed: 1.2, size: 1, phase: 0, shade: 0, brolly: false, gone: 0, ...o })

describe('walkers', () => {
  it('start and end indoors, behind the shop fronts', () => {
    const w = walker(), a = whereabouts(w, plan), b = whereabouts({ ...w, gone: errand(w, plan) }, plan)
    expect(a.x).toBeGreaterThan(plan.walls[1]); expect(b.x).toBeGreaterThan(plan.walls[1])
    expect(a.y).toBeCloseTo(10.6, 1); expect(b.y).toBeCloseTo(52, 1)
  })
  it('never jump: every step is as long as the time it took', () => {
    for (const w of [walker(), walker({ from: 3, to: 0 }), walker({ from: 1, to: 2, lane: -1 })]) {
      let was = whereabouts(w, plan)
      for (let g = 0.05; g < errand(w, plan); g += 0.05) { const now = whereabouts({ ...w, gone: g }, plan); expect(Math.hypot(now.x - was.x, now.y - was.y)).toBeLessThan(0.12); was = now }
    }
  })
  it('face the way they go', () => {
    const w = walker(), back = walker({ from: 4, to: 0 }), half = (v: Walker) => whereabouts({ ...v, gone: errand(v, plan) / 2 }, plan)
    expect(half(w).view).toBe(AWAY); expect(half(back).view).toBe(TOWARDS)
    expect(whereabouts({ ...w, gone: 1 }, plan)).toMatchObject({ view: ASIDE, flip: true })
    expect(whereabouts({ ...w, gone: errand(w, plan) - 1 }, plan)).toMatchObject({ view: ASIDE, flip: false })
  })
  it('keep the street as busy as asked, and nobody comes closer than the nearest door', () => {
    const crowd: Walker[] = [], rnd = seeded()
    for (let i = 0; i < 3000; i++) { stroll(crowd, plan, 0.1, 24, false, rnd); expect(crowd.length).toBe(24); for (const w of crowd) expect(whereabouts(w, plan).y).toBeGreaterThan(10) }
  })
  it('thin out as the night goes on, without anyone vanishing', () => {
    const crowd: Walker[] = [], rnd = seeded(); stroll(crowd, plan, 0.1, 20, false, rnd); stroll(crowd, plan, 0.1, 3, false, rnd)
    expect(crowd.length).toBeGreaterThan(15); for (let i = 0; i < 1500; i++) stroll(crowd, plan, 0.1, 3, false, rnd); expect(crowd.length).toBe(3)
  })
  it('are many in the evening and few before dawn', () => {
    expect(bustle(20, 0)).toBeGreaterThan(0.95); expect(bustle(4, 0)).toBeLessThan(0.15); expect(bustle(20, 1)).toBeLessThan(bustle(20, 0)); expect(bustle(23.9, 0)).toBeCloseTo(bustle(0, 0), 1)
  })
})
