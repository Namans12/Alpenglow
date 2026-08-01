import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { computeOptics } from '../core/optics'
import { scenePalette } from '../core/palette'
import type { WeatherState } from '../core/weather'
import { Moon } from './Moon'
import { Sky } from './Sky'
import { ShootingStar, Stars } from './Stars'
import { Sun } from './Sun'

const inSvg = (el: ReactElement) => render(<svg>{el}</svg>).container

const byTestId = (root: HTMLElement, id: string) =>
  root.querySelector(`[data-testid="${id}"]`)

const night = scenePalette(-40)
const sunset = scenePalette(0)

const CLEAR: WeatherState = {
  cloudDensity: 0.05,
  rainIntensity: 0,
  windSpeed: 0.2,
  storm: false,
}

const optics = (elev: number, x = 0.5, weather: WeatherState = CLEAR) =>
  computeOptics(elev, { x, y: 0.48 - (elev / 90) * 0.42 }, weather)

const sky = (elev: number, palette = sunset, glare = 0.5) => (
  <Sky
    palette={palette}
    bloomX={0.5}
    glare={glare}
    optics={optics(elev)}
    sunElevationDeg={elev}
    haze={0.15}
  />
)

describe('Sky', () => {
  it('renders a 6-stop gradient covering the canvas', () => {
    const container = inSvg(sky(-40, night, 0))
    const rect = container.querySelector('rect')
    expect(rect?.getAttribute('fill')).toContain('url(')
    // Six stops so twilight's indigo-over-orange stack is representable.
    expect(container.querySelectorAll('#rtl-sky-grad stop').length).toBe(6)
  })

  it('centres the Mie aureole on the sun in user space, not the bounding box', () => {
    // objectBoundingBox on a 16:9 rect would stretch the aureole 1.78x wide.
    const grad = inSvg(sky(6)).querySelector('#rtl-sky-aureole')
    expect(grad?.getAttribute('gradientUnits')).toBe('userSpaceOnUse')
    expect(Number(grad?.getAttribute('cx'))).toBeCloseTo(800, 0)
  })

  it('shows the aureole whenever the sun contributes light, and hides it deep at night', () => {
    expect(byTestId(inSvg(sky(-40, night, 0)), 'horizon-bloom')).toBeNull()
    expect(byTestId(inSvg(sky(0)), 'horizon-bloom')).toBeTruthy()
  })

  it("draws Earth's shadow and the Belt of Venus only in the twilight window", () => {
    expect(byTestId(inSvg(sky(20)), 'twilight-bands')).toBeNull()
    expect(byTestId(inSvg(sky(-3)), 'twilight-bands')).toBeTruthy()
    expect(byTestId(inSvg(sky(-40, night, 0)), 'twilight-bands')).toBeNull()
  })

  it('suppresses the twilight bands under low cloud and rain', () => {
    const overcast: WeatherState = {
      cloudDensity: 0.95,
      rainIntensity: 0.6,
      windSpeed: 0.4,
      storm: false,
      stratus: 0.9,
    }
    const container = inSvg(
      <Sky
        palette={sunset}
        bloomX={0.5}
        glare={0.3}
        optics={optics(-3, 0.5, overcast)}
        sunElevationDeg={-3}
        haze={0.4}
      />,
    )
    expect(byTestId(container, 'twilight-bands')).toBeNull()
  })
})

describe('Stars', () => {
  it('hides completely in daylight', () => {
    expect(byTestId(inSvg(<Stars opacity={0} />), 'stars')).toBeNull()
  })

  it('renders a dense varied starfield at night, with the milky way', () => {
    const stars = byTestId(inSvg(<Stars opacity={0.9} />), 'stars')
    expect(stars!.querySelectorAll('circle').length).toBeGreaterThan(100)
    expect(stars!.querySelector('[data-testid="milky-way"]')).toBeTruthy()
  })

  it('keeps the milky way hidden in twilight', () => {
    const stars = byTestId(inSvg(<Stars opacity={0.3} />), 'stars')
    expect(stars!.querySelector('[data-testid="milky-way"]')).toBeNull()
  })

  it('shooting star only appears when active', () => {
    expect(byTestId(inSvg(<ShootingStar active={false} />), 'shooting-star')).toBeNull()
    expect(byTestId(inSvg(<ShootingStar active={true} />), 'shooting-star')).toBeTruthy()
  })
})

