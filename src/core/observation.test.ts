import { describe, expect, it } from 'vitest'
import { fogFromVisibility, toWeatherState, type CurrentObservation } from './observation'

// A clear, calm, sunlit noon. Individual tests override just what they care
// about, so each case reads as a diff against "nice day".
const CLEAR: CurrentObservation = {
  weather_code: 0,
  temperature_2m: 22,
  dew_point_2m: 8,
  is_day: 1,
  precipitation: 0,
  rain: 0,
  showers: 0,
  snowfall: 0,
  snow_depth: 0,
  cloud_cover: 5,
  cloud_cover_low: 0,
  cloud_cover_mid: 0,
  cloud_cover_high: 10,
  visibility: 24_000,
  wind_speed_10m: 7,
  wind_direction_10m: 270,
  wind_gusts_10m: 11,
  cape: 50,
  freezing_level_height: 4200,
  shortwave_radiation: 820,
  direct_radiation: 700,
  terrestrial_radiation: 950,
  sunshine_duration: 900,
}

const obs = (over: Partial<CurrentObservation> = {}) => toWeatherState({ ...CLEAR, ...over })

describe('fogFromVisibility', () => {
  it('is log-scaled so the 5-20km range stays distinguishable', () => {
    expect(fogFromVisibility(24_000)).toBe(0)
    expect(fogFromVisibility(200)).toBeCloseTo(1, 5)
    expect(fogFromVisibility(50)).toBe(1)
    // Halfway in log space is ~2km, not ~10km — a linear map would put the
    // midpoint at 10km and make every hazy day look identically clear.
    expect(fogFromVisibility(2000)).toBeGreaterThan(0.45)
    expect(fogFromVisibility(2000)).toBeLessThan(0.55)
  })
})

describe('toWeatherState — the named cases the user asked for', () => {
  it('sunlight: hard beam, no precipitation, clear decks', () => {
    const w = obs()
    expect(w.rainIntensity).toBe(0)
    expect(w.snowIntensity).toBe(0)
    expect(w.directFrac).toBeGreaterThan(0.8)
    expect(w.shadowHardness).toBe(1)
    expect(w.cloudBreakiness).toBeGreaterThan(0.9)
    expect(w.storm).toBe(false)
  })

  it('sunlight with drizzle: precipitation AND a strong beam at the same time', () => {
    // The case that a severity ladder cannot express.
    const w = obs({ weather_code: 51, cloud_cover: 55, cloud_cover_low: 40, rain: 0.2 })
    expect(w.precipKind).toBe('drizzle')
    expect(w.rainIntensity).toBeGreaterThan(0)
    expect(w.directFrac).toBeGreaterThan(0.7)
  })

  it('sunlit shower keeps gaps in the deck even at high total cover', () => {
    const solid = obs({ weather_code: 61, cloud_cover: 90, cloud_cover_low: 90 })
    const showery = obs({ weather_code: 81, cloud_cover: 90, cloud_cover_low: 55, cape: 1200 })
    expect(showery.showery).toBe(true)
    expect(solid.showery).toBe(false)
    expect(showery.cloudBreakiness!).toBeGreaterThan(solid.cloudBreakiness!)
  })

  it('night: no beam, is_day false', () => {
    const w = obs({
      is_day: 0,
      shortwave_radiation: 0,
      direct_radiation: 0,
      terrestrial_radiation: 0,
      sunshine_duration: 0,
    })
    expect(w.isDay).toBe(false)
    expect(w.directFrac).toBe(0)
    expect(w.shadowHardness).toBe(0)
  })

  it('night clear vs night cloudy differ in deck cover, not in light', () => {
    const base = { is_day: 0, shortwave_radiation: 0, direct_radiation: 0, sunshine_duration: 0 }
    const clear = obs({ ...base, weather_code: 0, cloud_cover: 3, cloud_cover_low: 0 })
    const cloudy = obs({ ...base, weather_code: 3, cloud_cover: 95, cloud_cover_low: 90 })
    expect(clear.cloudDensity).toBeLessThan(0.1)
    expect(cloudy.cloudDensity).toBeGreaterThan(0.9)
    expect(cloudy.stratus!).toBeGreaterThan(0.8)
    expect(clear.stratus!).toBe(0)
  })

  it('snow renders as snow, never as rain', () => {
    const w = obs({ weather_code: 73, snowfall: 1.5, temperature_2m: -2, rain: 0 })
    expect(w.precipKind).toBe('snow')
    expect(w.snowIntensity!).toBeGreaterThan(0.5)
    expect(w.rainIntensity).toBe(0)
    expect(w.coldTint!).toBeGreaterThan(0.3)
  })

  it('lying snow whitens the ground independently of falling snow', () => {
    const w = obs({ weather_code: 0, snow_depth: 0.3, temperature_2m: -4 })
    expect(w.snowCover).toBe(1)
    expect(w.snowIntensity).toBe(0)
  })

  it('fog: measured visibility drives density, rime is flagged separately', () => {
    const fog = obs({ weather_code: 45, visibility: 400, cloud_cover: 90 })
    expect(fog.fogDensity!).toBeGreaterThan(0.75)
    expect(fog.rimeFog).toBe(false)
    expect(obs({ weather_code: 48, visibility: 300 }).rimeFog).toBe(true)
  })

  it('dawn mist forms from a small dew-point spread in calm air, with no fog code', () => {
    const w = obs({ weather_code: 0, temperature_2m: 9, dew_point_2m: 8.5, wind_speed_10m: 2 })
    expect(w.fogDensity!).toBeGreaterThan(0.3)
  })

  it('storm: thunder from the code, severity from CAPE, flashes worldwide', () => {
    const w = obs({ weather_code: 95, cape: 2000, cloud_cover: 95, rain: 6, wind_speed_10m: 45 })
    expect(w.storm).toBe(true)
    expect(w.stormSeverity!).toBeGreaterThan(0.7)
    // No lightning_potential (non-European model) must still flash.
    expect(w.flashRate!).toBeGreaterThan(0.5)
  })

  it('prefers lightning_potential when the model provides it', () => {
    const w = obs({ weather_code: 95, cape: 100, lightning_potential: 3 })
    expect(w.flashRate).toBe(1)
  })

  it('haze comes from aerosol optical depth when air quality is available', () => {
    const hazy = toWeatherState(CLEAR, { airQuality: { aerosol_optical_depth: 0.5, dust: 40 } })
    const clean = toWeatherState(CLEAR, { airQuality: { aerosol_optical_depth: 0.06, dust: 0 } })
    expect(hazy.hazeAmount!).toBeGreaterThan(clean.hazeAmount!)
    expect(hazy.dustTint!).toBeCloseTo(0.5, 5)
  })
})

