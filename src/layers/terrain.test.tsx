import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { Clouds } from './Clouds'
import { House } from './House'
import { Mountains } from './Mountains'
import { Trees } from './Trees'

const inSvg = (el: ReactElement) => render(<svg>{el}</svg>).container

const byTestId = (root: HTMLElement, id: string) =>
  root.querySelector(`[data-testid="${id}"]`)

describe('Mountains', () => {
  it('renders three silhouette layers', () => {
    const mountains = byTestId(inSvg(<Mountains lightIntensity={1} ambient="#ffffff" />), 'mountains')
    expect(mountains!.querySelectorAll('path').length).toBe(3)
  })

  it('is darker at night than at noon', () => {
    const day = byTestId(inSvg(<Mountains lightIntensity={1} ambient="#ffffff" />), 'mountains')!
      .querySelector('path')!
      .getAttribute('fill')!
    const night = byTestId(inSvg(<Mountains lightIntensity={0.05} ambient="#1b2440" />), 'mountains')!
      .querySelector('path')!
      .getAttribute('fill')!
    const lum = (hex: string) =>
      parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)
    expect(lum(night)).toBeLessThan(lum(day))
  })
})

describe('Trees', () => {
  it('renders a stand of pines', () => {
    const trees = byTestId(inSvg(<Trees lightIntensity={1} />), 'trees')
    expect(trees!.querySelectorAll('polygon').length).toBeGreaterThan(5)
  })
})

describe('House', () => {
  it('windows glow when lit and dim in daylight', () => {
    const lit = byTestId(inSvg(<House windowsLit={true} lightIntensity={0.05} campfire={false} />), 'house')
    expect(Number(lit!.querySelector('.rtl-window')!.getAttribute('opacity'))).toBeGreaterThan(0.5)
    const day = byTestId(inSvg(<House windowsLit={false} lightIntensity={1} campfire={false} />), 'house')
    expect(Number(day!.querySelector('.rtl-window')!.getAttribute('opacity'))).toBeLessThan(0.2)
  })

  it('campfire appears only when requested', () => {
    expect(
      byTestId(inSvg(<House windowsLit={true} lightIntensity={0.05} campfire={true} />), 'campfire'),
    ).toBeTruthy()
    expect(
      byTestId(inSvg(<House windowsLit={true} lightIntensity={0.05} campfire={false} />), 'campfire'),
    ).toBeNull()
  })
})

describe('Clouds', () => {
  it('renders nothing in a perfectly clear sky', () => {
    expect(byTestId(inSvg(<Clouds density={0} lightIntensity={1} />), 'clouds')).toBeNull()
  })

  it('renders more clouds as density grows', () => {
    const few = byTestId(inSvg(<Clouds density={0.3} lightIntensity={1} />), 'clouds')!
      .querySelectorAll('.rtl-drift').length
    const many = byTestId(inSvg(<Clouds density={1} lightIntensity={1} />), 'clouds')!
      .querySelectorAll('.rtl-drift').length
    expect(many).toBeGreaterThan(few)
  })
})
