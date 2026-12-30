// Where the sun and moon really are, for an instant and a place on Earth.
// Truncated series from Meeus, "Astronomical Algorithms" (ch. 25, 47, 48): good to
// about 0.1 degrees, which is a fifth of the moon's own width.
const D2R = Math.PI / 180
const sin = (d: number) => Math.sin(d * D2R), cos = (d: number) => Math.cos(d * D2R)
const wrap = (d: number) => ((d % 360) + 360) % 360
const signed = (d: number) => wrap(d + 180) - 180
const atan2 = (y: number, x: number) => Math.atan2(y, x) / D2R
const asin = (x: number) => Math.asin(Math.max(-1, Math.min(1, x))) / D2R

// D, M, M', F, longitude (1e-6 deg), distance (m)
const LON: number[][] = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968], [0, 0, 2, 0, 213618, -569925],
  [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149], [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138],
  [2, 0, 1, 0, 53322, -170733], [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0], [0, 0, 1, -2, 10980, 79661],
  [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
]
const LAT: number[][] = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822],
]

export interface SkyPosition { elevationDeg: number; azimuthDeg: number; hourAngleDeg: number; declinationDeg: number; raDeg: number }
export interface MoonPosition extends SkyPosition {
  /** Lit fraction of the disc, 0..1. */
  illumination: number
  /** 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
  phase: number
  /** Sun-moon-earth angle: 0 at full moon, 180 at new. */
  phaseAngleDeg: number
  /** Direction of the lit edge as you see it, counter-clockwise from straight up. */
  limbDeg: number
  /** Lean of the moon's north pole as you see it, counter-clockwise from straight up. */
  axisDeg: number
  distanceKm: number
}

/** Longitude implied by a clock, for when the real one is unknown. */
export const clockLongitude = (date: Date) => -date.getTimezoneOffset() / 4

function toSky(ra: number, dec: number, lat: number, siderealDeg: number): SkyPosition {
  const h = signed(siderealDeg - ra)
  return {
    raDeg: wrap(ra), declinationDeg: dec, hourAngleDeg: h,
    elevationDeg: asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(h)),
    azimuthDeg: wrap(atan2(-cos(dec) * sin(h), sin(dec) * cos(lat) - cos(dec) * cos(h) * sin(lat))),
  }
}

export function skyPositions(date: Date, latitudeDeg: number, longitudeDeg: number): { sun: SkyPosition; moon: MoonPosition } {
  const days = date.getTime() / 86_400_000 + 2440587.5 - 2451545
  const T = (days + 69 / 86400) / 36525 // 69 s: today's offset between clock time and dynamical time
  const lat = Math.max(-89.9, Math.min(89.9, latitudeDeg)), eps = 23.4393 - 0.013 * T
  const sidereal = 280.46061837 + 360.98564736629 * days + longitudeDeg

  const M = 357.5291092 + 35999.0502909 * T
  const sunLon = 280.46646 + 36000.76983 * T + 1.914602 * sin(M) + 0.019993 * sin(2 * M) - 0.0057
  const sunRa = atan2(cos(eps) * sin(sunLon), cos(sunLon)), sunDec = asin(sin(eps) * sin(sunLon))

  const D = 297.8501921 + 445267.1114034 * T, Mm = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T
  const E = 1 - 0.002516 * T
  let l = 0, r = 0, b = 0
  for (const [d, m, mm, f, a, c] of LON) { const x = d * D + m * M + mm * Mm + f * F, e = m ? E : 1; l += a * e * sin(x); r += c * e * cos(x) }
  for (const [d, m, mm, f, a] of LAT) b += a * sin(d * D + m * M + mm * Mm + f * F)
  const Lm = 218.3164477 + 481267.88123421 * T, lon = Lm + l / 1e6, bet = (b - 2235 * sin(Lm)) / 1e6, dist = 385000.56 + r / 1000
  const ra = atan2(sin(lon) * cos(eps) - Math.tan(bet * D2R) * sin(eps), cos(lon)), dec = asin(sin(bet) * cos(eps) + cos(bet) * sin(eps) * sin(lon))

  const sun = toSky(sunRa, sunDec, lat, sidereal), moon = toSky(ra, dec, lat, sidereal)
  const elong = Math.acos(Math.max(-1, Math.min(1, cos(bet) * cos(lon - sunLon)))) / D2R
  const phaseAngle = atan2(149_597_870 * sin(elong), dist - 149_597_870 * cos(elong))
  // Position angles are measured from celestial north through east; subtracting the parallactic
  // angle turns them into what a person standing at this latitude sees.
  const limb = atan2(cos(sunDec) * sin(sunRa - ra), sin(sunDec) * cos(dec) - cos(sunDec) * sin(dec) * cos(sunRa - ra))
  const pole = atan2(cos(66.56) * sin(270 - ra), sin(66.56) * cos(dec) - cos(66.56) * sin(dec) * cos(270 - ra))
  const parallactic = atan2(sin(moon.hourAngleDeg), Math.tan(lat * D2R) * cos(dec) - sin(dec) * cos(moon.hourAngleDeg))
  return {
    sun,
    moon: {
      ...moon,
      elevationDeg: moon.elevationDeg - asin(6378.14 / dist) * cos(moon.elevationDeg), // seen from the surface, not Earth's centre
      illumination: (1 + cos(phaseAngle)) / 2, phase: wrap(lon - sunLon) / 360, phaseAngleDeg: phaseAngle,
      limbDeg: signed(limb - parallactic), axisDeg: signed(pole - parallactic), distanceKm: dist,
    },
  }
}

const NAMES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent']
export function moonName(phase: number): string {
  // The four principal phases are moments; give each about a day and a half either side.
  const p = wrap(phase * 360) / 360, near = Math.round(p * 4) % 4
  if (Math.abs(signed(p * 360 - near * 90)) < 9) return NAMES[near * 2]
  return NAMES[Math.floor(p * 4) * 2 + 1]
}
