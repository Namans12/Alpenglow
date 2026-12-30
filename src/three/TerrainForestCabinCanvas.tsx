import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Component, use, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react'
import * as THREE from 'three'
import type { OrthographicCamera } from 'three'
import type { ScenePalette } from '../core/palette'
import type { OpticsState } from '../core/optics'
import type { CloudMix, LightingState } from '../core/scene'
import type { WeatherState } from '../core/weather'
import { CabinMesh } from './CabinMesh'
import { CloudVolume } from './CloudVolume'
import { getSceneAssets } from './sceneAssetLoader'
import { CANVAS_H } from './coords'
import { FogBanks } from './FogBanks'
import { ForestInstances } from './ForestInstances'
import { GodrayShafts } from './GodrayShafts'
import { GroundMesh } from './GroundMesh'
import { MoonMesh } from './MoonMesh'
import { PrecipitationInstances } from './PrecipitationInstances'
import { RainbowArc } from './RainbowArc'
import { SceneLighting } from './SceneLighting'
import { DockMesh, RockMeshes } from './ShoreProps'
import { TerrainMesh } from './TerrainMesh'
import { TwilightSky } from './TwilightSky'
import { VegetationInstances } from './VegetationInstances'
import { WaterMesh } from './WaterMesh'
import { WindClockProvider } from './useWindClock'
import { directTransmission } from '../core/lightTransport'
import { sceneFrame } from '../core/framing'
import { CelestialSky } from './CelestialSky'
import { SkyEnvironment } from './SkyEnvironment'
import { QUALITY_PROFILES, type QualityProfile } from '../performance/quality'

const CAMERA_Z = 1200

class Scene3DErrorBoundary extends Component<
  { children: ReactNode; onFailure?: () => void },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the fallback silent for viewers, but preserve a useful diagnostic
    // for development and bug reports.
    console.error('Alpenglow 3D scene failed; falling back to SVG', error, info)
    this.props.onFailure?.()
  }

  render() {
    return this.state.hasError ? null : this.props.children
  }
}

/**
 * Points the default camera straight down -Z at the scene's center and sizes
 * its orthographic frustum to cover the container at any real window aspect
 * ratio — the same "xMidYMid slice" behavior the SVG's viewBox already gets
 * for free, reimplemented here because Three has no viewBox equivalent.
 *
 * This can't be done via the <Canvas camera={{...}}> shorthand: R3F's default
 * camera setup calls `camera.lookAt(0, 0, 0)` when no explicit rotation is
 * given, which — for a camera positioned off-origin at (800, 450, 1200) to
 * match this scene's coordinate convention — points it diagonally at the
 * world origin instead of straight down -Z. That skewed the entire
 * projection: geometry authored at small world X (the cabin, the left
 * treeline) rendered shifted toward screen-center/right instead of at its
 * authored position. Taking the camera over imperatively after mount and
 * forcing an identity rotation is what actually fixes it.
 */
// r3f reads this itself (it's not part of three's own OrthographicCamera
// type) to decide whether its internal resize handler still owns the
// camera's frustum — see the `cam.manual = true` assignment below.
type ManualCamera = OrthographicCamera & { manual?: boolean }

function FitCamera() {
  const { camera, size } = useThree()

  useEffect(() => {
    const cam = camera as ManualCamera
    const frame = sceneFrame(size.width, size.height)
    const halfW = frame.width / 2
    const halfH = frame.height / 2
    // "xMidYMid slice" is cover behavior: the content scales up until it
    // fully covers the container, cropping whichever axis overflows — it
    // never reveals more world than the design canvas contains. Concretely,
    // for a container WIDER than the design frame, the full design WIDTH
    // (1600) is what's visible (locked), and the covering scale factor then
    // crops the HEIGHT down below 900 (zoomed in vertically) — not the other
    // way around. This was backwards before: it locked the SMALLER axis and
    // let the larger one overflow past the design canvas, which is "contain"
    // (letterbox) behavior, not "cover" — at ultrawide aspect ratios that
    // exposed empty space past the geometry's authored 0..1600 width, since
    // widening halfW revealed world-space the terrain/forest/ground meshes
    // don't extend into.
    cam.left = -halfW
    cam.right = halfW
    cam.top = halfH
    cam.bottom = -halfH
    cam.near = 0.1
    cam.far = 3000
    cam.position.set(frame.cx, CANVAS_H - frame.cy, CAMERA_Z)
    cam.up.set(0, 1, 0)
    cam.rotation.set(0, 0, 0)
    // Without this, r3f's own internal resize handler (it subscribes to the
    // same `size` this effect depends on) treats the camera as one it still
    // owns and unconditionally overwrites left/right/top/bottom with a
    // *pixel*-sized frustum on every resize — a straight race against this
    // effect for whichever runs last. `manual` is r3f's documented escape
    // hatch (see react-three-fiber#3160): it tells the internal handler to
    // never touch this camera again, so a stray resize (font load, layout
    // reflow, scrollbar appearing) after mount can't silently reintroduce a
    // wrong frustum with no visible warning.
    cam.manual = true
    cam.updateProjectionMatrix()
  }, [camera, size])

  return null
}

