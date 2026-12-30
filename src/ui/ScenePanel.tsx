import { useState, type FormEvent } from 'react'
import { CloseIcon } from './icons'
import { SCENES, thumbOf, type Season, type StageScene } from '../stage/scenes'
import { PRESETS, type PresetId } from './presets'

/** Whose sky is shown: the viewer's own, or the one over the real place. */
export type WeatherSource = 'here' | 'there'
export interface Place { name: string; latitude: number; longitude: number; zone?: string }

async function findPlace(q: string): Promise<Place | null> {
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&name=${encodeURIComponent(q)}`)
  if (!res.ok) throw new Error('search failed')
  const hit = ((await res.json()) as { results?: { name: string; country?: string; latitude: number; longitude: number; timezone?: string }[] }).results?.[0]
  return hit ? { name: [hit.name, hit.country].filter(Boolean).join(', '), latitude: hit.latitude, longitude: hit.longitude, zone: hit.timezone } : null
}
const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter']
const NAMES: Record<Season, string> = { spring: 'Blossom', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' }
const clock = (m: number) => new Date(2000, 0, 1, Math.floor(m / 60), Math.floor(m % 60)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** Live by default; lets you visit any other hour or weather, and set a city when location is off. */
export function ScenePanel({ minutes, live, onMinutes, preset, onPreset, place, pinned, moon, onPlace, onLive, onClose, scene, onScene, source, onSource, season, onSeason, report }: {
  minutes: number; live: boolean; onMinutes: (m: number) => void
  preset: PresetId | null; onPreset: (p: PresetId | null) => void
  moon: string
  place?: string; pinned: boolean; onPlace: (p: Place | null) => void
  onLive: () => void; onClose: () => void
  scene: StageScene; onScene: (s: StageScene) => void
  source: WeatherSource; onSource: (s: WeatherSource) => void
  season: Season | null; onSeason: (s: Season | null) => void
  /** What it is like at the scene's real place just now. */
  report?: string
}) {
  const [query, setQuery] = useState('')
  const [note, setNote] = useState('')
  const search = async (e: FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    setNote('Searching…')
    try { const p = await findPlace(query.trim()); if (p) { onPlace(p); setQuery(''); setNote('') } else setNote('No place by that name.') }
    catch { setNote('Could not search right now.') }
  }
  const town = scene.home.name.split(',')[0], isLive = live && !preset && (!season || !!scene.calendar)
  return (
    <section className="scene panel" aria-label="Scene">
      <header><strong>{isLive ? 'Live' : 'Preview'}</strong><button onClick={onClose} aria-label="Close"><CloseIcon /></button></header>
      <div className="places" role="group" aria-label="Scene">
        {SCENES.map(s => <button key={s.id} aria-pressed={s.id === scene.id} onClick={() => onScene(s)}><img src={thumbOf(s)} alt="" width="136" height="76" /><span>{s.label}</span></button>)}
      </div>
      <div className="source">
        <span id="source">Sky and weather from</span>
        <div className="segments" role="group" aria-labelledby="source">
          <button aria-pressed={source === 'here'} onClick={() => onSource('here')}>My location</button>
          <button aria-pressed={source === 'there'} onClick={() => onSource('there')}>{town}</button>
        </div>
        <p>{source === 'there' ? `Real light and weather in ${scene.home.name}${report ? `. Now ${report}` : ''}.`
          : scene.ground === 'home' ? `Your light and weather. The ground keeps ${town}'s season, so rain turns to snow when it is freezing there.` : 'Your own light and weather.'}</p>
      </div>
      <label className="scene-time"><span>Time</span><output>{clock(minutes)}</output>
        <input type="range" min="0" max="1439" step="1" value={minutes} onChange={e => onMinutes(Number(e.target.value))} aria-label="Time of day" /></label>
      <p className="scene-moon">{moon}</p>
      <div className="chips" role="group" aria-label="Weather">
        {PRESETS.map(p => <button key={p.id} aria-pressed={preset === p.id} onClick={() => onPreset(preset === p.id ? null : p.id)}>{p.label}</button>)}
      </div>
      {scene.seasons && <div className="segments seasons" role="group" aria-label="Season">
        {[null, ...SEASONS.filter(s => scene.seasons![s])].map(id => <button key={id ?? 'now'} aria-pressed={season === id} onClick={() => onSeason(id)}>{id ? NAMES[id] : 'Now'}</button>)}
      </div>}
      <button className="scene-live" disabled={isLive} onClick={onLive}>Back to live</button>
      <form onSubmit={search}>
        <label htmlFor="place">My location{place ? `: ${place}` : ''}</label>
        <div><input id="place" value={query} onChange={e => setQuery(e.target.value)} placeholder="Set a city" /><button type="submit">Set</button></div>
        <p role="status">{note || (pinned ? <button type="button" className="link" onClick={() => onPlace(null)}>Use my current location instead</button> : place ? 'Following your device location.' : 'Allow location, or set a city, for real local weather.')}</p>
      </form>
    </section>
  )
}
