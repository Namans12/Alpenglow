import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { scenePalette } from '../core/palette'
import type { LightingState } from '../core/scene'
import type { WeatherState } from '../core/weather'
import { CloudSystem } from './Clouds'
import { Forest } from './Forest'
import { Cabin } from './House'
import { Fog, Lake } from './Lake'
import { Meadow } from './Meadow'
import { Mountains } from './Mountains'

const inSvg = (el: ReactElement) => render(<svg>{el}</svg>).container

const byTestId = (root: HTMLElement, id: string) =>
  root.querySelector(`[data-testid="${id}"]`)

const day = scenePalette(60)
const night = scenePalette(-40)

const dayLight: LightingState = {
  keyX: 0.6,
  warmth: 0.1,
  shadowStrength: 0.9,
  rimStrength: 0.1,
  night: 0,
}
const nightLight: LightingState = {
  keyX: -0.4,
  warmth: 0,
  shadowStrength: 0.1,
  rimStrength: 0.2,
  night: 1,
}

describe('Mountains', () => {
  it('renders two ranges with snow caps and haze', () => {
    const m = byTestId(inSvg(<Mountains palette={day} lighting={dayLight} />), 'mountains')
    expect(m!.querySelectorAll('path').length).toBeGreaterThanOrEqual(2)
    expect(m!.querySelectorAll('[data-testid="snow-cap"]').length).toBe(4)
    expect(m!.querySelectorAll('rect').length).toBeGreaterThanOrEqual(2) // haze bands
  })

  it('is darker at night than at noon', () => {
    // The far range is now a top-to-base gradient fill (a flat fill read as a
    // single cutout with no sense of catching sky light near the crest), so
    // day-vs-night is compared on the gradient's own top stop rather than a
    // flat `fill` attribute.
    const topStop = (p: typeof day) =>
      byTestId(inSvg(<Mountains palette={p} lighting={dayLight} />), 'mountains')!
        .querySelector('#rtl-far-grad stop')!
        .getAttribute('stop-color')!
    const lum = (hex: string) =>
      parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)
    expect(lum(topStop(night))).toBeLessThan(lum(topStop(day)))
  })
})

describe('Forest', () => {
  it('renders two treeline rows of pines', () => {
    const f = byTestId(inSvg(<Forest palette={day} lighting={dayLight} />), 'forest')
    expect(f!.querySelectorAll('polygon').length).toBeGreaterThan(60) // 28 pines × 3 tiers
  })
})

const CALM: WeatherState = {
  cloudDensity: 0.1,
  rainIntensity: 0,
  windSpeed: 0.2,
  storm: false,
}

const lakeEl = (props: Partial<Parameters<typeof Lake>[0]> = {}) =>
  byTestId(
    inSvg(
      <Lake
        palette={day}
        glitter={null}
        wind={0.2}
        lighting={dayLight}
        weather={CALM}
        {...props}
      />,
    ),
    'lake',
  ) as HTMLElement

describe('Lake', () => {
  it('renders water, reflection and shoreline', () => {
    const lake = lakeEl()
    expect(lake).toBeTruthy()
    // The reflection is sliced so it fragments rather than reading as one
    // mirrored polygon: two mirrored ranges per slice.
    expect(lake.querySelectorAll('path').length).toBeGreaterThan(2)
    expect(lake.querySelectorAll('path').length % 2).toBe(0)
    expect(byTestId(lake, 'reflection')).toBeTruthy()
    expect(byTestId(lake, 'glitter')).toBeNull()
  })

  it('ramps the surface from a sky mirror at the far shore to dark water near', () => {
    // Fresnel: ~88% reflectance at grazing angles, ~8% looking steeply down.
    const stops = [...lakeEl().querySelectorAll('#rtl-lake-grad stop')]
    const lum = (hex: string) =>
      parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)
    const first = lum(stops[0].getAttribute('stop-color')!)
    const last = lum(stops[stops.length - 1].getAttribute('stop-color')!)
    expect(first).toBeGreaterThan(last)
  })

  it('widens and dims the glitter path as the wind rises', () => {
    const glit = { x: 0.5, strength: 0.8, warm: true as const }
    const calm = byTestId(lakeEl({ glitter: glit, wind: 0.05 }), 'glitter')!
    const windy = byTestId(lakeEl({ glitter: glit, wind: 0.8 }), 'glitter')!
    const widthOf = (g: Element) => Number(g.querySelector('rect')!.getAttribute('width'))
    expect(widthOf(windy)).toBeGreaterThan(widthOf(calm) * 2)
    // Energy is conserved — a broader path must be a dimmer one.
    expect(Number(windy.getAttribute('opacity'))).toBeLessThan(
      Number(calm.getAttribute('opacity')),
    )
  })

  it('raises whitecaps only above the Beaufort-3 threshold', () => {
    expect(byTestId(lakeEl({ wind: 0.2 }), 'whitecaps')).toBeNull()
    expect(byTestId(lakeEl({ wind: 0.9 }), 'whitecaps')).toBeTruthy()
  })

  it('goes matte in the rain: dimples appear and the reflection collapses', () => {
    const wet: WeatherState = { ...CALM, rainIntensity: 0.8 }
    const lake = lakeEl({ weather: wet })
    expect(byTestId(lake, 'rain-dimples')).toBeTruthy()
    const dry = Number(byTestId(lakeEl(), 'reflection')!.getAttribute('opacity'))
    expect(Number(byTestId(lake, 'reflection')!.getAttribute('opacity'))).toBeLessThan(dry)
  })

  it('smears cabin light into vertical streaks at night, not dots', () => {
    const night: LightingState = { ...dayLight, night: 0.9 }
    const smears = byTestId(lakeEl({ windowsLit: true, lighting: night }), 'light-smears')
    expect(smears).toBeTruthy()
    for (const r of smears!.querySelectorAll('rect')) {
      expect(Number(r.getAttribute('height'))).toBeGreaterThan(
        Number(r.getAttribute('width')) * 4,
      )
    }
  })

  it('lays a glitter column when the sun is on the water', () => {
    const lake = lakeEl({ glitter: { x: 0.5, strength: 0.8, warm: true } })
    const glitter = byTestId(lake, 'glitter')
    expect(glitter).toBeTruthy()
    expect(glitter!.querySelectorAll('.rtl-shimmer').length).toBe(14)
  })
})