/**
 * R3F calls Canvas.onCreated before the first render. Promoting the 3D layer
 * at that point can hide the complete SVG fallback while the camera/materials
 * are still compiling, or when a driver silently renders a transparent frame.
 * Verify a real frame and, importantly, pixels in both the mountain and lower
 * foreground bands before the parent hides its fallback layers.
 */
function CanvasHealthCheck({ onReady, onFailure }: { onReady?: () => void; onFailure?: () => void }) {
  const { gl, scene, camera, invalidate } = useThree()
  const frameCount = useRef(0)
  const finished = useRef(false)

  useFrame(() => {
    // Positive priority owns the final render. Readback must happen in this
    // same callback: a later rAF may see a cleared default framebuffer.
    try {
      gl.render(scene, camera)
    } catch {
      finished.current = true
      onFailure?.()
      return
    }
    if (finished.current) return
    frameCount.current += 1
    if (frameCount.current < 2) { invalidate(); return }

    // Run after the renderer's current frame has completed. The extra frame
    // also gives shader programs time to compile on slower integrated GPUs.
      try {
        const context = gl.getContext()
        if (context.isContextLost()) {
          finished.current = true
          onFailure?.()
          return
        }

        const width = gl.domElement.width
        const height = gl.domElement.height
        const pixel = new Uint8Array(4)
        // WebGL's origin is bottom-left. These samples cover the upper
        // mountain band and the water/shore/cabin band separately, so a
        // partial render cannot be mistaken for a healthy scene.
        const samples = [
          [0.5, 0.58],
          [0.18, 0.42],
          [0.5, 0.18],
          [0.18, 0.78],
        ]
        let visibleSamples = 0
        for (const [x, y] of samples) {
          context.readPixels(
            Math.max(0, Math.min(width - 1, Math.floor(width * x))),
            Math.max(0, Math.min(height - 1, Math.floor(height * y))),
            1,
            1,
            context.RGBA,
            context.UNSIGNED_BYTE,
            pixel,
          )
          if (pixel[3] > 8 || pixel[0] + pixel[1] + pixel[2] > 18) visibleSamples += 1
        }

        if (gl.info.render.calls > 6 && visibleSamples >= 2) {
          finished.current = true
          onReady?.()
        } else if (frameCount.current >= 12) {
          finished.current = true
          onFailure?.()
        } else invalidate()
      } catch {
        finished.current = true
        onFailure?.()
      }
  }, 1)

  return null
}

function RenderBudget({ quality, sceneRevision, onFrame }: { quality: QualityProfile; sceneRevision: unknown; onFrame?: (deltaMs: number) => void }) {
  const { gl, invalidate } = useThree()
  const shadowElapsed = useRef(0)
  useEffect(() => {
    const previous = gl.shadowMap.autoUpdate
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => { gl.shadowMap.autoUpdate = previous }
  }, [gl])
  useEffect(() => { gl.shadowMap.needsUpdate = true; invalidate() }, [gl, invalidate, sceneRevision, quality.shadowSize])
  useEffect(() => {
    gl.transmissionResolutionScale = quality.transmissionScale
    invalidate()
  }, [gl, invalidate, quality.transmissionScale])
  useFrame((_state, delta) => {
    onFrame?.(delta * 1000)
    shadowElapsed.current += delta * 1000
    if (shadowElapsed.current >= quality.shadowIntervalMs) {
      shadowElapsed.current = 0
      gl.shadowMap.needsUpdate = true
    }
  }, -90)
  return null
}

/** Compile while the complete fallback remains on screen; do not force the
 * first animated frame to wait synchronously for every material program. */
