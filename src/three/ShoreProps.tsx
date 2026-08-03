import { lerpHex, shadeHex, type ScenePalette } from '../core/palette'
import { bankY } from '../layers/geometry'
import { toWorld } from './coords'

// Matches Meadow.tsx's DOCK/ROCKS screen-space placement, so the 3D versions
// sit exactly where the SVG ones used to.
const DOCK_X = 620
const DOCK_Y = 815
const DOCK_WIDTH = 240
const DOCK_THICK = 6
const DOCK_PLANK_DEPTH = 18
const DOCK_POST_XS = [30, 110, 190]

const ROCKS = [
  { x: 420, y: 792, r: 20 },
  { x: 990, y: 866, r: 16 },
  { x: 1470, y: 862, r: 22 },
]

// Same shore-to-near-edge tilt GroundMesh.tsx uses, so props resting on the
// ground sit at a consistent depth instead of floating in front of/behind
// the surface they're supposed to be standing on.
const FAR_Z = 130
const NEAR_Z = 260
function groundZAt(x: number, y: number): number {
  const shoreY = bankY(x)
  const t = Math.max(0, Math.min(1, (y - shoreY) / (900 - shoreY)))
  return FAR_Z + (NEAR_Z - FAR_Z) * t
}

/**
 * The 3D replacement for Meadow.tsx's flat dock silhouette: a real plank
 * platform with posts descending toward the water, instead of a 2D trapezoid
 * faking perspective with a slightly wider near edge.
 */
export function DockMesh({ palette }: { palette: ScenePalette }) {
  const wood = shadeHex('#5b4230', 0.3 + 0.65 * palette.lightIntensity)
  const postWood = shadeHex(wood, 0.7)
  const anchor = toWorld(DOCK_X, DOCK_Y, groundZAt(DOCK_X, DOCK_Y) + 12)

  return (
    <group position={anchor}>
      <mesh position={[DOCK_WIDTH / 2, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[DOCK_WIDTH, DOCK_THICK, DOCK_PLANK_DEPTH]} />
        <meshStandardMaterial color={wood} roughness={0.85} />
      </mesh>
      {DOCK_POST_XS.map((px, i) => (
        <mesh key={i} position={[px, -22, 0]} castShadow>
          <cylinderGeometry args={[2.5, 2.5, 44, 8]} />
          <meshStandardMaterial color={postWood} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

/**
 * The 3D replacement for Meadow.tsx's flat rock ellipses: real low-poly stone
 * meshes so they pick up an actual cast shadow and directional shading
 * instead of a painted highlight ellipse standing in for both.
 */
export function RockMeshes({ palette }: { palette: ScenePalette }) {
  const stone = shadeHex(lerpHex('#9a9a92', palette.ambient, 0.2), 0.35 + 0.65 * palette.lightIntensity)

  return (
    <group>
      {ROCKS.map((rock, i) => {
        const [wx, wy, wz] = toWorld(rock.x, rock.y, groundZAt(rock.x, rock.y) + 6)
        return (
          <mesh
            key={i}
            position={[wx, wy, wz]}
            rotation={[i * 0.5, i * 0.8, i * 0.3]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[rock.r, 0]} />
            <meshStandardMaterial color={stone} roughness={0.92} />
          </mesh>
        )
      })}
    </group>
  )
}
