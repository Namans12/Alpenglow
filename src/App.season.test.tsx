import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { StageProps } from './stage/Stage'

const seen: StageProps[] = []
vi.mock('./stage/Stage', () => ({ Stage: (p: StageProps) => { seen.push(p); return null } }))
vi.mock('./core/liveWeather', () => ({ useLiveWeather: () => ({ latitude: 28.6, longitude: 77.2 }) }))
import App from './App'
import { pictureFor } from './stage/scenes'

const last = () => seen[seen.length - 1]
beforeEach(() => { seen.length = 0; localStorage.clear(); vi.useFakeTimers({ now: new Date(2026, 11, 28, 17, 20), toFake: ['Date'] }) })
afterEach(() => { cleanup(); vi.useRealTimers() })

it('keeps the blossom all year without touching the date, the sun or the moon', () => {
  localStorage.setItem('alpenglow.scene', 'fuji-lake'); localStorage.setItem('alpenglow.season.fuji-lake', 'spring')
  render(<App />)
  const p = last()
  expect(pictureFor(p.scene!, false, p.look!).dir).toBe('/stage/fuji-spring')
  expect([p.date.getMonth(), p.date.getDate()]).toEqual([11, 28])
  expect(screen.getByText(/28/)).toBeTruthy()
})
it('moves the sky with the season where the season is the sky, but never the date on the clock', () => {
  localStorage.setItem('alpenglow.scene', 'nordic-fjord'); localStorage.setItem('alpenglow.season.nordic-fjord', 'summer')
  render(<App />)
  expect(last().date.getMonth()).toBe(6)
  expect(screen.getByText(/28/)).toBeTruthy()
})
