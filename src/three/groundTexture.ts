import { fbm2D } from './noise'
import { mulberry32 } from '../core/prng'

/** Neutral turf/soil grain. Smooth periodic blending prevents tile seams. */
export function groundTexturePixels(size = 128): Uint8Array {
  const pixels = new Uint8Array(size * size * 4)
  const random = mulberry32(4319)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size
    const a = fbm2D(712, u * 8, v * 8, 3)
    const b = fbm2D(712, (u - 1) * 8, v * 8, 3)
    const c = fbm2D(712, u * 8, (v - 1) * 8, 3)
    const d = fbm2D(712, (u - 1) * 8, (v - 1) * 8, 3)
    const field = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
    const shade = Math.round(Math.max(90, Math.min(250, 221 + field * 32 + (random() - 0.5) * 38)))
    const i = (y * size + x) * 4
    pixels[i] = pixels[i + 1] = pixels[i + 2] = shade
    pixels[i + 3] = 255
  }
  return pixels
}