describe('toWeatherState — continuous channels', () => {
  it('wind is non-saturating, so a gale differs from a stiff breeze', () => {
    const breeze = obs({ wind_speed_10m: 40 }).windSpeed
    const gale = obs({ wind_speed_10m: 70 }).windSpeed
    // The old linear /40 map clamped both of these to 1.0.
    expect(breeze).toBeLessThan(gale)
    expect(gale).toBe(1)
  })

  it('derives signed drift from the meteorological FROM convention', () => {
    // Wind from the west (270) blows toward screen-right.
    expect(obs({ wind_direction_10m: 270 }).windDirX!).toBeCloseTo(1, 5)
    expect(obs({ wind_direction_10m: 90 }).windDirX!).toBeCloseTo(-1, 5)
  })

  it('measures gustiness relative to the mean wind', () => {
    expect(obs({ wind_speed_10m: 20, wind_gusts_10m: 20 }).gustiness).toBe(0)
    expect(obs({ wind_speed_10m: 20, wind_gusts_10m: 50 }).gustiness!).toBeGreaterThan(0.9)
  })

  it('places the snow line from the freezing level relative to ground elevation', () => {
    const high = toWeatherState({ ...CLEAR, freezing_level_height: 4500 }, { elevationM: 500 })
    const low = toWeatherState({ ...CLEAR, freezing_level_height: 600 }, { elevationM: 500 })
    expect(high.snowLineFrac!).toBeGreaterThan(low.snowLineFrac!)
    expect(low.snowLineFrac!).toBeLessThan(0.1)
  })

  it('trusts measured precipitation when the code reports none', () => {
    const rain = obs({ weather_code: 0, precipitation: 3, temperature_2m: 15, rain: 0 })
    expect(rain.rainIntensity).toBeGreaterThan(0)
    const snow = obs({ weather_code: 0, precipitation: 2, temperature_2m: -3, rain: 0 })
    expect(snow.snowIntensity!).toBeGreaterThan(0)
    expect(snow.rainIntensity).toBe(0)
  })

  it('falls back to the code intensity when a rate is reported as zero', () => {
    // Drizzle frequently reports 0.0 mm/h yet is plainly visible.
    expect(obs({ weather_code: 55, rain: 0, precipitation: 0 }).rainIntensity).toBeGreaterThan(0)
  })

  it('survives a nearly empty payload without producing NaN', () => {
    const w = toWeatherState({ weather_code: 3 })
    for (const [key, value] of Object.entries(w)) {
      if (typeof value === 'number') expect(Number.isFinite(value), key).toBe(true)
    }
    expect(w.cloudDensity).toBeGreaterThan(0.9)
  })

  it('keeps every 0..1 channel inside its range across all WMO codes', () => {
    const unit = [
      'cloudDensity', 'rainIntensity', 'windSpeed', 'snowIntensity', 'snowCover',
      'cirrus', 'cumulus', 'stratus', 'cloudBreakiness', 'fogDensity', 'hazeAmount',
      'dustTint', 'gustiness', 'directFrac', 'clearIndex', 'sunFraction',
      'shadowHardness', 'coldTint', 'snowLineFrac', 'stormSeverity', 'flashRate',
    ] as const
    for (const code of [0, 45, 48, 55, 65, 67, 75, 77, 82, 86, 99]) {
      const w = obs({ weather_code: code, precipitation: 12, rain: 9, snowfall: 6, cape: 4000 })
      for (const key of unit) {
        const v = w[key]
        if (typeof v !== 'number') continue
        expect(v, `${key} @ code ${code}`).toBeGreaterThanOrEqual(0)
        expect(v, `${key} @ code ${code}`).toBeLessThanOrEqual(1)
      }
      expect(w.windDirX!).toBeGreaterThanOrEqual(-1)
      expect(w.windDirX!).toBeLessThanOrEqual(1)
    }
  })
})
