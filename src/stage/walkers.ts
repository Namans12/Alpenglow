/** People walking in a street. They come out of a doorway, turn into the street, stroll, and go in at another: nobody appears or vanishes in the open. */
export interface WalkPlan {
  /** Sprites: people, frames in a stride, size of a cell in metres, and cells in a row. */
  people: number; frames: number; cell: [number, number]; cols: number; rows: number
  /** Kinds of umbrella, after the people. */
  umbrellas?: number
  /** Metres walked in one stride of a 1.72 m person. */
  stride: number
  /** Gaps between the stalls: side of the street (-1 left, 1 right) and metres from us. */
  doors: [number, number][]
  /** Where the shop fronts stand, and the strip people walk in, metres from the middle. */
  walls: [number, number]; lane: [number, number]
}
export interface Walker {
  who: number; from: number; to: number; lane: number; speed: number; size: number; phase: number; shade: number; brolly: boolean
  /** Metres walked so far on this errand; below zero it is still indoors. */
  gone: number
}
/** What the sprites show: coming towards us, going away, or walking to the right. */
export const TOWARDS = 0, AWAY = 1, ASIDE = 2
const BEND = 0.9

/** How busy the street is, 0..1: a lunch peak, a full evening, and a few stragglers before dawn. */
export function bustle(hour: number, wet: number) {
  const hump = (at: number, wide: number) => Math.exp(-((((hour - at + 36) % 24 - 12) / wide) ** 2))
  return Math.min(1, 0.10 + 0.5 * hump(12.7, 2.4) + 0.45 * hump(16.5, 3) + 0.95 * hump(20, 3.2)) * (1 - 0.35 * wet)
}

/** Length of an errand: out of the door, along the street and in again. */
export const errand = (w: Walker, p: WalkPlan) => Math.abs(across(w.from, w.lane, p)) + Math.abs(p.doors[w.to][1] - p.doors[w.from][1]) + Math.abs(across(w.to, w.lane, p))
const across = (door: number, lane: number, p: WalkPlan) => { const side = p.doors[door][0]; return (side < 0 ? p.walls[0] - 1 : p.walls[1] + 1) - lane }

/** Where someone is, which way they face (as a sprite; `flip` turns it to the left), and how far into the stride they are. */
export function whereabouts(w: Walker, p: WalkPlan) {
  const y0 = p.doors[w.from][1], y1 = p.doors[w.to][1], out = across(w.from, w.lane, p), back = across(w.to, w.lane, p), a = Math.abs(out), b = a + Math.abs(y1 - y0), g = Math.max(0, w.gone)
  const on = (d: number): [number, number] => d < a ? [w.lane + out * (1 - d / a), y0] : d < b ? [w.lane, y0 + Math.sign(y1 - y0) * (d - a)] : [w.lane + back * Math.min(1, (d - b) / Math.abs(back)), y1]
  let [x, y] = on(g)
  for (const c of [a, b]) if (Math.abs(g - c) < BEND) { // corners are rounded
    const t = (g - c + BEND) / (2 * BEND), [ax, ay] = on(c - BEND), [cx, cy] = on(c), [bx, by] = on(c + BEND), mix = (u: number, v: number, k: number) => u * (1 - t) ** 2 + 2 * v * t * (1 - t) + k * t * t
    x = mix(ax, cx, bx); y = mix(ay, cy, by)
  }
  const view = g < a || g >= b ? ASIDE : y1 < y0 ? TOWARDS : AWAY, flip = g < a ? out > 0 : g < b ? w.shade > 0.5 : back < 0
  return { x, y, view, flip, step: ((g / (p.stride * w.size) + w.phase) % 1 + 1) % 1 }
}

/** Sends people on new errands until the street is as busy as it should be, and moves everyone on. */
export function stroll(crowd: Walker[], p: WalkPlan, dt: number, want: number, umbrellas: boolean, rnd: () => number = Math.random) {
  for (const w of crowd) w.gone += w.speed * dt
  for (let i = crowd.length - 1; i >= 0; i--) if (crowd[i].gone > errand(crowd[i], p)) crowd.splice(i, 1)
  const first = crowd.length === 0
  while (crowd.length < want) {
    const from = Math.floor(rnd() * p.doors.length); let to = Math.floor(rnd() * p.doors.length)
    if (Math.abs(p.doors[to][1] - p.doors[from][1]) < 6) to = p.doors[from][1] < (p.doors[0][1] + p.doors[p.doors.length - 1][1]) / 2 ? p.doors.length - 1 : 0
    const mid = (p.lane[0] + p.lane[1]) / 2, half = (p.lane[1] - p.lane[0]) / 2, away = p.doors[to][1] > p.doors[from][1] // keep left
    const w: Walker = { who: Math.floor(rnd() * p.people), from, to, lane: mid + (away ? -1 : 1) * half * (0.12 + 0.88 * rnd()), speed: 1.02 + 0.36 * rnd(), size: 0.95 + 0.09 * rnd(), phase: rnd(), shade: rnd(), brolly: umbrellas, gone: 0 }
    w.gone = first ? rnd() * errand(w, p) : -rnd() * 9 // at the start the street is already full
    crowd.push(w)
  }
  return crowd
}
