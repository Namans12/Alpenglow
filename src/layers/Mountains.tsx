import { lerpHex, shadeHex } from '../core/palette'

const FAR =
  'M0 560 L200 430 L380 520 L560 400 L760 540 L980 420 L1200 530 L1400 440 L1600 540 L1600 900 L0 900 Z'
const MID =
  'M0 640 L180 500 L400 620 L620 470 L840 630 L1060 500 L1300 640 L1600 520 L1600 900 L0 900 Z'
const NEAR =
  'M0 760 L260 600 L520 740 L800 580 L1100 750 L1380 640 L1600 730 L1600 900 L0 900 Z'

export function Mountains({
  lightIntensity,
  ambient,
}: {
  lightIntensity: number
  ambient: string
}) {
  const tint = (base: string, floor: number, range: number) =>
    shadeHex(lerpHex(base, ambient, 0.3), floor + range * lightIntensity)
  return (
    <g data-testid="mountains">
      <path d={FAR} fill={tint('#6f8fb5', 0.15, 0.8)} />
      <path d={MID} fill={tint('#4a6a8f', 0.12, 0.75)} />
      <path d={NEAR} fill={tint('#2e4a66', 0.1, 0.7)} />
    </g>
  )
}