function GpuWarmup({ ready, onPrepared, visible, reducedMotion, onFailure }: { ready: boolean; onPrepared: (ready: boolean) => void; visible: boolean; reducedMotion: boolean; onFailure?: () => void }) {
  const { gl, scene, camera, setFrameloop, invalidate } = useThree()
  useEffect(() => {
    let cancelled = false
    gl.compileAsync(scene,camera).then(() => { if (!cancelled) onPrepared(true) }, () => { if (!cancelled) onFailure?.() })
    return () => { cancelled = true }
  }, [gl, scene, camera, onFailure, onPrepared])
  useEffect(() => {
    setFrameloop(ready && visible ? reducedMotion ? 'demand' : 'always' : 'never')
    if (ready && visible) invalidate()
  }, [ready, visible, reducedMotion, setFrameloop, invalidate])
  return null
}

export interface TerrainForestCabinCanvasProps {
  starOpacity: number
  palette: ScenePalette
  lighting: LightingState
  snowLineFrac?: number
  snowCover?: number
  windowsLit: boolean
  sunElevationDeg: number
  sunX: number
  sunY: number
  sunVisible: boolean
  moonElevationDeg: number
  moonX: number
  moonY: number
  moonVisible: boolean
  moonIllumination: number
  moonPhase: number
  clouds: CloudMix
  weather: WeatherState
  fogAmount: number
  optics: OpticsState
  glitter: import('../core/scene').Glitter | null
  onFailure?: () => void
  onReady?: () => void
  quality?: QualityProfile
  visible?: boolean
  reducedMotion?: boolean
  onFrame?: (deltaMs: number) => void
}

/**
 * The 3D replacement for Mountains + Forest + Cabin + Clouds + Moon + Meadow
 * (ground, dock, rocks, grass, flowers): a single orthographic scene sized
 * to exactly overlay the 1600×900 composition (see coords.ts), sitting
 * between the WebGL sky/water canvas (below) and the SVG stack (above,
 * which still owns sun flare art and weather particles for now). Putting
 * clouds and the moon in the SAME depth-tested scene as the terrain is what
 * lets the moon genuinely sit
 * behind a passing cloud or dip behind a mountain ridge — real GPU
 * depth-sorting, not a fixed SVG paint order. `gl={{ alpha: true }}` keeps
 * everywhere this scene doesn't draw geometry transparent, so the sky/water
 * canvas underneath shows through above the ridgeline and below the
 * waterline exactly as it did with the flat SVG mountains.
 */
