import type { SkyPalette } from '../core/palette'

export function Sky({ palette }: { palette: SkyPalette }) {
  return (
    <>
      <defs>
        <linearGradient id="rtl-sky-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.top} />
          <stop offset="55%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.horizon} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#rtl-sky-grad)" />
    </>
  )
}
