import { useEffect, useMemo, useRef, useState } from 'react'
import type { WeatherState } from '../core/weather'
import { computeStage } from './drive'
import { LAKE_CABIN, pictureFor, type StageScene } from './scenes'
import { StageRenderer } from './StageRenderer'

export interface StageProps {
  date: Date
  /** The day whose season is pictured, when it is not the day whose sky is shown. */
  look?: Date
  latitude: number
  longitude?: number
  weather?: WeatherState
  scene?: StageScene
}
interface Layer { r: StageRenderer; canvas: HTMLCanvasElement }
const FADE_MS = 1700

/** The living picture. Changing place or season cross-fades. Falls back to a still of the same place where WebGL2 is missing. */
export function Stage({ date, look = date, latitude, longitude, weather, scene = LAKE_CABIN }: StageProps) {
  const host = useRef<HTMLDivElement>(null)
  const current = useRef<Layer | null>(null)
  /** Pictures on their way out: they stay up until the next one is ready. */
  const leaving = useRef<Layer[]>([])
  const version = useRef(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'still'>('loading')
  const [attempt, setAttempt] = useState(0)
  const state = useMemo(() => computeStage(scene, date, latitude, weather, longitude), [scene, date, latitude, longitude, weather])

  // White or bare ground, with a dead band so a report hovering at the line cannot flip the picture back and forth.
  const ground = useRef({ scene, white: state.snowCover > 0.42 })
  if (ground.current.scene !== scene) ground.current = { scene, white: state.snowCover > 0.42 }
  else if (state.snowCover > 0.5) ground.current.white = true
  else if (state.snowCover < 0.34) ground.current.white = false
  const shown = pictureFor(scene, ground.current.white, look)

  useEffect(() => {
    if (!host.current) return
    // A disposed context cannot be reused, so every mount gets its own canvas.
    const canvas = document.createElement('canvas')
    host.current.appendChild(canvas)
    let r: StageRenderer, timer = 0
    const clear = () => { leaving.current.forEach(discard); leaving.current = [] }
    const fail = (e: Error) => { console.warn('[stage]', e.message); clear(); setStatus('still') }
    const lost = (e: Event) => { e.preventDefault(); if (current.current?.r === r) { setStatus('loading'); window.setTimeout(() => setAttempt(n => Math.min(n + 1, 3)), 800) } }
    try {
      r = new StageRenderer(canvas, shown, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
    } catch (e) { fail(e as Error); canvas.remove(); return }
    const layer = current.current = { r, canvas }
    r.onReady = () => { canvas.dataset.on = 'true'; setStatus('ready'); timer = window.setTimeout(clear, FADE_MS) }
    r.onError = fail
    canvas.addEventListener('webglcontextlost', lost)
    if (import.meta.env.DEV) (window as unknown as { __stage?: StageRenderer }).__stage = r
    void r.start()
    return () => {
      clearTimeout(timer); canvas.removeEventListener('webglcontextlost', lost); r.onReady = r.onError = undefined
      if (current.current === layer) current.current = null
      if (canvas.dataset.on) leaving.current.push(layer); else discard(layer)
    }
  }, [shown, attempt])

  // A new sky fades in over the old one; the minute-by-minute drift needs no help.
  const sky = JSON.stringify([weather, Math.round(latitude)]), before = useRef({ sky, shown })
  useEffect(() => {
    const was = before.current; before.current = { sky, shown }
    if (was.shown !== shown || was.sky === sky) return
    const copy = current.current?.r.snapshot()
    if (!copy || !host.current) return
    host.current.querySelectorAll('.before').forEach(n => n.remove())
    copy.className = 'before'; copy.addEventListener('animationend', () => copy.remove()); host.current.appendChild(copy)
  }, [sky, shown])
  useEffect(() => { current.current?.r.set({ state, version: ++version.current }) }, [shown, state, attempt])
  useEffect(() => () => { leaving.current.forEach(discard); leaving.current = [] }, [])

  return <div className="stage" ref={host} data-status={status} data-testid="stage" data-scene={shown.dir}
    style={status === 'still' ? { backgroundImage: `url(${shown.dir}/still.webp)` } : undefined} />
}
function discard({ r, canvas }: Layer) { r.dispose(); canvas.remove() }
