import { useEffect, useMemo, useState } from 'react'
import { useLiveWeather } from './core/liveWeather'
import { DEFAULT_LATITUDE } from './core/scene'
import { clockLongitude, moonName, skyPositions } from './core/ephemeris'
import { MusicPlayer } from './music/MusicPlayer'
import { isSpotifyReturn } from './music/useSpotify'
import { suitWeather } from './stage/climate'
import { sceneById, type Season, type StageScene } from './stage/scenes'
import { Stage } from './stage/Stage'
import { weatherAt } from './core/weather'
import { FullIcon, NoteIcon, SceneIcon } from './ui/icons'
import { parseOverride } from './ui/overrides'
import { PRESETS, type PresetId } from './ui/presets'
import { ScenePanel, type Place, type WeatherSource } from './ui/ScenePanel'
import { useIdle } from './ui/useIdle'
import { atLocalMinutes, localMinutes } from './ui/zone'

const PLACE_KEY = 'alpenglow.place'
const SCENE_KEY = 'alpenglow.scene'
const SOURCE_KEY = 'alpenglow.weatherFrom'
const SEASON_KEY = 'alpenglow.season.'
const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* storage blocked */ } }
/** Day of the year that stands for a season in a preview, on the scene's side of the equator. */
const DAYS: Record<Season, number> = { winter: 20, spring: 104, summer: 186, autumn: 313 }
const seasonDay = (s: Season, scene: StageScene) => scene.home.latitude >= 0 ? DAYS[s] : (DAYS[s] + 182) % 365 + 1
const keptSeason = (s: StageScene) => { const k = read(SEASON_KEY + s.id) as Season | null; return k && s.seasons?.[k] ? k : null }
function savedPlace(): Place | null {
  try {
    const p = JSON.parse(localStorage.getItem(PLACE_KEY) ?? 'null') as Place | null
    return p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude) ? p : null
  } catch { return null }
}

