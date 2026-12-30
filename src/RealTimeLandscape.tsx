import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { sceneFrame } from './core/framing'
import './rtl.css'
import { computeScene } from './core/scene'
import { useSceneTime } from './core/time'
import type { WeatherState } from './core/weather'
import { Birds, Fireflies } from './layers/Ambient'
import { CloudSystem } from './layers/Clouds'
import { Forest } from './layers/Forest'
import { GodRays } from './layers/GodRays'
import { Halo22 } from './layers/Halo'
import { Cabin } from './layers/House'
import { Fog, Lake } from './layers/Lake'
import { Meadow } from './layers/Meadow'
import { Moon } from './layers/Moon'
import { Mountains } from './layers/Mountains'
import { Rainbow } from './layers/Rainbow'
import { Scrubber } from './layers/Scrubber'
import { Sky } from './layers/Sky'
import { ShootingStar, Stars } from './layers/Stars'
import { Sun } from './layers/Sun'
import { WeatherLayer } from './layers/WeatherLayer'
import { buildSceneUniforms } from './webgl/sceneUniforms'
import { useWebglSupport } from './webgl/useWebglSupport'
import { useThreeSupport } from './three/useThreeSupport'
import { directTransmission, horizonTransmission } from './core/lightTransport'
import { lazyRenderer } from './performance/lazyRenderer'
import { QUALITY_PROFILES, type QualityProfile, type QualityTier } from './performance/quality'
import { useSceneActivity } from './performance/useSceneActivity'
import type { SkyWaterCanvasProps } from './webgl/SkyWaterCanvas'
import type { TerrainForestCabinCanvasProps } from './three/TerrainForestCabinCanvas'

const SkyWaterCanvas = lazyRenderer<SkyWaterCanvasProps>(() => import('./webgl/SkyWaterCanvas').then(m => ({ default: m.SkyWaterCanvas })))
const TerrainForestCabinCanvas = lazyRenderer<TerrainForestCabinCanvasProps>(() => import('./three/TerrainForestCabinCanvas').then(m => ({ default: m.TerrainForestCabinCanvas })))

/**
 * Static finishing pass: a soft vignette that draws the eye toward the
 * sun→reflection→cabin path, plus a very restrained grain overlay for the
 * screen-print tactility. Both are non-animated and cheap to composite.
 */
function Finish({ grain = true }: { grain?: boolean }) {
  return (
    <g data-testid="finish" pointerEvents="none" aria-hidden="true">
      <defs>
        <radialGradient id="rtl-vignette" cx="0.5" cy="0.46" r="0.75">
          <stop offset="55%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.34" />
        </radialGradient>
        <filter id="rtl-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>
      <rect width="1600" height="900" fill="url(#rtl-vignette)" />
      {grain && <rect width="1600" height="900" filter="url(#rtl-grain)" opacity="0.045" style={{ mixBlendMode: 'overlay' as const }} />}
    </g>
  )
}

export interface RealTimeLandscapeProps {
  latitude?: number
  weather?: WeatherState
  className?: string
  style?: CSSProperties
  /** Dev preview: park the scene at a fixed minute and hide the scrubber. */
  devOverride?: {
    minutes?: number
    latitude?: number
    weather?: WeatherState
  }
  /**
   * 'auto' (default): use the WebGL sky+water renderer when the browser
   * supports it, falling back to pure SVG otherwise — the same
   * graceful-degradation approach this component already uses for
   * geolocation and live weather. 'svg' always forces the pure-SVG path
   * (useful for deterministic snapshots/tests). 'webgl' requests the hybrid
   * renderer but still falls back to 'svg' if the browser can't support it —
   * this can never produce a broken render.
   */
  renderer?: 'auto' | 'webgl' | 'svg'
  /**
   * Opt-in real 3D scene (src/three/): terrain/forest/cabin as actual
   * heightfield/instanced/mesh geometry, plus depth-placed cloud billboards
   * and moon, all lit by real directional lights and depth-tested against
   * each other — replacing the flat SVG Mountains/Forest/Cabin/Clouds/Moon.
   * Independent of `renderer`: the sky/water hybrid and this 3D scene are two
   * separate WebGL surfaces that happen to stack on top of each other.
   * Defaults to off while this is still being verified across scenes; the
   * plan is to make it the default once it's held up as well as the hybrid
   * sky/water pass did.
   */
  scene3D?: boolean
  quality?: QualityProfile
  qualityTier?: QualityTier
  onFrame?: (deltaMs: number) => void
}

