import { lerpHex, type ScenePalette } from '../core/palette'
import {
  FAR_RANGE_PATH,
  MID_LIT_FACETS,
  MID_RANGE_PATH,
  SNOW_CAPS,
} from './geometry'

export function Mountains({ palette }: { palette: ScenePalette }) {
  const litFace = lerpHex(palette.ramp[2], palette.glow, 0.35)
  return (
    <g data-testid="mountains">
      <defs>
        <linearGradient id="rtl-haze-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.haze} stopOpacity="0" />
          <stop offset="45%" stopColor={palette.haze} stopOpacity="0.5" />
          <stop offset="100%" stopColor={palette.haze} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* far range with snow caps */}
      <path d={FAR_RANGE_PATH} fill={palette.ramp[0]} />
      {SNOW_CAPS.map((d, i) => (
        <path key={i} d={d} fill={palette.ramp[1]} opacity="0.95" data-testid="snow-cap" />
      ))}

      {/* distance haze between the ranges */}
      <rect x="0" y="430" width="1600" height="270" fill="url(#rtl-haze-grad)" />

      {/* mid range with sunlit facets */}
      <path d={MID_RANGE_PATH} fill={palette.ramp[2]} />
      {MID_LIT_FACETS.map((points, i) => (
        <polygon
          key={i}
          points={points}
          fill={litFace}
          opacity={0.25 + palette.lightIntensity * 0.35}
        />
      ))}

      {/* soft haze settling into the valley */}
      <rect x="0" y="590" width="1600" height="110" fill="url(#rtl-haze-grad)" opacity="0.7" />
    </g>
  )
}
