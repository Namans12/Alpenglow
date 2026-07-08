import { moonState } from './moon'
import { clamp, skyPalette, type SkyPalette } from './palette'
import { clampLat, solarPosition } from './sun'
import { weatherAt, type WeatherState } from './weather'

export interface SceneConfig {
  latitude?: number
  weather?: WeatherState
}

export interface BodyState {
  elevationDeg: number
  x: number
  y: number
  visible: boolean
}

export interface SceneState {
  date: Date
  sun: BodyState
  moon: BodyState & { phase: number; illumination: number }
  sky: SkyPalette
  starOpacity: number
  weather: WeatherState
  flags: {
    isNight: boolean
    isGoldenHour: boolean
    windowsLit: boolean
    firefliesActive: boolean
    birdsActive: boolean
  }
}

export const DEFAULT_LATITUDE = 28
export const HORIZON_Y = 0.78

function toScreen(hourAngleDeg: number, elevationDeg: number) {
  return {
    x: clamp(0.5 + hourAngleDeg / 200, 0.03, 0.97),
    y: clamp(HORIZON_Y - (elevationDeg / 90) * 0.68, 0, 1),
  }
}

export function computeScene(date: Date, config: SceneConfig = {}): SceneState {
  const latitude = clampLat(config.latitude ?? DEFAULT_LATITUDE)
  const sun = solarPosition(date, latitude)
  const moon = moonState(date, latitude)
  const weather = config.weather ?? weatherAt(date)
  const sky = skyPalette(sun.elevationDeg)

  const darkness = clamp((-sun.elevationDeg - 3) / 9, 0, 1)
  const starOpacity = darkness * (1 - weather.cloudDensity * 0.7)

  return {
    date,
    sun: {
      elevationDeg: sun.elevationDeg,
      ...toScreen(sun.hourAngleDeg, sun.elevationDeg),
      visible: sun.elevationDeg > -10,
    },
    moon: {
      elevationDeg: moon.elevationDeg,
      ...toScreen(moon.hourAngleDeg, moon.elevationDeg),
      visible: moon.elevationDeg > -8,
      phase: moon.phase,
      illumination: moon.illumination,
    },
    sky,
    starOpacity,
    weather,
    flags: {
      isNight: sun.elevationDeg < -6,
      isGoldenHour: sun.elevationDeg > -4 && sun.elevationDeg < 8,
      windowsLit: sun.elevationDeg < 0,
      firefliesActive: sun.elevationDeg < -5 && weather.rainIntensity === 0,
      birdsActive:
        sun.elevationDeg > 0 && sun.elevationDeg < 20 && sun.hourAngleDeg < 0,
    },
  }
}
