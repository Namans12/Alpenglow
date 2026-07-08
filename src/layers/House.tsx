import { shadeHex } from '../core/palette'

export function House({
  windowsLit,
  lightIntensity,
  campfire,
}: {
  windowsLit: boolean
  lightIntensity: number
  campfire: boolean
}) {
  const body = shadeHex('#4a3b33', 0.2 + 0.7 * lightIntensity)
  const roof = shadeHex('#2c231e', 0.2 + 0.7 * lightIntensity)
  const windowOpacity = windowsLit ? 0.95 : 0.08
  return (
    <g data-testid="house" transform="translate(820 770)">
      <rect x="0" y="0" width="120" height="70" fill={body} />
      <polygon points="-10,0 60,-48 130,0" fill={roof} />
      <rect x="18" y="22" width="22" height="22" fill="#ffd27a" className="rtl-window" opacity={windowOpacity} />
      <rect x="78" y="22" width="22" height="22" fill="#ffd27a" className="rtl-window" opacity={windowOpacity} />
      {campfire && (
        <g transform="translate(180 62)" data-testid="campfire">
          <circle r="26" fill="#ff9d3c" opacity="0.25" className="rtl-flicker" />
          <circle r="9" fill="#ffb347" className="rtl-flicker" />
          <rect x="-14" y="8" width="28" height="4" rx="2" fill="#3a2a1c" />
        </g>
      )}
    </g>
  )
}
