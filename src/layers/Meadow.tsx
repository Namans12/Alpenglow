import { clamp, lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import { mulberry32 } from '../core/prng'
import { buildBough } from './foreground'
import { bankY, MEADOW_PATH } from './geometry'

const rng = mulberry32(424)

// Every tuft used to draw the identical 3-blade shape just repositioned —
// a real patch of grass has blades of different heights, curvature and even
// count. Building each tuft's own 3-5 blades from the same seeded stream
// gives every one a distinct silhouette instead of one stamp reused.
function buildBlades(count: number): string[] {
  const paths: string[] = []
  for (let i = 0; i < count; i++) {
    const base = (rng() - 0.5) * 3
    const height = 14 + rng() * 16
    const curveX = base + (rng() - 0.5) * 8
    const curveY = -height * (0.5 + rng() * 0.15)
    const tipX = base + (rng() - 0.5) * 10
    const tipY = -height
    paths.push(
      `M${base.toFixed(1)} 0 Q ${curveX.toFixed(1)} ${curveY.toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)}`,
    )
  }
  return paths
}

// Grass clusters: detail gathers in bands rather than spreading evenly,
// leaving calm stretches that let the cabin and water breathe.
const TUFT_CLUSTERS = [120, 260, 460, 720, 940, 1200, 1380, 1520]
const TUFTS = TUFT_CLUSTERS.flatMap((cx) =>
  Array.from({ length: 4 }, () => {
    const x = cx + (rng() - 0.5) * 130
    return {
      x,
      y: bankY(x) + 4 + rng() * 30,
      s: 0.85 + rng() * 0.7,
      delay: rng() * 3,
      gust: rng() < 0.4,
      blades: buildBlades(3 + Math.floor(rng() * 3)),
    }
  }),
).filter((t) => t.y < 896)

const FLOWER_COLORS = ['#e8b4c8', '#f0d879', '#d9805f', '#c9d2f0']
const FLOWERS = TUFT_CLUSTERS.slice(0, 5).flatMap((cx) =>
  Array.from({ length: 2 }, () => {
    const x = cx + (rng() - 0.5) * 100
    return {
      x,
      y: bankY(x) + 10 + rng() * 22,
      color: FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)],
      delay: rng() * 3,
      // Every bloom used the identical petal arrangement before this — just
      // rotating the cluster a random amount is what stops a whole patch of
      // flowers from looking like one stamp reused at different positions.
      rot: rng() * 90,
      // A second species (narrow star-shaped petals, like a wild aster)
      // alongside the original round four-petal bloom — one shape repeated
      // at every position is what reads as "planted," not wild growth.
      species: rng() < 0.5 ? ('round' as const) : ('star' as const),
    }
  }),
).filter((f) => f.y < 890)

const ROCKS = [
  { x: 420, y: 792, rx: 22, ry: 10 },
  { x: 990, y: 866, rx: 18, ry: 9 },
  { x: 1470, y: 862, rx: 26, ry: 12 },
]

// Scattered ground-snow patches, thicker toward the shaded cluster stretches.
const SNOW_PATCHES = TUFT_CLUSTERS.flatMap((cx, i) => [
  { x: cx + (rng() - 0.5) * 90, y: bankY(cx) + 14 + rng() * 26, rx: 30 + rng() * 26, ry: 9 + rng() * 6, seed: i },
])

// Two foreground boughs, built once at module load: a large one dipping from
// the top-left corner, a smaller second layer behind it for depth. The old
// version used single wide triangles evenly spaced on a thick band, which
// read as a comb; buildBough instead tapers the branch and fans real needle
// tufts at irregular intervals — see foreground.ts.
const BOUGH_MAIN = buildBough(710, 210, 70, 1)
const BOUGH_BACK = buildBough(1911, 150, 96, 1)

