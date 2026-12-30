import { expect, it } from 'vitest'
import { atLocalMinutes, localMinutes } from './zone'
const d = new Date(Date.UTC(2026, 11, 28, 20, 15))
it('reads clocks in other places', () => { expect(localMinutes(d, 'Asia/Kolkata')).toBe(105); expect(localMinutes(d, 'America/New_York')).toBe(915) })
it('keeps the local day when moving the clock', () => {
  for (const z of ['Asia/Kolkata', 'America/New_York', undefined]) for (const m of [0, 600, 1439]) expect(localMinutes(atLocalMinutes(d, m, z), z)).toBe(m)
})
it('survives an unknown zone', () => expect(Number.isFinite(localMinutes(d, 'Not/AZone'))).toBe(true))