describe('Sun', () => {
  const up = { elevationDeg: 45, x: 0.2, y: 0.27, visible: true }
  const down = { elevationDeg: -20, x: 0.5, y: 0.95, visible: false }
  const low = { elevationDeg: 2, x: 0.8, y: 0.47, visible: true }

  const sun = (
    body: typeof up,
    glare = 0,
    weather: WeatherState = CLEAR,
  ) =>
    byTestId(
      inSvg(
        <Sun
          sun={body}
          glare={glare}
          optics={optics(body.elevationDeg, body.x, weather)}
          cloudDensity={weather.cloudDensity}
        />,
      ),
      'sun',
    )

  it('renders the layered optical stack when visible, nothing when set', () => {
    const el = sun(up)
    expect(el!.querySelectorAll('circle').length).toBeGreaterThanOrEqual(3)
    expect(sun(down)).toBeNull()
  })

  it('fills the disc with a gradient, never a flat colour', () => {
    // A flat fill is exactly what made the sun read as a pasted-on sticker.
    const disc = sun(up)!.querySelector('[data-testid="sun-disc"]')
    expect(disc?.getAttribute('fill')).toBe('url(#rtl-sun-disc)')
  })

  it('gives every layer its own gradient rather than reusing one profile', () => {
    // Reusing a single profile at four radii is what produced visible
    // concentric rings instead of a smooth bloom.
    const container = inSvg(
      <Sun sun={up} glare={0.2} optics={optics(45, 0.2)} cloudDensity={0} />,
    )
    for (const id of ['rtl-sun-bloom', 'rtl-sun-inner', 'rtl-sun-disc', 'rtl-sun-smear']) {
      expect(container.querySelector(`#${id}`), id).toBeTruthy()
    }
    // The bloom needs many stops for a Gaussian falloff.
    expect(container.querySelectorAll('#rtl-sun-bloom stop').length).toBeGreaterThanOrEqual(7)
  })

  it('draws irregular ray spikes, not a symmetric clock face', () => {
    const rays = sun(up)!.querySelector('[data-testid="sun-rays"]')
    const angles = [...rays!.querySelectorAll('g[transform]')].map((g) =>
      Number(/rotate\(([-\d.]+)\)/.exec(g.getAttribute('transform') ?? '')?.[1]),
    )
    expect(angles.length).toBeGreaterThan(8)
    const gaps = angles.slice(1).map((a, i) => a - angles[i])
    // Even spacing would make every gap identical.
    expect(new Set(gaps.map((g) => g.toFixed(1))).size).toBeGreaterThan(gaps.length / 2)
  })

  it('hides the starburst under cloud and near the horizon', () => {
    const cloudy: WeatherState = { ...CLEAR, cloudDensity: 0.8 }
    expect(sun(up, 0, cloudy)!.querySelector('[data-testid="sun-rays"]')).toBeNull()
    expect(sun(low, 0.9)!.querySelector('[data-testid="sun-rays"]')).toBeNull()
  })

  it('smears and flattens the disc only near the horizon', () => {
    expect(sun(low, 0.9)!.querySelector('[data-testid="sun-smear"]')).toBeTruthy()
    expect(sun(up)!.querySelector('[data-testid="sun-smear"]')).toBeNull()
    // Refraction squashes the vertical diameter ~20% at the true horizon.
    const transform = sun(low, 0.9)!
      .querySelector('[data-testid="sun-disc"]')!
      .getAttribute('transform')!
    const scaleY = Number(/scale\(1 ([\d.]+)\)/.exec(transform)![1])
    expect(scaleY).toBeLessThan(0.95)
    expect(scaleY).toBeGreaterThan(0.7)
  })

  it('shows lens ghosts only for a high, small, off-centre sun', () => {
    expect(sun(up)!.querySelector('[data-testid="sun-ghosts"]')).toBeTruthy()
    expect(sun(low, 0.9)!.querySelector('[data-testid="sun-ghosts"]')).toBeNull()
    // Centre-frame sun: the ghosts would pile on the disc.
    const centred = { elevationDeg: 45, x: 0.5, y: 0.27, visible: true }
    expect(sun(centred)!.querySelector('[data-testid="sun-ghosts"]')).toBeNull()
  })
})

describe('Moon', () => {
  const base = { elevationDeg: 40, x: 0.4, y: 0.3, visible: true }

  it('renders halo, disc and craters when up and lit; hides below horizon or new', () => {
    const full = { ...base, phase: 0.5, illumination: 1 }
    const moon = byTestId(inSvg(<Moon moon={full} daylight={0.1} />), 'moon')
    expect(moon).toBeTruthy()
    expect(moon!.querySelectorAll('circle').length).toBeGreaterThanOrEqual(6)
    expect(moon!.querySelector('mask')).toBeTruthy()
    const newMoon = { ...base, phase: 0.001, illumination: 0.001 }
    expect(byTestId(inSvg(<Moon moon={newMoon} daylight={0.1} />), 'moon')).toBeNull()
    const setMoon = { ...base, visible: false, phase: 0.5, illumination: 1 }
    expect(byTestId(inSvg(<Moon moon={setMoon} daylight={0.1} />), 'moon')).toBeNull()
  })

  it('fades in daylight', () => {
    const full = { ...base, phase: 0.5, illumination: 1 }
    const noon = byTestId(inSvg(<Moon moon={full} daylight={1} />), 'moon')
    const night = byTestId(inSvg(<Moon moon={full} daylight={0.06} />), 'moon')
    expect(Number(noon!.getAttribute('opacity'))).toBeLessThan(
      Number(night!.getAttribute('opacity')),
    )
  })
})