export function Meadow({
  palette,
  wind,
  snowCover = 0,
  renderGround = true,
  renderVegetation = true,
}: {
  palette: ScenePalette
  wind: number
  /** 0..1 lying snow — whitens the ground and dusts rocks/grass. */
  snowCover?: number
  /**
   * false when the 3D scene (src/three/GroundMesh.tsx + ShoreProps.tsx) owns
   * the ground fill, dock, and rocks — a flat single-fill polygon with a
   * smooth curve boundary was the worst mismatch found auditing this scene
   * against the real WebGL water and real terrain relief.
   */
  renderGround?: boolean
  /**
   * false when the 3D scene (src/three/VegetationInstances.tsx) owns the
   * grass blades and flowers as real instanced geometry sitting on the
   * tilted ground mesh. Snow patches and the foreground pine-bough framing
   * still render as an SVG overlay either way — they read fine at this
   * detail level regardless of what the ground beneath them is made of.
   */
  renderVegetation?: boolean
}) {
  const snow = clamp(snowCover, 0, 1)
  const grassBase = lerpHex(palette.ramp[4], '#ffffff', 0.16)
  const grass = lerpHex(grassBase, '#eef4fb', snow * 0.7)
  const groundFill = lerpHex(palette.ramp[4], '#eef4fb', snow * 0.65)
  const snowTint = lerpHex('#ffffff', palette.haze, 0.15)
  const swayDuration = 3.6 - wind * 2.2
  const dockWood = shadeHex('#5b4230', 0.25 + 0.65 * palette.lightIntensity)

  // Rocks read as stone — not a darkened tint of the grass colour, which is
  // what made them look like mud puddles or shadow smudges on the bank.
  const stone = shadeHex(lerpHex('#9a9a92', palette.ambient, 0.2), 0.32 + 0.68 * palette.lightIntensity)
  const stoneHighlight = lerpHex(stone, '#ffffff', 0.35)

  const boughFill = shadeHex(palette.ramp[3], 0.22)

  // Every blade shared one flat stroke colour before this — a per-blade
  // tip-lit/base-shadow gradient (default objectBoundingBox, so each path
  // gets its own local ramp for free, the same trick used for the SVG trees)
  // gives the grass actual volume instead of reading as uniform green wire.
  const grassTipLit = lerpHex(grass, palette.glowEdge, 0.22)
  const grassBaseShadow = shadeHex(grass, 0.6)

  return (
    <g data-testid="meadow">
      <defs>
        <linearGradient id="rtl-grass-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={grassTipLit} />
          <stop offset="100%" stopColor={grassBaseShadow} />
        </linearGradient>
      </defs>
      {renderGround && (
        <>
          <path d={MEADOW_PATH} fill={groundFill} />
          {/* bank edge highlight, warmed at golden hour, whitened under snow */}
          <path
            d={MEADOW_PATH}
            fill="none"
            stroke={snow > 0.15 ? snowTint : lerpHex(palette.ramp[4], palette.glowCore, 0.3)}
            strokeWidth={snow > 0.15 ? 4 + snow * 3 : 2.5}
            opacity={snow > 0.15 ? 0.5 + snow * 0.3 : 0.35}
          />

          {/* dock in perspective reaching out over the water */}
          <g data-testid="dock" fill={dockWood}>
            <polygon points="620 812 830 812 860 820 600 820" />
            {/* plank breaks */}
            {[660, 700, 740, 780, 820].map((px, i) => (
              <rect key={i} x={px} y={812 + i * 1.4} width="2.5" height="8" fill={shadeHex(dockWood, 0.7)} />
            ))}
            {/* reflected posts in the water */}
            <rect x="644" y="820" width="5" height="26" />
            <rect x="728" y="820" width="5" height="30" />
            <rect x="812" y="820" width="5" height="34" />
            {snow > 0.25 && (
              <rect x="600" y="808" width="260" height="4" fill={snowTint} opacity={snow * 0.7} />
            )}
          </g>

          {ROCKS.map((r, i) => (
            <g key={i}>
              {/* grounding shadow so the stone reads as sitting ON the bank */}
              <ellipse
                cx={r.x}
                cy={r.y + r.ry * 0.55}
                rx={r.rx * 1.05}
                ry={r.ry * 0.4}
                fill="#000000"
                opacity={0.18}
              />
              <ellipse cx={r.x} cy={r.y} rx={r.rx} ry={r.ry} fill={stone} />
              <ellipse
                cx={r.x - r.rx * 0.3}
                cy={r.y - r.ry * 0.3}
                rx={r.rx * 0.4}
                ry={r.ry * 0.35}
                fill={stoneHighlight}
                opacity={0.6}
              />
              {snow > 0.2 && (
                <ellipse
                  cx={r.x}
                  cy={r.y - r.ry * 0.45}
                  rx={r.rx * 0.72}
                  ry={r.ry * 0.32}
                  fill={snowTint}
                  opacity={snow * 0.85}
                />
              )}
            </g>
          ))}
        </>
      )}

      {/* clustered swaying grass */}
      {renderVegetation && (
        <g stroke="url(#rtl-grass-grad)" strokeWidth="2.4" strokeLinecap="round" fill="none">
          {TUFTS.map((t, i) => (
            <g key={i} transform={`translate(${t.x} ${t.y}) scale(${t.s})`}>
              <g
                className={t.gust ? 'rtl-sway rtl-gust' : 'rtl-sway'}
                style={{ animationDuration: `${swayDuration}s`, animationDelay: `-${t.delay}s` }}
              >
                {t.blades.map((d, bi) => (
                  <path key={bi} d={d} />
                ))}
              </g>
            </g>
          ))}
        </g>
      )}

      {/* ground snow patches, pooling around the grass clusters */}
      {snow > 0.12 && (
        <g fill={snowTint} opacity={snow * 0.75}>
          {SNOW_PATCHES.map((p, i) => (
            <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} />
          ))}
        </g>
      )}

      {/* wildflowers — buried once the snow settles in */}
      {renderVegetation && snow < 0.55 && (
        <g opacity={1 - clamp(snow / 0.55, 0, 1)}>
          {FLOWERS.map((f, i) => (
            <g key={i} transform={`translate(${f.x} ${f.y})`}>
              <g
                className="rtl-sway"
                style={{ animationDuration: `${swayDuration + 0.6}s`, animationDelay: `-${f.delay}s` }}
              >
                <line x1="0" y1="0" x2="0" y2="-14" stroke={grass} strokeWidth="1.5" />
                {/* Two species — a round four-petal bloom and a narrow
                    star-petaled one — rather than one shape stamped at every
                    position, which read as planted rather than wild growth.
                    Rotated per-flower (f.rot) for further variety, and each
                    round petal carries a tiny highlight instead of a flat
                    fill. */}
                {f.species === 'round' ? (
                  <g transform={`rotate(${f.rot.toFixed(0)} 0 -16)`}>
                    {[0, 1, 2, 3].map((p) => {
                      const px = Math.cos((p / 4) * Math.PI * 2) * 2.4
                      const py = -16 + Math.sin((p / 4) * Math.PI * 2) * 2.4
                      return (
                        <g key={p}>
                          <circle cx={px} cy={py} r="2.1" fill={shadeHex(f.color, 0.3 + 0.7 * palette.lightIntensity)} />
                          <circle cx={px - 0.6} cy={py - 0.6} r="0.8" fill="#ffffff" opacity="0.45" />
                        </g>
                      )
                    })}
                    <circle cx="0" cy="-16" r="1.6" fill={shadeHex('#f0d879', 0.4 + 0.6 * palette.lightIntensity)} />
                  </g>
                ) : (
                  <g transform={`rotate(${f.rot.toFixed(0)} 0 -16)`}>
                    {[0, 1, 2, 3, 4].map((p) => {
                      const angle = (p / 5) * Math.PI * 2
                      const cos = Math.cos(angle)
                      const sin = Math.sin(angle)
                      const tipX = cos * 4.2
                      const tipY = -16 + sin * 4.2
                      const perpX = -sin * 0.8
                      const perpY = cos * 0.8
                      return (
                        <polygon
                          key={p}
                          points={`0,-16 ${perpX.toFixed(1)},${(-16 + perpY).toFixed(1)} ${tipX.toFixed(1)},${tipY.toFixed(1)} ${(-perpX).toFixed(1)},${(-16 - perpY).toFixed(1)}`}
                          fill={shadeHex(f.color, 0.3 + 0.7 * palette.lightIntensity)}
                        />
                      )
                    })}
                    <circle cx="0" cy="-16" r="1.3" fill={shadeHex('#f0d879', 0.4 + 0.6 * palette.lightIntensity)} />
                  </g>
                )}
              </g>
            </g>
          ))}
        </g>
      )}

      {/* foreground framing: cropped pine boughs dipping into the top-left
          corner as if shot from beneath the canopy, plus grass heads at the
          bottom-right — near-camera silhouettes that sell scale without
          competing with the focal path. */}
      <g fill={boughFill} opacity="0.95" transform="translate(-6 -18)">
        <path d={BOUGH_BACK.branch} opacity="0.82" />
        {BOUGH_BACK.tufts.map((d, i) => (
          <path key={`bb-${i}`} d={d} opacity="0.82" />
        ))}
        <path d={BOUGH_MAIN.branch} transform="translate(-30 24) rotate(14)" />
        {BOUGH_MAIN.tufts.map((d, i) => (
          <path key={`bm-${i}`} d={d} transform="translate(-30 24) rotate(14)" />
        ))}
      </g>
      <g stroke={shadeHex(grass, 0.5)} strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.9">
        <path d="M1600 880 Q 1572 842 1540 822" />
        <path d="M1600 866 Q 1560 838 1518 824" />
        <path d="M1600 852 Q 1548 832 1500 826" />
        <path d="M1600 838 Q 1566 814 1532 802" />
      </g>
    </g>
  )
}
