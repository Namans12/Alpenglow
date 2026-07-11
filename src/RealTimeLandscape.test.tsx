import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RealTimeLandscape } from './RealTimeLandscape'

describe('RealTimeLandscape', () => {
  it('renders the scene svg with no scrubber by default', () => {
    const { container } = render(<RealTimeLandscape />)
    expect(container.querySelector('svg')).toBeTruthy()
    expect(screen.queryByTestId('scrubber')).toBeNull()
  })

  it('T toggles the scrubber, and scrubbing drives the scene', () => {
    render(<RealTimeLandscape />)
    fireEvent.keyDown(window, { key: 't' })
    const scrubber = screen.getByTestId('scrubber')
    expect(scrubber).toBeTruthy()

    const slider = scrubber.querySelector('input[type="range"]')!
    // Scrub to noon: the sun must be up.
    fireEvent.change(slider, { target: { value: '720' } })
    expect(screen.getByTestId('sun')).toBeTruthy()
    // Scrub to midnight: stars come out, sun goes away.
    fireEvent.change(slider, { target: { value: '0' } })
    expect(screen.queryByTestId('sun')).toBeNull()
    expect(screen.getByTestId('stars')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'T' })
    expect(screen.queryByTestId('scrubber')).toBeNull()
  })

  it('honors an injected weather override', () => {
    render(
      <RealTimeLandscape
        weather={{ cloudDensity: 1, rainIntensity: 1, windSpeed: 1, storm: true }}
      />,
    )
    const weather = screen.getByTestId('weather')
    expect(weather.querySelectorAll('.rtl-rain').length).toBeGreaterThan(0)
    expect(weather.querySelectorAll('.rtl-lightning').length).toBe(1)
  })

  it('ignores T typed into form fields', () => {
    render(<RealTimeLandscape />)
    fireEvent.keyDown(window, { key: 't' })
    const slider = screen.getByTestId('scrubber').querySelector('input[type="range"]')!
    fireEvent.keyDown(slider, { key: 't' })
    expect(screen.getByTestId('scrubber')).toBeTruthy()
  })
})
