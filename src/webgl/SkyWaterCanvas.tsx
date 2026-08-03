import { useEffect, useRef } from 'react'
import { SkyWaterRenderer, type RenderUniforms } from './renderer'
import type { SceneUniforms } from './sceneUniforms'

function usePrefersReducedMotion(): boolean {
  const ref = useRef(false)
  if (typeof window !== 'undefined' && window.matchMedia) {
    ref.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  return ref.current
}

export interface SkyWaterCanvasProps {
  uniforms: SceneUniforms
  linearFloatFilter: boolean
  className?: string
  /**
   * Called at most once if the renderer fails for real, at any point —
   * construction, a resize-triggered rebuild, or a render call. The parent
   * stops rendering this component and switches back to the pure-SVG layers
   * (see RealTimeLandscape's `webglFailed` state) so a failure here degrades
   * to a complete scene, not a blank one.
   */
  onFailure: () => void
}

/**
 * The WebGL sky+water layer. Fully opaque, full-bleed, meant to sit as the
 * BOTTOM layer with the SVG stack absolutely-positioned on top of it.
 *
 * The <canvas> is created imperatively per renderer instance rather than
 * rendered by React, because a canvas element and its WebGL context are
 * permanently bound: getContext() always returns the SAME context object for
 * a given element, and dispose() deliberately calls loseContext() to release
 * GPU memory promptly. Reusing the element across mounts therefore hands the
 * next renderer an already-lost context — which React StrictMode triggers on
 * every mount in development, since it deliberately mounts, cleans up, and
 * remounts each component. Creating (and removing) a fresh element per
 * renderer keeps every context virgin.
 *
 * Under prefers-reduced-motion: no requestAnimationFrame loop runs at all —
 * one frame is rendered whenever the real scene state changes (sun position,
 * weather), so the view still updates over the course of a day, it just
 * never shows continuous wave/wind motion. This mirrors the CSS-driven
 * reduced-motion behaviour the SVG layers already use, just implemented in
 * JS because a shader render loop can't be paused with a media query.
 */
export function SkyWaterCanvas({ uniforms, linearFloatFilter, className, onFailure }: SkyWaterCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const rendererRef = useRef<SkyWaterRenderer | null>(null)
  const startRef = useRef(0)
  const rafRef = useRef(0)
  const failedRef = useRef(false)
  const reducedMotion = usePrefersReducedMotion()

  // The rAF loop must always read the CURRENT scene, not whatever `uniforms`
  // closed over when the loop's effect last ran — otherwise the sun would
  // render frozen at its position from the moment the loop started, since
  // the loop's effect intentionally does not restart on every scene tick.
  const uniformsRef = useRef(uniforms)
  uniformsRef.current = uniforms

  const onFailureRef = useRef(onFailure)
  onFailureRef.current = onFailure

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const fail = (context: string, err: unknown) => {
      if (failedRef.current) return
      failedRef.current = true
      console.error(`SkyWaterCanvas: ${context} failed, falling back to SVG`, err)
      cancelAnimationFrame(rafRef.current)
      onFailureRef.current()
    }

    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;display:block'
    host.appendChild(canvas)

    let renderer: SkyWaterRenderer
    try {
      renderer = new SkyWaterRenderer(canvas, { linearFloatFilter })
    } catch (err) {
      fail('renderer construction', err)
      canvas.remove()
      return
    }
    rendererRef.current = renderer

    const applySize = () => {
      const rect = host.getBoundingClientRect()
      renderer.resize(rect.width, rect.height, window.devicePixelRatio || 1)
    }

    const resizeObserver = new ResizeObserver(() => {
      if (failedRef.current) return
      try {
        applySize()
      } catch (err) {
        fail('resize', err)
      }
    })
    resizeObserver.observe(host)

    try {
      applySize()
      startRef.current = performance.now()
    } catch (err) {
      fail('initial resize', err)
    }

    return () => {
      resizeObserver.disconnect()
      cancelAnimationFrame(rafRef.current)
      renderer.dispose()
      rendererRef.current = null
      canvas.remove()
    }
    // linearFloatFilter is a session capability constant, not a live scene
    // value — it never changes after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Continuous animation, only when motion is not reduced. Reads
  // uniformsRef.current each tick so the wave animation runs continuously
  // while the underlying scene stays live, without restarting — and hence
  // re-basing — the time origin.
  useEffect(() => {
    if (reducedMotion) return
    const renderer = rendererRef.current
    if (!renderer || failedRef.current) return

    const frame = (nowMs: number) => {
      if (failedRef.current) return
      const timeSeconds = (nowMs - startRef.current) / 1000
      const hybrid: RenderUniforms = {
        ...uniformsRef.current,
        timeSeconds,
        showSunDisc: 0,
        mieStrength: 1,
      }
      try {
        renderer.render(hybrid)
      } catch (err) {
        if (!failedRef.current) {
          failedRef.current = true
          console.error('SkyWaterCanvas: render failed, falling back to SVG', err)
          onFailureRef.current()
        }
        return
      }
      rafRef.current = requestAnimationFrame(frame)
    }
    rafRef.current = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(rafRef.current)
  }, [reducedMotion])

  // Reduced-motion path: one static frame per real scene change.
  useEffect(() => {
    if (!reducedMotion) return
    const renderer = rendererRef.current
    if (!renderer || failedRef.current) return
    const hybrid: RenderUniforms = { ...uniforms, timeSeconds: 0, showSunDisc: 0, mieStrength: 1 }
    try {
      renderer.render(hybrid)
    } catch (err) {
      if (!failedRef.current) {
        failedRef.current = true
        console.error('SkyWaterCanvas: static render failed, falling back to SVG', err)
        onFailureRef.current()
      }
    }
  }, [uniforms, reducedMotion])

  return (
    <div
      ref={hostRef}
      className={className}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0 }}
    />
  )
}
