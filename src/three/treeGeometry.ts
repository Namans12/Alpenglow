import * as THREE from 'three'

export type ConiferKind = 'spire' | 'bushy'
const hash = (a: number, b: number) => {
  const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return n - Math.floor(n)
}

/** Folded, serrated boughs with gaps, rather than solid conical crowns.
 * Dimensions are normalized so every instance can retain its authored size. */
export function buildConiferGeometry(kind: ConiferKind, detail: 'near' | 'mid' | 'far' = 'near'): THREE.BufferGeometry {
  const positions: number[] = [], colors: number[] = []
  const tiers = (kind === 'spire' ? 15 : 13) - (detail === 'far' ? 4 : detail === 'mid' ? 2 : 0)
  const branches = detail === 'near' ? 9 : 7
  const segments = detail === 'near' ? 4 : 3
  const breadth = kind === 'spire' ? 0.82 : 1.12
  const point = (angle: number, radial: number, tangent: number, y: number) =>
    [Math.cos(angle) * radial - Math.sin(angle) * tangent, y,
      Math.sin(angle) * radial + Math.cos(angle) * tangent]
  for (let tier = 0; tier < tiers; tier++) {
    const h = 0.085 + tier / tiers * 0.88
    for (let branch = 0; branch < branches; branch++) {
      const angle = branch / branches * Math.PI * 2 + tier * 2.399
      const length = Math.pow(1 - h, kind === 'spire' ? 0.9 : 0.65) * breadth * (0.8 + hash(tier, branch) * 0.25)
      const y = h + (hash(branch, tier) - 0.5) * 0.045
      for (let segment = 0; segment < segments; segment++) {
        const t0 = segment / segments, t1 = (segment + 1) / segments
        // Successive needle sprays produce an uneven, feathered outline.
        const width = length * (1 - t0) * (segment % 2 ? 0.23 : 0.34)
        const nextWidth = length * (1 - t1) * (segment % 2 ? 0.34 : 0.23)
        const droop = 0.035 + hash(branch + 5, tier) * 0.065
        const ridge0 = point(angle, length * t0, 0, y - Math.sin(t0 * Math.PI * 0.75) * droop + 0.018)
        const ridge1 = point(angle, length * t1, 0, y - Math.sin(t1 * Math.PI * 0.75) * droop + 0.018)
        const shade = 0.68 + hash(branch + 30, tier + segment) * 0.32
        for (const side of [-1, 1]) {
          const edge0 = point(angle, length * t0, width * side, ridge0[1] - 0.018)
          const edge1 = point(angle, length * t1, nextWidth * side, ridge1[1] - 0.018)
          // Consistent +Y winding lets snow settle on the upper faces.
          const triangles = side === 1
            ? [ridge0, edge0, ridge1, edge0, edge1, ridge1]
            : [ridge0, ridge1, edge0, edge0, ridge1, edge1]
          for (const p of triangles) {
            positions.push(...p)
            colors.push(shade * 0.88, shade, shade * 0.82)
          }
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

export function buildBoughSnow(branches: THREE.BufferGeometry): THREE.BufferGeometry {
  const positions = branches.getAttribute('position'), normals = branches.getAttribute('normal')
  const kept: number[] = []
  for (let i = 0; i < positions.count; i += 3) {
    if (normals.getY(i) < 0.25) continue
    for (let j = 0; j < 3; j++) kept.push(positions.getX(i + j), positions.getY(i + j) + 0.006, positions.getZ(i + j))
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3))
  geo.computeVertexNormals()
  return geo
}
