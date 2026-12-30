import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { ScenePalette } from '../core/palette'

/** One-byte clock changes do not justify a GPU cubemap convolution. */
export function environmentNeedsUpdate(previous: string[], next: string[]) {
  return previous.length !== next.length || next.some((color,i)=>{
    const a=parseInt(color.slice(1),16), b=parseInt(previous[i].slice(1),16)
    return [0,8,16].some(shift=>Math.abs(((a>>shift)&255)-((b>>shift)&255))>=8)
  })
}

/** Low-resolution sky radiance for glass, roof and rock specular response. */
export function SkyEnvironment({ palette }: { palette: ScenePalette }) {
  const { gl, scene } = useThree()
  const resources = useRef<{ generator: THREE.PMREMGenerator; target: THREE.WebGLRenderTarget | null; colors: string[] } | null>(null)
  useEffect(() => {
    const previous=scene.environment, previousIntensity=scene.environmentIntensity
    const current={ generator:new THREE.PMREMGenerator(gl), target:null as THREE.WebGLRenderTarget|null, colors:[] as string[] }
    resources.current=current
    return ()=>{
      scene.environment=previous;scene.environmentIntensity=previousIntensity
      current.target?.dispose();current.generator.dispose();resources.current=null
    }
  },[gl,scene])
  useEffect(() => {
    const current=resources.current
    const colors=[palette.sky[0],palette.sky[4],palette.ramp[3],palette.ramp[5]]
    if(!current || !environmentNeedsUpdate(current.colors,colors))return
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createLinearGradient(0, 0, 0, 128)
    gradient.addColorStop(0, palette.sky[0]); gradient.addColorStop(0.48, palette.sky[4])
    gradient.addColorStop(0.55, palette.ramp[3]); gradient.addColorStop(1, palette.ramp[5])
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 256, 128)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.mapping = THREE.EquirectangularReflectionMapping
    const env = current.generator.fromEquirectangular(texture)
    scene.environment = env.texture
    scene.environmentIntensity = 0.25
    texture.dispose();current.target?.dispose()
    current.target=env;current.colors=colors
  }, [gl, scene, palette.sky[0], palette.sky[4], palette.ramp[3], palette.ramp[5]])
  return null
}
