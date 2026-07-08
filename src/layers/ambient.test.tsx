import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { Birds, Fireflies } from './Ambient'
import { WeatherLayer } from './WeatherLayer'

const inSvg = (el: ReactElement) => render(<svg>{el}</svg>).container

const byTestId = (root: HTMLElement, id: string) =>
  root.querySelector(`[data-testid="${id}"]`)

describe('Birds', () => {
  it('fly only when active', () => {
    expect(byTestId(inSvg(<Birds active={false} />), 'birds')).toBeNull()
    const birds = byTestId(inSvg(<Birds active={true} />), 'birds')
    expect(birds!.querySelectorAll('.rtl-fly').length).toBe(3)
  })
})

describe('Fireflies', () => {
  it('glow only when active', () => {
    expect(byTestId(inSvg(<Fireflies active={false} />), 'fireflies')).toBeNull()
    const flies = byTestId(inSvg(<Fireflies active={true} />), 'fireflies')
    expect(flies!.querySelectorAll('.rtl-firefly').length).toBe(15)
  })
})

describe('WeatherLayer', () => {
  it('renders no rain when dry', () => {
    const weather = byTestId(
      inSvg(<WeatherLayer weather={{ cloudDensity: 0.4, rainIntensity: 0, storm: false }} />),
      'weather',
    )
    expect(weather!.querySelectorAll('.rtl-rain').length).toBe(0)
  })

  it('rain drop count scales with intensity', () => {
    const light = byTestId(
      inSvg(<WeatherLayer weather={{ cloudDensity: 0.9, rainIntensity: 0.3, storm: false }} />),
      'weather',
    )!.querySelectorAll('.rtl-rain').length
    const heavy = byTestId(
      inSvg(<WeatherLayer weather={{ cloudDensity: 1, rainIntensity: 1, storm: false }} />),
      'weather',
    )!.querySelectorAll('.rtl-rain').length
    expect(light).toBeGreaterThan(0)
    expect(heavy).toBeGreaterThan(light)
  })

  it('lightning flashes only in storms', () => {
    expect(
      byTestId(
        inSvg(<WeatherLayer weather={{ cloudDensity: 1, rainIntensity: 1, storm: true }} />),
        'weather',
      )!.querySelectorAll('.rtl-lightning').length,
    ).toBe(1)
    expect(
      byTestId(
        inSvg(<WeatherLayer weather={{ cloudDensity: 1, rainIntensity: 1, storm: false }} />),
        'weather',
      )!.querySelectorAll('.rtl-lightning').length,
    ).toBe(0)
  })
})
