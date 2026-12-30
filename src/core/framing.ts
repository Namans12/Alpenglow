/** Shared cover crop. Portrait favours the cabin, wide screens the lake. */
export function sceneFrame(width: number, height: number) {
  const aspect = Math.max(0.01, width / Math.max(1, height))
  const design = 1600 / 900
  const w = aspect > design ? 1600 : 900 * aspect
  const h = aspect > design ? 1600 / aspect : 900
  const t = Math.max(0, Math.min(1, (aspect - 0.65) / 0.75))
  const blend = t * t * (3 - 2 * t)
  const cx = Math.max(w / 2, Math.min(1600 - w / 2, 420 + 380 * blend))
  const cy = 450 + (900 - h) * 0.35
  return { x: cx - w / 2, y: cy - h / 2, width: w, height: h, cx, cy }
}
