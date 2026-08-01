import { clamp, lerpHex } from '../core/palette'
import { mulberry32 } from '../core/prng'
import type { OpticsState } from '../core/optics'
import type { SceneState } from '../core/scene'

// The sun, built as a stack of optically distinct layers rather than one colour
// at four radii. Bottom to top:
//
//   outer bloom  — the light source overwhelming the medium (huge, soft)
//   horizon smear— long slant path through the boundary layer (low sun only)
//   anamorphic streak
//   ray spikes   — seeded irregular kites, never a clock face
//   inner glare  — tight Mie halo
//   disc         — a GRADIENT, core→rim, with an alpha drop at the limb
//   lens ghosts  — only for a high, small, bright sun
//
// Each layer owns its own gradient. Reusing one profile at several radii is
// what produced the visible concentric rings in the previous version, and
// giving the disc a flat fill is what made it read as a sticker.

const CENTER_X = 800
const CENTER_Y = 450

// Disc/glare/bloom colours by sun elevation. The `rim` column is the yellow
// falloff at the limb — it must be a gradient stop on the disc, not a ring.
const SUN_RAMP: Array<[number, string, string, string, string]> = [
  // [elevationDeg, discCore, discRim, innerGlare, outerBloom]
  [60, '#ffffff', '#fff4d2', '#fff8e8', '#ffe9bd'],
  [30, '#ffffff', '#ffeeb8', '#fff3d8', '#ffdca4'],
  [15, '#fffdf2', '#ffdf92', '#ffe9c2', '#ffc97f'],
  [6, '#fff6dc', '#ffbe66', '#ffd79a', '#ffa257'],
  [2, '#ffe9bd', '#ff9a45', '#ffb977', '#f97a42'],
  [0, '#ffdca8', '#ff7f38', '#ffa261', '#ef653c'],
  [-4, '#ffc890', '#f4794f', '#f4794f', '#c04a55'],
  [-10, '#b3789a', '#9b5470', '#9b5470', '#5c3a68'],
]

function sunColors(elevationDeg: number) {
  const e = clamp(elevationDeg, -10, 60)
  let i = 0
  while (i < SUN_RAMP.length - 2 && e < SUN_RAMP[i + 1][0]) i++
  const [e0, c0, r0, g0, b0] = SUN_RAMP[i]
  const [e1, c1, r1, g1, b1] = SUN_RAMP[i + 1]
  const t = e0 === e1 ? 0 : clamp((e - e0) / (e1 - e0), 0, 1)
  return {
    core: lerpHex(c0, c1, t),
    rim: lerpHex(r0, r1, t),
    glare: lerpHex(g0, g1, t),
    bloom: lerpHex(b0, b1, t),
  }
}

// Seeded once at module scope so the starburst is identical across renders and
// snapshots. Irregular angular gaps, irregular lengths, irregular widths — a
// 2.4:1 length spread is what separates a photographic starburst from a clock.
const RAYS = (() => {
  const rng = mulberry32(90210)
  const count = 11
  const gaps = Array.from({ length: count }, () => 18 + rng() * 38)
  const total = gaps.reduce((s, g) => s + g, 0)
  let angle = rng() * 360
  return gaps.map((gap, i) => {
    angle += (gap / total) * 360
    return {
      angle,
      length: 2.2 + rng() * 2.6,
      halfWidth: 1.4 + rng() * 3.2,
      opacity: 0.35 + rng() * 0.65,
      // Prime-ish durations so the spikes never pulse in unison.
      duration: [3.7, 5.3, 4.1, 6.7, 5.9][i % 5],
      delay: -rng() * 7,
      // Two spikes get a long thin counter-spike — reads as optics, not decor.
      mirrored: i === 2 || i === 7,
    }
  })
})()

// Ghosts sit on the line sun → optical centre, continuing past it. Uneven
// spacing; even spacing reads as a filter preset.
const GHOSTS = [
  { k: 0.3, r: 11, o: 0.075, warm: '#ffd9a0', cool: '#a8d8ff', hex: true, rot: 12 },
  { k: 0.58, r: 26, o: 0.045, warm: '#ffc890', cool: '#a8d8ff', hex: false, rot: 0 },
  { k: 0.88, r: 17, o: 0.06, warm: '#ffb37a', cool: '#b9d8ff', hex: true, rot: -7 },
  { k: 1.28, r: 34, o: 0.035, warm: '#ffd0a8', cool: '#b9ffd0', hex: false, rot: 0, ring: true },
]

