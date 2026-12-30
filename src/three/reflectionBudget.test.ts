import { expect,it } from 'vitest'
import { reflectionBand,reflectionTargetSize } from './reflectionBudget'
it('retains every mirrored lake sample and wave margins in a smaller capture',()=>{
  for(const horizon of [0.12,0.22,0.4]){
    const band=reflectionBand(horizon)
    for(let screen=0;screen<=horizon;screen+=0.01){
      const mirror=2*horizon-screen
      expect(mirror).toBeGreaterThanOrEqual(band[0])
      expect(mirror).toBeLessThanOrEqual(band[1])
    }
    const [w,h]=reflectionTargetSize(1440,900,768,band)
    expect(w).toBe(768);expect(h).toBeLessThan(480)
  }
})
it('bounds capture sizes at extreme framing and tiny viewports',()=>{
  for(const horizon of [0,0.01,0.9,1]){
    const band=reflectionBand(horizon)
    expect(band[0]).toBeGreaterThanOrEqual(0)
    expect(band[1]).toBeLessThanOrEqual(1)
    expect(band[1]).toBeGreaterThan(band[0])
    expect(reflectionTargetSize(1,1,512,band).every(n=>n>=1)).toBe(true)
  }
})
