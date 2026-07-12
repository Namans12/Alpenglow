import type { ScenePalette } from '../core/palette'

export function Sky({
  palette,
  bloomX,
  glare,
}: {
  palette: ScenePalette
  bloomX: number
  glare: number
}) {
  return (
    <>
      <defs>
        <linearGradient id="rtl-sky-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.sky[0]} />
          <stop offset="38%" stopColor={palette.sky[1]} />
          <stop offset="68%" stopColor={palette.sky[2]} />
          <stop offset="100%" stopColor={palette.sky[3]} />
        </linearGradient>
        <radialGradient id="rtl-horizon-bloom">
          <stop offset="0%" stopColor={palette.glow} stopOpacity="0.8" />
          <stop offset="45%" stopColor={palette.glow} stopOpacity="0.32" />
          <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#rtl-sky-grad)" />
      {glare > 0.02 && (
        <ellipse
          data-testid="horizon-bloom"
          cx={bloomX * 1600}
          cy={490}
          rx={640 + glare * 340}
          ry={200 + glare * 320}
          fill="url(#rtl-horizon-bloom)"
          opacity={0.35 + glare * 0.55}
        />
      )}
      {/* a narrow warm horizon band at golden hour, seated on the ridgeline */}
      {glare > 0.05 && (
        <rect
          x="0"
          y="418"
          width="1600"
          height="46"
          fill={palette.glow}
          opacity={glare * 0.22}
          style={{ mixBlendMode: 'screen' as const }}
        />
      )}
    </>
  )
}
