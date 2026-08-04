import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { OpticsState } from '../core/optics'
import { hexToRgb, type RGB } from '../webgl/terrainProfile'
import { CANVAS_H, CANVAS_W, toWorld } from './coords'

// Sits well behind the far mountain range (baseZ -260 in TerrainMesh.tsx) so
// the range's own opaque geometry occludes it below the ridgeline for free —
// the SVG version (layers/Sky.tsx) had to manually cap its rect height at
// HORIZON_PX because its flat paint order has no real depth buffer to do
// that for it.
const BAND_Z = -320

function toCss(rgb: RGB, alpha: number): string {
  return `rgba(${Math.round(rgb.r * 255)}, ${Math.round(rgb.g * 255)}, ${Math.round(rgb.b * 255)}, ${alpha})`
}

/**
 * Bakes one band's vertical color gradient (opaque at the bottom, matching
 * the SVG gradient's "bright base at the horizon" — see layers/Sky.tsx's
 * rtl-earth-shadow/rtl-belt-venus gradients) and its horizontal anti-solar
 * falloff (bright centred on antiSun.x, fading to nothing ±720px out, same
 * shape as the SVG's rtl-antisolar-mask) into a single canvas texture.
 */
function buildBandTexture(
  stops: Array<{ offset: number; rgb: RGB; alpha: number }>,
  antiSunU: number,
): THREE.Texture {
  const w = 256
  const h = 128
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Vertical color+alpha gradient: canvas y=0 is the top, matching the plane's
  // top edge; stop offset 0 is the bottom (bright base), offset 1 is the top.
  const vGrad = ctx.createLinearGradient(0, h, 0, 0)
  stops.forEach((s) => vGrad.addColorStop(s.offset, toCss(s.rgb, s.alpha)))
  ctx.fillStyle = vGrad
  ctx.fillRect(0, 0, w, h)

  // Horizontal anti-solar falloff, applied as an alpha multiply via
  // destination-in: opaque white at antiSunU, fading to transparent ±720px
  // (in canvas-width terms, 720/1600 of the plane's width) either side.
  ctx.globalCompositeOperation = 'destination-in'
  const falloffPx = (720 / CANVAS_W) * w
  const cx = antiSunU * w
  const hGrad = ctx.createLinearGradient(cx - falloffPx, 0, cx + falloffPx, 0)
  hGrad.addColorStop(0, 'rgba(255,255,255,0)')
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)')
  hGrad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = hGrad
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'

  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function Band({
  topY,
  stops,
  antiSunX,
}: {
  topY: number
  stops: Array<{ offset: number; rgb: RGB; alpha: number }>
  antiSunX: number
}) {
  // Extends well past the bottom of the design canvas — real mountain
  // geometry in front of this plane clips it at the actual ridgeline instead
  // of a hand-computed rect height.
  const bottomY = CANVAS_H + 400
  const height = bottomY - topY
  const centerY = (topY + bottomY) / 2
  const texture = useMemo(
    () => buildBandTexture(stops, antiSunX / CANVAS_W),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [antiSunX, ...stops.flatMap((s) => [s.offset, s.rgb.r, s.rgb.g, s.rgb.b, s.alpha])],
  )
  useEffect(() => () => texture.dispose(), [texture])

  const [wx, wy, wz] = toWorld(CANVAS_W / 2, centerY, BAND_Z)

  return (
    <mesh position={[wx, wy, wz]}>
      <planeGeometry args={[CANVAS_W, height]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  )
}

export interface TwilightSkyProps {
  optics: OpticsState
}

/**
 * The 3D replacement for layers/Sky.tsx's twilight bands: Earth's shadow
 * (blue-grey) and the Belt of Venus (pink) opposite the sun during civil
 * twilight, both already computed by core/optics.ts and previously only ever
 * painted by the SVG sky layer.
 */
export function TwilightSky({ optics }: TwilightSkyProps) {
  const { twilight, antiSun } = optics
  if (!twilight) return null

  // Not memoized: these are cheap plain-object literals, and Band's own
  // useMemo (keyed on primitive offset/rgb/alpha values, not array identity)
  // already does the real work of skipping texture regeneration when nothing
  // actually changed.
  const shadowStops = [
    { offset: 0, rgb: hexToRgb('#37456b'), alpha: twilight.shadowOpacity },
    { offset: 0.62, rgb: hexToRgb('#4a5a80'), alpha: twilight.shadowOpacity * 0.85 },
    { offset: 0.88, rgb: hexToRgb('#7c6f8e'), alpha: twilight.shadowOpacity * 0.35 },
    { offset: 1, rgb: hexToRgb('#7c6f8e'), alpha: 0 },
  ]
  const beltStops = [
    { offset: 0, rgb: hexToRgb('#d99a9a'), alpha: 0 },
    { offset: 0.3, rgb: hexToRgb('#eaa79f'), alpha: twilight.beltOpacity },
    { offset: 0.62, rgb: hexToRgb('#eaa79f'), alpha: twilight.beltOpacity * 0.8 },
    { offset: 1, rgb: hexToRgb('#e0b0ac'), alpha: 0 },
  ]

  return (
    <group>
      <Band topY={twilight.shadowTopY} stops={shadowStops} antiSunX={antiSun.x} />
      <Band topY={twilight.beltTopY} stops={beltStops} antiSunX={antiSun.x} />
    </group>
  )
}
