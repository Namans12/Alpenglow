import { clampLat, solarPosition } from './sun'

const DEG = Math.PI / 180
export const SYNODIC_DAYS = 29.530588853
// Reference new moon: 2000-01-06 18:14 UTC
const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14)

export interface MoonState {
  phase: number
  illumination: number
  elevationDeg: number
  hourAngleDeg: number
}

export function moonPhase(date: Date): number {
  const days = (date.getTime() - NEW_MOON_EPOCH_MS) / 86_400_000
  const phase = (days / SYNODIC_DAYS) % 1
  return phase < 0 ? phase + 1 : phase
}

export function moonState(date: Date, latitudeDeg: number): MoonState {
  const phase = moonPhase(date)
  const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2
  const sun = solarPosition(date, latitudeDeg)

  // The moon lags the sun by ~phase of a day: at new moon it rides with the
  // sun, at full moon it is opposite. Normalize hour angle to [-180, 180).
  let hourAngleDeg = sun.hourAngleDeg - phase * 360
  hourAngleDeg = ((((hourAngleDeg + 180) % 360) + 360) % 360) - 180

  // Approximate lunar declination as the mirror of the sun's — this makes
  // winter full moons ride high and summer full moons low, as in reality.
  const lat = clampLat(latitudeDeg) * DEG
  const decl = -sun.declinationDeg * DEG
  const h = hourAngleDeg * DEG
  const sinElevation =
    Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(h)

  return {
    phase,
    illumination,
    elevationDeg: Math.asin(sinElevation) / DEG,
    hourAngleDeg,
  }
}