export default function App() {
  const [override] = useState(() => parseOverride(window.location.search))
  const [now, setNow] = useState(() => new Date())
  const [minutes, setMinutes] = useState<number | null>(override?.minutes ?? null)
  const [preset, setPreset] = useState<PresetId | null>(null)
  const [pinned, setPinned] = useState<Place | null>(savedPlace)
  const [scene, setScene] = useState(() => sceneById(override?.scene ?? new URLSearchParams(window.location.search).get('scene') ?? read(SCENE_KEY)))
  const [source, setSource] = useState<WeatherSource>(() => read(SOURCE_KEY) === 'there' ? 'there' : 'here')
  // A chosen season stays with its scene, so the blossom can be kept all year.
  const [season, setSeason] = useState<Season | null>(() => override ? null : keptSeason(scene))
  const [panel, setPanel] = useState(false)
  const [returning] = useState(() => isSpotifyReturn(window.location.search))
  const [music, setMusic] = useState(returning)
  const [reopened, setReopened] = useState(false)

  useEffect(() => {
    // Re-read the clock on the minute, and at once when the tab comes back.
    let timer = 0
    const tick = () => { setNow(new Date()); clearTimeout(timer); timer = window.setTimeout(tick, 60_050 - Date.now() % 60_000) }
    tick()
    document.addEventListener('visibilitychange', tick)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', tick) }
  }, [])

  const live = useLiveWeather({ enabled: !override, resolvePlace: true, latitude: pinned?.latitude, longitude: pinned?.longitude })
  const { home } = scene, there = source === 'there' && !override
  // The scene's own report: the whole sky in 'there' mode, and only the state of its ground otherwise.
  const local = useLiveWeather({ enabled: !override && (there || scene.ground === 'home'), latitude: home.latitude, longitude: home.longitude, cacheKey: `alpenglow.weather.${scene.id}` })
  const report = there ? local : live
  const latitude = override?.latitude ?? (there ? home.latitude : pinned?.latitude ?? live.latitude ?? DEFAULT_LATITUDE)
  const longitude = override ? undefined : there ? home.longitude : pinned?.longitude ?? live.longitude
  const zone = override ? undefined : pinned?.zone
  // `today` is what the clock reads. `date` lights the sky. `look` picks the picture and its climate.
  // Where every season has its own picture, a kept season changes the picture only: the sun and moon stay today's.
  const { today, date, look } = useMemo(() => {
    const on = (day?: number) => { const d = day ? new Date(now.getFullYear(), 0, day, now.getHours(), now.getMinutes()) : now; return minutes === null ? d : atLocalMinutes(d, minutes, zone) }
    const today = on(override?.day), look = season ? on(seasonDay(season, scene)) : today
    return { today, look, date: scene.calendar ? today : look }
  }, [now, minutes, override, zone, season, scene])
  const weather = useMemo(() => {
    const shown = preset ? PRESETS.find(p => p.id === preset)!.weather : override?.weather ?? report.weather
    // Asking to see snow shows snow, wherever snow can lie at all.
    if (shown && scene.ground !== 'never' && (preset === 'snow' || override?.weather.snowCover !== undefined)) return shown
    // A previewed season is not today's report from the place.
    return suitWeather(scene, shown ?? weatherAt(date), season ? undefined : local.weather, look)
  }, [preset, override, report.weather, local.weather, scene, season, date, look])
  const moon = useMemo(() => {
    const m = skyPositions(date, latitude, longitude ?? clockLongitude(date)).moon
    return `${moonName(m.phase)}, ${Math.round(m.illumination * 100)}% lit, ${m.elevationDeg > 0 ? 'above' : 'below'} the horizon`
  }, [date, latitude, longitude])
  const idle = useIdle(4500, panel)
  const place = pinned?.name ?? live.place
  const clock = (z?: string) => date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: z })

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel(false)
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'f') fullscreen()
      if (e.key === 't') setPanel(v => !v)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const fullscreen = () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => undefined) }
  const chooseScene = (s: StageScene) => { setScene(s); setSeason(keptSeason(s)); write(SCENE_KEY, s.id) }
  const chooseSeason = (s: Season | null) => { setSeason(s); write(SEASON_KEY + scene.id, s ?? '') }
  const chooseSource = (s: WeatherSource) => { setSource(s); setPreset(null); write(SOURCE_KEY, s) }
  const pin = (p: Place | null) => {
    setPinned(p)
    chooseSource('here')
    try { if (p) localStorage.setItem(PLACE_KEY, JSON.stringify(p)); else localStorage.removeItem(PLACE_KEY) } catch { /* storage blocked */ }
  }

  const known = preset ? true : override ? !!weather.label : !!report.weather
  const label = preset ? PRESETS.find(p => p.id === preset)!.label : known ? report.weather?.label ?? weather.label : undefined
  const degrees = !preset && known && report.weather?.temperatureC != null ? `${Math.round(report.weather.temperatureC)}°` : null
  return (
    <main className="app" data-idle={idle} data-panel={panel} onPointerDown={e => { if (!(e.target as Element).closest('.panel, .controls')) setPanel(false) }}>
      <Stage date={date} look={look} latitude={latitude} longitude={longitude} weather={weather} scene={scene} />
      <div className="readout" data-side={scene.clock}>
        <time dateTime={today.toISOString()}>{clock(zone).replace(/\s?[AP]M/i, '')}</time>
        <p>{today.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', timeZone: zone })}</p>
        {label && <p className="conditions">{[label, degrees, there ? home.name : place].filter(Boolean).join('  ·  ')}</p>}
        {there && <p className="conditions">{clock(home.zone)} there</p>}
      </div>
      {music && <MusicPlayer returning={returning && !reopened} onClose={() => { setMusic(false); setReopened(true) }} />}
      {panel && <ScenePanel moon={moon} minutes={localMinutes(date, zone)} live={minutes === null} onMinutes={setMinutes} preset={preset} onPreset={setPreset}
        place={place} pinned={pinned !== null} onPlace={pin} onLive={() => { setMinutes(null); setPreset(null); if (!scene.calendar) chooseSeason(null) }}
        scene={scene} onScene={chooseScene} source={source} onSource={chooseSource} season={season} onSeason={chooseSeason}
        report={local.weather && [clock(home.zone), local.weather.label, local.weather.temperatureC != null ? `${Math.round(local.weather.temperatureC)}°` : null].filter(Boolean).join(', ')} onClose={() => setPanel(false)} />}
      <nav className="controls" aria-label="Controls">
        {!music && <button onClick={() => setMusic(true)} aria-label="Play music" title="Music"><NoteIcon /></button>}
        <button onClick={() => setPanel(v => !v)} aria-label="Scene settings" aria-expanded={panel} title="Time, weather, location"><SceneIcon /></button>
        <button onClick={fullscreen} aria-label="Full screen" title="Full screen"><FullIcon /></button>
      </nav>
    </main>
  )
}