export function TerrainForestCabinCanvas(props: TerrainForestCabinCanvasProps) {
  // Resolve CPU assets before creating Canvas. Suspending inside R3F can let
  // its health check inspect an empty scene and incorrectly trigger fallback.
  const assets = use(getSceneAssets())
  const cloudPixels = assets.clouds
  const [compiled, setCompiled] = useState(false)
  const quality = props.quality ?? QUALITY_PROFILES.high
  return (
    <div data-testid="scene3d-canvas" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden="true">
      <Scene3DErrorBoundary onFailure={props.onFailure}>
        <Canvas
          orthographic
          gl={{ alpha: true, antialias: true }}
          frameloop={!compiled || props.visible === false ? 'never' : props.reducedMotion ? 'demand' : 'always'}
          onCreated={({ gl }) => {
            // Match the HDR hybrid's ACES highlight rolloff. Without this,
            // standard materials in the 3D path clip sunlit snow and cabin
            // edges much earlier than the lake/sky underneath them.
            gl.toneMapping = THREE.ACESFilmicToneMapping
            gl.toneMappingExposure = 1.05
            // Windows occupy only a few dozen pixels; full-screen refraction
            // buffers added a costly opaque-scene pass at unnecessary resolution.
            gl.transmissionResolutionScale = 0.5
            const handleContextLost = (event: Event) => {
              event.preventDefault()
              props.onFailure?.()
            }
            gl.domElement.addEventListener('webglcontextlost', handleContextLost, { once: true })
            if (gl.getContext().isContextLost()) {
              props.onFailure?.()
            }
          }}
          // Filtered shadows without the deprecated PCFSoftShadowMap mode.
          shadows={{ type: THREE.PCFShadowMap }}
          // Dense terrain, instanced foliage and the reflection capture make
          // the scene fill-rate heavy. 1.5x remains crisp on HiDPI displays
          // without silently quadrupling fragment work at 2x DPR.
          dpr={[0.5, quality.maxDpr]}
          style={{ display: 'block', width: '100%', height: '100%' }}
        >
          <WindClockProvider
            windSpeed={props.weather.windSpeed}
            windDirX={props.weather.windDirX ?? 1}
          >
            <FitCamera />
            <RenderBudget quality={quality} sceneRevision={props.palette} onFrame={props.onFrame} />
            <SkyEnvironment palette={props.palette} />
            <CelestialSky starOpacity={props.starOpacity} sunX={props.sunX} sunY={props.sunY} sunVisible={props.sunVisible} transmission={directTransmission(props.weather)} />
            <CanvasHealthCheck onReady={props.onReady} onFailure={props.onFailure} />
            {/* Aerial perspective. The oldest depth cue in landscape
                painting: air is not empty, so the further a ridge sits the
                more of the sky's own colour it takes on, losing contrast
                and saturation until it dissolves into the horizon. Without
                it every range reads as an equally-present flat cutout no
                matter how well it is lit.

                The near/far bounds are in camera distance, and this is an
                orthographic camera parked at z=+1200 looking down -Z, so
                the scene's depth planes sit at: foothills ~1260, mid ridge
                ~1340, far range ~1460, with the cabin/shore/water around
                ~1200. Starting the haze just in front of the shoreline and
                ending past the far range gives roughly 20% / 40% / 75%
                haze across the three ranges — a real recession, while the
                foreground the eye actually rests on stays crisp. Tuned by
                eye against a bright noon scene: starting the haze any
                closer bleaches the mid ridge, which is the composition's
                hero and needs to keep its own colour and contrast.

                palette.haze is already computed per time-of-day ("distance
                fog tint layered between mountain ranges"), so the ranges
                dissolve into whatever the sky is genuinely doing: blue at
                noon, rose at dusk, near-black at midnight. */}
            <fog attach="fog" args={[props.palette.haze, 1255, 1660]} />
            <SceneLighting
              sunElevationDeg={props.sunElevationDeg}
              sunX={props.sunX}
              sunVisible={props.sunVisible}
              moonElevationDeg={props.moonElevationDeg}
              moonX={props.moonX}
              moonVisible={props.moonVisible}
              moonIllumination={props.moonIllumination}
              lightIntensity={props.palette.lightIntensity}
              ambientHex={props.palette.ambient}
              groundHex={props.palette.ramp[4]}
              night={props.lighting.night}
              transmission={directTransmission(props.weather)}
              shadowSize={quality.shadowSize}
            />
            <TwilightSky optics={props.optics} />
            <RainbowArc rainbow={props.optics.rainbow} />
            <GodrayShafts
              optics={props.optics}
              palette={props.palette}
              sunX={props.sunX}
              sunY={props.sunY}
            />
            <TerrainMesh
              assets={assets.terrain}
              palette={props.palette}
              snowLineFrac={props.snowLineFrac}
              alpenglow={props.optics.alpenglow}
            />
            <WaterMesh
              palette={props.palette}
              weather={props.weather}
              lighting={props.lighting}
              glitter={props.glitter}
              fogAmount={props.fogAmount}
              quality={quality}
            />
            <ForestInstances
              palette={props.palette}
              snowCover={props.snowCover}
            />
            <CabinMesh palette={props.palette} windowsLit={props.windowsLit} snowCover={props.snowCover} wetness={props.weather.rainIntensity} weather={props.weather} />
            <GroundMesh palette={props.palette} snowCover={props.snowCover} wetness={props.weather.rainIntensity} />
            <DockMesh />
            <RockMeshes palette={props.palette} />
            <VegetationInstances palette={props.palette} snowCover={props.snowCover} />
            <MoonMesh
              x={props.moonX}
              y={props.moonY}
              illumination={props.moonIllumination}
              phase={props.moonPhase}
              visible={props.moonVisible}
              night={props.lighting.night}
              transmission={directTransmission(props.weather)}
            />
            <CloudVolume
              pixels={cloudPixels}
              clouds={props.clouds}
              palette={props.palette}
              lighting={props.lighting}
              weather={props.weather}
              sunX={props.sunX}
              sunY={props.sunY}
              sunElevationDeg={props.sunElevationDeg}
              moonX={props.moonX}
              moonY={props.moonY}
              moonElevationDeg={props.moonElevationDeg}
              moonIllumination={props.moonIllumination}
            />
            <FogBanks amount={props.fogAmount} palette={props.palette} />
            <PrecipitationInstances weather={props.weather} />
            <GpuWarmup ready={compiled} onPrepared={setCompiled} visible={props.visible !== false} reducedMotion={!!props.reducedMotion} onFailure={props.onFailure} />
          </WindClockProvider>
        </Canvas>
      </Scene3DErrorBoundary>
    </div>
  )
}
