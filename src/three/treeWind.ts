import * as THREE from 'three'

export const TREE_WIND_VERTEX = `
  vec3 transformed = vec3(position);
  float rootX = instanceMatrix[3].x;
  float height = clamp((position.y - 0.07) / 0.93, 0.0, 1.0);
  float gust = 0.7 + 0.3 * sin(uTreeTime * 0.63 - rootX * 0.009);
  float sway = sin(uTreeTime * 0.85 - rootX * 0.018) * gust;
  float flutter = sin(uTreeTime * 2.7 + rootX * 0.13 + position.y * 17.0) * 0.12;
  float treeHeight = length(instanceMatrix[1].xyz);
  vec3 offset = vec3(uTreeDirection, 0.0, 0.14) * (sway + flutter)
    * clamp(uTreeSpeed, 0.0, 1.0) * treeHeight * 0.025 * height * height;
  transformed += vec3(
    dot(offset, instanceMatrix[0].xyz) / max(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), 0.0001),
    dot(offset, instanceMatrix[1].xyz) / max(dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), 0.0001),
    dot(offset, instanceMatrix[2].xyz) / max(dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz), 0.0001));
`

/** The visible crown, settled snow, and depth shadow share the same wind. */
export function applyTreeWind(material: THREE.Material, uniforms: {
  uTreeTime: { value: number }; uTreeSpeed: { value: number }; uTreeDirection: { value: number }
}) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = 'uniform float uTreeTime; uniform float uTreeSpeed; uniform float uTreeDirection;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', TREE_WIND_VERTEX)
  }
  material.customProgramCacheKey = () => 'alpenglow-rooted-tree-wind-v1'
  return material
}
