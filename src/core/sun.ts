// Simplified NOAA-style solar position. Local clock time is treated as solar
// time (no equation-of-time / longitude correction) — accurate enough for a
// visual scene, and it makes local noon the arc's peak by construction.

const DEG = Math.PI / 180

export interface SolarPosition {
  elevationDeg: number
  hourAngleDeg: number
  declinationDeg: number
}

export function clampLat(latitudeDeg: number): number {
  return Math.max(-66, Math.min(66, latitudeDeg))
}

export function dayOfYear(date: Date): number {
  const startOfYear = new Date(date.getFullYear(), 0, 1)
  return Math.floor((date.getTime() - startOfYear.getTime()) / 86_400_000)
}

export function hoursOfDay(date: Date): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
}

export function solarPosition(date: Date, latitudeDeg: number): SolarPosition {
  const lat = clampLat(latitudeDeg) * DEG
  const declinationDeg =
    -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear(date) + 10))
  const decl = declinationDeg * DEG
  const hourAngleDeg = 15 * (hoursOfDay(date) - 12)
  const h = hourAngleDeg * DEG
  const sinElevation =
    Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(h)
  return {
    elevationDeg: Math.asin(sinElevation) / DEG,
    hourAngleDeg,
    declinationDeg,
  }
}
