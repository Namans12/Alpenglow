import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { WeatherState } from '../core/weather'
import { WeatherLayer } from './WeatherLayer'

const base: WeatherState = {
  cloudDensity: 0.9,
  rainIntensity: 0,
  windSpeed: 0.3,
  storm: false,
}

const layer = (over: Partial<WeatherState>) => {
  const c = render(
    <svg>
      <WeatherLayer weather={{ ...base, ...over }} />
    </svg>,
  ).container
  return (id: string) => c.querySelector(`[data-testid="${id}"]`)
}

describe('WeatherLayer', () => {
  it('draws nothing in fair weather', () => {
    const q = layer({})
    expect(q('rain')).toBeNull()
    expect(q('snow')).toBeNull()
    expect(q('hail')).toBeNull()
  })

  it('renders snow as drifting flakes, never as rain streaks', () => {
    // The old severity ladder classified every snow code as rain 0.6, so a
    // blizzard rendered as slanting rain.
    const q = layer({ precipKind: 'snow', snowIntensity: 0.8, rainIntensity: 0 })
    expect(q('snow')).toBeTruthy()
    expect(q('rain')).toBeNull()
    expect(q('snow')!.querySelectorAll('circle').length).toBeGreaterThan(20)
  })

  it('keeps rain and snow separate when both are reported', () => {
    const q = layer({ precipKind: 'snow', snowIntensity: 0.5, rainIntensity: 0.5 })
    expect(q('snow')).toBeTruthy()
    // A snow code suppresses the rain streaks entirely.
    expect(q('rain')).toBeNull()
  })

  it('draws drizzle as short fine streaks and heavy rain as long thick ones', () => {
    const lenOf = (w: Partial<WeatherState>) => {
      const line = layer(w)('rain')!.querySelector('line')!
      return Math.abs(Number(line.getAttribute('y1')))
    }
    const widthOf = (w: Partial<WeatherState>) =>
      Number(layer(w)('rain')!.getAttribute('stroke-width'))

    const drizzle = { precipKind: 'drizzle' as const, rainIntensity: 0.25 }
    const heavy = { precipKind: 'rain' as const, rainIntensity: 1 }
    expect(lenOf(drizzle)).toBeLessThan(lenOf(heavy))
    expect(widthOf(drizzle)).toBeLessThan(widthOf(heavy))
  })

  it('renders hail as sparse round stones rather than streaks', () => {
    const q = layer({ precipKind: 'hail', rainIntensity: 0.9, storm: true })
    expect(q('hail')).toBeTruthy()
    expect(q('rain')).toBeNull()
  })

  it('tints freezing precipitation cold', () => {
    const warm = layer({ precipKind: 'rain', rainIntensity: 0.6 })('rain')!
    const icy = layer({ precipKind: 'rain', rainIntensity: 0.6, freezing: true })('rain')!
    expect(icy.getAttribute('stroke')).not.toBe(warm.getAttribute('stroke'))
  })

  it('slants precipitation with the signed wind direction', () => {
    const x2 = (windDirX: number) =>
      Number(
        layer({ precipKind: 'rain', rainIntensity: 0.6, windDirX })('rain')!
          .querySelector('line')!
          .getAttribute('x2'),
      )
    const x1 = Number(
      layer({ precipKind: 'rain', rainIntensity: 0.6, windDirX: 1 })('rain')!
        .querySelector('line')!
        .getAttribute('x1'),
    )
    expect(x2(1)).toBeGreaterThan(x1)
    expect(x2(-1)).toBeLessThan(x1)
  })

  it('flashes lightning only during a storm', () => {
    expect(layer({ storm: false })('bolt')).toBeNull()
    expect(layer({ storm: true })('bolt')).toBeTruthy()
  })
})
