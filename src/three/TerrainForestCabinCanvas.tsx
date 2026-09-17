import { Canvas, useThree } from '@react-three/fiber'
import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react'
import * as THREE from 'three'
import type { OrthographicCamera } from 'three'
import type { ScenePalette } from '../core/palette'
import type { OpticsState } from '../core/optics'
import type { CloudMix, LightingState } from '../core/scene'
import type { WeatherState } from '../core/weather'
import { CabinMesh } from './CabinMesh'
import { CloudBillboards } from './CloudBillboards'
import { CANVAS_H, CANVAS_W } from './coords'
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
function FitCamera() {
  const { camera, size } = useThree()

  useEffect(() => {
    const cam = camera as OrthographicCamera
    const designAspect = CANVAS_W / CANVAS_H
    const containerAspect = size.width / size.height
    let halfW: number
    let halfH: number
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
    if (containerAspect > designAspect) {
      // Wider than the design frame: lock width, crop height.
      halfW = CANVAS_W / 2
      halfH = halfW / containerAspect
    } else {
      // Taller/narrower than the design frame: lock height, crop width.
      halfH = CANVAS_H / 2
      halfW = halfH * containerAspect
    }
    cam.left = -halfW
    cam.right = halfW
    cam.top = halfH
    cam.bottom = -halfH
    cam.near = 0.1
    cam.far = 3000
    cam.position.set(CANVAS_W / 2, CANVAS_H / 2, CAMERA_Z)
    cam.up.set(0, 1, 0)
    cam.rotation.set(0, 0, 0)
    cam.updateProjectionMatrix()
  }, [camera, size])

  return null
}

export interface TerrainForestCabinCanvasProps {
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
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden="true">
      <Scene3DErrorBoundary onFailure={props.onFailure}>
        <Canvas
          orthographic
          gl={{ alpha: true, antialias: true }}
          onCreated={({ gl }) => {
            // Match the HDR hybrid's ACES highlight rolloff. Without this,
            // standard materials in the 3D path clip sunlit snow and cabin
            // edges much earlier than the lake/sky underneath them.
            gl.toneMapping = THREE.ACESFilmicToneMapping
            gl.toneMappingExposure = 1.05
            const handleContextLost = (event: Event) => {
              event.preventDefault()
              props.onFailure?.()
            }
            gl.domElement.addEventListener('webglcontextlost', handleContextLost, { once: true })
            if (gl.getContext().isContextLost()) {
              props.onFailure?.()
            } else {
              props.onReady?.()
            }
          }}
          shadows="soft"
          dpr={[1, 2]}
          style={{ display: 'block', width: '100%', height: '100%' }}
        >
          <WindClockProvider
            windSpeed={props.weather.windSpeed}
            windDirX={props.weather.windDirX ?? 1}
          >
            <FitCamera />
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
            />
            <ForestInstances
              palette={props.palette}
              lighting={props.lighting}
              snowCover={props.snowCover}
            />
            <CabinMesh palette={props.palette} windowsLit={props.windowsLit} snowCover={props.snowCover} />
            <GroundMesh palette={props.palette} snowCover={props.snowCover} />
            <DockMesh palette={props.palette} />
            <RockMeshes palette={props.palette} />
            <VegetationInstances palette={props.palette} />
            <MoonMesh
              x={props.moonX}
              y={props.moonY}
              illumination={props.moonIllumination}
              phase={props.moonPhase}
              visible={props.moonVisible}
            />
            <CloudBillboards clouds={props.clouds} palette={props.palette} />
            <FogBanks amount={props.fogAmount} palette={props.palette} />
            <PrecipitationInstances weather={props.weather} />
          </WindClockProvider>
        </Canvas>
      </Scene3DErrorBoundary>
    </div>
  )
}
