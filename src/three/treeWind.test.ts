import { expect, it } from 'vitest'
import * as THREE from 'three'
import { applyTreeWind, TREE_WIND_VERTEX } from './treeWind'

it('uses identical deformation and live uniforms for crowns, snow and shadows', () => {
  const uniforms = { uTreeTime: { value: 0 }, uTreeSpeed: { value: 0.8 }, uTreeDirection: { value: -1 } }
  const materials = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial(), new THREE.MeshDepthMaterial()]
  const shaders = materials.map(material => {
    applyTreeWind(material, uniforms)
    const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '' } as THREE.WebGLProgramParametersWithUniforms
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer)
    expect(shader.vertexShader).toContain(TREE_WIND_VERTEX)
    expect(shader.vertexShader).not.toContain('#include <begin_vertex>')
    expect(shader.uniforms.uTreeSpeed).toBe(uniforms.uTreeSpeed)
    return shader
  })
  uniforms.uTreeTime.value = 12
  for (const shader of shaders) expect(shader.uniforms.uTreeTime.value).toBe(12)
  materials.forEach(material => material.dispose())
})