export function RealTimeLandscape({
  latitude = 28,
  weather,
  className,
  style,
  devOverride,
  renderer = 'auto',
  scene3D = false,
  quality = QUALITY_PROFILES.high,
  qualityTier = 'high',
  onFrame,
}: RealTimeLandscapeProps) {
  const { visible, reducedMotion } = useSceneActivity()
  const rootRef = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState({ width: 1600, height: 900 })
  useEffect(() => {
    if (!rootRef.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0 && entry.contentRect.height > 0)
        setViewport({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(rootRef.current)
    return () => observer.disconnect()
  }, [])
  const frame = sceneFrame(viewport.width, viewport.height)
  const capability = useWebglSupport()
  const threeCapability = useThreeSupport()
  // A one-time capability probe on a detached canvas narrows the failure
  // window but does not close it — a real environment was found where a
  // small trial texture completed fine while the actual full-size render
  // target failed on the very same GPU/driver. `webglFailed` is the genuine
  // runtime fallback: if SkyWaterCanvas ever fails for real (construction,
  // resize, or a render call), it flips this once and this component
  // permanently reverts to the pure-SVG layers for the rest of the mount.
  const [webglFailed, setWebglFailed] = useState(false)
  // Flips true only once SkyWaterCanvas has actually painted a real frame —
  // see the onReady doc on SkyWaterCanvasProps. `useWebgl` itself flips true
  // synchronously on mount, before that canvas has compiled a shader or
  // drawn anything, so gating the SVG sky/water fallback on `useWebgl` alone
  // leaves a real gap (neither layer drawing a sky) that showed up as a
  // black flash behind the mountains on a cold load.
  const [webglReady, setWebglReady] = useState(false)
  const [scene3dFailed, setScene3dFailed] = useState(false)
  const [scene3dReady, setScene3dReady] = useState(false)
  // Always "slice" (cover), never "meet" (letterbox). Letterboxing only this
  // layer was tried and had to be reverted: the SVG is one of THREE stacked
  // layers, and the other two — the WebGL sky/water canvas and the 3D scene
  // canvas, which both fill their container edge-to-edge and cannot letterbox
  // without their own aspect plumbing — kept covering while this one shrank.
  // The layers then disagreed about where the world was, which drew hard
  // horizontal seams straight across the composition wherever letterboxed SVG
  // content ended and full-bleed canvas content carried on. Consistent
  // over-zoom on an unusually narrow viewport is a far smaller sin than a
  // permanent seam through the middle of the picture on every one.
  const preserveAspectRatio = 'none'
  const useWebgl = renderer !== 'svg' && capability.supported && !webglFailed
  // Distinct from `useWebgl`: this is true only once the canvas has actually
  // painted, so the SVG sky/water can stay up as a safety net for the one or
  // two frames between "we've decided to use WebGL" and "WebGL has drawn
  // anything" — see the onReady doc on SkyWaterCanvasProps.
  const showWebglSky = useWebgl && webglReady
  const renderScene3D = scene3D && threeCapability.supported && !scene3dFailed
  // The lightweight scene remains complete during chunk/shader warmup.
  // Promote only after a verified frame; a download/context failure keeps it intact.
  const showScene3D = renderScene3D && scene3dReady

  useEffect(() => {
    // A renderer toggle remounts the canvas. Never carry a previous canvas's
    // readiness bit into the new one, or the SVG safety net can be hidden
    // before the replacement has painted a valid frame.
    if (!useWebgl) setWebglReady(false)
    if (!renderScene3D) setScene3dReady(false)
  }, [renderScene3D, useWebgl])
  const time = useSceneTime(
    devOverride?.minutes != null
      ? { initialScrubMinutes: devOverride.minutes }
      : undefined,
  )
  const { toggleMode } = time

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 't' && e.key !== 'T') return
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      )
        return
      toggleMode()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleMode])

  const scene = useMemo(
    () =>
      computeScene(time.date, {
        latitude: devOverride?.latitude ?? latitude,
        weather: devOverride?.weather ?? weather,
      }),
    [time.date, latitude, weather, devOverride],
  )

  const webglUniforms = useMemo(
    () =>
      useWebgl
        ? buildSceneUniforms({
            sunElevationDeg: scene.sun.elevationDeg,
            sunX: scene.sun.x,
            sunY: scene.sun.y,
            windSpeed: scene.wind,
            hazeAmount: scene.weather.hazeAmount ?? 0.15,
            rainIntensity: scene.weather.rainIntensity,
            fogAmount: scene.clouds.fog,
            moonX: scene.moon.x,
            moonY: scene.moon.y,
            moonStrength: scene.moon.illumination * horizonTransmission(scene.moon.elevationDeg),
            directLight: directTransmission(scene.weather),
            cloudCover: scene.weather.cloudDensity,
            palette: scene.sky,
            windowsLit: scene.flags.windowsLit,
          })
        : null,
    [useWebgl, scene],
  )

  const handleWebglFailure = useCallback(() => setWebglFailed(true), [])
  const handleWebglReady = useCallback(() => setWebglReady(true), [])
  const handleScene3DFailure = useCallback(() => {
    setScene3dFailed(true)
  }, [])
  const handleScene3DReady = useCallback(() => setScene3dReady(true), [])

  return (
    <div ref={rootRef} className={className ? `rtl-root ${className}` : 'rtl-root'} style={style} data-quality={qualityTier} data-scene-ready={showScene3D}>
      {renderScene3D && <div data-testid="scene-background" aria-hidden="true" style={{
        position: 'absolute', inset: 0,
        background: `linear-gradient(to bottom, ${scene.sky.sky.join(', ')})`,
      }} />}
      <Suspense fallback={null}>
      {webglUniforms && (
        <SkyWaterCanvas
          uniforms={webglUniforms}
          linearFloatFilter={capability.linearFloatFilter}
          onFailure={handleWebglFailure}
          onReady={handleWebglReady}
          maxDpr={quality.maxDpr}
          visible={visible}
          reducedMotion={reducedMotion}
          onFrame={!renderScene3D && webglReady ? onFrame : undefined}
        />
      )}
      </Suspense>
      {/* Cloud preparation must not hold the independent sky renderer back. */}
      <Suspense fallback={null}>
      {renderScene3D && (
        <TerrainForestCabinCanvas
          starOpacity={scene.starOpacity}
          palette={scene.sky}
          lighting={scene.lighting}
          snowLineFrac={scene.weather.snowLineFrac}
          snowCover={scene.weather.snowCover ?? 0}
          windowsLit={scene.flags.windowsLit}
          sunElevationDeg={scene.sun.elevationDeg}
          sunX={scene.sun.x}
          sunY={scene.sun.y}
          sunVisible={scene.sun.visible}
          moonElevationDeg={scene.moon.elevationDeg}
          moonX={scene.moon.x}
          moonY={scene.moon.y}
          moonVisible={scene.moon.visible}
          moonIllumination={scene.moon.illumination}
          moonPhase={scene.moon.phase}
          clouds={scene.clouds}
          weather={scene.weather}
          fogAmount={scene.clouds.fog}
          optics={scene.optics}
          glitter={scene.glitter}
          onFailure={handleScene3DFailure}
          onReady={handleScene3DReady}
          quality={quality}
          visible={visible}
          reducedMotion={reducedMotion}
          onFrame={scene3dReady && visible && !reducedMotion ? onFrame : undefined}
        />
      )}
      </Suspense>
      <svg
        viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`}
        preserveAspectRatio={preserveAspectRatio}
        role="img"
        aria-label="Mountain lake landscape reflecting the current time of day"
      >
        <Sky
          palette={scene.sky}
          bloomX={scene.sun.x}
          glare={scene.glare}
          optics={scene.optics}
          sunElevationDeg={scene.sun.elevationDeg}
          haze={scene.weather.hazeAmount ?? 0.15}
          baseLayer={!showWebglSky && !showScene3D}
          renderTwilight={!showScene3D}
        />
        {!showScene3D && <Stars opacity={scene.starOpacity} />}
        {!showScene3D && <ShootingStar active={scene.starOpacity > 0.4} />}
        {!showScene3D && (
          <>
            <Moon
              moon={scene.moon}
              daylight={scene.sky.lightIntensity}
              dim={1 - scene.weather.cloudDensity * 0.75}
            />
            {scene.moon.visible && scene.moon.illumination > 0.15 && (
              <Halo22
                cx={scene.moon.x * 1600}
                cy={scene.moon.y * 900}
                strength={scene.optics.halo22}
                warm={false}
              />
            )}
          </>
        )}
        {!showScene3D && <Sun
          sun={scene.sun}
          glare={scene.glare}
          optics={scene.optics}
          dim={1 - scene.weather.cloudDensity * 0.8}
          cloudDensity={scene.weather.cloudDensity}
        />}
        {!showScene3D && scene.sun.visible && (
          <Halo22
            cx={scene.sun.x * 1600}
            cy={scene.sun.y * 900}
            strength={scene.optics.halo22}
            warm
          />
        )}
        {!showScene3D && (
          <GodRays
            optics={scene.optics}
            palette={scene.sky}
            sunX={scene.sun.x * 1600}
            sunY={scene.sun.y * 900}
          />
        )}
        {/* In scene3D mode, three/GodrayShafts.tsx renders the equivalent
            inside TerrainForestCabinCanvas, occluded by real terrain depth
            instead of this component's flat FAR_RANGE_PATH mask. */}
        {!showScene3D && (
          <CloudSystem
            clouds={scene.clouds}
            wind={scene.wind}
            palette={scene.sky}
            glare={scene.glare}
            lighting={scene.lighting}
            sunElevationDeg={scene.sun.elevationDeg}
            windDirX={scene.weather.windDirX ?? 1}
          />
        )}
        {!showScene3D && <Rainbow rainbow={scene.optics.rainbow} />}
        {!showScene3D && (
          <>
            <Mountains
              palette={scene.sky}
              lighting={scene.lighting}
              snowLineFrac={scene.weather.snowLineFrac}
            />
            <Forest
              palette={scene.sky}
              lighting={scene.lighting}
              snowCover={scene.weather.snowCover ?? 0}
            />
          </>
        )}
        {!showScene3D && <Lake
          palette={scene.sky}
          glitter={scene.glitter}
          wind={scene.wind}
          lighting={scene.lighting}
          weather={scene.weather}
          windowsLit={scene.flags.windowsLit}
          renderWater={!showWebglSky && !showScene3D}
        />}
        {!showScene3D && <Fog amount={scene.clouds.fog} palette={scene.sky} />}
        {!showScene3D && <Meadow
          palette={scene.sky}
          wind={scene.wind}
          snowCover={scene.weather.snowCover ?? 0}
          renderGround={!showScene3D}
          renderVegetation={!showScene3D}
        />}
        {!showScene3D && (
          <Cabin
            palette={scene.sky}
            windowsLit={scene.flags.windowsLit}
            wind={scene.wind}
            lighting={scene.lighting}
            snowCover={scene.weather.snowCover ?? 0}
          />
        )}
        <Birds active={scene.flags.birdsActive} />
        <Fireflies active={scene.flags.firefliesActive} />
        {!showScene3D && <WeatherLayer weather={scene.weather} />}
        <Finish grain={!showScene3D} />
      </svg>
      {renderScene3D && !scene3dReady && <div className="rtl-loading" role="status">Preparing scenery…</div>}
      {time.mode === 'scrub' && !devOverride && (
        <Scrubber
          minutes={time.scrubMinutes}
          playSpeed={time.playSpeed}
          onMinutes={time.setScrubMinutes}
          onSpeed={time.setPlaySpeed}
        />
      )}
    </div>
  )
}
