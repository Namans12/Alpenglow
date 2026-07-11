import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { scenePalette } from '../core/palette'
import { Moon } from './Moon'
import { Sky } from './Sky'
import { ShootingStar, Stars } from './Stars'
import { Sun } from './Sun'

const inSvg = (el: ReactElement) => render(<svg>{el}</svg>).container

const byTestId = (root: HTMLElement, id: string) =>
  root.querySelector(`[data-testid="${id}"]`)

const night = scenePalette(-40)
const sunset = scenePalette(0)

describe('Sky', () => {
  it('renders a 4-stop gradient covering the canvas', () => {
    const container = inSvg(<Sky palette={night} bloomX={0.5} glare={0} />)
    const rect = container.querySelector('rect')
    expect(rect?.getAttribute('fill')).toContain('url(')
    expect(container.querySelectorAll('#rtl-sky-grad stop').length).toBe(4)
  })

  it('shows the horizon bloom only when there is glare', () => {
    expect(byTestId(inSvg(<Sky palette={night} bloomX={0.5} glare={0} />), 'horizon-bloom')).toBeNull()
    expect(
      byTestId(inSvg(<Sky palette={sunset} bloomX={0.3} glare={0.9} />), 'horizon-bloom'),
    ).toBeTruthy()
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
  const up = { elevationDeg: 45, x: 0.5, y: 0.3, visible: true }
  const down = { elevationDeg: -20, x: 0.5, y: 0.95, visible: false }

  it('renders layered glare when visible, nothing when set', () => {
    const sun = byTestId(inSvg(<Sun sun={up} glare={0} />), 'sun')
    // bloom + inner glow + core (+ lens ghosts at high sun)
    expect(sun!.querySelectorAll('circle').length).toBeGreaterThanOrEqual(3)
    expect(sun!.querySelectorAll('ellipse').length).toBe(1) // anamorphic streak
    expect(sun!.querySelectorAll('polygon').length).toBe(8) // rays
    expect(byTestId(inSvg(<Sun sun={down} glare={0} />), 'sun')).toBeNull()
  })

  it('shows lens ghosts only when the sun is high', () => {
    const high = byTestId(inSvg(<Sun sun={up} glare={0} />), 'sun')
    const low = byTestId(
      inSvg(<Sun sun={{ elevationDeg: 3, x: 0.8, y: 0.75, visible: true }} glare={0.85} />),
      'sun',
    )
    expect(high!.querySelectorAll('circle').length).toBe(5)
    expect(low!.querySelectorAll('circle').length).toBe(3)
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
