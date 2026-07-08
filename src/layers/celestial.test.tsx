import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { Moon } from './Moon'
import { Sky } from './Sky'
import { ShootingStar, Stars } from './Stars'
import { Sun } from './Sun'

const inSvg = (el: ReactElement) => render(<svg>{el}</svg>).container

const byTestId = (root: HTMLElement, id: string) =>
  root.querySelector(`[data-testid="${id}"]`)

const palette = {
  top: '#02030a',
  mid: '#070d1f',
  horizon: '#0d1428',
  ambient: '#1b2440',
  lightIntensity: 0.05,
}

describe('Sky', () => {
  it('renders a full-canvas gradient rect', () => {
    const container = inSvg(<Sky palette={palette} />)
    const rect = container.querySelector('rect')
    expect(rect?.getAttribute('fill')).toContain('url(')
    expect(container.querySelectorAll('stop').length).toBe(3)
  })
})

describe('Stars', () => {
  it('hides completely in daylight', () => {
    expect(byTestId(inSvg(<Stars opacity={0} />), 'stars')).toBeNull()
  })

  it('renders many twinkling stars at night', () => {
    const stars = byTestId(inSvg(<Stars opacity={0.9} />), 'stars')
    expect(stars!.querySelectorAll('circle').length).toBeGreaterThan(80)
  })

  it('shooting star only appears when active', () => {
    expect(byTestId(inSvg(<ShootingStar active={false} />), 'shooting-star')).toBeNull()
    expect(byTestId(inSvg(<ShootingStar active={true} />), 'shooting-star')).toBeTruthy()
  })
})

describe('Sun', () => {
  it('renders core and glow when visible, nothing when set', () => {
    const up = { elevationDeg: 45, x: 0.5, y: 0.3, visible: true }
    const down = { elevationDeg: -20, x: 0.5, y: 0.95, visible: false }
    expect(byTestId(inSvg(<Sun sun={up} />), 'sun')!.querySelectorAll('circle').length).toBe(2)
    expect(byTestId(inSvg(<Sun sun={down} />), 'sun')).toBeNull()
  })
})

describe('Moon', () => {
  const base = { elevationDeg: 40, x: 0.4, y: 0.3, visible: true }

  it('renders when up and lit, hides when below horizon or new', () => {
    const full = { ...base, phase: 0.5, illumination: 1 }
    expect(byTestId(inSvg(<Moon moon={full} skyTop="#02030a" />), 'moon')).toBeTruthy()
    const newMoon = { ...base, phase: 0.001, illumination: 0.001 }
    expect(byTestId(inSvg(<Moon moon={newMoon} skyTop="#02030a" />), 'moon')).toBeNull()
    const setMoon = { ...base, visible: false, phase: 0.5, illumination: 1 }
    expect(byTestId(inSvg(<Moon moon={setMoon} skyTop="#02030a" />), 'moon')).toBeNull()
  })
})