describe('Fog', () => {
  it('appears only when there is fog', () => {
    expect(byTestId(inSvg(<Fog amount={0} palette={day} />), 'fog')).toBeNull()
    expect(byTestId(inSvg(<Fog amount={0.6} palette={day} />), 'fog')).toBeTruthy()
  })
})

describe('Meadow', () => {
  it('renders bank, dock, swaying grass and flowers', () => {
    const meadow = byTestId(inSvg(<Meadow palette={day} wind={0.3} />), 'meadow')
    expect(byTestId(meadow as HTMLElement, 'dock')).toBeTruthy()
    expect(meadow!.querySelectorAll('.rtl-sway').length).toBeGreaterThan(15)
  })

  it('wind shortens the sway period', () => {
    const duration = (wind: number) => {
      const meadow = byTestId(inSvg(<Meadow palette={day} wind={wind} />), 'meadow')
      const sway = meadow!.querySelector('.rtl-sway') as SVGElement
      return parseFloat(sway.style.animationDuration)
    }
    expect(duration(1)).toBeLessThan(duration(0))
  })
})

describe('Cabin', () => {
  it('windows glow at night and smoke rises; both stop in daylight', () => {
    const lit = byTestId(
      inSvg(<Cabin palette={night} windowsLit={true} wind={0.3} lighting={nightLight} />),
      'house',
    )
    expect(Number(lit!.querySelector('.rtl-window')!.getAttribute('opacity'))).toBeGreaterThan(0.5)
    expect(byTestId(lit as HTMLElement, 'smoke')).toBeTruthy()

    const dayTime = byTestId(
      inSvg(<Cabin palette={day} windowsLit={false} wind={0.3} lighting={dayLight} />),
      'house',
    )
    expect(Number(dayTime!.querySelector('.rtl-window')!.getAttribute('opacity'))).toBeLessThan(0.2)
    expect(byTestId(dayTime as HTMLElement, 'smoke')).toBeNull()
  })
})

describe('CloudSystem', () => {
  const mix = (m: Partial<{ cirrus: number; cumulus: number; stratus: number; fog: number }>) => ({
    cirrus: 0,
    cumulus: 0,
    stratus: 0,
    fog: 0,
    ...m,
  })

  it('renders nothing in a perfectly empty sky', () => {
    expect(
      byTestId(
        inSvg(<CloudSystem clouds={mix({})} wind={0.2} palette={day} lighting={dayLight} />),
        'clouds',
      ),
    ).toBeNull()
  })

  it('cumulus count scales with the mix', () => {
    const count = (cumulus: number) =>
      byTestId(
        inSvg(
          <CloudSystem clouds={mix({ cumulus })} wind={0.2} palette={day} lighting={dayLight} />,
        ),
        'clouds',
      )!.querySelectorAll('.rtl-drift').length
    expect(count(1)).toBeGreaterThan(count(0.4))
  })

  it('a stratus deck appears for overcast skies', () => {
    const clouds = byTestId(
      inSvg(
        <CloudSystem clouds={mix({ stratus: 1 })} wind={0.2} palette={day} lighting={dayLight} />,
      ),
      'clouds',
    )
    expect(byTestId(clouds as HTMLElement, 'stratus')).toBeTruthy()
  })

  it('wind speeds up the drift', () => {
    const duration = (wind: number) => {
      const clouds = byTestId(
        inSvg(
          <CloudSystem
            clouds={mix({ cumulus: 1 })}
            wind={wind}
            palette={day}
            lighting={dayLight}
          />,
        ),
        'clouds',
      )
      const drift = clouds!.querySelector('.rtl-drift') as SVGElement
      return parseFloat(drift.style.animationDuration)
    }
    expect(duration(1)).toBeLessThan(duration(0))
  })
})
