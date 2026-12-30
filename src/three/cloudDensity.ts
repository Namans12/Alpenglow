import { mulberry32 } from '../core/prng'
import { fbm2D } from './noise'

export const CLOUD_WIDTH = 256
export const CLOUD_HEIGHT = 128
export const CLOUD_DECKS = ['cirrus', 'cumulus', 'stratus'] as const
export type CloudDeck = typeof CLOUD_DECKS[number]
export interface CloudTextureData { deck: CloudDeck; variant: number; data: Uint8Array }

const saturate = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => { const t = saturate(x); return t * t * (3 - 2 * t) }

/** Noise warps/erodes an existing mass; it never creates haze outside it. */
export function cloudDensityField(deck: CloudDeck, variant: number) {
  const seed = 920 + variant * 41 + CLOUD_DECKS.indexOf(deck) * 100
  const random = mulberry32(seed)
  // Uneven towers over a shared base, rather than nine equal beads in a row.
  const lobes = Array.from({ length: 5 }, (_, i) => ({
    x: 0.16 + i * 0.17 + (random() - 0.5) * 0.06,
    y: 0.38 + Math.sin(i / 4 * Math.PI) * (0.12 + random() * 0.10),
    rx: 0.14 + random() * 0.075,
    ry: 0.17 + Math.sin(i / 4 * Math.PI) * 0.12 + random() * 0.06,
  }))
  return (x: number, y: number): number => {
    if (x <= 0 || x >= 1 || y <= 0 || y >= 1) return 0
    const broad = fbm2D(seed, x * 9, y * 7, 3)
    const detail = fbm2D(seed + 9, x * 35, y * 27, 3)
    let density: number
    if (deck === 'cumulus') {
      const wx = x + broad * 0.065 + detail * 0.014
      const wy = y + fbm2D(seed + 17, x * 11, y * 8, 2) * 0.065 + detail * 0.014
      let mass = 0
      for (const lobe of lobes) {
        const radius2 = ((wx - lobe.x) / lobe.rx) ** 2 + ((wy - lobe.y) / lobe.ry) ** 2
        // Smooth overlapping kernels avoid the hard seam where the maximum
        // of two sphere profiles switches (which looked like square columns).
        mass += Math.exp(-2.6 * radius2) * 0.78
      }
      // A condensation shelf gives fair-weather cumulus a flatter underside.
      const shelf = Math.exp(-(((wy - 0.35) / 0.11) ** 2)) * smooth((0.47 - Math.abs(wx - 0.5)) / 0.10)
      mass += shelf * 0.12
      // Internal billows retain depth variation instead of saturating the
      // whole centre to one flat, blurred slab. Fine noise erodes only mass.
      const billows = fbm2D(seed + 61, wx * 18, wy * 14, 3)
      density = smooth((mass - 0.13) / 0.72) * saturate(0.83 + billows * 0.45 + detail * 0.15)
      density *= smooth((y - 0.19) / 0.08)
    } else if (deck === 'stratus') {
      const middle = 0.50 + fbm2D(seed, x * 5, 0.7, 3) * 0.09
      const envelope = Math.exp(-(((y - middle) / 0.25) ** 2) * 2)
      density = envelope * saturate(0.68 + broad * 0.28 + detail * 0.045)
    } else {
      // Sheared filaments with gaps, rather than a single blurred oval.
      const shear = y - 0.40 - x * 0.16 - broad * 0.045
      const envelope = Math.exp(-((shear / 0.17) ** 2) * 2)
      const fibres = fbm2D(seed + 33, x * 9 + y * 12, y * 38, 3)
      density = envelope * smooth((fibres + 0.40) / 0.65) * 0.62
    }
    return saturate(density) * smooth(Math.min(x, 1 - x) / 0.09) * smooth(Math.min(y, 1 - y) / 0.07)
  }
}

/** RGB stores a smoothed surface normal; alpha stores optical thickness.
 * Small generator steps also serve the cooperative worker-unavailable path. */
export function* generateCloudTextures(width = CLOUD_WIDTH, height = CLOUD_HEIGHT): Generator<void, CloudTextureData[]> {
  if (width < 2 || height < 2) throw new Error('Cloud texture dimensions must be at least 2')
  const result: CloudTextureData[] = []
  for (const deck of CLOUD_DECKS) for (let variant = 0; variant < 3; variant++) {
    const densityAt = cloudDensityField(deck, variant)
    const density = new Float32Array(width * height)
    const data = new Uint8Array(width * height * 4)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) density[y * width + x] = densityAt(x / (width - 1), y / (height - 1))
      if (y % 2 === 1) yield
    }
    const sample = (x: number, y: number) => density[Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))]
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4
        // Wide derivative taps ignore tiny erosion flecks in the lighting.
        const nx = (sample(x - 3, y) - sample(x + 3, y)) * 5.2
        const ny = (sample(x, y - 3) - sample(x, y + 3)) * 6.4
        const length = Math.hypot(nx, ny, 1)
        data[i] = Math.round((nx / length * 0.5 + 0.5) * 255)
        data[i + 1] = Math.round((ny / length * 0.5 + 0.5) * 255)
        data[i + 2] = Math.round((1 / length * 0.5 + 0.5) * 255)
        const thickness = density[y * width + x]
        // Dense cumulus has a narrow condensation boundary, unlike diffuse
        // cirrus. Keep the smooth field for normals, but avoid making its
        // entire silhouette look like a Gaussian-blurred patch of sky.
        const optical = deck === 'cumulus'
          ? smooth(thickness / 0.16) * (0.45 + thickness * 0.55)
          : thickness
        data[i + 3] = Math.round(optical * 255)
      }
      if (y % 8 === 7) yield
    }
    result.push({ deck, variant, data })
  }
  return result
}
