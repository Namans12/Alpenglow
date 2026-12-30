// "Your sky, its climate": any weather can be shown over any place. The sky, wind and
// amount of rain come from the chosen weather; whether it falls as rain or snow, and what
// lies on the ground, belongs to the place. This is what keeps every scene believable.
import { unit } from '../core/lightTransport'
import type { WeatherState } from '../core/weather'
import { dayOfYear, type StageScene } from './scenes'

const isSnow = (w: WeatherState) => w.precipKind === 'snow' || w.precipKind === 'snowGrains'

/** Lying snow at a place, from its latitude and the date, for when its own report has not arrived. */
export function seasonalSnow(latitude: number, date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1), day = (date.getTime() - start) / 86_400_000
  const coldest = latitude >= 0 ? 35 : 217, winter = Math.cos((day - coldest) / 365.25 * 2 * Math.PI)
  return unit((winter * 1.25 + (Math.abs(latitude) - 62) / 12) * 1.4)
}

/** The usual temperature at a scene's real place on a date. */
export function seasonalTemperature({ home }: StageScene, date: Date): number {
  const [cold, warm] = home.months, winter = Math.cos((dayOfYear(date) - (home.latitude >= 0 ? 28 : 210)) / 365.25 * 2 * Math.PI)
  return (cold + warm) / 2 - (warm - cold) / 2 * winter
}

const asRain = (w: WeatherState): WeatherState => ({ ...w, precipKind: 'rain', rainIntensity: Math.max(w.rainIntensity, (w.snowIntensity ?? 0) * 0.7), snowIntensity: 0 })
const asSnow = (w: WeatherState): WeatherState => ({ ...w, precipKind: 'snow', snowIntensity: Math.max(w.snowIntensity ?? 0, w.rainIntensity * 0.9), storm: false, flashRate: 0 })

/** `home` is the live report from the scene's own place, when there is one. */
export function suitWeather(scene: StageScene, w: WeatherState, home: WeatherState | undefined, date: Date): WeatherState {
  const falling = isSnow(w) || (w.snowIntensity ?? 0) > 0
  if (scene.ground === 'never') return { ...(falling ? asRain(w) : w), snowCover: 0, snowLineFrac: 1 }
  if (scene.ground === 'follow') return w
  // The calendar sets the least snow: a mild, wet day in December must not bring back the summer meadow.
  const snowCover = Math.max(home?.snowCover ?? 0, seasonalSnow(scene.home.latitude, date))
  const temperatureC = home?.temperatureC ?? seasonalTemperature(scene, date)
  // Snow survives the last degree or two above freezing; rain does not turn to snow until it is properly cold.
  const out = temperatureC < 1 && w.rainIntensity > 0 && !falling ? asSnow(w) : temperatureC > 2.5 && falling ? asRain(w) : w
  // Where each season has its own picture, the snow on the mountain is already painted in it: 1 is no more than that.
  return { ...out, snowCover, snowLineFrac: snowCover > 0.4 ? 0 : scene.calendar ? 1 : home?.snowLineFrac ?? 1, temperatureC }
}