const hexPoints = (r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`
  }).join(' ')

export function Sun({
  sun,
  glare,
  optics,
  dim = 1,
  cloudDensity = 0,
  reducedDetail = false,
}: {
  sun: SceneState['sun']
  glare: number
  optics: OpticsState
  /** 0..1 — heavy cloud cover fades the whole sun group. */
  dim?: number
  cloudDensity?: number
  /** Drop the most expensive layers (mobile / reduced motion). */
  reducedDetail?: boolean
}) {
  if (!sun.visible || dim < 0.05) return null

  const cx = sun.x * 1600
  const cy = sun.y * 900
  const { core, rim, glare: glareColor, bloom } = sunColors(sun.elevationDeg)
  const r = optics.discRadius
  const smear = optics.smear

  // Refraction squashes the sun's vertical diameter by ~20% at the true
  // horizon. Two lines, and it instantly reads as a real sunset.
  const discSquash = 1 - 0.22 * smear
  // Smear leans toward the edge of frame the sun is heading for.
  const smearLean = (cx > CENTER_X ? 1 : -1) * 8 * smear

  const showSpikes =
    !reducedDetail && sun.elevationDeg > 4 && cloudDensity < 0.5 && smear < 0.4
  const distFromCenter = Math.hypot(cx - CENTER_X, cy - CENTER_Y)
  const showGhosts =
    !reducedDetail &&
    sun.elevationDeg > 8 &&
    cloudDensity < 0.45 &&
    distFromCenter > 260 &&
    smear < 0.25

  return (
    <g data-testid="sun" opacity={dim}>
      <defs>
        {/* Seven stops for a Gaussian-ish falloff. Fewer stops is exactly what
            produced a visible hard ring at each radius. */}
        <radialGradient id="rtl-sun-bloom">
          <stop offset="0%" stopColor={bloom} stopOpacity="0.55" />
          <stop offset="15%" stopColor={bloom} stopOpacity="0.44" />
          <stop offset="30%" stopColor={bloom} stopOpacity="0.31" />
          <stop offset="45%" stopColor={bloom} stopOpacity="0.2" />
          <stop offset="62%" stopColor={bloom} stopOpacity="0.11" />
          <stop offset="80%" stopColor={bloom} stopOpacity="0.04" />
          <stop offset="100%" stopColor={bloom} stopOpacity="0" />
        </radialGradient>

        <radialGradient id="rtl-sun-inner">
          <stop offset="0%" stopColor={glareColor} stopOpacity="0.72" />
          <stop offset="20%" stopColor={glareColor} stopOpacity="0.46" />
          <stop offset="42%" stopColor={glareColor} stopOpacity="0.24" />
          <stop offset="68%" stopColor={glareColor} stopOpacity="0.09" />
          <stop offset="100%" stopColor={glareColor} stopOpacity="0" />
        </radialGradient>

        <radialGradient id="rtl-sun-smear">
          <stop offset="0%" stopColor={glareColor} stopOpacity="0.42" />
          <stop offset="22%" stopColor={glareColor} stopOpacity="0.26" />
          <stop offset="50%" stopColor={bloom} stopOpacity="0.12" />
          <stop offset="76%" stopColor={bloom} stopOpacity="0.04" />
          <stop offset="100%" stopColor={bloom} stopOpacity="0" />
        </radialGradient>

        {/* A circle's bounding box is square, so objectBoundingBox is safe here
            and keeps the disc gradient independent of screen position. */}
        <radialGradient id="rtl-sun-disc">
          <stop offset="0%" stopColor={core} />
          <stop offset="55%" stopColor={core} />
          <stop offset="80%" stopColor={rim} />
          <stop offset="96%" stopColor={rim} />
          {/* The alpha drop kills the aliased hard edge and reads as bloom
              bleeding over the limb. */}
          <stop offset="100%" stopColor={rim} stopOpacity="0.86" />
        </radialGradient>

        <radialGradient
          id="rtl-ray-fade"
          gradientUnits="userSpaceOnUse"
          cx="0"
          cy="0"
          r={r * 4.8}
        >
          {/* 0 at the centre keeps the spikes from piling a blob on the disc. */}
          <stop offset="0%" stopColor={core} stopOpacity="0" />
          <stop offset="6%" stopColor={core} stopOpacity="0.9" />
          <stop offset="30%" stopColor={glareColor} stopOpacity="0.5" />
          <stop offset="65%" stopColor={bloom} stopOpacity="0.18" />
          <stop offset="100%" stopColor={bloom} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* (a) outer bloom */}
      <circle
        cx={cx}
        cy={cy}
        r={300 + glare * 520}
        fill="url(#rtl-sun-bloom)"
        style={{ mixBlendMode: 'screen' as const }}
      />

      {/* (b) horizon smear — the beam spread by a long, turbulent slant path */}
      {smear > 0.05 && (
        <ellipse
          data-testid="sun-smear"
          cx={cx + smearLean}
          cy={cy}
          rx={r * (4 + 9 * smear)}
          ry={r * (1 + 0.55 * smear)}
          fill="url(#rtl-sun-smear)"
          style={{ mixBlendMode: 'screen' as const }}
        />
      )}

      {/* (c) anamorphic streak — thin enough to read as a lens artefact */}
      {sun.elevationDeg > -1 && cloudDensity < 0.6 && (
        <ellipse
          cx={cx}
          cy={cy}
          rx={r * (5 + glare * 8)}
          ry={Math.max(1.6, r * 0.1)}
          fill="url(#rtl-sun-inner)"
          opacity={0.18 + glare * 0.42}
          style={{ mixBlendMode: 'screen' as const }}
        />
      )}

      {/* (d) starburst */}
      {showSpikes && (
        <g
          data-testid="sun-rays"
          transform={`translate(${cx} ${cy})`}
          style={{ mixBlendMode: 'screen' as const }}
        >
          <g className="rtl-rays">
            {RAYS.map((ray, i) => {
              const L = r * ray.length
              const w = ray.halfWidth
              // A kite, not a triangle: tapered at both ends.
              const kite = `0,0 ${w},${(L * 0.18).toFixed(1)} 0,${L.toFixed(1)} ${-w},${(L * 0.18).toFixed(1)}`
              return (
                <g key={i} transform={`rotate(${ray.angle.toFixed(1)})`}>
                  <polygon
                    points={kite}
                    fill="url(#rtl-ray-fade)"
                    opacity={ray.opacity}
                    className="rtl-ray-pulse"
                    style={{
                      animationDuration: `${ray.duration}s`,
                      animationDelay: `${ray.delay.toFixed(2)}s`,
                    }}
                  />
                  {ray.mirrored && (
                    <polygon
                      points={`0,0 ${(w * 0.5).toFixed(1)},${(-L * 0.14).toFixed(1)} 0,${(-L * 0.8).toFixed(1)} ${(-w * 0.5).toFixed(1)},${(-L * 0.14).toFixed(1)}`}
                      fill="url(#rtl-ray-fade)"
                      opacity={ray.opacity * 0.6}
                    />
                  )}
                </g>
              )
            })}
          </g>
        </g>
      )}

      {/* (e) inner glare — the tight Mie halo */}
      <circle
        cx={cx}
        cy={cy}
        r={r * 2.6}
        fill="url(#rtl-sun-inner)"
        style={{ mixBlendMode: 'screen' as const }}
      />

      {/* (f,g) the disc — gradient-filled and refraction-flattened */}
      <circle
        data-testid="sun-disc"
        cx={cx}
        cy={cy}
        r={r}
        fill="url(#rtl-sun-disc)"
        transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(1 ${discSquash.toFixed(3)}) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})`}
      />

      {/* (h) lens ghosts, with the chromatic offset that sells them */}
      {showGhosts && (
        <g data-testid="sun-ghosts" style={{ mixBlendMode: 'screen' as const }}>
          {GHOSTS.map((g, i) => {
            const gx = CENTER_X + g.k * (CENTER_X - cx)
            const gy = CENTER_Y + g.k * (CENTER_Y - cy)
            return (
              <g key={i} transform={`translate(${gx.toFixed(1)} ${gy.toFixed(1)}) rotate(${g.rot})`}>
                {[
                  { dx: -0.75, color: g.warm },
                  { dx: 0.75, color: g.cool },
                ].map((c, j) =>
                  g.ring ? (
                    <circle
                      key={j}
                      cx={c.dx}
                      r={g.r}
                      fill="none"
                      stroke={c.color}
                      strokeWidth="3"
                      opacity={g.o / 2}
                    />
                  ) : g.hex ? (
                    <polygon
                      key={j}
                      points={hexPoints(g.r)}
                      transform={`translate(${c.dx} 0)`}
                      fill={c.color}
                      opacity={g.o / 2}
                    />
                  ) : (
                    <circle key={j} cx={c.dx} r={g.r} fill={c.color} opacity={g.o / 2} />
                  ),
                )}
              </g>
            )
          })}
        </g>
      )}
    </g>
  )
}
