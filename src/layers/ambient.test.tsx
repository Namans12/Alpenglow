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
  const weather = (w: Partial<Parameters<typeof WeatherLayer>[0]['weather']>) => ({
    cloudDensity: 0.4,
    rainIntensity: 0,
    windSpeed: 0.3,
    storm: false,
    ...w,
  })

  it('renders no rain when dry', () => {
    const layer = byTestId(inSvg(<WeatherLayer weather={weather({})} />), 'weather')
    expect(layer!.querySelectorAll('.rtl-rain').length).toBe(0)
  })

  it('rain drop count scales with intensity', () => {
    const light = byTestId(
      inSvg(<WeatherLayer weather={weather({ cloudDensity: 0.9, rainIntensity: 0.3 })} />),
      'weather',
    )!.querySelectorAll('.rtl-rain').length
    const heavy = byTestId(
      inSvg(<WeatherLayer weather={weather({ cloudDensity: 1, rainIntensity: 1 })} />),
      'weather',
    )!.querySelectorAll('.rtl-rain').length
    expect(light).toBeGreaterThan(0)
    expect(heavy).toBeGreaterThan(light)
  })

  it('wind slants the rain harder', () => {
    const slant = (windSpeed: number) => {
      const layer = byTestId(
        inSvg(<WeatherLayer weather={weather({ rainIntensity: 1, windSpeed })} />),
        'weather',
      )
      const drop = layer!.querySelector('.rtl-rain')!
      return Number(drop.getAttribute('x1')) - Number(drop.getAttribute('x2'))
    }
    expect(slant(1)).toBeGreaterThan(slant(0))
  })

  it('storms flash the sky and strike lightning bolts', () => {
    const storm = byTestId(
      inSvg(<WeatherLayer weather={weather({ cloudDensity: 1, rainIntensity: 1, storm: true })} />),
      'weather',
    )
    expect(storm!.querySelectorAll('.rtl-lightning').length).toBe(1)
    expect(storm!.querySelectorAll('[data-testid="bolt"]').length).toBe(2)
    const calm = byTestId(
      inSvg(<WeatherLayer weather={weather({ cloudDensity: 1, rainIntensity: 1 })} />),
      'weather',
    )
    expect(calm!.querySelectorAll('.rtl-lightning').length).toBe(0)
    expect(calm!.querySelectorAll('[data-testid="bolt"]').length).toBe(0)
  })
})
