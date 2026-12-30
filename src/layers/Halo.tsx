// A 22° halo — ice-crystal refraction through cirrostratus, forming a thin
// ring at a fixed angular radius around whichever body is bright enough to
// cast one. It is independent of day/night: a bright moon through cirrus
// makes its own halo exactly as the sun does, so this is used for both.

import { OPTICAL_PX_PER_DEG } from '../core/optics'

const HALO_RADIUS_DEG = 22

export function Halo22({
  cx,
  cy,
  strength,
  warm,
}: {
  cx: number
  cy: number
  /** 0..1 — from optics.halo22, already gated by cirrus/stratus. */
  strength: number
  /** Warm (sun) tint vs. cool (moon) tint. */
  warm: boolean
}) {
  if (strength < 0.04) return null
  const r = HALO_RADIUS_DEG * OPTICAL_PX_PER_DEG
  const color = warm ? '#fff3d6' : '#dbe6ff'

  return (
    <g pointerEvents="none" aria-hidden="true">
      <defs>
        <filter id="rtl-halo-soft" x="-12%" y="-12%" width="124%" height="124%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      <circle
        data-testid="halo-22"
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={2}
        opacity={strength * 0.14}
        filter="url(#rtl-halo-soft)"
        style={{ mixBlendMode: 'screen' as const }}
      />
    </g>
  )
}
